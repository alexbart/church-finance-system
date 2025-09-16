const {
  getAuditLogs,
  getAuditLog
} = require('../controllers/auditLogController');

async function auditLogRoutes(fastify, options) {
  // Get audit logs - Admin only
  fastify.get('/audit-logs', {
    preHandler: [fastify.authenticate, fastify.authorize(['admin'])],
    schema: {
      tags: ['Audit Logs'],
      security: [{ Bearer: [] }],
      querystring: {
        type: 'object',
        properties: {
          page: { type: 'integer', minimum: 1 },
          limit: { type: 'integer', minimum: 1, maximum: 100 },
          action: { 
            type: 'string', 
            enum: ['login', 'logout', 'create', 'update', 'delete', 'export', 'import', 'register', 'password_change', 'role_change', 'status_change']
          },
          entity: { 
            type: 'string', 
            enum: ['user', 'revenue', 'expense', 'transaction_type', 'report'] 
          },
          entityId: { type: 'string' },
          performedBy: { type: 'string' },
          startDate: { type: 'string', format: 'date' },
          endDate: { type: 'string', format: 'date' }
        }
      },
      response: {
        200: {
          type: 'object',
          properties: {
            success: { type: 'boolean' },
            message: { type: 'string' },
            data: { type: 'array' },
            pagination: {
              type: 'object',
              properties: {
                page: { type: 'integer' },
                limit: { type: 'integer' },
                total: { type: 'integer' },
                pages: { type: 'integer' }
              }
            }
          }
        }
      }
    }
  }, getAuditLogs);

  // Get single audit log - Admin only
  fastify.get('audit-logs/:id', {
    preHandler: [fastify.authenticate, fastify.authorize(['admin'])],
    schema: {
      tags: ['Audit Logs'],
      security: [{ Bearer: [] }],
      params: {
        type: 'object',
        properties: {
          id: { type: 'string' }
        }
      },
      response: {
        200: {
          type: 'object',
          properties: {
            success: { type: 'boolean' },
            message: { type: 'string' },
            data: { type: 'object' }
          }
        }
      }
    }
  }, getAuditLog);
}

module.exports = auditLogRoutes;