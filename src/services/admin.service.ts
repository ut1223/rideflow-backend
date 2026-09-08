import { Prisma } from "@prisma/client";
import { prisma } from "../config/database";
import { AppError } from "../utils/app-error";
import { buildPaginationMeta, ParsedPagination } from "../utils/pagination";
import { RIDE_STATUS, ACTIVE_RIDE_STATUSES } from "../constants/ride-status";
import { ROLES } from "../constants/roles";

export async function getDashboard() {
  const [
    totalUsers,
    totalRiders,
    totalDrivers,
    verifiedDrivers,
    activeDrivers,
    totalRides,
    completedRides,
    cancelledRides,
    activeRides,
    revenueAggregate,
  ] = await prisma.$transaction([
    prisma.user.count(),
    prisma.user.count({ where: { role: ROLES.RIDER } }),
    prisma.user.count({ where: { role: ROLES.DRIVER } }),
    prisma.driver.count({ where: { isVerified: true } }),
    prisma.driver.count({ where: { isOnline: true } }),
    prisma.ride.count(),
    prisma.ride.count({ where: { status: RIDE_STATUS.COMPLETED } }),
    prisma.ride.count({ where: { status: RIDE_STATUS.CANCELLED } }),
    prisma.ride.count({ where: { status: { in: ACTIVE_RIDE_STATUSES } } }),
    prisma.payment.aggregate({ where: { status: "SUCCESS" }, _sum: { amount: true } }),
  ]);

  return {
    totalUsers,
    totalRiders,
    totalDrivers,
    verifiedDrivers,
    activeDrivers,
    totalRides,
    completedRides,
    cancelledRides,
    activeRides,
    totalRevenue: revenueAggregate._sum.amount ?? 0,
  };
}

interface ListParams {
  pagination: ParsedPagination;
  sort: { sortBy: string; sortOrder: "asc" | "desc" };
  search?: string;
}

export async function listUsers(
  params: ListParams & { role?: string; status?: string }
) {
  const where: Prisma.UserWhereInput = {
    ...(params.role ? { role: params.role as never } : {}),
    ...(params.status ? { status: params.status as never } : {}),
    ...(params.search
      ? {
          OR: [
            { name: { contains: params.search, mode: "insensitive" } },
            { email: { contains: params.search, mode: "insensitive" } },
            { phone: { contains: params.search, mode: "insensitive" } },
          ],
        }
      : {}),
  };

  const [users, total] = await prisma.$transaction([
    prisma.user.findMany({
      where,
      skip: params.pagination.skip,
      take: params.pagination.take,
      orderBy: { [params.sort.sortBy]: params.sort.sortOrder },
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        role: true,
        status: true,
        createdAt: true,
        updatedAt: true,
      },
    }),
    prisma.user.count({ where }),
  ]);

  return {
    users,
    meta: buildPaginationMeta(params.pagination.page, params.pagination.limit, total),
  };
}

export async function listDrivers(
  params: ListParams & { verified?: boolean; online?: boolean }
) {
  const where: Prisma.DriverWhereInput = {
    ...(params.verified !== undefined ? { isVerified: params.verified } : {}),
    ...(params.online !== undefined ? { isOnline: params.online } : {}),
    ...(params.search
      ? {
          OR: [
            { licenseNumber: { contains: params.search, mode: "insensitive" } },
            { user: { name: { contains: params.search, mode: "insensitive" } } },
            { user: { email: { contains: params.search, mode: "insensitive" } } },
            { user: { phone: { contains: params.search, mode: "insensitive" } } },
          ],
        }
      : {}),
  };

  const [drivers, total] = await prisma.$transaction([
    prisma.driver.findMany({
      where,
      skip: params.pagination.skip,
      take: params.pagination.take,
      orderBy: { [params.sort.sortBy]: params.sort.sortOrder },
      include: {
        user: {
          select: { id: true, name: true, email: true, phone: true, status: true },
        },
        vehicles: true,
      },
    }),
    prisma.driver.count({ where }),
  ]);

  return {
    drivers,
    meta: buildPaginationMeta(params.pagination.page, params.pagination.limit, total),
  };
}

export async function getDriverById(driverId: string) {
  const driver = await prisma.driver.findUnique({
    where: { id: driverId },
    include: {
      user: { select: { id: true, name: true, email: true, phone: true, status: true } },
      vehicles: true,
      documents: true,
    },
  });

  if (!driver) {
    throw new AppError("Driver not found", 404, "DRIVER_NOT_FOUND");
  }

  return driver;
}

export async function verifyDriver(driverId: string) {
  await getDriverById(driverId);
  return prisma.driver.update({ where: { id: driverId }, data: { isVerified: true } });
}

export async function rejectDriver(driverId: string) {
  await getDriverById(driverId);
  return prisma.driver.update({ where: { id: driverId }, data: { isVerified: false } });
}

export async function listRides(
  params: ListParams & { status?: string }
) {
  const where: Prisma.RideWhereInput = {
    ...(params.status ? { status: params.status as never } : {}),
    ...(params.search
      ? {
          OR: [
            { pickupAddress: { contains: params.search, mode: "insensitive" } },
            { destinationAddress: { contains: params.search, mode: "insensitive" } },
          ],
        }
      : {}),
  };

  const [rides, total] = await prisma.$transaction([
    prisma.ride.findMany({
      where,
      skip: params.pagination.skip,
      take: params.pagination.take,
      orderBy: { [params.sort.sortBy]: params.sort.sortOrder },
    }),
    prisma.ride.count({ where }),
  ]);

  return { rides, meta: buildPaginationMeta(params.pagination.page, params.pagination.limit, total) };
}

export async function listPayments(params: ListParams & { status?: string }) {
  const where: Prisma.PaymentWhereInput = {
    ...(params.status ? { status: params.status as never } : {}),
  };

  const [payments, total] = await prisma.$transaction([
    prisma.payment.findMany({
      where,
      skip: params.pagination.skip,
      take: params.pagination.take,
      orderBy: { [params.sort.sortBy]: params.sort.sortOrder },
    }),
    prisma.payment.count({ where }),
  ]);

  return {
    payments,
    meta: buildPaginationMeta(params.pagination.page, params.pagination.limit, total),
  };
}

export async function listSupportTickets(params: ListParams & { status?: string }) {
  const where: Prisma.SupportTicketWhereInput = {
    ...(params.status ? { status: params.status as never } : {}),
  };

  const [tickets, total] = await prisma.$transaction([
    prisma.supportTicket.findMany({
      where,
      skip: params.pagination.skip,
      take: params.pagination.take,
      orderBy: { [params.sort.sortBy]: params.sort.sortOrder },
    }),
    prisma.supportTicket.count({ where }),
  ]);

  return {
    tickets,
    meta: buildPaginationMeta(params.pagination.page, params.pagination.limit, total),
  };
}
