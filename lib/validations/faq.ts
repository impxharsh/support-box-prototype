import { z } from "zod";
import { ALL_CATEGORY_VALUES } from "@/lib/ticket-allotment";

export const FAQ_CATEGORIES = ALL_CATEGORY_VALUES;
export const FAQ_STATUSES = ["DRAFT", "PUBLISHED", "ARCHIVED"] as const;

const keywordsSchema = z.array(z.string()).transform((items) => {
  const seen = new Set<string>();
  const normalized: string[] = [];

  for (const item of items) {
    const clean = item.trim().toLowerCase();
    if (clean && !seen.has(clean)) {
      seen.add(clean);
      normalized.push(clean);
    }
  }

  return normalized;
});

export const createFaqSchema = z.object({
  question: z.string().trim().min(5, "Question must be at least 5 characters"),
  answer: z.string().trim().min(10, "Answer must be at least 10 characters"),
  category: z.enum(FAQ_CATEGORIES),
  status: z.enum(FAQ_STATUSES).default("DRAFT"),
  keywords: keywordsSchema.optional().default([]),
  isPinned: z.boolean().optional().default(false),
});

export const updateFaqSchema = z.object({
  question: z
    .string()
    .trim()
    .min(5, "Question must be at least 5 characters")
    .optional(),
  answer: z
    .string()
    .trim()
    .min(10, "Answer must be at least 10 characters")
    .optional(),
  category: z.enum(FAQ_CATEGORIES).optional(),
  status: z.enum(FAQ_STATUSES).optional(),
  keywords: keywordsSchema.optional(),
  isPinned: z.boolean().optional(),
});

export const faqFeedbackSchema = z.object({
  helpful: z.boolean(),
});
