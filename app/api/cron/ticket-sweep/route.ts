import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { ACTIVE_TICKET_STATUSES } from "@/lib/ticket-allotment";

// Note: `export const dynamic = "force-dynamic"` is omitted because
// next.config.ts enables `cacheComponents: true`, which disallows `dynamic`
// exports and already executes this handler dynamically per request.

const AUTO_CLOSE_MS = 48 * 60 * 60 * 1000;

function hasValidCronSecret(request: Request): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) {
    return false;
  }

  const authHeader = request.headers.get("authorization");
  if (!authHeader) {
    return false;
  }

  const expected = `Bearer ${secret}`;
  const providedBuf = Buffer.from(authHeader, "utf8");
  const expectedBuf = Buffer.from(expected, "utf8");

  if (providedBuf.length !== expectedBuf.length) {
    return false;
  }

  return timingSafeEqual(providedBuf, expectedBuf);
}

async function handleSweep(request: Request) {
  const authorizedByCron = hasValidCronSecret(request);
  if (!authorizedByCron) {
    const user = await getCurrentUser();
    if (user.role !== "ADMIN") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
  }

  const now = new Date();
  const autoCloseCutoff = new Date(now.getTime() - AUTO_CLOSE_MS);

  const escalated = await prisma.ticket.updateMany({
    where: {
      status: { in: [...ACTIVE_TICKET_STATUSES] },
      escalatedAt: null,
      slaDueAt: { lte: now },
    },
    data: { escalatedAt: now },
  });

  const closed = await prisma.ticket.updateMany({
    where: {
      status: "RESOLVED",
      resolvedAt: { lte: autoCloseCutoff },
    },
    data: {
      status: "CLOSED",
      closedAt: now,
    },
  });

  return NextResponse.json(
    {
      ok: true,
      checkedAt: now.toISOString(),
      escalatedCount: escalated.count,
      closedCount: closed.count,
    },
    { status: 200 }
  );
}

export async function GET(request: Request) {
  return handleSweep(request);
}

export async function POST(request: Request) {
  return handleSweep(request);
}
