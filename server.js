// server.js
require("dotenv").config();
const path = require("path");
const fs = require("fs");
const fastify = require("fastify");
const connectDB = require("./src/config/database");
const swagger = require("./src/config/swagger");
const auditLog = require("./src/middleware/auditLog"); // Your enhanced middleware
const logger = require("./src/utils/logger"); // Enhanced logger

// === Fastify Instance with Winston integration ===
const app = fastify({
  logger: {
    level: "info",
    stream: {
      write: (message) => logger.info(message.trim()),
    },
  },
  trustProxy: true, // Important for correct IP detection behind proxies
});

// === Validation Imports ===
const {
  validate,
  validateQuery,
  userValidation,
  revenueValidation,
  expenseValidation,
  reportValidation,
} = require("./src/middleware/validation");

// === Middleware ===
const { protect, authorize } = require("./src/middleware/auth");
const upload = require("./src/middleware/upload");

// 🚨 DECORATE Fastify instance with auth utilities BEFORE registering routes
app.decorate("authenticate", protect);
app.decorate("authorize", authorize);

// === Connect DB ===
connectDB();

// === Ensure upload directories exist ===
const uploadsDir = path.join(__dirname, "uploads");
const excelDir = path.join(uploadsDir, "excel");
const tempDir = path.join(uploadsDir, "temp");
[uploadsDir, excelDir, tempDir].forEach((dir) => {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
});

// ✅ Ensure logs directory and files exist
const logsDir = path.join(__dirname, "logs");
if (!fs.existsSync(logsDir)) {
  fs.mkdirSync(logsDir, { recursive: true });
}

// Create initial log files if they don't exist
["combined.log", "error.log", "audit.log"].forEach((file) => {
  const filePath = path.join(logsDir, file);
  if (!fs.existsSync(filePath)) {
    fs.writeFileSync(filePath, ""); // create empty file
  }
});

// === Swagger Setup ===
app.register(require("@fastify/swagger"), swagger.options);
app.register(require("@fastify/swagger-ui"), swagger.uiOptions);

// === Plugins ===
app.register(require("@fastify/cors"), {
  origin: true,
  credentials: true,
});
app.register(require("@fastify/helmet"));
app.register(require("@fastify/rate-limit"), {
  max: 100, // maximum number of requests
  timeWindow: "1 minute", // time window for rate limiting
});

// === Import Route Modules ===
const authRoutes = require("./src/routes/auth");
const revenueRoutes = require("./src/routes/revenues");
const expenseRoutes = require("./src/routes/expenses");
const userRoutes = require("./src/routes/users");
const reportRoutes = require("./src/routes/reports");
const auditLogRoutes = require("./src/routes/auditLogRoutes");

// === Healthcheck & Test Routes ===
app.get("/", async (req, reply) => ({
  message: "Church Management System API is running!",
  version: "1.0.0",
  timestamp: new Date().toISOString(),
}));

app.get("/health", async (req, reply) => {
  // Basic health check that also tests database connection
  let dbStatus = "disconnected";
  try {
    const mongoose = require("mongoose");
    dbStatus =
      mongoose.connection.readyState === 1 ? "connected" : "disconnected";
  } catch (error) {
    dbStatus = "error";
  }

  return {
    status: "OK",
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    database: dbStatus,
    environment: process.env.NODE_ENV || "development",
  };
});

// === Request logging middleware ===
app.addHook("onRequest", async (req, reply) => {
  logger.info(`Incoming request: ${req.method} ${req.url}`, {
    ip: req.ip,
    userAgent: req.headers["user-agent"],
  });
});

// === Register API Routes ===
const registerRoutes = async () => {
  try {
    await app.register(authRoutes, { prefix: "/api/v1/auth" });
    logger.info("✓ Auth routes registered");

    await app.register(revenueRoutes, { prefix: "/api/v1/revenues" });
    logger.info("✓ Revenue routes registered");

    await app.register(expenseRoutes, { prefix: "/api/v1/expenses" });
    logger.info("✓ Expense routes registered");

    await app.register(userRoutes, { prefix: "/api/v1/users" });
    logger.info("✓ User routes registered");

    await app.register(reportRoutes, { prefix: "/api/v1/reports" });
    logger.info("✓ Report routes registered");

    await app.register(auditLogRoutes, { prefix: "/api/v1/audit-logs" });
    console.log("✓ Audit log routes registered");

    logger.info("✅ All routes registered successfully");
  } catch (err) {
    logger.error("❌ FATAL: Failed to register routes", {
      message: err.message,
      stack: err.stack,
    });
    process.exit(1);
  }
};

