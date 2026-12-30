import PDFDocument from "pdfkit";
import ExcelJS from "exceljs";
import { formatMoney } from "../utils/money.js";

const money = (key, label) => ({ key, label, money: true });
const col = (key, label) => ({ key, label });

// Describes every report section once for both export formats
const sections = (report) => [
  { title: "Summary", columns: [col("label", "Item"), money("value", "Amount")], rows: [
    ["Income", report.totals.income], ["Expenses", report.totals.expense], ["Net savings", report.totals.netSavings],
    ["Interest paid", report.totals.interestPaid], ["Interest received", report.totals.interestReceived],
    ["Year-to-date income", report.yearToDate.income], ["Year-to-date expenses", report.yearToDate.expense],
    ["Total assets", report.balances.totalAssets], ["Total liabilities", report.balances.totalLiabilities],
  ].map(([label, value]) => ({ label, value })) },
  { title: "Monthly", columns: [col("period", "Month"), money("income", "Income"), money("expense", "Expenses"), money("netSavings", "Net savings")], rows: report.monthly },
  { title: "Yearly", columns: [col("period", "Year"), money("income", "Income"), money("expense", "Expenses"), money("netSavings", "Net savings")], rows: report.yearly },
  { title: "Account balances", columns: [col("name", "Account"), col("type", "Type"), money("balance", "Balance")], rows: report.accounts },
  { title: "Cash flow", columns: [col("period", "Period"), money("inflow", "Inflow"), money("outflow", "Outflow"), money("net", "Net")], rows: report.cashFlow },
  { title: "Loan liabilities", columns: loanColumns, rows: report.loanLiabilities },
  { title: "Loan receivables", columns: loanColumns, rows: report.loanReceivables },
  { title: "Lend and borrow", columns: [col("name", "Person"), col("position", "Position"), col("dueDate", "Due"), money("amount", "Amount")], rows: report.lending },
  { title: "EMI payments", columns: [col("date", "Date"), col("loan", "Loan"), col("kind", "Kind"), money("amount", "Amount"), money("principal", "Principal"), money("interest", "Interest")], rows: report.emiPayments },
  { title: "Outstanding bills", columns: [col("name", "Bill"), col("dueDate", "Due"), money("amount", "Amount"), money("remaining", "Remaining"), col("status", "Status")], rows: report.outstandingBills },
  { title: "Category spending", columns: [col("category", "Category"), money("total", "Spent")], rows: report.categorySpending },
  { title: "Payment methods", columns: [col("method", "Method"), money("income", "Income"), money("expense", "Expenses")], rows: report.paymentMethods },
];

const loanColumns = [col("name", "Loan"), col("party", "Party"), money("principal", "Principal"), money("outstanding", "Outstanding"), money("interestPaid", "Interest paid"), col("status", "Status")];

export const exportPdf = (report, workspaceName, res) => {
  const doc = new PDFDocument({ size: "A4", margin: 40 });
  doc.pipe(res);
  doc.fontSize(18).text(`${workspaceName} - Financial report`);
  doc.fontSize(10).fillColor("#57534e").text(`${report.range.from} to ${report.range.to}`).fillColor("#000");

  const width = doc.page.width - 80;
  for (const section of sections(report)) {
    if (doc.y > 700) doc.addPage();
    doc.moveDown().fontSize(13).text(section.title).moveDown(0.3);
    if (!section.rows.length) {
      doc.fontSize(9).fillColor("#78716c").text("No records").fillColor("#000");
      continue;
    }
    const cellWidth = width / section.columns.length;
    const drawRow = (values, bold) => {
      if (doc.y > 780) doc.addPage();
      const y = doc.y;
      doc.font(bold ? "Helvetica-Bold" : "Helvetica").fontSize(8);
      values.forEach((value, i) => doc.text(String(value ?? ""), 40 + i * cellWidth, y, { width: cellWidth - 4, lineBreak: false, ellipsis: true }));
      doc.x = 40;
      doc.y = y + 13;
    };
    drawRow(section.columns.map((c) => c.label), true);
    for (const row of section.rows) drawRow(section.columns.map((c) => (c.money ? formatMoney(row[c.key]) : row[c.key])), false);
    doc.font("Helvetica");
  }
  doc.end();
};

