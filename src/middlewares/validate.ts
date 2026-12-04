import type { RequestHandler } from "express";
import type { ZodType } from "zod";
import { AppError } from "../utils/app-error.js";

export function validateBody<T>(schema: ZodType<T>): RequestHandler {
  return (req, _res, next) => {
    const result = schema.safeParse(req.body);
    if (!result.success) {
      const fields = Array.from(new Set(
        result.error.issues
          .map(({ path }) => path[0])
          .filter((field): field is string =>
            typeof field === "string" && /^[A-Za-z][A-Za-z0-9_]{0,31}$/.test(field),
          ),
      )).slice(0, 4);
      const message = fields.length > 0
        ? `Invalid request fields: ${fields.join(", ")}`
        : "Invalid request body";
      return next(new AppError(message, 400));
    }

    req.body = result.data;
    next();
  };
}
