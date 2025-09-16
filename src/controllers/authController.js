const jwt = require('jsonwebtoken');
const User = require('../models/User');
const { generateUserId } = require('../services/numberSeriesService');

const signToken = (id) => {
  return jwt.sign({ id }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || '7d'
  });
};

const createSendToken = (user, statusCode, reply) => {
  const token = signToken(user._id);
  
  reply.code(statusCode).send({
    success: true,
    data: {
      token,
      user: {
        id: user._id,
        firstName: user.firstName,
        lastName: user.lastName,
        email: user.email,
        role: user.role
      }
    }
  });
};

exports.register = async (req, reply) => {
  try {
    const { firstName, lastName, email, password, role } = req.body;
    
    const existingUser = await User.findOne({ email });
    if (existingUser) {
      return reply.code(400).send({
        success: false,
        message: 'User already exists with this email'
      });
    }
    
    const userId = await generateUserId();
    
    const newUser = await User.create({
      userId,
      firstName,
      lastName,
      email,
      password,
      role: role || 'member'
    });
    
    createSendToken(newUser, 201, reply);
  } catch (error) {
    reply.code(400).send({
      success: false,
      message: error.message
    });
  }
};

exports.login = async (req, reply) => {
  try {
    const { email, password } = req.body;
    
    if (!email || !password) {
      return reply.code(400).send({
        success: false,
        message: 'Please provide email and password'
      });
    }
    
    const user = await User.findOne({ email }).select('+password');
    
    if (!user || !(await user.comparePassword(password))) {
      return reply.code(401).send({
        success: false,
        message: 'Incorrect email or password'
      });
    }
    
    if (!user.isActive) {
      return reply.code(401).send({
        success: false,
        message: 'Your account has been deactivated'
      });
    }
    
    createSendToken(user, 200, reply);
  } catch (error) {
    reply.code(400).send({
      success: false,
      message: error.message
    });
  }
};