import { z } from "zod";

export const createTicketSchema = z.object({
  title: z.string().trim().min(3, "Title must be at least 3 characters"),
  description: z.string().trim().min(5, "Description must be at least 5 characters"),
  category: z.enum(["TECH", "OPS", "GENERAL"]),
  priority: z.enum(["HIGH", "NORMAL"]).default("NORMAL"),
});

export type CreateTicketInput = z.infer<typeof createTicketSchema>;
