/**
 * payslipPDF.js
 * ─────────────────────────────────────────────────────────────────────────────
 * Shared jsPDF payslip generator.
 * Works 100% in the browser — no backend download endpoint required.
 *
 * Usage:
 *   import { generatePayslipPDF, downloadPayslipPDF } from '../../utils/payslipPDF';
 *
 *   // Just download directly:
 *   await downloadPayslipPDF(payslipData, employeeData);
 *
 *   // Or get the doc object for preview:
 *   const doc = generatePayslipPDF(payslipData, employeeData);
 *   window.open(doc.output('bloburl'));
 */

import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

// ─── Helpers ──────────────────────────────────────────────────────────────────

const fmtKES = (n) => {
  const num = parseFloat(n) || 0;
  return `KES ${num.toLocaleString('en-KE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
};

const safeStr = (v, fallback = '—') =>
  v != null && String(v).trim() !== '' ? String(v) : fallback;

// ─── Color Palette ────────────────────────────────────────────────────────────
const C = {
  primary:     [15, 110, 86],   // brand green #0F6E56
  primaryDark: [10, 42, 26],    // sidebar dark
  primaryLight:[225, 245, 238], // brand-50
  white:       [255, 255, 255],
  dark:        [26, 26, 24],
  gray:        [136, 135, 128],
  lightGray:   [247, 246, 241],
  border:      [232, 232, 228],
  red:         [192, 57, 43],
  redLight:    [252, 235, 235],
  amber:       [133, 79, 11],
  amberLight:  [250, 238, 218],
};

// ─── Core Generator ───────────────────────────────────────────────────────────

/**
 * Generates a jsPDF document for a payslip.
 *
 * @param {object} ps  — payslip row from /api/payslips/:id
 *   Expected fields: pay_period, pay_year, pay_month, issue_date,
 *     gross_salary, basic_salary, house_allowance, transport_allowance,
 *     other_earnings, paye_tax, nhif, nssf, other_deductions, net_salary,
 *     employee_name, employee_code, position, department, employee_email
 *
 * @param {object} company — optional overrides
 *   { name, address, kraPin, phone }
 * @returns {jsPDF} doc
 */
export function generatePayslipPDF(ps, company = {}) {
  // ── Defaults ────────────────────────────────────────────────────────────────
  const co = {
    name:    company.name    || 'Tamu HR Solutions Ltd',
    address: company.address || '123 Business Park, Nairobi, Kenya',
    kraPin:  company.kraPin  || 'P051234567X',
    phone:   company.phone   || '+254 700 000 000',
  };
 
  const doc  = new jsPDF({ unit: 'mm', format: 'a4' });
  const PW   = doc.internal.pageSize.getWidth();   // 210
  const PH   = doc.internal.pageSize.getHeight();  // 297
  const M    = 14;  // left/right margin
  const CW   = PW - M * 2; // content width

  // ── 1. Header Banner ────────────────────────────────────────────────────────
  doc.setFillColor(...C.primaryDark);
  doc.rect(0, 0, PW, 32, 'F');

  // Company initials circle
  doc.setFillColor(...C.primary);
  doc.circle(M + 12, 16, 9, 'F');
  doc.setTextColor(...C.white);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  const initials = co.name.split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase();
  doc.text(initials, M + 12, 18.5, { align: 'center' });

  // Company name + address
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.setTextColor(...C.white);
  doc.text(co.name, M + 26, 12);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(180, 210, 200);
  doc.text(co.address, M + 26, 18);
  doc.text(`KRA PIN: ${co.kraPin}  ·  Tel: ${co.phone}`, M + 26, 23);

  // "PAYSLIP" watermark right
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(20);
  doc.setTextColor(255, 255, 255, 0.12);
  doc.setGState && doc.setGState(doc.GState({ opacity: 0.15 }));
  doc.text('PAYSLIP', PW - M, 22, { align: 'right' });
  doc.setGState && doc.setGState(doc.GState({ opacity: 1 }));

  // ── 2. Period Ribbon ─────────────────────────────────────────────────────────
  doc.setFillColor(...C.primaryLight);
  doc.rect(0, 32, PW, 12, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(...C.primary);
  doc.text(`PAY PERIOD: ${safeStr(ps.pay_period).toUpperCase()}`, M, 40);

  const issueStr = ps.issue_date
    ? new Date(ps.issue_date).toLocaleDateString('en-KE', { day: '2-digit', month: 'long', year: 'numeric' })
    : '';
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(...C.gray);
  doc.text(`Issue Date: ${issueStr}`, PW - M, 40, { align: 'right' });

  // ── 3. Employee Info Cards ───────────────────────────────────────────────────
  let y = 50;
  const HW = CW / 2 - 3; // half width of content area

  // Left card — employee details
  doc.setFillColor(...C.white);
  doc.setDrawColor(...C.border);
  doc.setLineWidth(0.3);
  doc.roundedRect(M, y, HW, 28, 2, 2, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(6.5);
  doc.setTextColor(...C.primary);
  doc.text('EMPLOYEE DETAILS', M + 4, y + 6);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(...C.dark);
  doc.text(safeStr(ps.employee_name), M + 4, y + 13);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(...C.gray);
  doc.text(safeStr(ps.employee_code), M + 4, y + 19);
  doc.text(`${safeStr(ps.department)}  ·  ${safeStr(ps.position)}`, M + 4, y + 24);

  // Right card — net/gross
  const rx = M + HW + 6;
  doc.setFillColor(...C.primary);
  doc.roundedRect(rx, y, HW, 28, 2, 2, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(6.5);
  doc.setTextColor(180, 220, 210);
  doc.text('GROSS SALARY', rx + 4, y + 6);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.setTextColor(...C.white);
  doc.text(fmtKES(ps.gross_salary), rx + 4, y + 15);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(6.5);
  doc.setTextColor(180, 220, 210);
  doc.text('NET PAY', rx + 4, y + 21);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(...C.white);
  doc.text(fmtKES(ps.net_salary), rx + 4, y + 26);

  y += 36;

  // ── 4. Earnings Table ────────────────────────────────────────────────────────
  const earningsBody = [
    ['Basic Salary',         fmtKES(ps.basic_salary)],
    ['House Allowance',      fmtKES(ps.house_allowance)],
    ['Transport Allowance',  fmtKES(ps.transport_allowance)],
  ];
  if (parseFloat(ps.other_earnings || 0) > 0) {
    earningsBody.push(['Other Earnings / Bonus', fmtKES(ps.other_earnings)]);
  }

  autoTable(doc, {
    startY: y,
    head: [['EARNINGS', '']],
    body: [
      ...earningsBody,
      [{ content: 'GROSS SALARY', styles: { fontStyle: 'bold', textColor: C.dark } },
       { content: fmtKES(ps.gross_salary), styles: { fontStyle: 'bold', textColor: C.dark } }],
    ],
    margin: { left: M, right: M },
    tableWidth: CW,
    theme: 'plain',
    headStyles: {
      fillColor: C.primary,
      textColor: C.white,
      fontStyle: 'bold',
      fontSize: 8,
      cellPadding: { top: 3, bottom: 3, left: 4, right: 4 },
    },
    bodyStyles: { fontSize: 8.5, cellPadding: { top: 2.5, bottom: 2.5, left: 4, right: 4 } },
    columnStyles: { 1: { halign: 'right' } },
    alternateRowStyles: { fillColor: C.lightGray },
    didParseCell(data) {
      // Last body row = totals row — highlight it
      if (data.section === 'body' && data.row.index === earningsBody.length) {
        data.cell.styles.fillColor = C.primaryLight;
        data.cell.styles.textColor = C.primaryDark;
      }
    },
  });
  y = doc.lastAutoTable.finalY + 5;

  // ── 5. Deductions Table ──────────────────────────────────────────────────────
  const deductionBody = [
    ['PAYE Tax (Income Tax)',  fmtKES(ps.paye_tax)],
    ['NHIF Contribution',     fmtKES(ps.nhif)],
    ['NSSF Contribution',     fmtKES(ps.nssf)],
  ];
  if (parseFloat(ps.other_deductions || 0) > 0) {
    deductionBody.push(['Other Deductions', fmtKES(ps.other_deductions)]);
  }
  const totalDed = (parseFloat(ps.paye_tax) || 0) + (parseFloat(ps.nhif) || 0) +
                   (parseFloat(ps.nssf) || 0)      + (parseFloat(ps.other_deductions) || 0);

  autoTable(doc, {
    startY: y,
    head: [['DEDUCTIONS', '']],
    body: [
      ...deductionBody,
      [{ content: 'TOTAL DEDUCTIONS', styles: { fontStyle: 'bold', textColor: C.red } },
       { content: `(${fmtKES(totalDed)})`,  styles: { fontStyle: 'bold', textColor: C.red } }],
    ],
    margin: { left: M, right: M },
    tableWidth: CW,
    theme: 'plain',
    headStyles: {
      fillColor: [192, 57, 43],
      textColor: C.white,
      fontStyle: 'bold',
      fontSize: 8,
      cellPadding: { top: 3, bottom: 3, left: 4, right: 4 },
    },
    bodyStyles: {
      fontSize: 8.5,
      textColor: C.gray,
      cellPadding: { top: 2.5, bottom: 2.5, left: 4, right: 4 },
    },
    columnStyles: { 1: { halign: 'right' } },
    alternateRowStyles: { fillColor: C.lightGray },
    didParseCell(data) {
      if (data.section === 'body' && data.row.index === deductionBody.length) {
        data.cell.styles.fillColor = C.redLight;
        data.cell.styles.textColor = C.red;
      }
    },
  });
  y = doc.lastAutoTable.finalY + 6;

  // ── 6. Employer Contributions (info) ─────────────────────────────────────────
  autoTable(doc, {
    startY: y,
    head: [['EMPLOYER CONTRIBUTIONS (for reference only)', '']],
    body: [
      ['NHIF (Employer Match)', fmtKES(ps.nhif)],
      ['NSSF (Employer Match)', fmtKES(ps.nssf)],
    ],
    margin: { left: M, right: M },
    tableWidth: CW,
    theme: 'plain',
    headStyles: {
      fillColor: [235, 235, 230],
      textColor: C.gray,
      fontStyle: 'bold',
      fontSize: 7,
      cellPadding: { top: 2.5, bottom: 2.5, left: 4, right: 4 },
    },
    bodyStyles: {
      fontSize: 8,
      textColor: C.gray,
      cellPadding: { top: 2, bottom: 2, left: 4, right: 4 },
    },
    columnStyles: { 1: { halign: 'right' } },
  });
  y = doc.lastAutoTable.finalY + 8;

  // ── 7. Net Pay Band ───────────────────────────────────────────────────────────
  doc.setFillColor(...C.primary);
  doc.roundedRect(M, y, CW, 16, 2, 2, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(...C.white);
  doc.text('NET PAY', M + 6, y + 10);
  doc.setFontSize(14);
  doc.text(fmtKES(ps.net_salary), PW - M - 4, y + 10.5, { align: 'right' });

  y += 22;

  // ── 8. Footer ─────────────────────────────────────────────────────────────────
  const footerY = PH - 14;
  doc.setDrawColor(...C.border);
  doc.setLineWidth(0.3);
  doc.line(M, footerY - 2, PW - M, footerY - 2);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7);
  doc.setTextColor(...C.gray);
  doc.text(
    'This is a computer-generated payslip and does not require a physical signature.',
    PW / 2, footerY + 2, { align: 'center' }
  );
  doc.text(
    `Generated: ${new Date().toLocaleDateString('en-KE', { dateStyle: 'full' })}  ·  ${co.name} — Confidential`,
    PW / 2, footerY + 7, { align: 'center' }
  );

  return doc;
}

/**
 * Generates and immediately triggers a browser download.
 *
 * @param {object} ps       — payslip data (same shape as generatePayslipPDF)
 * @param {object} company  — optional company overrides
 */
export function downloadPayslipPDF(ps, company = {}) {
  try {
    const doc = generatePayslipPDF(ps, company);
    const empCode = safeStr(ps.employee_code, 'EMP').replace(/[^A-Za-z0-9-]/g, '');
    const period  = safeStr(ps.pay_period, 'payslip').replace(/\s+/g, '_');
    doc.save(`Payslip_${empCode}_${period}.pdf`);
  } catch (err) {
    console.error('PDF generation error:', err);
    throw new Error(`Failed to generate PDF: ${err.message}`);
  }
}

/**
 * Opens the payslip PDF in a new browser tab (preview).
 */
export function previewPayslipPDF(ps, company = {}) {
  try {
    const doc = generatePayslipPDF(ps, company);
    const blobUrl = doc.output('bloburl');
    window.open(blobUrl, '_blank');
  } catch (err) {
    console.error('PDF preview error:', err);
    throw new Error(`Failed to preview PDF: ${err.message}`);
  }
}
