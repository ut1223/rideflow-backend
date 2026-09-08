import { z } from "zod";

const latitude = z.number().min(-90).max(90);
const longitude = z.number().min(-180).max(180);

export const estimateRideSchema = z.object({
  body: z.object({
    pickupLatitude: latitude,
    pickupLongitude: longitude,
    destinationLatitude: latitude,
    destinationLongitude: longitude,
  }),
});

export const createRideSchema = z.object({
  body: z.object({
    pickupAddress: z.string().trim().min(1).max(255),
    destinationAddress: z.string().trim().min(1).max(255),
    pickupLatitude: latitude,
    pickupLongitude: longitude,
    destinationLatitude: latitude,
    destinationLongitude: longitude,
    estimatedDistance: z.number().positive(),
    estimatedDuration: z.number().positive(),
    estimatedFare: z.number().positive(),
  }),
});

export const cancelRideSchema = z.object({
  body: z.object({
    reason: z.string().trim().max(500).optional(),
  }),
});
