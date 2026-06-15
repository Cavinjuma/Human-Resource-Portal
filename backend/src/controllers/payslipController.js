const PDFDocument = require('pdfkit');
const { query, withTransaction } = require('../db/pool');

// ─── Kenya Tax Helpers ────────────────────────────────────────────────────────

/**
 * Kenya PAYE 2025 — monthly bands
 * Band 1:  0 – 24,000       @ 10%
 * Band 2:  24,001 – 32,333  @ 25%
 * Band 3:  32,334+           @ 30%
 * Personal Relief: KES 2,400 / month
 */
const calcPAYE = (gross) => {
  let tax = 0;
  if (gross <= 24000) {
    tax = gross * 0.10;
  } else if (gross <= 32333) {
    tax = 24000 * 0.10 + (gross - 24000) * 0.25;
  } else {
    tax = 24000 * 0.10 + (32333 - 24000) * 0.25 + (gross - 32333) * 0.30;
  }
  return Math.max(0, Math.round(tax - 2400)); // subtract personal relief
};

/**
 * NHIF 2025 bands (monthly)
 */
const calcNHIF = (gross) => {
  if (gross < 6000)   return 150;
  if (gross < 8000)   return 300;
  if (gross < 12000)  return 400;
  if (gross < 15000)  return 500;
  if (gross < 20000)  return 600;
  if (gross < 25000)  return 750;
  if (gross < 30000)  return 850;
  if (gross < 35000)  return 900;
  if (gross < 40000)  return 950;
  if (gross < 45000)  return 1000;
  if (gross < 50000)  return 1100;
  if (gross < 60000)  return 1200;
  if (gross < 70000)  return 1300;
  if (gross < 80000)  return 1400;
  if (gross < 90000)  return 1500;
  if (gross < 100000) return 1600;
  return 1700;
};

/** NSSF Tier I + II (2024 Act) — capped at KES 1,080 */
const calcNSSF = (gross) => Math.min(Math.round(gross * 0.06), 1080);

const MONTHS = [
  'January','February','March','April','May','June',
  'July','August','September','October','November','December',
];

// ─── PDF Builder ──────────────────────────────────────────────────────────────

