import app from "./app.js";
import { logger } from "./config/logger.js";
import { connectDatabase, disconnectDatabase } from "./config/database.js";
import { env } from "./config/env.js";

let server: ReturnType<typeof app.listen> | undefined;

async function shutdown(signal: string) {
  logger.info({ signal }, "Shutting down business API");
  if (server) {
    await new Promise<void>((resolve, reject) => {
      server?.close((error) => error ? reject(error) : resolve());
    });
  }
  await disconnectDatabase();
}

async function startServer() {
  await connectDatabase();
  server = app.listen(env.PORT, () => {
    logger.info({ port: env.PORT, environment: env.NODE_ENV }, "Business API listening");
  });
}

process.on("SIGINT", () => void shutdown("SIGINT").catch((error) => {
  logger.fatal({ err: error }, "Graceful shutdown failed");
  process.exitCode = 1;
}));
process.on("SIGTERM", () => void shutdown("SIGTERM").catch((error) => {
  logger.fatal({ err: error }, "Graceful shutdown failed");
  process.exitCode = 1;
}));
process.on("unhandledRejection", (error) => {
  logger.fatal({ err: error }, "Unhandled promise rejection");
  void shutdown("unhandledRejection")
    .catch((shutdownError) => logger.fatal({ err: shutdownError }, "Shutdown after unhandled rejection failed"))
    .finally(() => {
      process.exitCode = 1;
    });
});

void startServer().catch((error) => {
  logger.fatal({ err: error }, "Unable to start business API");
  process.exitCode = 1;
});
