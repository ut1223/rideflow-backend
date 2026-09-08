import { Request, Response } from "express";
import { asyncHandler } from "../utils/async-handler";
import { sendPaginated, sendSuccess } from "../utils/response";
import * as supportService from "../services/support.service";
import { parsePagination } from "../utils/pagination";

export const createTicketHandler = asyncHandler(async (req: Request, res: Response) => {
  const ticket = await supportService.createTicket(req.user!.userId, req.body);
  sendSuccess(res, "Support ticket created successfully", ticket, 201);
});

export const listTicketsHandler = asyncHandler(async (req: Request, res: Response) => {
  const pagination = parsePagination(req.query);
  const status = req.query.status as string | undefined;
  const priority = req.query.priority as string | undefined;
  const { tickets, meta } = await supportService.listTickets(
    req.user!,
    { status, priority },
    pagination
  );
  sendPaginated(res, "Support tickets fetched successfully", tickets, meta, 200);
});

export const getTicketHandler = asyncHandler(async (req: Request, res: Response) => {
  const ticket = await supportService.getTicket(req.user!, req.params.id);
  sendSuccess(res, "Support ticket fetched successfully", ticket, 200);
});

export const updateTicketHandler = asyncHandler(async (req: Request, res: Response) => {
  const ticket = await supportService.updateTicket(req.params.id, req.body);
  sendSuccess(res, "Support ticket updated successfully", ticket, 200);
});
