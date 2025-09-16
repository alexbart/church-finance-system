const ExcelJS = require('exceljs');
const Revenue = require('../models/Revenue');
const Expense = require('../models/Expense');
const TransactionType = require('../models/TransactionType');
const { generateRevenueId, generateExpenseId } = require('./numberSeriesService');
const logger = require('../utils/logger');

exports.importRevenues = async (fileBuffer, userId) => {
  try {
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(fileBuffer);
    
    const worksheet = workbook.getWorksheet(1);
    const revenues = [];
    const errors = [];
    
    const revenueTypes = await TransactionType.find({ 
      category: 'revenue', 
      isActive: true 
    });
    const typeNameMap = {};
    revenueTypes.forEach(type => {
      typeNameMap[type.name.toLowerCase()] = type._id;
    });
    
    let rowNumber = 2;
    worksheet.eachRow({ includeEmpty: false }, (row, rowIndex) => {
      if (rowIndex === 1) return;
      
      try {
        const date = row.getCell(1).value;
        const typeName = row.getCell(2).value;
        const amount = row.getCell(3).value;
        const description = row.getCell(4).value;
        const memberName = row.getCell(5).value;
        
        if (!date || !typeName || !amount) {
          errors.push(`Row ${rowNumber}: Missing required fields (date, type, or amount)`);
          return;
        }
        
        const typeId = typeNameMap[typeName.toLowerCase()];
        if (!typeId) {
          errors.push(`Row ${rowNumber}: Invalid transaction type '${typeName}'`);
          return;
        }
        
        if (isNaN(amount) || amount <= 0) {
          errors.push(`Row ${rowNumber}: Invalid amount '${amount}'`);
          return;
        }
        
        revenues.push({
          date: new Date(date),
          type: typeId,
          amount: parseFloat(amount),
          description: description || '',
          member: null,
          createdBy: userId
        });
        
      } catch (error) {
        errors.push(`Row ${rowNumber}: ${error.message}`);
      }
      
      rowNumber++;
    });
    
    const savedRevenues = [];
    for (const revenueData of revenues) {
      try {
        const revenueId = await generateRevenueId();
        const revenue = new Revenue({
          revenueId,
          ...revenueData
        });
        
        await revenue.save();
        savedRevenues.push(revenue);
      } catch (error) {
        errors.push(`Error saving revenue: ${error.message}`);
      }
    }
    
    return {
      success: errors.length === 0,
      importedCount: savedRevenues.length,
      errors
    };
  } catch (error) {
    throw error;
  }
};

exports.importExpenses = async (fileBuffer, userId) => {
  try {
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(fileBuffer);
    
    const worksheet = workbook.getWorksheet(1);
    const expenses = [];
    const errors = [];
    
    const expenseTypes = await TransactionType.find({ 
      category: 'expense', 
      isActive: true 
    });
    const typeNameMap = {};
    expenseTypes.forEach(type => {
      typeNameMap[type.name.toLowerCase()] = type._id;
    });
    
    let rowNumber = 2;
    worksheet.eachRow({ includeEmpty: false }, (row, rowIndex) => {
      if (rowIndex === 1) return;
      
      try {
        const date = row.getCell(1).value;
        const typeName = row.getCell(2).value;
        const amount = row.getCell(3).value;
        const description = row.getCell(4).value;
        
        if (!date || !typeName || !amount) {
          errors.push(`Row ${rowNumber}: Missing required fields (date, type, or amount)`);
          return;
        }
        
        const typeId = typeNameMap[typeName.toLowerCase()];
        if (!typeId) {
          errors.push(`Row ${rowNumber}: Invalid transaction type '${typeName}'`);
          return;
        }
        
        if (isNaN(amount) || amount <= 0) {
          errors.push(`Row ${rowNumber}: Invalid amount '${amount}'`);
          return;
        }
        
        expenses.push({
          date: new Date(date),
          type: typeId,
          amount: parseFloat(amount),
          description: description || '',
          createdBy: userId
        });
        
      } catch (error) {
        errors.push(`Row ${rowNumber}: ${error.message}`);
      }
      
      rowNumber++;
    });
    
    const savedExpenses = [];
    for (const expenseData of expenses) {
      try {
        const expenseId = await generateExpenseId();
        const expense = new Expense({
          expenseId,
          ...expenseData
        });
        
        await expense.save();
        savedExpenses.push(expense);
      } catch (error) {
        errors.push(`Error saving expense: ${error.message}`);
      }
    }
    
    return {
      success: errors.length === 0,
      importedCount: savedExpenses.length,
      errors
    };
  } catch (error) {
    throw error;
  }
};

