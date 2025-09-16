require("dotenv").config();

const fastify = require("fastify")({
  logger: process.env.NODE_ENV === 'development' ? {
    transport: {
      target: 'pino-pretty'
    }
  } : true
});

const mongoose = require("mongoose");
const { swaggerOptions, swaggerUiOptions } = require("./src/config/swagger");

fastify.get("/health", async (request, reply) => {
  return {
    status: "OK",
    timestamp: new Date().toISOString(),
    database:
      mongoose.connection.readyState === 1 ? "connected" : "disconnected",
    uptime: process.uptime(),
  };
});

fastify.get("/", async (request, reply) => {
  return {
    message: "Church Management System API",
    version: "1.0.0",
    documentation: "/docs",
    endpoints: {
      auth: "/api/v1/auth",
      users: "/api/v1/users",
      revenues: "/api/v1/revenues",
      expenses: "/api/v1/expenses",
      transactionTypes: "/api/v1/transaction-types",
      reports: "/api/v1/reports",
      documentation: "/docs",
    },
  };
});

async function startServer() {
  try {
    console.log("Connecting to MongoDB...");
    await mongoose.connect(
      process.env.MONGODB_URI || "mongodb://localhost:27017/church_management"
    );
    console.log("MongoDB connected successfully");

    console.log("Registering Swagger...");
    await fastify.register(require("@fastify/swagger"), swaggerOptions);
    await fastify.register(require("@fastify/swagger-ui"), swaggerUiOptions);

    console.log("Registering plugins...");
    await fastify.register(require("@fastify/cors"), {
      origin: true,
      methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
      allowedHeaders: ["Content-Type", "Authorization"],
    });

    await fastify.register(require("@fastify/multipart"), {
      limits: {
        fileSize: 10 * 1024 * 1024,
        files: 1,
      },
    });

    console.log("Registering auth middleware...");
    await fastify.register(require("./src/middleware/auth"));

    console.log("Registering routes...");
    const routes = [
      { path: "./src/routes/auth", name: "Auth routes" },
      { path: "./src/routes/users", name: "User routes" },
      { path: "./src/routes/transactionTypes", name: "Transaction type routes" },
      { path: "./src/routes/revenues", name: "Revenue routes" },
      { path: "./src/routes/expenses", name: "Expense routes" },
      { path: "./src/routes/reports", name: "Report routes" },
      {path: "./src/routes/auditLogRoutes", name: "Audit log routes" },
    ];

    for (const route of routes) {
      try {
        await fastify.register(require(route.path), { prefix: "/api/v1" });
        console.log(`✓ ${route.name} registered`);
      } catch (error) {
        console.error(`✗ Error registering ${route.name}:`, error.message);
        throw error;
      }
    }

    console.log("Starting server...");
    await fastify.listen({
      port: 4000,
      host: "0.0.0.0",
    });

    console.log("🚀 Church Management System API is running!");
    console.log(`📍 Local: http://localhost:4000`);
    console.log(`📚 Documentation: http://localhost:4000/docs`);
    console.log(`❤️ Health Check: http://localhost:4000/health`);
  } catch (error) {
    console.error("❌ Server startup error:", error.message);
    console.error(error.stack);
    process.exit(1);
  }
}

const shutdown = async (signal) => {
  console.log(`\n${signal} received. Shutting down gracefully...`);

  try {
    await fastify.close();
    console.log("✓ Fastify server closed");

    await mongoose.connection.close();
    console.log("✓ MongoDB connection closed");

    console.log("👋 Server shutdown complete");
    process.exit(0);
  } catch (error) {
    console.error("❌ Error during shutdown:", error.message);
    process.exit(1);
  }
};

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("SIGQUIT", () => shutdown("SIGQUIT"));

process.on("uncaughtException", (error) => {
  console.error("❌ Uncaught Exception:", error.message);
  shutdown("UNCAUGHT_EXCEPTION");
});

process.on("unhandledRejection", (reason, promise) => {
  console.error("❌ Unhandled Rejection at:", promise, "reason:", reason);
  shutdown("UNHANDLED_REJECTION");
});

startServer();