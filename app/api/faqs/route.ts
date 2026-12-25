import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  FAQ_CATEGORIES,
  FAQ_STATUSES,
  createFaqSchema,
} from "@/lib/validations/faq";

// Note: `export const dynamic = "force-dynamic"` is omitted because
// next.config.ts enables `cacheComponents: true`, which disallows `dynamic`
// exports and already executes this handler dynamically per request.

const categoryQuerySchema = z.enum(FAQ_CATEGORIES);
const statusQuerySchema = z.enum(FAQ_STATUSES);

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const categoryParam = searchParams.get("category")?.trim();
  const statusParam = searchParams.get("status")?.trim();
  const includeAll = searchParams.get("includeAll") === "true";
  const search = searchParams.get("search")?.trim().toLowerCase();

  let validatedCategory: (typeof FAQ_CATEGORIES)[number] | undefined;
  if (categoryParam && categoryParam !== "ALL") {
    const parsedCategory = categoryQuerySchema.safeParse(categoryParam);
    if (!parsedCategory.success) {
      return NextResponse.json(
        { error: "Invalid category parameter" },
        { status: 400 }
      );
    }
    validatedCategory = parsedCategory.data;
  }

  let validatedStatus: (typeof FAQ_STATUSES)[number] | undefined;
  if (statusParam) {
    const parsedStatus = statusQuerySchema.safeParse(statusParam);
    if (!parsedStatus.success) {
      return NextResponse.json(
        { error: "Invalid status parameter" },
        { status: 400 }
      );
    }
    validatedStatus = parsedStatus.data;
  }

  const wantsNonPublished = Boolean(
    validatedStatus && validatedStatus !== "PUBLISHED"
  );
  if (includeAll || wantsNonPublished) {
    const user = await getCurrentUser();
    if (user.role !== "ADMIN") {
      return NextResponse.json(
        { error: "Forbidden: Admin access required" },
        { status: 403 }
      );
    }
  }

  const statusFilter = validatedStatus
    ? { status: validatedStatus }
    : includeAll
      ? {}
      : { status: "PUBLISHED" as const };

  const faqs = await prisma.faq.findMany({
    where: {
      ...statusFilter,
      ...(validatedCategory ? { category: validatedCategory } : {}),
    },
    orderBy: [{ isPinned: "desc" }, { updatedAt: "desc" }],
  });

  const filtered = search
    ? faqs.filter(
        (faq) =>
          faq.question.toLowerCase().includes(search) ||
          faq.answer.toLowerCase().includes(search) ||
          faq.keywords.some((keyword) => keyword.toLowerCase().includes(search))
      )
    : faqs;

  return NextResponse.json(filtered);
}

export async function POST(request: Request) {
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

  const parsed = createFaqSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Validation failed",
        details: z.flattenError(parsed.error).fieldErrors,
      },
      { status: 400 }
    );
  }

  const faq = await prisma.faq.create({
    data: parsed.data,
  });

  revalidatePath("/help");

  return NextResponse.json(faq, { status: 201 });
}
