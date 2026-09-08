import { Router } from "express";
import {
  createTicketHandler,
  listTicketsHandler,
  getTicketHandler,
  updateTicketHandler,
} from "../controllers/support.controller";
import { authenticate } from "../middleware/auth.middleware";
import { authorize } from "../middleware/role.middleware";
import { validate } from "../middleware/validate.middleware";
import { createTicketSchema, updateTicketSchema } from "../validators/support.validator";
import { ROLES } from "../constants/roles";

const router = Router();

router.use(authenticate);

router.post("/tickets", validate(createTicketSchema), createTicketHandler);
router.get("/tickets", listTicketsHandler);
router.get("/tickets/:id", getTicketHandler);
router.patch(
  "/tickets/:id",
  authorize(ROLES.ADMIN),
  validate(updateTicketSchema),
  updateTicketHandler
);

export default router;
