import { z } from "zod";

export const processPaymentSchema = z.object({
  body: z.object({
    method: z.enum(["CASH", "CARD", "UPI"]).default("CASH"),
  }),
});
