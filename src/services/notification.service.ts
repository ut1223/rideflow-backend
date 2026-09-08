import { Prisma, PrismaClient } from "@prisma/client";
import { prisma } from "../config/database";
import { AppError } from "../utils/app-error";
import { buildPaginationMeta, ParsedPagination } from "../utils/pagination";

type DbClient = PrismaClient | Prisma.TransactionClient;

export async function createNotification(
  client: DbClient,
  data: { userId: string; title: string; message: string; type: string }
) {
  return client.notification.create({
    data: {
      userId: data.userId,
      title: data.title,
      message: data.message,
      type: data.type as never,
    },
  });
}

export async function listNotifications(userId: string, pagination: ParsedPagination) {
  const where = { userId };

  const [notifications, total] = await prisma.$transaction([
    prisma.notification.findMany({
      where,
      skip: pagination.skip,
      take: pagination.take,
      orderBy: { createdAt: "desc" },
    }),
    prisma.notification.count({ where }),
  ]);

  return {
    notifications,
    meta: buildPaginationMeta(pagination.page, pagination.limit, total),
  };
}

export async function markAsRead(userId: string, notificationId: string) {
  const notification = await prisma.notification.findUnique({ where: { id: notificationId } });
  if (!notification) {
    throw new AppError("Notification not found", 404, "NOTIFICATION_NOT_FOUND");
  }
  if (notification.userId !== userId) {
    throw new AppError("You do not have access to this notification", 403, "FORBIDDEN");
  }

  return prisma.notification.update({
    where: { id: notificationId },
    data: { isRead: true },
  });
}

export async function markAllAsRead(userId: string) {
  await prisma.notification.updateMany({
    where: { userId, isRead: false },
    data: { isRead: true },
  });
}
