import { Router } from "express";
import {
  dashboardHandler,
  listUsersHandler,
  listRidersHandler,
  listDriversHandler,
  getDriverHandler,
  verifyDriverHandler,
  rejectDriverHandler,
  listRidesHandler,
  listPaymentsHandler,
  listSupportTicketsHandler,
} from "../controllers/admin.controller";
import { authenticate } from "../middleware/auth.middleware";
import { authorize } from "../middleware/role.middleware";
import { ROLES } from "../constants/roles";

const router = Router();

router.use(authenticate, authorize(ROLES.ADMIN));

router.get("/dashboard", dashboardHandler);
router.get("/users", listUsersHandler);
router.get("/riders", listRidersHandler);
router.get("/drivers", listDriversHandler);
router.get("/drivers/:id", getDriverHandler);
router.patch("/drivers/:id/verify", verifyDriverHandler);
router.patch("/drivers/:id/reject", rejectDriverHandler);
router.get("/rides", listRidesHandler);
router.get("/payments", listPaymentsHandler);
router.get("/support/tickets", listSupportTicketsHandler);

export default router;