const buildPayslipPDF = (doc, p, company) => {
  const C = { primary: '#0F6E56', dark: '#1a1a18', gray: '#666', light: '#F7F6F1', red: '#C0392B', white: '#FFFFFF', border: '#E0E0DA' };
  const W = doc.page.width;
  const M = 50; // margin
  const fmt = (n) => `KES ${Number(n).toLocaleString('en-KE', { minimumFractionDigits: 2 })}`;

  // ── Header band ──────────────────────────────────────────────────────────────
  doc.rect(0, 0, W, 95).fill(C.primary);

  // Company logo placeholder (circle with initials)
  doc.circle(M + 22, 47, 22).fill('rgba(255,255,255,0.15)');
  doc.fillColor(C.white).fontSize(14).font('Helvetica-Bold')
     .text(company.name.split(' ').map(w => w[0]).join('').slice(0, 2), M + 10, 39);

  doc.fillColor(C.white).fontSize(20).font('Helvetica-Bold').text(company.name, M + 56, 22);
  doc.fontSize(9).font('Helvetica').fillColor('rgba(255,255,255,0.75)')
     .text(company.address, M + 56, 46)
     .text(`KRA PIN: ${company.kraPin}  ·  Tel: ${company.phone || '—'}`, M + 56, 60);

  // PAYSLIP watermark right
  doc.fontSize(32).font('Helvetica-Bold').fillColor('rgba(255,255,255,0.12)')
     .text('PAYSLIP', 0, 30, { align: 'right', width: W - M });

  // ── Period ribbon ────────────────────────────────────────────────────────────
  doc.rect(0, 95, W, 32).fill('#E8F5EE');
  doc.fillColor(C.primary).fontSize(11).font('Helvetica-Bold')
     .text(`PAY PERIOD: ${p.pay_period.toUpperCase()}`, M, 106);
  doc.fillColor(C.gray).fontSize(9).font('Helvetica')
     .text(`Issue Date: ${new Date(p.issue_date).toLocaleDateString('en-KE', { day: '2-digit', month: 'long', year: 'numeric' })}`,
           0, 108, { align: 'right', width: W - M });

  // ── Employee info ────────────────────────────────────────────────────────────
  const ey = 145;
  const hw = (W - M * 2 - 12) / 2;

  // Left box — employee details
  doc.rect(M, ey, hw, 90).fillAndStroke('#fff', C.border);
  doc.fillColor(C.primary).fontSize(7.5).font('Helvetica-Bold')
     .text('EMPLOYEE DETAILS', M + 12, ey + 11);
  doc.fillColor(C.dark).fontSize(12).font('Helvetica-Bold')
     .text(p.employee_name, M + 12, ey + 26);
  doc.fillColor(C.gray).fontSize(9).font('Helvetica')
     .text(`${p.employee_code}`, M + 12, ey + 43)
     .text(`${p.department || '—'}  ·  ${p.position || '—'}`, M + 12, ey + 57)
     .text(`Email: ${p.email || '—'}`, M + 12, ey + 71);

  // Right box — salary summary
  const rx = M + hw + 12;
  doc.rect(rx, ey, hw, 90).fill(C.primary);
  doc.fillColor('rgba(255,255,255,0.6)').fontSize(7.5).font('Helvetica-Bold')
     .text('GROSS SALARY', rx + 12, ey + 11);
  doc.fillColor(C.white).fontSize(22).font('Helvetica-Bold')
     .text(fmt(p.gross_salary), rx + 12, ey + 26);
  doc.fillColor('rgba(255,255,255,0.6)').fontSize(7.5)
     .text('NET PAY', rx + 12, ey + 57);
  doc.fillColor(C.white).fontSize(15).font('Helvetica-Bold')
     .text(fmt(p.net_salary), rx + 12, ey + 69);

  // ── Earnings table ───────────────────────────────────────────────────────────
  let y = ey + 108;

  const sectionHeader = (title, yPos) => {
    doc.rect(M, yPos, W - M * 2, 20).fill(C.primary);
    doc.fillColor(C.white).fontSize(8.5).font('Helvetica-Bold')
       .text(title, M + 10, yPos + 6);
    return yPos + 20;
  };

  let rowIdx = 0;
  const tableRow = (label, value, yPos, { bold = false, deduction = false, subtotal = false } = {}) => {
    const bg = subtotal ? '#F0F8F4' : rowIdx % 2 === 0 ? '#fff' : '#FAFAF8';
    doc.rect(M, yPos, W - M * 2, 22).fill(bg).lineWidth(0.3).stroke(C.border);
    doc.fillColor(bold || subtotal ? C.dark : '#333').fontSize(9)
       .font(bold || subtotal ? 'Helvetica-Bold' : 'Helvetica')
       .text(label, M + 10, yPos + 7);
    doc.fillColor(deduction ? C.red : (bold || subtotal ? C.dark : '#333'))
       .text(deduction ? `(${fmt(Math.abs(value))})` : fmt(value),
             0, yPos + 7, { align: 'right', width: W - M - 10 });
    rowIdx++;
    return yPos + 22;
  };

  // Earnings
  rowIdx = 0;
  y = sectionHeader('EARNINGS', y);
  y = tableRow('Basic Salary',         p.basic_salary,         y);
  y = tableRow('House Allowance',       p.house_allowance,      y);
  y = tableRow('Transport Allowance',   p.transport_allowance,  y);
  if (parseFloat(p.other_earnings || 0) > 0) {
    y = tableRow('Other Earnings',      p.other_earnings,       y);
  }
  y = tableRow('Gross Salary',          p.gross_salary,         y, { bold: true, subtotal: true });

  y += 8;

  // Deductions
  rowIdx = 0;
  y = sectionHeader('STATUTORY DEDUCTIONS', y);
  y = tableRow('PAYE Tax',              p.paye_tax,             y, { deduction: true });
  y = tableRow('NHIF',                  p.nhif,                 y, { deduction: true });
  y = tableRow('NSSF',                  p.nssf,                 y, { deduction: true });
  if (parseFloat(p.other_deductions || 0) > 0) {
    y = tableRow('Other Deductions',    p.other_deductions,     y, { deduction: true });
  }
  const totalDeductions = parseFloat(p.paye_tax) + parseFloat(p.nhif) +
                          parseFloat(p.nssf)     + parseFloat(p.other_deductions || 0);
  y = tableRow('Total Deductions',      totalDeductions,        y, { bold: true, deduction: true, subtotal: true });

  y += 14;

  // ── Net pay band ─────────────────────────────────────────────────────────────
  doc.rect(M, y, W - M * 2, 48).fill(C.primary);
  doc.fillColor(C.white).fontSize(13).font('Helvetica-Bold').text('NET PAY', M + 14, y + 16);
  doc.fontSize(20).font('Helvetica-Bold')
     .text(fmt(p.net_salary), 0, y + 13, { align: 'right', width: W - M - 14 });

  y += 62;

  // ── Employer contributions (info only) ───────────────────────────────────────
  doc.rect(M, y, W - M * 2, 20).fill('#F0F0EA');
  doc.fillColor(C.gray).fontSize(8).font('Helvetica-Bold')
     .text('EMPLOYER CONTRIBUTIONS (for reference only)', M + 10, y + 6);
  y += 20;
  rowIdx = 0;
  y = tableRow('NHIF (Employer)',  parseFloat(p.nhif),  y);
  y = tableRow('NSSF (Employer)',  parseFloat(p.nssf),  y);

  y += 16;

  // ── Footer ───────────────────────────────────────────────────────────────────
  doc.rect(M, y, W - M * 2, 0.5).fill(C.border);
  y += 10;
  doc.fillColor(C.gray).fontSize(7.5).font('Helvetica')
     .text('This is a computer-generated payslip and does not require a physical signature.',
           M, y, { align: 'center', width: W - M * 2 })
     .text(`Generated on ${new Date().toLocaleDateString('en-KE', { dateStyle: 'full' })}  ·  ${company.name} — Confidential`,
           M, y + 13, { align: 'center', width: W - M * 2 });

  // Page number
  doc.fillColor(C.gray).fontSize(7).text(`Page 1 of 1`, 0, y + 26, { align: 'right', width: W - M });
};

