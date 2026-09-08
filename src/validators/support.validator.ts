import { z } from "zod";

export const createTicketSchema = z.object({
  body: z.object({
    rideId: z.string().uuid().optional(),
    subject: z.string().trim().min(3).max(200),
    description: z.string().trim().min(3).max(2000),
    priority: z.enum(["LOW", "MEDIUM", "HIGH", "URGENT"]).optional(),
  }),
});

export const updateTicketSchema = z.object({
  body: z
    .object({
      status: z.enum(["OPEN", "IN_PROGRESS", "RESOLVED", "CLOSED"]).optional(),
      priority: z.enum(["LOW", "MEDIUM", "HIGH", "URGENT"]).optional(),
    })
    .refine((data) => Object.keys(data).length > 0, {
      message: "At least one field must be provided",
    }),
});
