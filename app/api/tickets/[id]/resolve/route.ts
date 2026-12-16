import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function PATCH(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (user.role !== "ADMIN") {
    return NextResponse.json(
      { error: "Forbidden: Admin access required" },
      { status: 403 }
    );
  }

  const { id } = await params;

  const result = await prisma.ticket.updateMany({
    where: { id, status: "IN_PROGRESS" },
    data: { status: "RESOLVED" },
  });

  if (result.count === 0) {
    return NextResponse.json(
      { error: "Ticket must be IN_PROGRESS to resolve or not found" },
      { status: 409 }
    );
  }

  return NextResponse.json(
    { message: "Ticket resolved", id, status: "RESOLVED" },
    { status: 200 }
  );
}
