const Expense = require('../models/Expense');
const TransactionType = require('../models/TransactionType');
const { generateExpenseId } = require('../services/numberSeriesService');

exports.getAllExpenses = async (req, reply) => {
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
    
    const expenses = await Expense.find(filter)
      .populate('type', 'name category')
      .populate('createdBy', 'firstName lastName')
      .sort({ date: -1 })
      .skip(skip)
      .limit(parseInt(limit));
    
    const total = await Expense.countDocuments(filter);
    const totalAmount = await Expense.aggregate([
      { $match: filter },
      { $group: { _id: null, total: { $sum: '$amount' } } }
    ]);
    
    reply.code(200).send({
      success: true,
      data: expenses,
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

exports.getExpense = async (req, reply) => {
  try {
    const expense = await Expense.findById(req.params.id)
      .populate('type', 'name category')
      .populate('createdBy', 'firstName lastName');
    
    if (!expense) {
      return reply.code(404).send({
        success: false,
        message: 'Expense not found'
      });
    }
    
    reply.code(200).send({
      success: true,
      data: expense
    });
  } catch (error) {
    reply.code(400).send({
      success: false,
      message: error.message
    });
  }
};

exports.createExpense = async (req, reply) => {
  try {
    const { type, amount, description, date } = req.body;
    
    const transactionType = await TransactionType.findById(type);
    if (!transactionType || transactionType.category !== 'expense') {
      return reply.code(400).send({
        success: false,
        message: 'Invalid expense type'
      });
    }
    
    const expenseId = await generateExpenseId();
    
    const expense = await Expense.create({
      expenseId,
      type,
      amount,
      description,
      date: date ? new Date(date) : new Date(),
      createdBy: req.user._id
    });
    
    await expense.populate('type', 'name category');
    await expense.populate('createdBy', 'firstName lastName');
    
    reply.code(201).send({
      success: true,
      message: 'Expense created successfully',
      data: expense
    });
  } catch (error) {
    reply.code(400).send({
      success: false,
      message: error.message
    });
  }
};

exports.updateExpense = async (req, reply) => {
  try {
    const { type, amount, description, date } = req.body;
    
    if (type) {
      const transactionType = await TransactionType.findById(type);
      if (!transactionType || transactionType.category !== 'expense') {
        return reply.code(400).send({
          success: false,
          message: 'Invalid expense type'
        });
      }
    }
    
    const expense = await Expense.findByIdAndUpdate(
      req.params.id,
      {
        ...(type && { type }),
        ...(amount && { amount }),
        ...(description !== undefined && { description }),
        ...(date && { date: new Date(date) }),
        updatedAt: new Date()
      },
      { new: true, runValidators: true }
    )
      .populate('type', 'name category')
      .populate('createdBy', 'firstName lastName');
    
    if (!expense) {
      return reply.code(404).send({
        success: false,
        message: 'Expense not found'
      });
    }
    
    reply.code(200).send({
      success: true,
      message: 'Expense updated successfully',
      data: expense
    });
  } catch (error) {
    reply.code(400).send({
      success: false,
      message: error.message
    });
  }
};

exports.deleteExpense = async (req, reply) => {
  try {
    const expense = await Expense.findByIdAndDelete(req.params.id);
    
    if (!expense) {
      return reply.code(404).send({
        success: false,
        message: 'Expense not found'
      });
    }
    
    reply.code(200).send({
      success: true,
      message: 'Expense deleted successfully'
    });
  } catch (error) {
    reply.code(400).send({
      success: false,
      message: error.message
    });
  }
};