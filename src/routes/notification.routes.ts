import { Router } from "express";
import {
  listHandler,
  markReadHandler,
  markAllReadHandler,
  streamHandler,
} from "../controllers/notification.controller";
import { authenticate, authenticateStream } from "../middleware/auth.middleware";

const router = Router();

// Registered before the blanket `authenticate` below — EventSource can't set an Authorization
// header, so this route authenticates via ?token= instead (see authenticateStream).
router.get("/stream", authenticateStream, streamHandler);

router.use(authenticate);

router.get("/", listHandler);
router.patch("/read-all", markAllReadHandler);
router.patch("/:id/read", markReadHandler);

export default router;