// === Audit Logging Hook (global) ===
// Runs after response is ready — captures IP, user, action, etc.
app.addHook("onResponse", async (req, reply, payload) => {
  await auditLog(req, reply, payload);
  return payload;
});

// === Response logging middleware ===
app.addHook("onResponse", async (req, reply) => {
  const responseTime = reply.getResponseTime();
  logger.info(
    `Request completed: ${req.method} ${req.url} → ${reply.statusCode} (${responseTime}ms)`,
    {
      statusCode: reply.statusCode,
      responseTime,
      ip: req.ip,
    }
  );
});

// === Error Handler ===
app.setErrorHandler((error, request, reply) => {
  const statusCode = error.statusCode || 500;

  logger.error(`Error ${statusCode}: ${error.message}`, {
    url: request.url,
    method: request.method,
    ip: request.ip,
    userId: request.user?._id,
    stack: process.env.NODE_ENV === "development" ? error.stack : undefined,
  });

  // Don't expose internal errors in production
  const message =
    statusCode === 500 && process.env.NODE_ENV === "production"
      ? "Internal Server Error"
      : error.message;

  reply.code(statusCode).send({
    success: false,
    message,
    ...(process.env.NODE_ENV === "development" && { stack: error.stack }),
  });
});

// === Handle uncaught exceptions ===
process.on("uncaughtException", (error) => {
  logger.error("Uncaught Exception", {
    error: error.message,
    stack: error.stack,
  });
  // Don't exit immediately in production, let the process manager handle it
  if (process.env.NODE_ENV === "development") {
    process.exit(1);
  }
});

process.on("unhandledRejection", (reason, promise) => {
  logger.error("Unhandled Rejection", {
    reason: reason.message,
    stack: reason.stack,
  });
  // Don't exit immediately in production, let the process manager handle it
  if (process.env.NODE_ENV === "development") {
    process.exit(1);
  }
});

// === Init Logs ===
logger.info("Logger initialized ✅");
logger.info(`Environment: ${process.env.NODE_ENV || "development"}`);
logger.error("This is a test error ❌");
logger.audit("Audit logging system initialized", {
  timestamp: new Date().toISOString(),
});

// === Start Server ===
const startServer = async () => {
  try {
    // Register all routes first
    await registerRoutes();

    // Initialize Swagger
    await app.ready();
    app.swagger();

    // Start listening
    const port = process.env.PORT || 4000;
    await app.listen({ port, host: "0.0.0.0" });

    console.log("🚀 Server listening on http://localhost:" + port);
    console.log("📚 Swagger docs: http://localhost:" + port + "/documentation");
    console.log("❤️  Health check: http://localhost:" + port + "/health");

    // Log successful startup
    logger.info(`Server started successfully on port ${port}`);
    logger.audit("Server started", { port, environment: process.env.NODE_ENV });

    // Print all registered routes for debugging
    if (process.env.NODE_ENV === "development") {
      console.log("\n📋 Registered Routes:");
      app.printRoutes();
    }
  } catch (err) {
    logger.error("❌ Error starting server:", {
      message: err.message,
      stack: err.stack,
    });
    console.error("❌ Error starting server:", err);
    process.exit(1);
  }
};

// Graceful shutdown
const gracefulShutdown = (signal) => {
  logger.info(`Received ${signal}, shutting down gracefully...`);
  logger.audit("Server shutting down", { signal });

  app
    .close()
    .then(() => {
      logger.info("HTTP server closed.");
      process.exit(0);
    })
    .catch((err) => {
      logger.error("Error during shutdown", { error: err.message });
      process.exit(1);
    });
};

// Listen for termination signals
process.on("SIGTERM", () => gracefulShutdown("SIGTERM"));
process.on("SIGINT", () => gracefulShutdown("SIGINT"));

// Start the server
startServer();
