import { Prisma } from "@prisma/client";
import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { faqFeedbackSchema } from "@/lib/validations/faq";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = faqFeedbackSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Validation failed",
        details: z.flattenError(parsed.error).fieldErrors,
      },
      { status: 400 }
    );
  }

  const { id } = await params;

  try {
    const updated = await prisma.faq.update({
      where: { id, status: "PUBLISHED" },
      data: parsed.data.helpful
        ? { helpfulCount: { increment: 1 } }
        : { unhelpfulCount: { increment: 1 } },
      select: { id: true, helpfulCount: true, unhelpfulCount: true },
    });

    return NextResponse.json(updated, { status: 200 });
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2025"
    ) {
      return NextResponse.json(
        { error: "Published FAQ not found" },
        { status: 404 }
      );
    }
    throw error;
  }
}
