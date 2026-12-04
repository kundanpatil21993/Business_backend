import type { RequestHandler } from "express";
import { env } from "../config/env.js";
import { BusinessUserModel } from "../models/BusinessUser.js";
import { AppError } from "../utils/app-error.js";
import { asyncHandler } from "../utils/async-handler.js";
import { verifyAuthToken } from "../utils/auth.js";

export const requireAuth: RequestHandler = asyncHandler(async (req, res, next) => {
  const token = req.cookies?.[env.JWT_COOKIE_NAME];
  if (typeof token !== "string" || token.length === 0) {
    throw new AppError("Unauthorized", 401);
  }

  const claims = verifyAuthToken(token);
  const user = await BusinessUserModel.findById(claims.sub)
    .select("name email role isActive tokenVersion")
    .exec();

  if (!user || !user.isActive || user.tokenVersion !== claims.tokenVersion) {
    throw new AppError("Unauthorized", 401);
  }

  res.locals.authUser = {
    id: user._id.toString(),
    name: user.name,
    email: user.email,
    role: user.role,
  };
  next();
});