export const exportInvoicePdf = (invoice, workspaceName, res) => {
  const doc = new PDFDocument({ size: "A4", margin: 50 });
  doc.pipe(res);
  const day = (value) => new Date(value).toISOString().slice(0, 10);
  doc.font("Helvetica-Bold").fontSize(20).fillColor("#0f172a").text(workspaceName, 50, 50);
  doc.fontSize(20).fillColor("#4f46e5").text("INVOICE", 300, 50, { width: 245, align: "right" });
  doc.font("Helvetica").fontSize(10).fillColor("#475569")
    .text(`${invoice.number}\nIssued ${day(invoice.issueDate)}\nDue ${day(invoice.dueDate)}\nStatus: ${invoice.displayStatus}`, 300, 80, { width: 245, align: "right" });
  const c = invoice.contact || {};
  doc.font("Helvetica-Bold").fillColor("#0f172a").text("Bill to", 50, 100);
  doc.font("Helvetica").fillColor("#475569").text([c.name, c.address, c.email, c.phone, c.taxId && `Tax ID: ${c.taxId}`].filter(Boolean).join("\n"), 50, 115, { width: 240 });

  let y = Math.max(doc.y, 160) + 20;
  const line = (values, bold) => {
    doc.font(bold ? "Helvetica-Bold" : "Helvetica").fontSize(9).fillColor("#0f172a");
    doc.text(values[0], 50, y, { width: 220 });
    const height = Math.max(14, doc.heightOfString(values[0], { width: 220 }));
    doc.text(values[1], 275, y, { width: 50, align: "right" });
    doc.text(values[2], 330, y, { width: 105, align: "right" });
    doc.text(values[3], 440, y, { width: 105, align: "right" });
    y += height + 8;
  };
  line(["Description", "Qty", "Unit price", "Amount"], true);
  for (const item of invoice.items) {
    if (y > 740) { doc.addPage(); y = 50; }
    line([item.description, String(item.quantity), formatMoney(item.unitPrice), formatMoney(item.amount)], false);
  }
  if (y > 640) { doc.addPage(); y = 50; }
  y += 10;
  const totals = [["Subtotal", invoice.subtotal], ["Discount", invoice.discount], [`Tax (${invoice.taxPercent}%)`, invoice.taxAmount], ["Total", invoice.total], ["Paid", invoice.paidAmount], ["Balance due", invoice.remainingAmount]];
  for (const [name, value] of totals) {
    doc.font(name === "Total" || name === "Balance due" ? "Helvetica-Bold" : "Helvetica").fontSize(10);
    doc.text(name, 300, y, { width: 120 });
    doc.text(formatMoney(value), 420, y, { width: 125, align: "right" });
    y += 18;
  }
  if (invoice.notes) doc.font("Helvetica").fontSize(9).fillColor("#475569").text(invoice.notes, 50, y + 20, { width: 495 });
  doc.end();
};

export const exportExcel = async (report, workspaceName, res) => {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = "HisabFlow";
  for (const section of sections(report)) {
    const sheet = workbook.addWorksheet(section.title);
    sheet.addRow([`${workspaceName} (${report.range.from} to ${report.range.to})`]).font = { bold: true };
    sheet.addRow(section.columns.map((c) => c.label)).font = { bold: true };
    for (const row of section.rows) sheet.addRow(section.columns.map((c) => (c.money ? row[c.key] / 100 : row[c.key])));
    section.columns.forEach((c, i) => {
      const column = sheet.getColumn(i + 1);
      column.width = 22;
      if (c.money) column.numFmt = "#,##0.00";
    });
  }
  await workbook.xlsx.write(res);
  res.end();
};
