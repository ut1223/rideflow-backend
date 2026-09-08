import { Router } from "express";
import {
  createVehicleHandler,
  listVehiclesHandler,
  getVehicleHandler,
  updateVehicleHandler,
  deleteVehicleHandler,
} from "../controllers/vehicle.controller";
import { authenticate } from "../middleware/auth.middleware";
import { authorize } from "../middleware/role.middleware";
import { validate } from "../middleware/validate.middleware";
import { createVehicleSchema, updateVehicleSchema } from "../validators/vehicle.validator";
import { ROLES } from "../constants/roles";

const router = Router();

router.use(authenticate, authorize(ROLES.DRIVER));

router.post("/", validate(createVehicleSchema), createVehicleHandler);
router.get("/", listVehiclesHandler);
router.get("/:id", getVehicleHandler);
router.patch("/:id", validate(updateVehicleSchema), updateVehicleHandler);
router.delete("/:id", deleteVehicleHandler);

export default router;
