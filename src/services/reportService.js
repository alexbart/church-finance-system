const ExcelJS = require("exceljs");
const PDFDocument = require("pdfkit");
const Revenue = require("../models/Revenue");
const Expense = require("../models/Expense");
const path = require("path");
const moment = require("moment-timezone");

/**
 * -------------------------------
 * PDF Report (Buffer Version)
 * -------------------------------
 */
async function generatePDFReport(reportData, authorName = "Unknown User") {
  return new Promise((resolve, reject) => {
    try {
      const doc = new PDFDocument({ margin: 50 });
      const chunks = [];

      doc.on("data", (chunk) => chunks.push(chunk));
      doc.on("end", () => resolve(Buffer.concat(chunks)));
      doc.on("error", reject);

      // === Letterhead / Branding ===
      try {
        const logoPath = path.join(__dirname, "../../public/assets/logo.png");
        doc.image(logoPath, 50, 40, { width: 80 });
      } catch {
        doc.fontSize(10).fillColor("red").text("[Logo Missing]", 50, 40);
      }

      doc.fontSize(18).fillColor("black").text("ACME Church Org.", 150, 40);
      doc.fontSize(10).text("123 Business St, Nairobi, Kenya", 150, 60);
      doc.moveDown(3);

      // === Report Title ===
      doc.fontSize(20).text("Financial Report", { align: "center", underline: true });
      doc.moveDown();

      // === Metadata ===
      const generatedAt = moment().tz("Africa/Nairobi").format("YYYY-MM-DD HH:mm:ss");
      doc.fontSize(10).text(`Generated on: ${generatedAt}`);
      doc.text(
        `Date Range: ${
          reportData.filters.startDate ? reportData.filters.startDate.toDateString() : "Beginning"
        } → ${reportData.filters.endDate ? reportData.filters.endDate.toDateString() : "Today"}`
      );
      doc.text(`Prepared by: ${authorName}`);
      doc.text("Currency: KES");
      doc.moveDown(2);

      // === Summary ===
      doc.fontSize(16).text("Summary", { underline: true });
      doc.fontSize(12).text(
        `Total Revenue: KES ${reportData.summary.revenueTotal.toFixed(2)}`
      );
      doc.text(`Total Expense: KES ${reportData.summary.expenseTotal.toFixed(2)}`);
      doc.text(`Net Total: KES ${reportData.summary.netTotal.toFixed(2)}`);
      doc.moveDown();

      // === Revenue by Type ===
      doc.fontSize(14).text("Revenue by Type", { underline: true });
      Object.entries(reportData.summary.revenueByType).forEach(([type, data]) => {
        doc.fontSize(12).text(
          `${type}: KES ${data.total.toFixed(2)} (${data.count} transactions)`
        );
      });
      doc.moveDown();

      // === Expense by Type ===
      doc.fontSize(14).text("Expense by Type", { underline: true });
      Object.entries(reportData.summary.expenseByType).forEach(([type, data]) => {
        doc.fontSize(12).text(
          `${type}: KES ${data.total.toFixed(2)} (${data.count} transactions)`
        );
      });
      doc.moveDown();

      // === Revenue Details ===
      doc.addPage();
      doc.fontSize(16).text("Revenue Details", { underline: true });
      reportData.revenues.forEach((revenue) => {
        doc.fontSize(10).text(
          `${revenue.date.toDateString()} - ${revenue.type?.name || "Unknown"} - ${
            revenue.member ? revenue.member.firstName + " " + revenue.member.lastName : "Anonymous"
          } - KES ${revenue.amount.toFixed(2)}`
        );
      });

      // === Expense Details ===
      doc.addPage();
      doc.fontSize(16).text("Expense Details", { underline: true });
      reportData.expenses.forEach((expense) => {
        doc.fontSize(10).text(
          `${expense.date.toDateString()} - ${expense.type?.name || "Unknown"} - KES ${expense.amount.toFixed(2)} - ${
            expense.description || ""
          }`
        );
      });

      // === Signature Placeholder ===
      doc.moveDown(6);
      doc.text("_________________________", { align: "left" });
      doc.text("Authorized Signature", { align: "left" });

      doc.end();
    } catch (error) {
      reject(error);
    }
  });
}

/**
 * -------------------------------
 * Excel Report (Buffer Version)
 * -------------------------------
 */
