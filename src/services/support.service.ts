import { prisma } from "../config/database";
import { AppError } from "../utils/app-error";
import { ROLES } from "../constants/roles";
import { buildPaginationMeta, ParsedPagination } from "../utils/pagination";

interface AuthUser {
  userId: string;
  role: string;
}

export async function createTicket(
  userId: string,
  data: { rideId?: string; subject: string; description: string; priority?: string }
) {
  if (data.rideId) {
    const ride = await prisma.ride.findUnique({ where: { id: data.rideId } });
    if (!ride) {
      throw new AppError("Ride not found", 404, "RIDE_NOT_FOUND");
    }
    if (ride.riderId !== userId) {
      throw new AppError("You do not own this ride", 403, "FORBIDDEN");
    }
  }

  return prisma.supportTicket.create({
    data: {
      userId,
      rideId: data.rideId,
      subject: data.subject,
      description: data.description,
      priority: (data.priority as never) ?? "MEDIUM",
    },
  });
}

export async function listTickets(
  user: AuthUser,
  filters: { status?: string; priority?: string },
  pagination: ParsedPagination
) {
  const where = {
    ...(user.role === ROLES.ADMIN ? {} : { userId: user.userId }),
    ...(filters.status ? { status: filters.status as never } : {}),
    ...(filters.priority ? { priority: filters.priority as never } : {}),
  };

  const [tickets, total] = await prisma.$transaction([
    prisma.supportTicket.findMany({
      where,
      skip: pagination.skip,
      take: pagination.take,
      orderBy: { createdAt: "desc" },
    }),
    prisma.supportTicket.count({ where }),
  ]);

  return { tickets, meta: buildPaginationMeta(pagination.page, pagination.limit, total) };
}

export async function getTicket(user: AuthUser, ticketId: string) {
  const ticket = await prisma.supportTicket.findUnique({ where: { id: ticketId } });
  if (!ticket) {
    throw new AppError("Support ticket not found", 404, "TICKET_NOT_FOUND");
  }
  if (user.role !== ROLES.ADMIN && ticket.userId !== user.userId) {
    throw new AppError("You do not have access to this ticket", 403, "FORBIDDEN");
  }
  return ticket;
}

export async function updateTicket(
  ticketId: string,
  data: { status?: string; priority?: string }
) {
  const ticket = await prisma.supportTicket.findUnique({ where: { id: ticketId } });
  if (!ticket) {
    throw new AppError("Support ticket not found", 404, "TICKET_NOT_FOUND");
  }

  return prisma.supportTicket.update({
    where: { id: ticketId },
    data: {
      status: data.status as never,
      priority: data.priority as never,
    },
  });
}
