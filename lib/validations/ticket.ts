import { z } from "zod";
import {
  ALL_CATEGORY_VALUES,
  TICKET_STATUS_VALUES,
} from "@/lib/ticket-allotment";

export const createTicketSchema = z.object({
  title: z.string().trim().min(3, "Title must be at least 3 characters"),
  description: z
    .string()
    .trim()
    .min(5, "Description must be at least 5 characters"),
  category: z.enum(ALL_CATEGORY_VALUES),
  // Accepted for backward compatibility, ignored on the server
  priority: z.string().optional(),
});

export type CreateTicketInput = z.infer<typeof createTicketSchema>;

export const updateTicketSchema = z.object({
  status: z.enum(TICKET_STATUS_VALUES).optional(),
  assignedToId: z.string().trim().min(1).nullable().optional(),
});

export type UpdateTicketInput = z.infer<typeof updateTicketSchema>;
