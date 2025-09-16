const {
  generateFinancialReport,
  generatePDFReport,
  generateExcelReport,
} = require("../services/reportService");

const {
  exportRevenues,
  exportExpenses,
  importRevenues,
  importExpenses,
} = require("../services/excelService");

/**
 * Utility to format filenames dynamically
 */
function buildReportFilename(base, format, filters = {}) {
  const { startDate, endDate } = filters;

  if (startDate && endDate) {
    return `${base}_${startDate}_to_${endDate}.${format}`;
  }
  if (startDate) {
    return `${base}_from_${startDate}.${format}`;
  }
  if (endDate) {
    return `${base}_until_${endDate}.${format}`;
  }

  const nairobiTime = new Date().toLocaleString("sv-SE", {
    timeZone: "Africa/Nairobi",
  });
  const safeTime = nairobiTime.replace(/[\s:]/g, "-");
  return `${base}_${safeTime}.${format}`;
}

/**
 * Generate Financial Report
 */
exports.generateFinancialReport = async (req, reply) => {
  try {
    const { format = "pdf", startDate, endDate } = req.query;

    const reportData = await generateFinancialReport({ startDate, endDate });
    const filename = buildReportFilename("financial-report", format, {
      startDate,
      endDate,
    });

    if (format === "pdf") {
      const pdfBuffer = await generatePDFReport(reportData, req.user.name); // ✅ use full name
      reply.header("Content-Type", "application/pdf");
      reply.header("Content-Disposition", `attachment; filename="${filename}"`);
      return reply.send(pdfBuffer);
    }

    if (format === "excel") {
      const excelBuffer = await generateExcelReport(reportData, req.user.name); // ✅ use full name
      reply.header(
        "Content-Type",
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
      );
      reply.header("Content-Disposition", `attachment; filename="${filename}"`);
      return reply.send(excelBuffer);
    }

    return reply
      .status(400)
      .send({ success: false, message: "Unsupported format" });
  } catch (error) {
    console.error("❌ Error generating report:", error);
    reply
      .status(500)
      .send({ success: false, message: "Failed to generate financial report" });
  }
};

/**
 * Export Revenues
 */
exports.exportRevenues = async (req, reply) => {
  try {
    const { startDate, endDate } = req.query;
    const filters = { startDate, endDate };

    const buffer = await exportRevenues(filters, req.user.name); // ✅ use full name
    const filename = buildReportFilename("revenues", "xlsx", filters);

    reply.header(
      "Content-Type",
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
    );
    reply.header("Content-Disposition", `attachment; filename="${filename}"`);
    reply.send(buffer);
  } catch (error) {
    reply.code(400).send({ success: false, message: error.message });
  }
};

/**
 * Export Expenses
 */
exports.exportExpenses = async (req, reply) => {
  try {
    const { startDate, endDate } = req.query;
    const filters = { startDate, endDate };

    const buffer = await exportExpenses(filters, req.user.name); // ✅ use full name
    const filename = buildReportFilename("expenses", "xlsx", filters);

    reply.header(
      "Content-Type",
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
    );
    reply.header("Content-Disposition", `attachment; filename="${filename}"`);
    reply.send(buffer);
  } catch (error) {
    reply.code(400).send({ success: false, message: error.message });
  }
};

/**
 * Import Revenues
 */
exports.importRevenues = async (req, reply) => {
  try {
    if (!req.file) {
      return reply
        .code(400)
        .send({ success: false, message: "Please upload an Excel file" });
    }

    const result = await importRevenues(req.file.buffer, req.user.name); // ✅ use full name

    reply.code(200).send({
      success: result.success,
      message: `Import completed. ${result.importedCount} revenues imported.`,
      data: { importedCount: result.importedCount, errors: result.errors },
    });
  } catch (error) {
    reply.code(400).send({ success: false, message: error.message });
  }
};

/**
 * Import Expenses
 */
exports.importExpenses = async (req, reply) => {
  try {
    if (!req.file) {
      return reply
        .code(400)
        .send({ success: false, message: "Please upload an Excel file" });
    }

    const result = await importExpenses(req.file.buffer, req.user.name); // ✅ use full name

    reply.code(200).send({
      success: result.success,
      message: `Import completed. ${result.importedCount} expenses imported.`,
      data: { importedCount: result.importedCount, errors: result.errors },
    });
  } catch (error) {
    reply.code(400).send({ success: false, message: error.message });
  }
};
