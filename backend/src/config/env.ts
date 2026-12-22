import "dotenv/config";

export const env = {
  PORT: Number(process.env.PORT) || 5000,
  NODE_ENV: process.env.NODE_ENV || "development",
  CORS_ORIGIN: process.env.CORS_ORIGIN || "http://localhost:3000",
  DATABASE_URL: process.env.DATABASE_URL || "",
  ACCESS_TOKEN_SECRET: process.env.ACCESS_TOKEN_SECRET || "",
  WEBHOOK_SECRET: process.env.WEBHOOK_SECRET || "",
  RESEND_API_KEY: process.env.RESEND_API_KEY || "",
  RESEND_FROM_EMAIL:
    process.env.RESEND_FROM_EMAIL || "Prowider <onboarding@resend.dev>",
  RESEND_TEST_TO_EMAIL: process.env.RESEND_TEST_TO_EMAIL || "",
  ADMIN_EMAIL: process.env.ADMIN_EMAIL || "admin@prowider.local",
  ADMIN_PASSWORD: process.env.ADMIN_PASSWORD || "",
};
