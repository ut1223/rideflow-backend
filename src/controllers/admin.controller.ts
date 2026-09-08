import { Request, Response } from "express";
import { asyncHandler } from "../utils/async-handler";
import { sendPaginated, sendSuccess } from "../utils/response";
import * as adminService from "../services/admin.service";
import { parsePagination, parseSort } from "../utils/pagination";
import { ROLES } from "../constants/roles";

const USER_SORTABLE = ["createdAt", "name", "email"];
const DRIVER_SORTABLE = ["createdAt", "isVerified", "isOnline"];
const RIDE_SORTABLE = ["createdAt", "status", "estimatedFare"];
const PAYMENT_SORTABLE = ["createdAt", "amount", "status"];
const TICKET_SORTABLE = ["createdAt", "priority", "status"];

export const dashboardHandler = asyncHandler(async (_req: Request, res: Response) => {
  const dashboard = await adminService.getDashboard();
  sendSuccess(res, "Dashboard fetched successfully", dashboard, 200);
});

export const listUsersHandler = asyncHandler(async (req: Request, res: Response) => {
  const pagination = parsePagination(req.query);
  const sort = parseSort(req.query, USER_SORTABLE, "createdAt");
  const { users, meta } = await adminService.listUsers({
    pagination,
    sort,
    search: req.query.search as string | undefined,
    role: req.query.role as string | undefined,
    status: req.query.status as string | undefined,
  });
  sendPaginated(res, "Users fetched successfully", users, meta, 200);
});

export const listRidersHandler = asyncHandler(async (req: Request, res: Response) => {
  const pagination = parsePagination(req.query);
  const sort = parseSort(req.query, USER_SORTABLE, "createdAt");
  const { users, meta } = await adminService.listUsers({
    pagination,
    sort,
    search: req.query.search as string | undefined,
    role: ROLES.RIDER,
    status: req.query.status as string | undefined,
  });
  sendPaginated(res, "Riders fetched successfully", users, meta, 200);
});

export const listDriversHandler = asyncHandler(async (req: Request, res: Response) => {
  const pagination = parsePagination(req.query);
  const sort = parseSort(req.query, DRIVER_SORTABLE, "createdAt");
  const verifiedParam = req.query.verified;
  const onlineParam = req.query.online;

  const { drivers, meta } = await adminService.listDrivers({
    pagination,
    sort,
    search: req.query.search as string | undefined,
    verified: verifiedParam === undefined ? undefined : verifiedParam === "true",
    online: onlineParam === undefined ? undefined : onlineParam === "true",
  });
  sendPaginated(res, "Drivers fetched successfully", drivers, meta, 200);
});

export const getDriverHandler = asyncHandler(async (req: Request, res: Response) => {
  const driver = await adminService.getDriverById(req.params.id);
  sendSuccess(res, "Driver fetched successfully", driver, 200);
});

export const verifyDriverHandler = asyncHandler(async (req: Request, res: Response) => {
  const driver = await adminService.verifyDriver(req.params.id);
  sendSuccess(res, "Driver verified successfully", driver, 200);
});

export const rejectDriverHandler = asyncHandler(async (req: Request, res: Response) => {
  const driver = await adminService.rejectDriver(req.params.id);
  sendSuccess(res, "Driver rejected successfully", driver, 200);
});

export const listRidesHandler = asyncHandler(async (req: Request, res: Response) => {
  const pagination = parsePagination(req.query);
  const sort = parseSort(req.query, RIDE_SORTABLE, "createdAt");
  const { rides, meta } = await adminService.listRides({
    pagination,
    sort,
    search: req.query.search as string | undefined,
    status: req.query.status as string | undefined,
  });
  sendPaginated(res, "Rides fetched successfully", rides, meta, 200);
});

export const listPaymentsHandler = asyncHandler(async (req: Request, res: Response) => {
  const pagination = parsePagination(req.query);
  const sort = parseSort(req.query, PAYMENT_SORTABLE, "createdAt");
  const { payments, meta } = await adminService.listPayments({
    pagination,
    sort,
    status: req.query.status as string | undefined,
  });
  sendPaginated(res, "Payments fetched successfully", payments, meta, 200);
});

export const listSupportTicketsHandler = asyncHandler(async (req: Request, res: Response) => {
  const pagination = parsePagination(req.query);
  const sort = parseSort(req.query, TICKET_SORTABLE, "createdAt");
  const { tickets, meta } = await adminService.listSupportTickets({
    pagination,
    sort,
    status: req.query.status as string | undefined,
  });
  sendPaginated(res, "Support tickets fetched successfully", tickets, meta, 200);
});
