const User = require('../models/User');
const { generateUserId } = require('../services/numberSeriesService');

exports.getAllUsers = async (req, reply) => {
  try {
    const { page = 1, limit = 10, role, isActive } = req.query;
    
    const filter = {};
    
    if (role) {
      filter.role = role;
    }
    
    if (isActive !== undefined) {
      filter.isActive = isActive === 'true';
    }
    
    const skip = (page - 1) * limit;
    
    const users = await User.find(filter)
      .populate('createdBy', 'firstName lastName')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(parseInt(limit));
    
    const total = await User.countDocuments(filter);
    
    reply.code(200).send({
      success: true,
      data: users,
      count: total,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        pages: Math.ceil(total / limit)
      }
    });
  } catch (error) {
    reply.code(400).send({
      success: false,
      message: error.message
    });
  }
};

exports.getUser = async (req, reply) => {
  try {
    const user = await User.findById(req.params.id)
      .populate('createdBy', 'firstName lastName');
    
    if (!user) {
      return reply.code(404).send({
        success: false,
        message: 'User not found'
      });
    }
    
    reply.code(200).send({
      success: true,
      data: user
    });
  } catch (error) {
    reply.code(400).send({
      success: false,
      message: error.message
    });
  }
};

exports.createUser = async (req, reply) => {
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
    
    const user = await User.create({
      userId,
      firstName,
      lastName,
      email,
      password,
      role: role || 'member',
      createdBy: req.user._id
    });
    
    await user.populate('createdBy', 'firstName lastName');
    
    reply.code(201).send({
      success: true,
      message: 'User created successfully',
      data: user
    });
  } catch (error) {
    reply.code(400).send({
      success: false,
      message: error.message
    });
  }
};

exports.updateUser = async (req, reply) => {
  try {
    const { firstName, lastName, role, isActive } = req.body;
    
    const user = await User.findByIdAndUpdate(
      req.params.id,
      {
        ...(firstName && { firstName }),
        ...(lastName && { lastName }),
        ...(role && { role }),
        ...(isActive !== undefined && { isActive }),
        updatedAt: new Date()
      },
      { new: true, runValidators: true }
    ).populate('createdBy', 'firstName lastName');
    
    if (!user) {
      return reply.code(404).send({
        success: false,
        message: 'User not found'
      });
    }
    
    reply.code(200).send({
      success: true,
      message: 'User updated successfully',
      data: user
    });
  } catch (error) {
    reply.code(400).send({
      success: false,
      message: error.message
    });
  }
};

exports.deleteUser = async (req, reply) => {
  try {
    const user = await User.findByIdAndDelete(req.params.id);
    
    if (!user) {
      return reply.code(404).send({
        success: false,
        message: 'User not found'
      });
    }
    
    reply.code(200).send({
      success: true,
      message: 'User deleted successfully'
    });
  } catch (error) {
    reply.code(400).send({
      success: false,
      message: error.message
    });
  }
};