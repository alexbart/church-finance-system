const AuditLogService = require('../services/auditLogService');
const logger = require('../utils/logger');

// Get audit logs
exports.getAuditLogs = async (request, reply) => {
  try {
    const { 
      page = 1, 
      limit = 50, 
      action, 
      entity, 
      entityId, 
      performedBy, 
      startDate, 
      endDate 
    } = request.query;

    const filters = {
      ...(action && { action }),
      ...(entity && { entity }),
      ...(entityId && { entityId }),
      ...(performedBy && { performedBy }),
      ...(startDate && { startDate }),
      ...(endDate && { endDate })
    };

    const result = await AuditLogService.getAuditLogs(filters, page, limit);

    logger.info(`Audit logs retrieved by user ${request.user.id}`, {
      action: 'getAuditLogs',
      userId: request.user.id
    });

    reply.send({
      success: true,
      message: 'Audit logs retrieved successfully',
      data: result.auditLogs,
      pagination: result.pagination
    });
  } catch (error) {
    logger.error(`Get audit logs error: ${error.message}`);
    reply.code(500).send({ success: false, message: error.message });
  }
};

// Get single audit log entry
exports.getAuditLog = async (request, reply) => {
  try {
    const auditLog = await AuditLog.findById(request.params.id)
      .populate('performedBy', 'firstName lastName userId email');

    if (!auditLog) {
      return reply.code(404).send({ 
        success: false, 
        message: 'Audit log not found' 
      });
    }

    logger.info(`Audit log ${request.params.id} retrieved by user ${request.user.id}`, {
      action: 'getAuditLog',
      userId: request.user.id,
      auditLogId: request.params.id
    });

    reply.send({
      success: true,
      message: 'Audit log retrieved successfully',
      data: auditLog
    });
  } catch (error) {
    logger.error(`Get audit log error: ${error.message}`);
    reply.code(500).send({ success: false, message: error.message });
  }
};