exports.exportRevenues = async (filters) => {
  try {
    const { startDate, endDate } = filters;
    
    const dateFilter = {};
    if (startDate) dateFilter.$gte = new Date(startDate);
    if (endDate) dateFilter.$lte = new Date(endDate);
    
    const revenueFilter = dateFilter ? { date: dateFilter } : {};
    
    const revenues = await Revenue.find(revenueFilter)
      .populate('type', 'name')
      .populate('member', 'firstName lastName')
      .populate('createdBy', 'firstName lastName')
      .sort({ date: 1 });
    
    const workbook = new ExcelJS.Workbook();
    const worksheet = workbook.addWorksheet('Revenues');
    
    worksheet.columns = [
      { header: 'Revenue ID', key: 'revenueId', width: 15 },
      { header: 'Date', key: 'date', width: 15 },
      { header: 'Type', key: 'type', width: 20 },
      { header: 'Amount', key: 'amount', width: 15 },
      { header: 'Description', key: 'description', width: 30 },
      { header: 'Member', key: 'member', width: 25 },
      { header: 'Created By', key: 'createdBy', width: 25 },
      { header: 'Created At', key: 'createdAt', width: 20 }
    ];
    
    revenues.forEach(revenue => {
      worksheet.addRow({
        revenueId: revenue.revenueId,
        date: revenue.date,
        type: revenue.type.name,
        amount: revenue.amount,
        description: revenue.description || '',
        member: revenue.member ? `${revenue.member.firstName} ${revenue.member.lastName}` : '',
        createdBy: `${revenue.createdBy.firstName} ${revenue.createdBy.lastName}`,
        createdAt: revenue.createdAt
      });
    });
    
    const buffer = await workbook.xlsx.writeBuffer();
    return buffer;
  } catch (error) {
    throw error;
  }
};

exports.exportExpenses = async (filters) => {
  try {
    const { startDate, endDate } = filters;
    
    const dateFilter = {};
    if (startDate) dateFilter.$gte = new Date(startDate);
    if (endDate) dateFilter.$lte = new Date(endDate);
    
    const expenseFilter = dateFilter ? { date: dateFilter } : {};
    
    const expenses = await Expense.find(expenseFilter)
      .populate('type', 'name')
      .populate('createdBy', 'firstName lastName')
      .sort({ date: 1 });
    
    const workbook = new ExcelJS.Workbook();
    const worksheet = workbook.addWorksheet('Expenses');
    
    worksheet.columns = [
      { header: 'Expense ID', key: 'expenseId', width: 15 },
      { header: 'Date', key: 'date', width: 15 },
      { header: 'Type', key: 'type', width: 20 },
      { header: 'Amount', key: 'amount', width: 15 },
      { header: 'Description', key: 'description', width: 30 },
      { header: 'Created By', key: 'createdBy', width: 25 },
      { header: 'Created At', key: 'createdAt', width: 20 }
    ];
    
    expenses.forEach(expense => {
      worksheet.addRow({
        expenseId: expense.expenseId,
        date: expense.date,
        type: expense.type.name,
        amount: expense.amount,
        description: expense.description || '',
        createdBy: `${expense.createdBy.firstName} ${expense.createdBy.lastName}`,
        createdAt: expense.createdAt
      });
    });
    
    const buffer = await workbook.xlsx.writeBuffer();
    return buffer;
  } catch (error) {
    throw error;
  }
};