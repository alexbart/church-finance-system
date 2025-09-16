const Revenue = require('../models/Revenue');
const TransactionType = require('../models/TransactionType');
const { generateRevenueId } = require('../services/numberSeriesService');

exports.getAllRevenues = async (req, reply) => {
  try {
    const { page = 1, limit = 10, startDate, endDate, type } = req.query;
    
    const filter = {};
    
    if (startDate || endDate) {
      filter.date = {};
      if (startDate) filter.date.$gte = new Date(startDate);
      if (endDate) filter.date.$lte = new Date(endDate);
    }
    
    if (type) {
      filter.type = type;
    }
    
    const skip = (page - 1) * limit;
    
    const revenues = await Revenue.find(filter)
      .populate('type', 'name category')
      .populate('member', 'firstName lastName')
      .populate('createdBy', 'firstName lastName')
      .sort({ date: -1 })
      .skip(skip)
      .limit(parseInt(limit));
    
    const total = await Revenue.countDocuments(filter);
    const totalAmount = await Revenue.aggregate([
      { $match: filter },
      { $group: { _id: null, total: { $sum: '$amount' } } }
    ]);
    
    reply.code(200).send({
      success: true,
      data: revenues,
      summary: {
        totalAmount: totalAmount[0]?.total || 0,
        totalCount: total
      },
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

exports.getRevenue = async (req, reply) => {
  try {
    const revenue = await Revenue.findById(req.params.id)
      .populate('type', 'name category')
      .populate('member', 'firstName lastName')
      .populate('createdBy', 'firstName lastName');
    
    if (!revenue) {
      return reply.code(404).send({
        success: false,
        message: 'Revenue not found'
      });
    }
    
    reply.code(200).send({
      success: true,
      data: revenue
    });
  } catch (error) {
    reply.code(400).send({
      success: false,
      message: error.message
    });
  }
};

exports.createRevenue = async (req, reply) => {
  try {
    const { type, amount, description, date, member } = req.body;
    
    const transactionType = await TransactionType.findById(type);
    if (!transactionType || transactionType.category !== 'revenue') {
      return reply.code(400).send({
        success: false,
        message: 'Invalid revenue type'
      });
    }
    
    const revenueId = await generateRevenueId();
    
    const revenue = await Revenue.create({
      revenueId,
      type,
      amount,
      description,
      date: date ? new Date(date) : new Date(),
      member,
      createdBy: req.user._id
    });
    
    await revenue.populate('type', 'name category');
    await revenue.populate('member', 'firstName lastName');
    await revenue.populate('createdBy', 'firstName lastName');
    
    reply.code(201).send({
      success: true,
      message: 'Revenue created successfully',
      data: revenue
    });
  } catch (error) {
    reply.code(400).send({
      success: false,
      message: error.message
    });
  }
};

exports.updateRevenue = async (req, reply) => {
  try {
    const { type, amount, description, date, member } = req.body;
    
    if (type) {
      const transactionType = await TransactionType.findById(type);
      if (!transactionType || transactionType.category !== 'revenue') {
        return reply.code(400).send({
          success: false,
          message: 'Invalid revenue type'
        });
      }
    }
    
    const revenue = await Revenue.findByIdAndUpdate(
      req.params.id,
      {
        ...(type && { type }),
        ...(amount && { amount }),
        ...(description !== undefined && { description }),
        ...(date && { date: new Date(date) }),
        ...(member !== undefined && { member }),
        updatedAt: new Date()
      },
      { new: true, runValidators: true }
    )
      .populate('type', 'name category')
      .populate('member', 'firstName lastName')
      .populate('createdBy', 'firstName lastName');
    
    if (!revenue) {
      return reply.code(404).send({
        success: false,
        message: 'Revenue not found'
      });
    }
    
    reply.code(200).send({
      success: true,
      message: 'Revenue updated successfully',
      data: revenue
    });
  } catch (error) {
    reply.code(400).send({
      success: false,
      message: error.message
    });
  }
};

exports.deleteRevenue = async (req, reply) => {
  try {
    const revenue = await Revenue.findByIdAndDelete(req.params.id);
    
    if (!revenue) {
      return reply.code(404).send({
        success: false,
        message: 'Revenue not found'
      });
    }
    
    reply.code(200).send({
      success: true,
      message: 'Revenue deleted successfully'
    });
  } catch (error) {
    reply.code(400).send({
      success: false,
      message: error.message
    });
  }
};