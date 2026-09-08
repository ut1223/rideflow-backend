import { Request, Response } from "express";
import { asyncHandler } from "../utils/async-handler";
import { sendPaginated, sendSuccess } from "../utils/response";
import * as notificationService from "../services/notification.service";
import { parsePagination } from "../utils/pagination";
import { addConnection, removeConnection } from "../utils/sse";

export const streamHandler = asyncHandler(async (req: Request, res: Response) => {
  const userId = req.user!.userId;

  res.writeHead(200, {
    "Content-Type": "text/event-stream",
    "Cache-Control": "no-cache, no-transform",
    Connection: "keep-alive",
    "X-Accel-Buffering": "no",
  });
  res.flushHeaders();

  addConnection(userId, res);
  res.write("event: connected\ndata: {}\n\n");

  // Keeps intermediate proxies/load balancers from timing out an idle connection. SSE comment
  // lines (starting with `:`) are ignored by EventSource, so this never reaches app code.
  const heartbeat = setInterval(() => {
    res.write(": heartbeat\n\n");
  }, 25000);

  req.on("close", () => {
    clearInterval(heartbeat);
    removeConnection(userId, res);
  });
});

export const listHandler = asyncHandler(async (req: Request, res: Response) => {
  const pagination = parsePagination(req.query);
  const { notifications, meta } = await notificationService.listNotifications(
    req.user!.userId,
    pagination
  );
  sendPaginated(res, "Notifications fetched successfully", notifications, meta, 200);
});

export const markReadHandler = asyncHandler(async (req: Request, res: Response) => {
  const notification = await notificationService.markAsRead(req.user!.userId, req.params.id);
  sendSuccess(res, "Notification marked as read", notification, 200);
});

export const markAllReadHandler = asyncHandler(async (req: Request, res: Response) => {
  await notificationService.markAllAsRead(req.user!.userId);
  sendSuccess(res, "All notifications marked as read", null, 200);
});
