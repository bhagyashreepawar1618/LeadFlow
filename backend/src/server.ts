import app from "./app";
import { prisma } from "./config/db";
import { env } from "./config/env";

async function startServer() {
  try {
    await prisma.$connect();
    console.log("Database connected successfully");

    app.listen(env.PORT, () => {
      console.log(`Prowider backend running on http://localhost:${env.PORT}`);
    });
  } catch (error) {
    console.error("Database connection failed:", error);
    process.exit(1);
  }
}

startServer();
