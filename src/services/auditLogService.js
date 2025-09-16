const AuditLog = require('../models/AuditLog');

class AuditLogService {
  // Create audit log entry
  static async log(action, entity, entityId, description, changes, user, request = null) {
    try {
      const auditLog = new AuditLog({
        action,
        entity,
        entityId,
        description,
        changes,
        performedBy: user._id || user,
        ipAddress: request ? request.ip : null,
        userAgent: request ? request.headers['user-agent'] : null
      });

      await auditLog.save();
      return auditLog;
    } catch (error) {
      console.error('Audit log error:', error.message);
      // Don't throw error to avoid breaking main functionality
    }
  }

  // Get audit logs with pagination and filtering
  static async getAuditLogs(filters = {}, page = 1, limit = 50) {
    try {
      const query = {};
      
      // Apply filters
      if (filters.action) query.action = filters.action;
      if (filters.entity) query.entity = filters.entity;
      if (filters.entityId) query.entityId = filters.entityId;
      if (filters.performedBy) query.performedBy = filters.performedBy;
      if (filters.startDate || filters.endDate) {
        query.timestamp = {};
        if (filters.startDate) query.timestamp.$gte = new Date(filters.startDate);
        if (filters.endDate) query.timestamp.$lte = new Date(filters.endDate);
      }

      const auditLogs = await AuditLog.find(query)
        .populate('performedBy', 'firstName lastName userId email')
        .sort({ timestamp: -1 })
        .limit(limit * 1)
        .skip((page - 1) * limit);

      const total = await AuditLog.countDocuments(query);

      return {
        auditLogs,
        pagination: {
          page: parseInt(page),
          limit: parseInt(limit),
          total,
          pages: Math.ceil(total / limit)
        }
      };
    } catch (error) {
      console.error('Get audit logs error:', error.message);
      throw error;
    }
  }

  // Specific log methods for common actions
  static async logUserLogin(user, request) {
    return this.log(
      'login',
      'user',
      user._id,
      `User logged in: ${user.email}`,
      null,
      user,
      request
    );
  }

  static async logUserLogout(user, request) {
    return this.log(
      'logout',
      'user',
      user._id,
      `User logged out: ${user.email}`,
      null,
      user,
      request
    );
  }

  static async logCreate(entity, entityId, entityName, user, request, changes = null) {
    return this.log(
      'create',
      entity,
      entityId,
      `Created ${entity}: ${entityName}`,
      changes,
      user,
      request
    );
  }

  static async logUpdate(entity, entityId, entityName, user, request, changes) {
    return this.log(
      'update',
      entity,
      entityId,
      `Updated ${entity}: ${entityName}`,
      changes,
      user,
      request
    );
  }

  static async logDelete(entity, entityId, entityName, user, request) {
    return this.log(
      'delete',
      entity,
      entityId,
      `Deleted ${entity}: ${entityName}`,
      null,
      user,
      request
    );
  }

  static async logExport(entity, user, request, format) {
    return this.log(
      'export',
      'report',
      user._id,
      `Exported ${entity} data in ${format} format`,
      { format },
      user,
      request
    );
  }

  static async logImport(entity, user, request, result) {
    return this.log(
      'import',
      entity,
      user._id,
      `Imported ${entity} data: ${result.importedCount} records, ${result.errors.length} errors`,
      result,
      user,
      request
    );
  }
}

module.exports = AuditLogService;