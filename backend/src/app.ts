import express from "express";
import cors from "cors";
import { prisma } from "./config/db";
import { env } from "./config/env";
import { errorHandler } from "./middlewares/error.middleware";
import authRoutes from "./routes/auth.routes";
import serviceRoutes from "./routes/service.routes";
import providerRoutes from "./routes/provider.routes";
import leadRoutes from "./routes/lead.routes";
import notificationRoutes from "./routes/notification.routes";
import paymentRoutes from "./routes/payment.routes";
import testRoutes from "./routes/test.routes";
import eventRoutes from "./routes/event.routes";
import type { AuthRequest } from "./schemas/auth.schema";

const app = express();

const defaultOrigins = [
  "http://localhost:3000",
  "https://lead-flow-tau-ivory.vercel.app",
];

const envOrigins = env.CORS_ORIGIN.split(",")
  .map((origin) => origin.trim().replace(/\/+$/, ""))
  .filter(Boolean);

const allowedOrigins = Array.from(new Set([...defaultOrigins, ...envOrigins]));

app.use(
  cors({
    origin: (origin, callback) => {
      // Allow server-to-server requests (webhooks, curl, health checks) with no Origin header
      if (!origin) {
        return callback(null, true);
      }

      const normalizedOrigin = origin.replace(/\/+$/, "");

      if (
        env.CORS_ORIGIN.trim() === "*" ||
        allowedOrigins.includes(normalizedOrigin)
      ) {
        return callback(null, true);
      }

      console.log("[CORS] Blocked origin:", normalizedOrigin, "Allowed:", allowedOrigins);
      return callback(null, false);
    },
    credentials: true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization", "x-webhook-signature"],
  }),
);

// Capture raw body so webhook HMAC-SHA256 signature verification uses exact incoming bytes
app.use(
  express.json({
    verify: (req, _res, buf) => {
      (req as AuthRequest).rawBody = buf.toString("utf8");
    },
  }),
);
app.use(express.urlencoded({ extended: true }));

// Debug request logger (logs method, path, query, and safe body keys)
app.use((req, res, next) => {
  const start = Date.now();
  const safeBody =
    req.body && typeof req.body === "object"
      ? Object.fromEntries(
          Object.entries(req.body).map(([key, value]) => [
            key,
            key.toLowerCase().includes("password") ||
            key.toLowerCase().includes("token") ||
            key.toLowerCase().includes("secret")
              ? "[REDACTED]"
              : value,
          ]),
        )
      : undefined;

  console.log(
    `[REQ] --> ${req.method} ${req.originalUrl}`,
    Object.keys(req.query || {}).length ? { query: req.query } : "",
    safeBody && Object.keys(safeBody).length ? { body: safeBody } : "",
  );

  res.on("finish", () => {
    console.log(
      `[RES] <-- ${req.method} ${req.originalUrl} ${res.statusCode} (${Date.now() - start}ms)`,
    );
  });

  next();
});

// API Routes
app.use("/api/auth", authRoutes);
app.use("/api/services", serviceRoutes);
app.use("/api/providers", providerRoutes);
app.use("/api/leads", leadRoutes);
app.use("/api/notifications", notificationRoutes);
app.use("/api", paymentRoutes);
app.use("/api/test", testRoutes);
app.use("/api/events", eventRoutes);

// Health check
app.get("/", (_req, res) => {
  res.status(200).json({
    success: true,
    message: "Prowider Lead Distribution API is running",
  });
});

app.get("/api/health", async (_req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    res.status(200).json({
      success: true,
      message: "API and PostgreSQL database are healthy",
    });
  } catch {
    res.status(503).json({
      success: false,
      message: "Database connection unavailable",
    });
  }
});

// 404 handler
app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: `Cannot ${req.method} ${req.originalUrl}`,
  });
});

// Centralized error handler (same pattern as FloodGuardAi)
app.use(errorHandler);

export default app;