async function generateExcelReport(reportData, authorName = "Unknown User") {
  try {
    const workbook = new ExcelJS.Workbook();

    // === Summary sheet ===
    const summarySheet = workbook.addWorksheet("Summary");
    summarySheet.columns = [
      { header: "Category", key: "category", width: 25 },
      { header: "Amount (KES)", key: "amount", width: 20 },
    ];
    summarySheet.addRow({ category: "Prepared By", amount: authorName });
    summarySheet.addRow({ category: "Generated On", amount: new Date().toLocaleString("sv-SE", { timeZone: "Africa/Nairobi" }) });
    summarySheet.addRow({});
    summarySheet.addRow({ category: "Total Revenue", amount: reportData.summary.revenueTotal });
    summarySheet.addRow({ category: "Total Expense", amount: reportData.summary.expenseTotal });
    summarySheet.addRow({ category: "Net Total", amount: reportData.summary.netTotal });

    // === Revenue by Type ===
    const revenueTypeSheet = workbook.addWorksheet("Revenue by Type");
    revenueTypeSheet.columns = [
      { header: "Type", key: "type", width: 20 },
      { header: "Total Amount (KES)", key: "total", width: 20 },
      { header: "Transaction Count", key: "count", width: 20 },
    ];
    Object.entries(reportData.summary.revenueByType).forEach(([type, data]) => {
      revenueTypeSheet.addRow({ type, total: data.total, count: data.count });
    });

    // === Expense by Type ===
    const expenseTypeSheet = workbook.addWorksheet("Expense by Type");
    expenseTypeSheet.columns = [
      { header: "Type", key: "type", width: 20 },
      { header: "Total Amount (KES)", key: "total", width: 20 },
      { header: "Transaction Count", key: "count", width: 20 },
    ];
    Object.entries(reportData.summary.expenseByType).forEach(([type, data]) => {
      expenseTypeSheet.addRow({ type, total: data.total, count: data.count });
    });

    // === Revenue Details ===
    const revenueSheet = workbook.addWorksheet("Revenue Details");
    revenueSheet.columns = [
      { header: "Date", key: "date", width: 15 },
      { header: "Type", key: "type", width: 20 },
      { header: "Member", key: "member", width: 25 },
      { header: "Amount (KES)", key: "amount", width: 20 },
      { header: "Description", key: "description", width: 30 },
    ];
    reportData.revenues.forEach((revenue) => {
      revenueSheet.addRow({
        date: revenue.date,
        type: revenue.type?.name || "Unknown",
        member: revenue.member
          ? `${revenue.member.firstName} ${revenue.member.lastName}`
          : "Anonymous",
        amount: revenue.amount,
        description: revenue.description || "",
      });
    });

    // === Expense Details ===
    const expenseSheet = workbook.addWorksheet("Expense Details");
    expenseSheet.columns = [
      { header: "Date", key: "date", width: 15 },
      { header: "Type", key: "type", width: 20 },
      { header: "Amount (KES)", key: "amount", width: 20 },
      { header: "Description", key: "description", width: 30 },
    ];
    reportData.expenses.forEach((expense) => {
      expenseSheet.addRow({
        date: expense.date,
        type: expense.type?.name || "Unknown",
        amount: expense.amount,
        description: expense.description || "",
      });
    });

    return await workbook.xlsx.writeBuffer();
  } catch (error) {
    throw error;
  }
}

/**
 * -------------------------------
 * Main Report Generator
 * -------------------------------
 */
async function generateFinancialReport(filters = {}) {
  const { startDate, endDate } = filters;

  const dateFilter = {};
  if (startDate) dateFilter.$gte = new Date(startDate);
  if (endDate) dateFilter.$lte = new Date(endDate);

  const filter = Object.keys(dateFilter).length ? { date: dateFilter } : {};

  const revenues = await Revenue.find(filter)
    .populate("type", "name")
    .populate("member", "firstName lastName")
    .sort({ date: 1 });

  const expenses = await Expense.find(filter).populate("type", "name").sort({ date: 1 });

  const revenueTotal = revenues.reduce((sum, r) => sum + r.amount, 0);
  const expenseTotal = expenses.reduce((sum, e) => sum + e.amount, 0);
  const netTotal = revenueTotal - expenseTotal;

  const revenueByType = {};
  revenues.forEach((r) => {
    const typeName = r.type?.name || "Unknown";
    if (!revenueByType[typeName]) revenueByType[typeName] = { total: 0, count: 0 };
    revenueByType[typeName].total += r.amount;
    revenueByType[typeName].count += 1;
  });

  const expenseByType = {};
  expenses.forEach((e) => {
    const typeName = e.type?.name || "Unknown";
    if (!expenseByType[typeName]) expenseByType[typeName] = { total: 0, count: 0 };
    expenseByType[typeName].total += e.amount;
    expenseByType[typeName].count += 1;
  });

  return {
    revenues,
    expenses,
    summary: {
      revenueTotal,
      expenseTotal,
      netTotal,
      revenueByType,
      expenseByType,
    },
    filters: {
      startDate: startDate ? new Date(startDate) : null,
      endDate: endDate ? new Date(endDate) : null,
    },
  };
}

module.exports = {
  generateFinancialReport,
  generatePDFReport,
  generateExcelReport,
};