// ─── Controllers ──────────────────────────────────────────────────────────────

// GET /api/payslips
const listPayslips = async (req, res, next) => {
  try {
    const { year, employeeId, page = 1, limit = 20 } = req.query;
    const params = [];
    const conditions = [];

    if (req.user.role !== 'admin') {
      params.push(req.user.id);
      conditions.push(`p.employee_id = $${params.length}`);
    } else if (employeeId) {
      params.push(parseInt(employeeId));
      conditions.push(`p.employee_id = $${params.length}`);
    }
    if (year) {
      params.push(parseInt(year));
      conditions.push(`p.pay_year = $${params.length}`);
    }

    const where  = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    const offset = (parseInt(page) - 1) * parseInt(limit);

    const countRes = await query(`SELECT COUNT(*) FROM payslips p ${where}`, params);
    params.push(parseInt(limit), offset);

    const dataRes = await query(
      `SELECT p.id, p.employee_id, p.pay_period, p.pay_year, p.pay_month,
              p.gross_salary, p.basic_salary, p.house_allowance, p.transport_allowance,
              p.paye_tax, p.nhif, p.nssf, p.other_deductions, p.other_earnings,
              p.net_salary, p.issue_date,
              u.name AS employee_name, u.employee_id AS employee_code,
              u.position, u.email AS employee_email,
              d.name AS department
       FROM   payslips p
       JOIN   users u ON u.id = p.employee_id
       LEFT JOIN departments d ON d.id = u.department_id
       ${where}
       ORDER BY p.pay_year DESC, p.pay_month DESC, u.name ASC
       LIMIT $${params.length - 1} OFFSET $${params.length}`,
      params
    );

    res.json({
      payslips: dataRes.rows,
      total: parseInt(countRes.rows[0].count),
      page: parseInt(page),
      pages: Math.ceil(parseInt(countRes.rows[0].count) / parseInt(limit)),
    });
  } catch (err) { next(err); }
};

