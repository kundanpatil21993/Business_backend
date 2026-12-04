import { config } from "dotenv";
import { z } from "zod";

config();

const envSchema = z
  .object({
    NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
    PORT: z.coerce.number().int().positive().default(4001),
    DATABASE_URL: z.string().min(1, "DATABASE_URL is required"),
    JWT_SECRET: z.string().min(32, "JWT_SECRET must be at least 32 characters"),
    JWT_EXPIRES_IN: z
      .string()
      .regex(/^\d+\s*(s|m|h|d|w|y)$/i, "JWT_EXPIRES_IN must be a duration such as 7d")
      .default("7d"),
    JWT_COOKIE_NAME: z.string().min(1).default("gopaper_business_token"),
    FRONTEND_URL: z.string().url().default("http://localhost:3001"),
    CORS_ORIGINS: z.string().default(""),
    TRUST_PROXY: z.coerce.number().int().min(0).default(1),
    BCRYPT_ROUNDS: z.coerce.number().int().min(10).max(15).default(12),
    LOGIN_RATE_LIMIT_WINDOW_MS: z.coerce.number().int().positive().default(900_000),
    LOGIN_RATE_LIMIT_MAX: z.coerce.number().int().positive().default(10),
    OTP_RATE_LIMIT_WINDOW_MS: z.coerce.number().int().positive().default(900_000),
    OTP_RATE_LIMIT_MAX: z.coerce.number().int().positive().default(5),
    OTP_MAX_ATTEMPTS: z.coerce.number().int().positive().max(10).default(5),
    OTP_RESEND_COOLDOWN_SECONDS: z.coerce.number().int().positive().default(60),
    OTP_EXPIRY_MINUTES: z.coerce.number().int().positive().max(30).default(10),
    OTP_RESEND_LIMIT: z.coerce.number().int().positive().max(10).default(5),
    ZOHO_ZEPTO_API_KEY: z.string().optional(),
    ZOHO_ZEPTO_API_URL: z.string().url().default("https://api.zeptomail.com/v1.1/email"),
    ZOHO_ZEPTO_FROM_EMAIL: z.string().email().optional(),
    ZOHO_ZEPTO_FROM_NAME: z.string().min(1).default("GoPaper Business"),
  })
  .superRefine((value, context) => {
    const origins = [value.FRONTEND_URL, ...value.CORS_ORIGINS.split(",").map((origin) => origin.trim()).filter(Boolean)];

    for (const origin of origins) {
      try {
        const parsed = new URL(origin);
        if (parsed.origin !== origin.replace(/\/$/, "")) {
          context.addIssue({
            code: z.ZodIssueCode.custom,
            path: ["CORS_ORIGINS"],
            message: "Frontend and CORS entries must be origins without a path",
          });
        }
        if (value.NODE_ENV === "production" && parsed.protocol !== "https:") {
          context.addIssue({
            code: z.ZodIssueCode.custom,
            path: ["CORS_ORIGINS"],
            message: "Production frontend origins must use HTTPS",
          });
        }
      } catch {
        context.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["CORS_ORIGINS"],
          message: "CORS_ORIGINS must contain comma-separated valid origins",
        });
      }
    }

    if (value.NODE_ENV === "production" && value.JWT_SECRET.startsWith("replace-with-")) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["JWT_SECRET"],
        message: "Set a unique production JWT_SECRET",
      });
    }

    if (value.NODE_ENV === "production") {
      try {
        const databaseUrl = new URL(value.DATABASE_URL);
        const hasTls =
          databaseUrl.protocol === "mongodb+srv:" ||
          Array.from(databaseUrl.searchParams.entries()).some(
            ([key, setting]) => ["tls", "ssl"].includes(key.toLowerCase()) && setting.toLowerCase() === "true",
          );
        if (!hasTls) {
          context.addIssue({
            code: z.ZodIssueCode.custom,
            path: ["DATABASE_URL"],
            message: "Production database connections must use TLS",
          });
        }
      } catch {
        context.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["DATABASE_URL"],
          message: "DATABASE_URL must be a valid MongoDB connection string",
        });
      }

      if (new URL(value.ZOHO_ZEPTO_API_URL).protocol !== "https:") {
        context.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["ZOHO_ZEPTO_API_URL"],
          message: "Production email provider connections must use HTTPS",
        });
      }
    }

    if (value.NODE_ENV === "production" && (!value.ZOHO_ZEPTO_API_KEY || !value.ZOHO_ZEPTO_FROM_EMAIL)) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["ZOHO_ZEPTO_API_KEY"],
        message: "Configure the email provider before enabling production sign-in",
      });
    }
  });

const parsedEnv = envSchema.safeParse(process.env);

if (!parsedEnv.success) {
  console.error("Invalid server configuration:", parsedEnv.error.flatten().fieldErrors);
  process.exit(1);
}

export const env = parsedEnv.data;
export const allowedOrigins = new Set(
  [env.FRONTEND_URL, ...env.CORS_ORIGINS.split(",").map((origin) => origin.trim()).filter(Boolean)]
    .map((origin) => new URL(origin).origin),
);
