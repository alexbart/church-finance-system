const TransactionType = require('../models/TransactionType');

exports.getAllTransactionTypes = async (req, reply) => {
  try {
    const { page = 1, limit = 10, category, isActive } = req.query;
    
    const filter = {};
    
    if (category) {
      filter.category = category;
    }
    
    if (isActive !== undefined) {
      filter.isActive = isActive === 'true';
    }
    
    const skip = (page - 1) * limit;
    
    const transactionTypes = await TransactionType.find(filter)
      .populate('createdBy', 'firstName lastName')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(parseInt(limit));
    
    const total = await TransactionType.countDocuments(filter);
    
    reply.code(200).send({
      success: true,
      data: transactionTypes,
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

exports.getTransactionType = async (req, reply) => {
  try {
    const transactionType = await TransactionType.findById(req.params.id)
      .populate('createdBy', 'firstName lastName');
    
    if (!transactionType) {
      return reply.code(404).send({
        success: false,
        message: 'Transaction type not found'
      });
    }
    
    reply.code(200).send({
      success: true,
      data: transactionType
    });
  } catch (error) {
    reply.code(400).send({
      success: false,
      message: error.message
    });
  }
};

exports.createTransactionType = async (req, reply) => {
  try {
    const { name, category, description } = req.body;
    
    const existingType = await TransactionType.findOne({ 
      name: { $regex: new RegExp(`^${name}$`, 'i') },
      category 
    });
    
    if (existingType) {
      return reply.code(400).send({
        success: false,
        message: 'Transaction type with this name already exists in this category'
      });
    }
    
    const transactionType = await TransactionType.create({
      name,
      category,
      description,
      createdBy: req.user._id
    });
    
    await transactionType.populate('createdBy', 'firstName lastName');
    
    reply.code(201).send({
      success: true,
      message: 'Transaction type created successfully',
      data: transactionType
    });
  } catch (error) {
    reply.code(400).send({
      success: false,
      message: error.message
    });
  }
};

exports.updateTransactionType = async (req, reply) => {
  try {
    const { name, category, description, isActive } = req.body;
    
    if (name && category) {
      const existingType = await TransactionType.findOne({ 
        name: { $regex: new RegExp(`^${name}$`, 'i') },
        category,
        _id: { $ne: req.params.id }
      });
      
      if (existingType) {
        return reply.code(400).send({
          success: false,
          message: 'Transaction type with this name already exists in this category'
        });
      }
    }
    
    const transactionType = await TransactionType.findByIdAndUpdate(
      req.params.id,
      {
        ...(name && { name }),
        ...(category && { category }),
        ...(description !== undefined && { description }),
        ...(isActive !== undefined && { isActive }),
        updatedAt: new Date()
      },
      { new: true, runValidators: true }
    ).populate('createdBy', 'firstName lastName');
    
    if (!transactionType) {
      return reply.code(404).send({
        success: false,
        message: 'Transaction type not found'
      });
    }
    
    reply.code(200).send({
      success: true,
      message: 'Transaction type updated successfully',
      data: transactionType
    });
  } catch (error) {
    reply.code(400).send({
      success: false,
      message: error.message
    });
  }
};

exports.deleteTransactionType = async (req, reply) => {
  try {
    const transactionType = await TransactionType.findByIdAndDelete(req.params.id);
    
    if (!transactionType) {
      return reply.code(404).send({
        success: false,
        message: 'Transaction type not found'
      });
    }
    
    reply.code(200).send({
      success: true,
      message: 'Transaction type deleted successfully'
    });
  } catch (error) {
    reply.code(400).send({
      success: false,
      message: error.message
    });
  }
};