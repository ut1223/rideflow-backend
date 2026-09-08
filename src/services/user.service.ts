import { prisma } from "../config/database";
import { AppError } from "../utils/app-error";
import { buildPaginationMeta, ParsedPagination } from "../utils/pagination";

const PUBLIC_USER_SELECT = {
  id: true,
  name: true,
  email: true,
  phone: true,
  role: true,
  status: true,
  createdAt: true,
  updatedAt: true,
};

export async function getProfile(userId: string) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: PUBLIC_USER_SELECT,
  });

  if (!user) {
    throw new AppError("User not found", 404, "USER_NOT_FOUND");
  }

  return user;
}

export async function updateProfile(
  userId: string,
  data: { name?: string; phone?: string }
) {
  if (data.phone) {
    const existingPhone = await prisma.user.findFirst({
      where: { phone: data.phone, NOT: { id: userId } },
    });
    if (existingPhone) {
      throw new AppError("Phone number is already in use", 409, "PHONE_TAKEN");
    }
  }

  const user = await prisma.user.update({
    where: { id: userId },
    data,
    select: PUBLIC_USER_SELECT,
  });

  return user;
}

export async function getMyRides(userId: string, pagination: ParsedPagination) {
  const where = { riderId: userId };

  const [rides, total] = await prisma.$transaction([
    prisma.ride.findMany({
      where,
      skip: pagination.skip,
      take: pagination.take,
      orderBy: { createdAt: "desc" },
      include: {
        driver: { include: { user: { select: PUBLIC_USER_SELECT } } },
      },
    }),
    prisma.ride.count({ where }),
  ]);

  return {
    rides,
    meta: buildPaginationMeta(pagination.page, pagination.limit, total),
  };
}
