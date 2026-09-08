import { prisma } from "../config/database";
import { AppError } from "../utils/app-error";
import { buildPaginationMeta, ParsedPagination } from "../utils/pagination";
import { RIDE_STATUS } from "../constants/ride-status";

const DRIVER_ACTIVE_RIDE_STATUSES = [
  RIDE_STATUS.ACCEPTED,
  RIDE_STATUS.DRIVER_ARRIVING,
  RIDE_STATUS.DRIVER_ARRIVED,
  RIDE_STATUS.IN_PROGRESS,
];

export async function createDriverProfile(userId: string, licenseNumber: string) {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) {
    throw new AppError("User not found", 404, "USER_NOT_FOUND");
  }
  if (user.role !== "DRIVER") {
    throw new AppError("Only users with the DRIVER role can create a driver profile", 403, "FORBIDDEN");
  }

  const existingProfile = await prisma.driver.findUnique({ where: { userId } });
  if (existingProfile) {
    throw new AppError("Driver profile already exists", 409, "DRIVER_PROFILE_EXISTS");
  }

  const existingLicense = await prisma.driver.findUnique({ where: { licenseNumber } });
  if (existingLicense) {
    throw new AppError("License number is already registered", 409, "LICENSE_TAKEN");
  }

  return prisma.driver.create({
    data: { userId, licenseNumber },
  });
}

export async function getDriverByUserId(userId: string) {
  const driver = await prisma.driver.findUnique({
    where: { userId },
    include: { vehicles: true, documents: true },
  });

  if (!driver) {
    throw new AppError("Driver profile not found", 404, "DRIVER_PROFILE_NOT_FOUND");
  }

  return driver;
}

export async function updateDriverProfile(
  userId: string,
  data: { currentLatitude?: number; currentLongitude?: number }
) {
  const driver = await prisma.driver.findUnique({ where: { userId } });
  if (!driver) {
    throw new AppError("Driver profile not found", 404, "DRIVER_PROFILE_NOT_FOUND");
  }

  return prisma.driver.update({ where: { userId }, data });
}

export async function setDriverStatus(userId: string, isOnline: boolean) {
  const driver = await prisma.driver.findUnique({ where: { userId } });
  if (!driver) {
    throw new AppError("Driver profile not found", 404, "DRIVER_PROFILE_NOT_FOUND");
  }

  if (isOnline && !driver.isVerified) {
    throw new AppError("Driver must be verified before going online", 403, "DRIVER_NOT_VERIFIED");
  }

  if (!isOnline) {
    const activeRide = await prisma.ride.findFirst({
      where: {
        driverId: driver.id,
        status: { in: DRIVER_ACTIVE_RIDE_STATUSES },
      },
    });
    if (activeRide) {
      throw new AppError(
        "Cannot go offline while handling an active ride",
        400,
        "ACTIVE_RIDE_IN_PROGRESS"
      );
    }
  }

  return prisma.driver.update({ where: { userId }, data: { isOnline } });
}

export async function addDriverDocument(
  userId: string,
  data: { documentType: string; documentUrl: string }
) {
  const driver = await prisma.driver.findUnique({ where: { userId } });
  if (!driver) {
    throw new AppError("Driver profile not found", 404, "DRIVER_PROFILE_NOT_FOUND");
  }

  return prisma.driverDocument.create({
    data: {
      driverId: driver.id,
      documentType: data.documentType as never,
      documentUrl: data.documentUrl,
    },
  });
}

export async function getDriverDocuments(userId: string) {
  const driver = await prisma.driver.findUnique({ where: { userId } });
  if (!driver) {
    throw new AppError("Driver profile not found", 404, "DRIVER_PROFILE_NOT_FOUND");
  }

  return prisma.driverDocument.findMany({ where: { driverId: driver.id } });
}

export async function getDriverRides(userId: string, pagination: ParsedPagination) {
  const driver = await prisma.driver.findUnique({ where: { userId } });
  if (!driver) {
    throw new AppError("Driver profile not found", 404, "DRIVER_PROFILE_NOT_FOUND");
  }

  const where = { driverId: driver.id };

  const [rides, total] = await prisma.$transaction([
    prisma.ride.findMany({
      where,
      skip: pagination.skip,
      take: pagination.take,
      orderBy: { createdAt: "desc" },
    }),
    prisma.ride.count({ where }),
  ]);

  return { rides, meta: buildPaginationMeta(pagination.page, pagination.limit, total) };
}

export async function getDriverEarnings(userId: string) {
  const driver = await prisma.driver.findUnique({ where: { userId } });
  if (!driver) {
    throw new AppError("Driver profile not found", 404, "DRIVER_PROFILE_NOT_FOUND");
  }

  const completedRides = await prisma.ride.findMany({
    where: { driverId: driver.id, status: RIDE_STATUS.COMPLETED },
    select: { finalFare: true, completedAt: true },
  });

  const totalEarnings = completedRides.reduce(
    (sum, ride) => sum + (ride.finalFare ?? 0),
    0
  );

  return {
    totalCompletedRides: completedRides.length,
    totalEarnings,
  };
}
