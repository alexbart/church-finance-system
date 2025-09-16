const AuditLog = require("../models/AuditLog");
const logger = require("../utils/logger");

// Normalize IPv6/IPv4 so  ::ffff:127.0.0.1 → 127.0.0.1
function normalizeIp(ip) {
  return ip?.replace(/^::ffff:/, "") || "unknown";
}

module.exports = async function auditLog(req, reply, payload) {
  try {
    const user = req.user || null;
    const ipAddress = normalizeIp(
      req.ip || req.headers["x-forwarded-for"] || req.connection?.remoteAddress
    );

    // Map HTTP methods/URLs → action
    let action = "OTHER";
    if (req.method === "POST") action = "CREATE";
    else if (req.method === "PUT" || req.method === "PATCH") action = "UPDATE";
    else if (req.method === "DELETE") action = "DELETE";
    else if (req.method === "GET" && req.url.includes("login")) action = "LOGIN";
    else if (req.method === "GET" && req.url.includes("logout")) action = "LOGOUT";

    // Only persist useful audit events
    if (action !== "OTHER") {
      await AuditLog.create({
        user: user?._id || null,
        username: user?.name || "Guest",
        role: user?.role || "Guest",
        action,
        model: req.routerPath || req.url, // which endpoint/model was affected
        ipAddress,
        userAgent: req.headers["user-agent"] || "unknown",
        timestamp: new Date(),
      });

      // Log to Winston for file/console
      logger.info(`[AUDIT] ${user?.name || "Guest"} (${ipAddress}) → ${action} ${req.url}`);
    }
  } catch (err) {
    logger.error(`Audit log middleware failed: ${err.message}`);
  }
};
