import { prisma } from "../config/database";
import { AppError } from "../utils/app-error";
import { buildPaginationMeta, ParsedPagination } from "../utils/pagination";

export async function createRating(
  riderId: string,
  data: { rideId: string; rating: number; comment?: string }
) {
  const ride = await prisma.ride.findUnique({ where: { id: data.rideId } });

  if (!ride) {
    throw new AppError("Ride not found", 404, "RIDE_NOT_FOUND");
  }
  if (ride.riderId !== riderId) {
    throw new AppError("You do not own this ride", 403, "FORBIDDEN");
  }
  if (ride.status !== "COMPLETED") {
    throw new AppError("Only completed rides can be rated", 400, "RIDE_NOT_COMPLETED");
  }
  if (!ride.driverId) {
    throw new AppError("Ride has no assigned driver", 400, "RIDE_HAS_NO_DRIVER");
  }

  const existingRating = await prisma.rating.findUnique({ where: { rideId: data.rideId } });
  if (existingRating) {
    throw new AppError("This ride has already been rated", 409, "RIDE_ALREADY_RATED");
  }

  return prisma.rating.create({
    data: {
      rideId: data.rideId,
      riderId,
      driverId: ride.driverId,
      rating: data.rating,
      comment: data.comment,
    },
  });
}

export async function getDriverRatings(driverId: string, pagination: ParsedPagination) {
  const driver = await prisma.driver.findUnique({ where: { id: driverId } });
  if (!driver) {
    throw new AppError("Driver not found", 404, "DRIVER_NOT_FOUND");
  }

  const where = { driverId };

  const [ratings, total, aggregate] = await prisma.$transaction([
    prisma.rating.findMany({
      where,
      skip: pagination.skip,
      take: pagination.take,
      orderBy: { createdAt: "desc" },
    }),
    prisma.rating.count({ where }),
    prisma.rating.aggregate({ where, _avg: { rating: true } }),
  ]);

  return {
    ratings,
    averageRating: aggregate._avg.rating ?? null,
    meta: buildPaginationMeta(pagination.page, pagination.limit, total),
  };
}