// GET /api/payslips/:id
const getPayslip = async (req, res, next) => {
  try {
    const result = await query(
      `SELECT p.*,
              u.name AS employee_name, u.employee_id AS employee_code,
              u.position, u.email AS employee_email, u.phone,
              d.name AS department
       FROM   payslips p
       JOIN   users u ON u.id = p.employee_id
       LEFT JOIN departments d ON d.id = u.department_id
       WHERE  p.id = $1`,
      [req.params.id]
    );
    if (!result.rows.length) return res.status(404).json({ error: 'Payslip not found.' });
    const ps = result.rows[0];
    if (req.user.role !== 'admin' && ps.employee_id !== req.user.id)
      return res.status(403).json({ error: 'Access denied.' });
    res.json(ps);
  } catch (err) { next(err); }
};

// GET /api/payslips/:id/download  — streams PDF
const downloadPayslip = async (req, res, next) => {
  try {
    const result = await query(
      `SELECT p.*, u.name AS employee_name, u.employee_id AS employee_code,
              u.position, u.email AS email, u.phone,
              d.name AS department
       FROM payslips p
       JOIN users u ON u.id = p.employee_id
       LEFT JOIN departments d ON d.id = u.department_id
       WHERE p.id = $1`,
      [req.params.id]
    );
    if (!result.rows.length) return res.status(404).json({ error: 'Payslip not found.' });
    const p = result.rows[0];
    if (req.user.role !== 'admin' && p.employee_id !== req.user.id)
      return res.status(403).json({ error: 'Access denied.' });

    const company = {
      name:    process.env.COMPANY_NAME    || 'Acme Corp',
      address: process.env.COMPANY_ADDRESS || '123 Business Park, Nairobi, Kenya',
      kraPin:  process.env.COMPANY_KRA_PIN || 'P051234567X',
      phone:   process.env.COMPANY_PHONE   || '+254 700 000 000',
    };

    const doc      = new PDFDocument({ size: 'A4', margin: 50, bufferPages: true });
    const filename = `Payslip_${p.employee_code}_${p.pay_period.replace(/\s/g, '_')}.pdf`;

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.setHeader('Cache-Control', 'no-cache');
    doc.pipe(res);
    buildPayslipPDF(doc, p, company);
    doc.end();

    // Audit
    await query(
      `INSERT INTO audit_logs (user_id, action, entity, entity_id, ip_address)
       VALUES ($1,'download_payslip','payslips',$2,$3)`,
      [req.user.id, p.id, req.ip]
    ).catch(() => {});
  } catch (err) { next(err); }
};

// POST /api/payslips — generate one payslip (admin)
const generatePayslip = async (req, res, next) => {
  try {
    const { employeeId, payYear, payMonth, otherEarnings = 0, otherDeductions = 0 } = req.body;

    // Duplicate check
    const exists = await query(
      'SELECT id FROM payslips WHERE employee_id=$1 AND pay_year=$2 AND pay_month=$3',
      [employeeId, payYear, payMonth]
    );
    if (exists.rows.length)
      return res.status(409).json({ error: 'Payslip already exists for this period. Use regenerate to overwrite.' });

    const ps = await _buildAndInsertPayslip(
      { employeeId, payYear, payMonth, otherEarnings, otherDeductions },
      req.user.id
    );
    res.status(201).json({ message: `Payslip generated for ${ps.pay_period}.`, payslip: ps });
  } catch (err) { next(err); }
};

