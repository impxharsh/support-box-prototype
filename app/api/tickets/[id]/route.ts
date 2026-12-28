import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { ACTIVE_TICKET_STATUSES } from "@/lib/ticket-allotment";
import { updateTicketSchema } from "@/lib/validations/ticket";

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (user.role !== "ADMIN") {
    return NextResponse.json(
      { error: "Forbidden: Admin access required" },
      { status: 403 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = updateTicketSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Validation failed",
        details: z.flattenError(parsed.error).fieldErrors,
      },
      { status: 400 }
    );
  }

  if (
    parsed.data.status === undefined &&
    parsed.data.assignedToId === undefined
  ) {
    return NextResponse.json(
      { error: "At least one field must be provided" },
      { status: 400 }
    );
  }

  const { id } = await params;

  const existing = await prisma.ticket.findUnique({
    where: { id },
    select: { id: true, status: true, resolvedAt: true },
  });

  if (!existing) {
    return NextResponse.json({ error: "Ticket not found" }, { status: 404 });
  }

  const now = new Date();
  const updateData: {
    status?: string;
    resolvedAt?: Date | null;
    closedAt?: Date | null;
    reopenCount?: { increment: number };
    assignedToId?: string | null;
    assignedAt?: Date | null;
  } = {};

  if (parsed.data.assignedToId !== undefined) {
    if (parsed.data.assignedToId === null) {
      updateData.assignedToId = null;
      updateData.assignedAt = null;
    } else {
      const agent = await prisma.supportAgent.findFirst({
        where: { id: parsed.data.assignedToId, isActive: true },
        select: { id: true },
      });

      if (!agent) {
        return NextResponse.json(
          { error: "Assignee not found or inactive" },
          { status: 400 }
        );
      }

      updateData.assignedToId = agent.id;
      updateData.assignedAt = now;
    }
  }

  if (parsed.data.status && parsed.data.status !== existing.status) {
    const nextStatus = parsed.data.status;
    const wasClosedOrResolved =
      existing.status === "RESOLVED" || existing.status === "CLOSED";
    const isNextActive = (ACTIVE_TICKET_STATUSES as readonly string[]).includes(
      nextStatus
    );

    updateData.status = nextStatus;

    if (nextStatus === "RESOLVED") {
      updateData.resolvedAt = now;
      updateData.closedAt = null;
    } else if (nextStatus === "CLOSED") {
      updateData.closedAt = now;
    } else if (wasClosedOrResolved && isNextActive) {
      updateData.resolvedAt = null;
      updateData.closedAt = null;
      updateData.reopenCount = { increment: 1 };
    }
  }

  const updated = await prisma.ticket.update({
    where: { id },
    data: updateData,
    include: {
      assignedTo: {
        select: { id: true, name: true, email: true },
      },
    },
  });

  return NextResponse.json(updated, { status: 200 });
}
