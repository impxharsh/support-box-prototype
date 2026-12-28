import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

// Note: `export const dynamic = "force-dynamic"` is omitted because
// next.config.ts enables `cacheComponents: true`, which disallows `dynamic`
// exports and already executes this handler dynamically per request.

export async function GET() {
  const user = await getCurrentUser();
  if (user.role !== "ADMIN") {
    return NextResponse.json(
      { error: "Forbidden: Admin access required" },
      { status: 403 }
    );
  }

  const agents = await prisma.supportAgent.findMany({
    where: { isActive: true },
    orderBy: [{ name: "asc" }],
    select: {
      id: true,
      name: true,
      email: true,
      lastAssignedAt: true,
    },
  });

  return NextResponse.json(agents);
}
