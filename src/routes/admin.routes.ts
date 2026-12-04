import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import { z } from "zod";
import { env } from "../config/env.js";
import {
  adminBusinessCustomers,
  adminOverview,
  adminUsers,
  updateAdminUserRole,
} from "../controllers/admin.controller.js";
import { requireAdmin } from "../middlewares/admin.js";
import { requireAuth } from "../middlewares/auth.js";
import { validateBody } from "../middlewares/validate.js";

const router = Router();

router.use(requireAuth, requireAdmin);
const roleUpdateSchema = z.object({
  email: z.string().trim().email().max(254).toLowerCase(),
  role: z.enum(["ADMIN", "CLIENT"]),
}).strict();
const adminMutationRateLimit = rateLimit({
  windowMs: env.LOGIN_RATE_LIMIT_WINDOW_MS,
  limit: env.LOGIN_RATE_LIMIT_MAX,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Too many admin changes. Please try again later." },
});

router.get("/admin/overview", adminOverview);
router.get("/admin/business-customers", adminBusinessCustomers);
router.get("/admin/users", adminUsers);
router.patch("/admin/users/role", adminMutationRateLimit, validateBody(roleUpdateSchema), updateAdminUserRole);

export default router;
