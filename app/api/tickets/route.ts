import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  ACTIVE_TICKET_STATUSES,
  computeSlaDueAt,
  deriveTicketPriority,
  pickNextAssignee,
} from "@/lib/ticket-allotment";
import { createTicketSchema } from "@/lib/validations/ticket";

//export const dynamic = "force-dynamic";

const PRIORITY_RANK: Record<string, number> = {
  URGENT: 0,
  HIGH: 1,
  MEDIUM: 2,
  NORMAL: 2,
  LOW: 3,
};

export async function GET() {
  const user = await getCurrentUser();
  if (user.role !== "ADMIN") {
    return NextResponse.json(
      { error: "Forbidden: Admin access required" },
      { status: 403 }
    );
  }

  const tickets = await prisma.ticket.findMany({
    include: {
      assignedTo: {
        select: { id: true, name: true, email: true },
      },
    },
    orderBy: [{ createdAt: "asc" }],
  });

  tickets.sort((a, b) => {
    const rankDiff =
      (PRIORITY_RANK[a.priority] ?? 99) - (PRIORITY_RANK[b.priority] ?? 99);
    if (rankDiff !== 0) return rankDiff;
    return a.createdAt.getTime() - b.createdAt.getTime();
  });

  return NextResponse.json(tickets);
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = createTicketSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Validation failed",
        details: z.flattenError(parsed.error).fieldErrors,
      },
      { status: 400 }
    );
  }

  // Destructure explicitly so any client-supplied priority is ignored
  const { title, description, category } = parsed.data;
  const now = new Date();
  const priority = deriveTicketPriority(category, title, description);
  const slaDueAt = computeSlaDueAt(priority, now);

  const ticket = await prisma.$transaction(
    async (tx) => {
      // Transaction-scoped lock works safely behind Neon transaction pooling
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(202602, 1)`;

      const activeAgents = await tx.supportAgent.findMany({
        where: { isActive: true },
        select: { id: true, lastAssignedAt: true },
      });

      const openCountById: Record<string, number> = {};

      if (activeAgents.length > 0) {
        const openCounts = await tx.ticket.groupBy({
          by: ["assignedToId"],
          where: {
            assignedToId: { in: activeAgents.map((agent) => agent.id) },
            status: { in: [...ACTIVE_TICKET_STATUSES] },
          },
          _count: { _all: true },
        });

        for (const row of openCounts) {
          if (row.assignedToId) {
            openCountById[row.assignedToId] = row._count._all;
          }
        }
      }

      const nextAgent = pickNextAssignee(activeAgents, openCountById);

      const created = await tx.ticket.create({
        data: {
          title,
          description,
          category,
          priority,
          status: "OPEN",
          slaDueAt,
          assignedToId: nextAgent?.id ?? null,
          assignedAt: nextAgent ? now : null,
        },
        include: {
          assignedTo: {
            select: { id: true, name: true, email: true },
          },
        },
      });

      if (nextAgent) {
        await tx.supportAgent.update({
          where: { id: nextAgent.id },
          data: { lastAssignedAt: now },
        });
      }

      return created;
    },
    { maxWait: 5000, timeout: 10000 }
  );

  return NextResponse.json(ticket, { status: 201 });
}