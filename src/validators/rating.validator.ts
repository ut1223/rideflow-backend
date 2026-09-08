import { z } from "zod";

export const createRatingSchema = z.object({
  body: z.object({
    rideId: z.string().uuid(),
    rating: z.number().int().min(1).max(5),
    comment: z.string().trim().max(500).optional(),
  }),
});
