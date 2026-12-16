import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const category = searchParams.get("category")?.trim();
  const search = searchParams.get("search")?.trim();

  const faqs = await prisma.faq.findMany({
    where: {
      ...(category && category !== "ALL" ? { category } : {}),
      ...(search
        ? {
            OR: [
              { question: { contains: search, mode: "insensitive" } },
              { answer: { contains: search, mode: "insensitive" } },
            ],
          }
        : {}),
    },
    orderBy: { createdAt: "asc" },
  });

  return NextResponse.json(faqs);
}
