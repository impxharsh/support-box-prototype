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
    where: { id, status: "OPEN" },
    data: { status: "IN_PROGRESS" },
  });

  if (result.count === 0) {
    return NextResponse.json(
      { error: "Ticket already claimed or not found" },
      { status: 409 }
    );
  }

  return NextResponse.json(
    { message: "Ticket claimed", id, status: "IN_PROGRESS" },
    { status: 200 }
  );
}
