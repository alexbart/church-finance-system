const fp = require('fastify-plugin');

async function authPlugin(fastify, options) {
  fastify.register(require('@fastify/jwt'), {
    secret: process.env.JWT_SECRET || 'your-super-secret-jwt-key-change-in-production'
  });

  const authenticate = async (request, reply) => {
    try {
      const decoded = await request.jwtVerify();
      const User = require('../models/User');
      const user = await User.findById(decoded.id);

      if (!user) {
        return reply.code(401).send({ success: false, message: 'User not found' });
      }

      // Attach a clean user object
      request.user = {
        _id: user._id,
        userId: user.userId,
        name: user.name, // ✅ virtual field
        email: user.email,
        role: user.role,
        isActive: user.isActive,
      };
    } catch (err) {
      reply.code(401).send({ 
        success: false, 
        message: 'Invalid or expired token' 
      });
    }
  };

  const authorize = (roles = []) => {
    return async (request, reply) => {
      if (roles.length && !roles.includes(request.user.role)) {
        return reply.code(403).send({ 
          success: false, 
          message: 'Insufficient permissions' 
        });
      }
    };
  };

  fastify.decorate('authenticate', authenticate);
  fastify.decorate('authorize', authorize);
}

module.exports = fp(authPlugin);