// POST /api/payslips/bulk — generate payslips for ALL active employees for a period (admin)
const bulkGeneratePayslips = async (req, res, next) => {
  try {
    const { payYear, payMonth } = req.body;

    // Fetch all active employees who have a salary record
    const empRes = await query(
      `SELECT u.id, u.name, u.employee_id AS code, sr.gross_salary
       FROM users u
       JOIN LATERAL (
         SELECT gross_salary FROM salary_records
         WHERE employee_id = u.id
           AND (effective_to IS NULL OR effective_to >= CURRENT_DATE)
         ORDER BY effective_from DESC LIMIT 1
       ) sr ON TRUE
       WHERE u.role = 'employee' AND u.is_active = TRUE`,
      []
    );

    if (!empRes.rows.length)
      return res.status(400).json({ error: 'No active employees with salary records found.' });

    const results = { generated: [], skipped: [], errors: [] };

    for (const emp of empRes.rows) {
      // Skip if already generated
      const exists = await query(
        'SELECT id FROM payslips WHERE employee_id=$1 AND pay_year=$2 AND pay_month=$3',
        [emp.id, payYear, payMonth]
      );
      if (exists.rows.length) {
        results.skipped.push({ id: emp.id, name: emp.name, reason: 'Already generated' });
        continue;
      }
      try {
        const ps = await _buildAndInsertPayslip(
          { employeeId: emp.id, payYear, payMonth, otherEarnings: 0, otherDeductions: 0 },
          req.user.id
        );
        results.generated.push({ id: emp.id, name: emp.name, payslipId: ps.id, net: ps.net_salary });
      } catch (err) {
        results.errors.push({ id: emp.id, name: emp.name, reason: err.message });
      }
    }

    const period = `${MONTHS[payMonth - 1]} ${payYear}`;
    await query(
      `INSERT INTO audit_logs (user_id, action, entity, details)
       VALUES ($1,'bulk_generate_payslips','payslips',$2)`,
      [req.user.id, JSON.stringify({ period, ...results })]
    ).catch(() => {});

    res.json({
      message: `Bulk generation complete for ${period}.`,
      summary: {
        total: empRes.rows.length,
        generated: results.generated.length,
        skipped: results.skipped.length,
        errors: results.errors.length,
      },
      details: results,
    });
  } catch (err) { next(err); }
};

// DELETE /api/payslips/:id — delete/regenerate (admin)
const deletePayslip = async (req, res, next) => {
  try {
    const result = await query(
      'DELETE FROM payslips WHERE id=$1 RETURNING id, pay_period, employee_id',
      [req.params.id]
    );
    if (!result.rows.length) return res.status(404).json({ error: 'Payslip not found.' });
    res.json({ message: 'Payslip deleted. You can now regenerate it.' });
  } catch (err) { next(err); }
};

// GET /api/payslips/preview/:employeeId — preview calculated values before generating
const previewPayslip = async (req, res, next) => {
  try {
    const { employeeId } = req.params;
    const { otherEarnings = 0, otherDeductions = 0 } = req.query;

    const empRes = await query(
      `SELECT u.name, u.employee_id AS code, u.position, sr.gross_salary,
              d.name AS department
       FROM users u
       LEFT JOIN departments d ON d.id = u.department_id
       JOIN LATERAL (
         SELECT gross_salary FROM salary_records
         WHERE employee_id = u.id
           AND (effective_to IS NULL OR effective_to >= CURRENT_DATE)
         ORDER BY effective_from DESC LIMIT 1
       ) sr ON TRUE
       WHERE u.id = $1`,
      [employeeId]
    );

    if (!empRes.rows.length)
      return res.status(404).json({ error: 'Employee not found or has no salary record.' });

    const emp   = empRes.rows[0];
    const gross = parseFloat(emp.gross_salary) + parseFloat(otherEarnings);
    const paye  = calcPAYE(gross);
    const nhif  = calcNHIF(gross);
    const nssf  = calcNSSF(gross);
    const totalDed = paye + nhif + nssf + parseFloat(otherDeductions);
    const net   = gross - totalDed;

    res.json({
      employee:  emp,
      grossSalary: gross,
      basic:       parseFloat(emp.gross_salary) * 0.70,
      house:       parseFloat(emp.gross_salary) * 0.20,
      transport:   parseFloat(emp.gross_salary) * 0.10,
      otherEarnings: parseFloat(otherEarnings),
      paye, nhif, nssf,
      otherDeductions: parseFloat(otherDeductions),
      totalDeductions: totalDed,
      netSalary: net,
    });
  } catch (err) { next(err); }
};

// ─── Salary Record Controllers ────────────────────────────────────────────────

// GET /api/salaries/:employeeId
const getSalaryHistory = async (req, res, next) => {
  try {
    const result = await query(
      `SELECT sr.*, u.name AS employee_name, u.employee_id AS employee_code
       FROM salary_records sr
       JOIN users u ON u.id = sr.employee_id
       WHERE sr.employee_id = $1
       ORDER BY sr.effective_from DESC`,
      [req.params.employeeId]
    );
    res.json(result.rows);
  } catch (err) { next(err); }
};

