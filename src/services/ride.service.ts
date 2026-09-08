import { Prisma } from "@prisma/client";
import { prisma } from "../config/database";
import { AppError } from "../utils/app-error";
import { assertValidTransition } from "../utils/ride-status";
import { RIDE_STATUS, RideStatusType, ACTIVE_RIDE_STATUSES } from "../constants/ride-status";
import { ROLES } from "../constants/roles";
import { estimateRide } from "./fare.service";
import { buildPaginationMeta, ParsedPagination } from "../utils/pagination";
import { createNotification } from "./notification.service";
import { sendEventToUser } from "../utils/sse";

const DRIVER_ACTIVE_RIDE_STATUSES = [
  RIDE_STATUS.ACCEPTED,
  RIDE_STATUS.DRIVER_ARRIVING,
  RIDE_STATUS.DRIVER_ARRIVED,
  RIDE_STATUS.IN_PROGRESS,
];

interface AuthUser {
  userId: string;
  role: string;
}

export function estimate(input: {
  pickupLatitude: number;
  pickupLongitude: number;
  destinationLatitude: number;
  destinationLongitude: number;
}) {
  return estimateRide(
    { latitude: input.pickupLatitude, longitude: input.pickupLongitude },
    { latitude: input.destinationLatitude, longitude: input.destinationLongitude }
  );
}

export async function requestRide(
  riderId: string,
  data: {
    pickupAddress: string;
    destinationAddress: string;
    pickupLatitude: number;
    pickupLongitude: number;
    destinationLatitude: number;
    destinationLongitude: number;
    estimatedDistance: number;
    estimatedDuration: number;
    estimatedFare: number;
  }
) {
  return prisma.$transaction(async (tx) => {
    const ride = await tx.ride.create({
      data: {
        riderId,
        ...data,
        status: RIDE_STATUS.REQUESTED,
        paymentStatus: "PENDING",
      },
    });

    await tx.rideStatusHistory.create({
      data: { rideId: ride.id, status: RIDE_STATUS.REQUESTED, changedBy: riderId },
    });

    return ride;
  });
}

function scopeWhereForUser(user: AuthUser): Prisma.RideWhereInput {
  if (user.role === ROLES.RIDER) {
    return { riderId: user.userId };
  }
  if (user.role === ROLES.DRIVER) {
    // A driver needs to see two disjoint sets of rides: the ones already assigned to them
    // (any status), and unclaimed REQUESTED rides with no driver yet (so there's something
    // to accept in the first place). `driver: { userId }` alone only matches the former —
    // a REQUESTED ride has driverId: null, so that relation filter excludes it entirely,
    // leaving drivers with no way to discover ride requests to accept.
    return {
      OR: [
        { driver: { userId: user.userId } },
        { status: RIDE_STATUS.REQUESTED, driverId: null },
      ],
    };
  }
  return {};
}

export async function listRides(
  user: AuthUser,
  filters: { status?: RideStatusType },
  pagination: ParsedPagination,
  sort: { sortBy: string; sortOrder: "asc" | "desc" }
) {
  const where: Prisma.RideWhereInput = {
    ...scopeWhereForUser(user),
    ...(filters.status ? { status: filters.status } : {}),
  };

  const [rides, total] = await prisma.$transaction([
    prisma.ride.findMany({
      where,
      skip: pagination.skip,
      take: pagination.take,
      orderBy: { [sort.sortBy]: sort.sortOrder },
    }),
    prisma.ride.count({ where }),
  ]);

  return { rides, meta: buildPaginationMeta(pagination.page, pagination.limit, total) };
}

async function findRideOrThrow(rideId: string) {
  const ride = await prisma.ride.findUnique({
    where: { id: rideId },
    // `rating` is included so GET /rides/:id tells the frontend whether this ride has
    // already been rated (and with what) — previously there was no way to know that short
    // of attempting to submit a duplicate rating and reading the RIDE_ALREADY_RATED error.
    include: { driver: true, rating: true },
  });
  if (!ride) {
    throw new AppError("Ride not found", 404, "RIDE_NOT_FOUND");
  }
  return ride;
}

function assertRideAccess(
  ride: { riderId: string; driver: { userId: string } | null },
  user: AuthUser
): void {
  if (user.role === ROLES.ADMIN) return;
  if (user.role === ROLES.RIDER && ride.riderId === user.userId) return;
  if (user.role === ROLES.DRIVER && ride.driver?.userId === user.userId) return;
  throw new AppError("You do not have access to this ride", 403, "FORBIDDEN");
}

export async function getRideById(user: AuthUser, rideId: string) {
  const ride = await findRideOrThrow(rideId);
  assertRideAccess(ride, user);
  return ride;
}

export async function getRideHistory(user: AuthUser, rideId: string) {
  const ride = await findRideOrThrow(rideId);
  assertRideAccess(ride, user);

  return prisma.rideStatusHistory.findMany({
    where: { rideId },
    orderBy: { createdAt: "asc" },
  });
}

