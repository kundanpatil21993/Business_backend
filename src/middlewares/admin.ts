import type { RequestHandler } from "express";
import { AppError } from "../utils/app-error.js";

export const requireAdmin: RequestHandler = (req, res, next) => {
  if (res.locals.authUser?.role !== "ADMIN") {
    next(new AppError("Forbidden", 403));
    return;
  }
  next();
};