// POST /api/salaries — set/update salary for an employee (admin)
const setSalary = async (req, res, next) => {
  try {
    const { employeeId, grossSalary, effectiveFrom } = req.body;

    // Close off the current active record
    await query(
      `UPDATE salary_records
       SET effective_to = $1::date - INTERVAL '1 day'
       WHERE employee_id = $2 AND effective_to IS NULL`,
      [effectiveFrom, employeeId]
    );

    const result = await query(
      `INSERT INTO salary_records (employee_id, gross_salary, effective_from)
       VALUES ($1, $2, $3) RETURNING *`,
      [employeeId, grossSalary, effectiveFrom]
    );

    await query(
      `INSERT INTO audit_logs (user_id, action, entity, entity_id, details)
       VALUES ($1,'set_salary','salary_records',$2,$3)`,
      [req.user.id, result.rows[0].id, JSON.stringify({ employeeId, grossSalary, effectiveFrom })]
    ).catch(() => {});

    res.status(201).json({ message: 'Salary updated.', record: result.rows[0] });
  } catch (err) { next(err); }
};

// GET /api/salaries — list all current salaries (admin)
const listSalaries = async (req, res, next) => {
  try {
    const result = await query(
      `SELECT u.id, u.employee_id AS employee_code, u.name, u.position,
              d.name AS department, sr.gross_salary, sr.effective_from
       FROM users u
       LEFT JOIN departments d ON d.id = u.department_id
       LEFT JOIN LATERAL (
         SELECT gross_salary, effective_from FROM salary_records
         WHERE employee_id = u.id
           AND (effective_to IS NULL OR effective_to >= CURRENT_DATE)
         ORDER BY effective_from DESC LIMIT 1
       ) sr ON TRUE
       WHERE u.role = 'employee' AND u.is_active = TRUE
       ORDER BY u.name ASC`
    );
    res.json(result.rows);
  } catch (err) { next(err); }
};

// ─── Internal helper ──────────────────────────────────────────────────────────

async function _buildAndInsertPayslip({ employeeId, payYear, payMonth, otherEarnings = 0, otherDeductions = 0 }, generatedBy) {
  const empRes = await query(
    `SELECT u.*, sr.gross_salary, d.name AS department
     FROM users u
     LEFT JOIN departments d ON d.id = u.department_id
     JOIN LATERAL (
       SELECT gross_salary FROM salary_records
       WHERE employee_id = u.id
         AND (effective_to IS NULL OR effective_to >= CURRENT_DATE)
       ORDER BY effective_from DESC LIMIT 1
     ) sr ON TRUE
     WHERE u.id = $1`,
    [employeeId]
  );

  if (!empRes.rows.length) throw new Error(`Employee ${employeeId} not found.`);
  const emp   = empRes.rows[0];
  if (!emp.gross_salary) throw new Error(`No salary record for ${emp.name}.`);

  const baseSalary = parseFloat(emp.gross_salary);
  const gross      = baseSalary + parseFloat(otherEarnings);
  const basic      = baseSalary * 0.70;
  const house      = baseSalary * 0.20;
  const transport  = baseSalary * 0.10;
  const paye       = calcPAYE(gross);
  const nhif       = calcNHIF(gross);
  const nssf       = calcNSSF(gross);
  const net        = gross - paye - nhif - nssf - parseFloat(otherDeductions);

  const payPeriod = `${MONTHS[payMonth - 1]} ${payYear}`;
  // Issue date = last day of the pay month
  const issueDate = new Date(payYear, payMonth, 0);

  const result = await query(
    `INSERT INTO payslips
       (employee_id, pay_period, pay_year, pay_month,
        gross_salary, basic_salary, house_allowance, transport_allowance,
        other_earnings, paye_tax, nhif, nssf, other_deductions,
        net_salary, issue_date, generated_by)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16)
     RETURNING *`,
    [
      employeeId, payPeriod, payYear, payMonth,
      gross, basic, house, transport,
      parseFloat(otherEarnings), paye, nhif, nssf, parseFloat(otherDeductions),
      net, issueDate, generatedBy,
    ]
  );
  return result.rows[0];
}

module.exports = {
  listPayslips,
  getPayslip,
  downloadPayslip,
  generatePayslip,
  bulkGeneratePayslips,
  deletePayslip,
  previewPayslip,
  getSalaryHistory,
  setSalary,
  listSalaries,
};