export async function acceptRide(driverUserId: string, rideId: string) {
  const driver = await prisma.driver.findUnique({ where: { userId: driverUserId } });
  if (!driver) {
    throw new AppError("Driver profile not found", 404, "DRIVER_PROFILE_NOT_FOUND");
  }
  if (!driver.isVerified) {
    throw new AppError("Driver is not verified", 403, "DRIVER_NOT_VERIFIED");
  }
  if (!driver.isOnline) {
    throw new AppError("Driver must be online to accept rides", 400, "DRIVER_OFFLINE");
  }

  const activeRide = await prisma.ride.findFirst({
    where: { driverId: driver.id, status: { in: DRIVER_ACTIVE_RIDE_STATUSES } },
  });
  if (activeRide) {
    throw new AppError("Driver already has an active ride", 409, "DRIVER_HAS_ACTIVE_RIDE");
  }

  const ride = await findRideOrThrow(rideId);
  assertValidTransition(ride.status, RIDE_STATUS.ACCEPTED);

  return prisma.$transaction(async (tx) => {
    // Conditional update prevents two drivers from accepting the same ride concurrently.
    const result = await tx.ride.updateMany({
      where: { id: rideId, status: RIDE_STATUS.REQUESTED, driverId: null },
      data: { driverId: driver.id, status: RIDE_STATUS.ACCEPTED, acceptedAt: new Date() },
    });

    if (result.count === 0) {
      throw new AppError("Ride is no longer available", 409, "RIDE_ALREADY_ACCEPTED");
    }

    await tx.rideStatusHistory.create({
      data: { rideId, status: RIDE_STATUS.ACCEPTED, changedBy: driverUserId },
    });

    return tx.ride.findUniqueOrThrow({ where: { id: rideId } });
  });
}

async function driverOwnsRide(driverUserId: string, ride: { driver: { userId: string } | null }) {
  if (ride.driver?.userId !== driverUserId) {
    throw new AppError("You do not own this ride", 403, "FORBIDDEN");
  }
}

async function transitionByDriver(
  driverUserId: string,
  rideId: string,
  nextStatus: RideStatusType
) {
  const ride = await findRideOrThrow(rideId);
  await driverOwnsRide(driverUserId, ride);
  assertValidTransition(ride.status, nextStatus);

  return prisma.$transaction(async (tx) => {
    const updated = await tx.ride.update({
      where: { id: rideId },
      data: { status: nextStatus },
    });

    await tx.rideStatusHistory.create({
      data: { rideId, status: nextStatus, changedBy: driverUserId },
    });

    return updated;
  });
}

export function markArriving(driverUserId: string, rideId: string) {
  return transitionByDriver(driverUserId, rideId, RIDE_STATUS.DRIVER_ARRIVING);
}

export function markArrived(driverUserId: string, rideId: string) {
  return transitionByDriver(driverUserId, rideId, RIDE_STATUS.DRIVER_ARRIVED);
}

export async function startRide(driverUserId: string, rideId: string) {
  const ride = await findRideOrThrow(rideId);
  await driverOwnsRide(driverUserId, ride);
  assertValidTransition(ride.status, RIDE_STATUS.IN_PROGRESS);

  return prisma.$transaction(async (tx) => {
    const updated = await tx.ride.update({
      where: { id: rideId },
      data: { status: RIDE_STATUS.IN_PROGRESS, startedAt: new Date() },
    });

    await tx.rideStatusHistory.create({
      data: { rideId, status: RIDE_STATUS.IN_PROGRESS, changedBy: driverUserId },
    });

    return updated;
  });
}

export async function completeRide(driverUserId: string, rideId: string) {
  const ride = await findRideOrThrow(rideId);
  await driverOwnsRide(driverUserId, ride);
  assertValidTransition(ride.status, RIDE_STATUS.COMPLETED);

  // Notifications are pushed over SSE only after the transaction commits below — pushing
  // from inside the transaction callback would notify the client even if it later rolled back.
  const pendingNotifications: { userId: string; notification: unknown }[] = [];

  const updated = await prisma.$transaction(async (tx) => {
    const updated = await tx.ride.update({
      where: { id: rideId },
      data: {
        status: RIDE_STATUS.COMPLETED,
        finalFare: ride.estimatedFare,
        completedAt: new Date(),
      },
    });

    await tx.rideStatusHistory.create({
      data: { rideId, status: RIDE_STATUS.COMPLETED, changedBy: driverUserId },
    });

    await tx.payment.create({
      data: {
        rideId,
        riderId: ride.riderId,
        amount: ride.estimatedFare,
        status: "PENDING",
      },
    });

    const riderNotification = await createNotification(tx, {
      userId: ride.riderId,
      title: "Ride completed",
      message: "Your ride has been completed. Please proceed to payment.",
      type: "RIDE",
    });
    pendingNotifications.push({ userId: ride.riderId, notification: riderNotification });

    if (ride.driver) {
      const driverNotification = await createNotification(tx, {
        userId: ride.driver.userId,
        title: "Ride completed",
        message: "You have completed the ride.",
        type: "RIDE",
      });
      pendingNotifications.push({ userId: ride.driver.userId, notification: driverNotification });
    }

    return updated;
  });

  for (const { userId, notification } of pendingNotifications) {
    sendEventToUser(userId, "notification", notification);
  }

  return updated;
}

export async function cancelRide(user: AuthUser, rideId: string) {
  const ride = await findRideOrThrow(rideId);
  assertRideAccess(ride, user);
  assertValidTransition(ride.status, RIDE_STATUS.CANCELLED);

  if (!ACTIVE_RIDE_STATUSES.includes(ride.status)) {
    throw new AppError("Ride is not in a cancellable state", 400, "INVALID_RIDE_STATUS");
  }

  return prisma.$transaction(async (tx) => {
    const updated = await tx.ride.update({
      where: { id: rideId },
      data: { status: RIDE_STATUS.CANCELLED, cancelledAt: new Date() },
    });

    await tx.rideStatusHistory.create({
      data: { rideId, status: RIDE_STATUS.CANCELLED, changedBy: user.userId },
    });

    return updated;
  });
}
