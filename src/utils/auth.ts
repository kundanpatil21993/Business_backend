import type { CookieOptions, Response } from "express";
import jwt, { type JwtPayload } from "jsonwebtoken";
import { z } from "zod";
import { env } from "../config/env.js";
import { AppError } from "./app-error.js";

const TOKEN_ISSUER = "gopaper-business-api";
const TOKEN_AUDIENCE = "gopaper-business";

const tokenPayloadSchema = z.object({
  sub: z.string().min(1),
  tokenVersion: z.number().int().nonnegative(),
});

const authCookieOptions: CookieOptions = {
  httpOnly: true,
  secure: env.NODE_ENV === "production",
  sameSite: "lax",
  path: "/",
};

function durationToMilliseconds(value: string) {
  const match = value.trim().match(/^(\d+)\s*(s|m|h|d|w|y)$/i);
  if (!match) throw new Error("Invalid JWT_EXPIRES_IN configuration");

  const amount = Number(match[1]);
  const unit = match[2].toLowerCase();
  const millisecondsByUnit: Record<string, number> = {
    s: 1_000,
    m: 60_000,
    h: 3_600_000,
    d: 86_400_000,
    w: 604_800_000,
    y: 31_536_000_000,
  };

  return amount * millisecondsByUnit[unit];
}

export function issueAuthToken(userId: string, tokenVersion: number) {
  return jwt.sign({ tokenVersion }, env.JWT_SECRET, {
    algorithm: "HS256",
    subject: userId,
    issuer: TOKEN_ISSUER,
    audience: TOKEN_AUDIENCE,
    expiresIn: env.JWT_EXPIRES_IN as jwt.SignOptions["expiresIn"],
  });
}

export function setAuthCookie(response: Response, token: string) {
  response.cookie(env.JWT_COOKIE_NAME, token, {
    ...authCookieOptions,
    maxAge: durationToMilliseconds(env.JWT_EXPIRES_IN),
  });
}

export function clearAuthCookie(response: Response) {
  response.clearCookie(env.JWT_COOKIE_NAME, {
    ...authCookieOptions,
    expires: new Date(0),
  });
}

export function verifyAuthToken(token: string) {
  let payload: string | JwtPayload;
  try {
    payload = jwt.verify(token, env.JWT_SECRET, {
      algorithms: ["HS256"],
      issuer: TOKEN_ISSUER,
      audience: TOKEN_AUDIENCE,
    });
  } catch {
    throw new AppError("Unauthorized", 401);
  }

  const parsed = tokenPayloadSchema.safeParse(payload);
  if (!parsed.success) throw new AppError("Unauthorized", 401);
  return parsed.data;
}
