import { z } from "zod";

export const createVehicleSchema = z.object({
  body: z.object({
    vehicleType: z.enum(["CAR", "BIKE", "AUTO"]),
    brand: z.string().trim().min(1).max(50),
    model: z.string().trim().min(1).max(50),
    plateNumber: z.string().trim().min(3).max(20),
    color: z.string().trim().min(1).max(30),
  }),
});

export const updateVehicleSchema = z.object({
  body: z
    .object({
      vehicleType: z.enum(["CAR", "BIKE", "AUTO"]).optional(),
      brand: z.string().trim().min(1).max(50).optional(),
      model: z.string().trim().min(1).max(50).optional(),
      color: z.string().trim().min(1).max(30).optional(),
    })
    .refine((data) => Object.keys(data).length > 0, {
      message: "At least one field must be provided",
    }),
});
