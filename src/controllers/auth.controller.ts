import type { RequestHandler } from "express";
import { asyncHandler } from "../utils/async-handler.js";
import { clearAuthCookie, setAuthCookie } from "../utils/auth.js";
import {
  loginWithOtp,
  loginWithPassword,
  loginAsBusinessAdmin,
  registerBusinessAccount,
  sendRegistrationOtp,
  sendAuthenticationOtp,
} from "../services/auth.service.js";

export const passwordLogin: RequestHandler = asyncHandler(async (req, res) => {
  const result = await loginWithPassword(req.body.email, req.body.password);
  setAuthCookie(res, result.token);
  res.setHeader("Cache-Control", "no-store");
  res.status(200).json({ success: true, user: result.user });
});

export const adminLogin: RequestHandler = asyncHandler(async (req, res) => {
  const result = await loginAsBusinessAdmin(req.body.email, req.body.password);
  setAuthCookie(res, result.token);
  res.setHeader("Cache-Control", "no-store");
  res.status(200).json({ success: true, user: result.user });
});

export const sendOtp: RequestHandler = asyncHandler(async (req, res) => {
  const result = req.body.purpose === "EMAIL_VERIFICATION"
    ? await sendRegistrationOtp(req.body.email)
    : await sendAuthenticationOtp(req.body.email);
  res.setHeader("Cache-Control", "no-store");
  res.status(200).json({ success: true, message: result.message });
});

export const register: RequestHandler = asyncHandler(async (req, res) => {
  const result = await registerBusinessAccount(req.body);
  setAuthCookie(res, result.token);
  res.setHeader("Cache-Control", "no-store");
  res.status(201).json({ success: true, user: result.user });
});

export const otpLogin: RequestHandler = asyncHandler(async (req, res) => {
  const result = await loginWithOtp(req.body.email, req.body.otp);
  setAuthCookie(res, result.token);
  res.setHeader("Cache-Control", "no-store");
  res.status(200).json({ success: true, user: result.user });
});

export const currentUser: RequestHandler = (_req, res) => {
  res.setHeader("Cache-Control", "no-store");
  res.status(200).json({ success: true, user: res.locals.authUser });
};

export const logout: RequestHandler = (_req, res) => {
  clearAuthCookie(res);
  res.setHeader("Cache-Control", "no-store");
  res.status(200).json({ success: true });
};
