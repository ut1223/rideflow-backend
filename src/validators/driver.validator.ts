import { z } from "zod";

export const createDriverProfileSchema = z.object({
  body: z.object({
    licenseNumber: z.string().trim().min(4).max(50),
  }),
});

export const updateDriverProfileSchema = z.object({
  body: z
    .object({
      currentLatitude: z.number().min(-90).max(90).optional(),
      currentLongitude: z.number().min(-180).max(180).optional(),
    })
    .refine((data) => Object.keys(data).length > 0, {
      message: "At least one field must be provided",
    }),
});

export const updateDriverStatusSchema = z.object({
  body: z.object({
    isOnline: z.boolean(),
  }),
});

export const addDriverDocumentSchema = z.object({
  body: z.object({
    documentType: z.enum([
      "DRIVING_LICENSE",
      "VEHICLE_RC",
      "INSURANCE",
      "IDENTITY_PROOF",
    ]),
    documentUrl: z.string().trim().url(),
  }),
});
