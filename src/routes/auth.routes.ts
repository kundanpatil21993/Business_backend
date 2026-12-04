import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import { z } from "zod";
import { env } from "../config/env.js";
import { currentUser, logout, otpLogin, passwordLogin, sendOtp } from "../controllers/auth.controller.js";
import { requireAuth } from "../middlewares/auth.js";
import { validateBody } from "../middlewares/validate.js";

const router = Router();

router.use((_req, res, next) => {
  res.setHeader("Cache-Control", "no-store");
  next();
});

const emailSchema = z.string().trim().email().max(254).toLowerCase();
const passwordSchema = z
  .string()
  .min(1)
  .max(128)
  .refine((password) => Buffer.byteLength(password, "utf8") <= 72);
const passwordLoginSchema = z.object({
  email: emailSchema,
  password: passwordSchema,
}).strict();
const sendOtpSchema = z.object({
  email: emailSchema,
  purpose: z.literal("AUTHENTICATION"),
}).strict();
const otpLoginSchema = z.object({
  email: emailSchema,
  otp: z.string().regex(/^\d{6}$/),
}).strict();

const loginRateLimit = rateLimit({
  windowMs: env.LOGIN_RATE_LIMIT_WINDOW_MS,
  limit: env.LOGIN_RATE_LIMIT_MAX,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Too many sign-in attempts. Please try again later." },
});

const otpRateLimit = rateLimit({
  windowMs: env.OTP_RATE_LIMIT_WINDOW_MS,
  limit: env.OTP_RATE_LIMIT_MAX,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Too many code requests. Please try again later." },
});

router.post("/auth/business/login", loginRateLimit, validateBody(passwordLoginSchema), passwordLogin);
router.post("/auth/send-otp", otpRateLimit, validateBody(sendOtpSchema), sendOtp);
router.post("/auth/business/verify-otp", loginRateLimit, validateBody(otpLoginSchema), otpLogin);
router.get("/auth/me", requireAuth, currentUser);
router.post("/auth/logout", logout);

export default router;
