import cookieParser from "cookie-parser";
import cors from "cors";
import express, { type RequestHandler } from "express";
import helmet from "helmet";
import { allowedOrigins, env } from "./config/env.js";
import { logger } from "./config/logger.js";
import authRoutes from "./routes/auth.routes.js";
import businessAccountRoutes from "./routes/business-account.routes.js";
import adminRoutes from "./routes/admin.routes.js";
import { errorHandler, notFoundHandler } from "./middlewares/error-handler.js";
import { AppError } from "./utils/app-error.js";

const app = express();

app.disable("x-powered-by");
app.set("trust proxy", env.TRUST_PROXY);
app.use(helmet());

const enforceTransport: RequestHandler = (req, res, next) => {
  if (env.NODE_ENV === "production" && !req.secure) {
    res.status(426).json({ error: "HTTPS is required" });
    return;
  }
  next();
};

const enforceOrigin: RequestHandler = (req, _res, next) => {
  const origin = req.get("origin");
  if (origin && !allowedOrigins.has(origin)) {
    next(new AppError("Origin not allowed", 403));
    return;
  }
  next();
};

app.use(enforceTransport);
app.use(enforceOrigin);
app.use(cors({
  origin: (origin, callback) => callback(null, !origin || allowedOrigins.has(origin)),
  credentials: true,
  methods: ["GET", "POST", "PATCH", "OPTIONS"],
  allowedHeaders: ["Content-Type"],
  maxAge: 600,
}));
app.use(express.json({ limit: "16kb", strict: true }));
app.use(cookieParser());

app.use((req, res, next) => {
  const startedAt = Date.now();
  res.on("finish", () => {
    logger.info(
      { method: req.method, path: req.path, statusCode: res.statusCode, durationMs: Date.now() - startedAt },
      "API request completed",
    );
  });
  next();
});

app.get("/api/health", (_req, res) => {
  res.status(200).json({ status: "ok" });
});
app.use("/api", authRoutes);
app.use("/api", businessAccountRoutes);
app.use("/api", adminRoutes);
app.use(notFoundHandler);
app.use(errorHandler);

export default app;
