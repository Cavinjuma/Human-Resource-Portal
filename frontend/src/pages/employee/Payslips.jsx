import { useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { payslipApi } from '../../api/client';
import { useFetch } from '../../hooks';
import { Card, Modal, Empty, PageSpinner, Avatar } from '../../components/common';
import { Download, FileText, Eye, TrendingDown, TrendingUp, Wallet, Loader2 } from 'lucide-react';
import { format } from 'date-fns';
import toast from 'react-hot-toast';
import { downloadPayslipPDF, previewPayslipPDF } from '../../utils/payslipPDF';

const fmtKES  = (n) => `KES ${Number(n || 0).toLocaleString('en-KE', { minimumFractionDigits: 2 })}`;
const fmtDate = (d) => { try { return format(new Date(d), 'd MMM yyyy'); } catch { return '—'; } };

// ─── Payslip Detail Modal ─────────────────────────────────────────────────────

function PayslipDetail({ ps, user, onClose, onDownload, downloading }) {
  if (!ps) return null;

  const totalDeductions =
    (parseFloat(ps.paye_tax)            || 0) +
    (parseFloat(ps.nhif)                || 0) +
    (parseFloat(ps.nssf)                || 0) +
    (parseFloat(ps.other_deductions)    || 0);

  const Row = ({ label, value, deduction = false, bold = false, highlight = false }) => (
    <div className={`flex justify-between px-4 py-2.5 border-b border-neutral-100 last:border-0 ${highlight ? 'bg-neutral-50' : ''}`}>
      <span className={`text-sm ${bold ? 'font-bold text-neutral-700' : 'text-neutral-600'}`}>{label}</span>
      <span className={`text-sm font-semibold ${deduction ? 'text-red-600' : 'text-neutral-800'}`}>
        {deduction ? `(${fmtKES(Math.abs(value))})` : fmtKES(value)}
      </span>
    </div>
  );

  return (
    <Modal open={!!ps} onClose={onClose} title="" maxWidth="max-w-lg">
      {/* Custom green header */}
      <div className="-mt-7 -mx-7 mb-5 bg-brand-700 rounded-t-3xl px-7 py-6">
        <div className="flex items-start justify-between mb-4">
          <div>
            <p className="text-brand-200 text-xs uppercase tracking-wider font-bold mb-1">Payslip</p>
            <h2 className="text-white text-2xl font-bold">{ps.pay_period}</h2>
            <p className="text-brand-200 text-sm mt-1">Issued {fmtDate(ps.issue_date)}</p>
          </div>
          <button onClick={onClose} className="text-white/60 hover:text-white text-2xl leading-none mt-1 w-8 h-8 flex items-center justify-center">×</button>
        </div>
        <div className="flex items-center gap-3 bg-white/10 rounded-2xl px-4 py-3">
          <Avatar name={ps.employee_name || user?.name} size="md" />
          <div>
            <p className="text-white font-bold text-sm">{ps.employee_name || user?.name}</p>
            <p className="text-brand-200 text-xs">{ps.employee_code || user?.employee_id} · {ps.department || user?.department}</p>
            {(ps.position || user?.position) && (
              <p className="text-brand-200 text-xs">{ps.position || user?.position}</p>
            )}
          </div>
        </div>
      </div>

      {/* Summary tiles */}
      <div className="grid grid-cols-3 gap-3 mb-5">
        <div className="bg-brand-50 rounded-2xl p-3 text-center">
          <TrendingUp size={16} className="text-brand-600 mx-auto mb-1" />
          <p className="text-xs text-neutral-500 mb-0.5">Gross</p>
          <p className="text-sm font-bold text-brand-700">{fmtKES(ps.gross_salary)}</p>
        </div>
        <div className="bg-red-50 rounded-2xl p-3 text-center">
          <TrendingDown size={16} className="text-red-500 mx-auto mb-1" />
          <p className="text-xs text-neutral-500 mb-0.5">Deductions</p>
          <p className="text-sm font-bold text-red-600">{fmtKES(totalDeductions)}</p>
        </div>
        <div className="bg-green-50 rounded-2xl p-3 text-center">
          <Wallet size={16} className="text-green-600 mx-auto mb-1" />
          <p className="text-xs text-neutral-500 mb-0.5">Net Pay</p>
          <p className="text-sm font-bold text-green-700">{fmtKES(ps.net_salary)}</p>
        </div>
      </div>

      {/* Earnings */}
      <div className="mb-4">
        <p className="text-xs font-bold text-neutral-500 uppercase tracking-wider mb-2 px-1">Earnings</p>
        <div className="bg-neutral-50 rounded-2xl overflow-hidden">
          <Row label="Basic Salary"        value={ps.basic_salary} />
          <Row label="House Allowance"      value={ps.house_allowance} />
          <Row label="Transport Allowance"  value={ps.transport_allowance} />
          {parseFloat(ps.other_earnings || 0) > 0 && (
            <Row label="Other Earnings"     value={ps.other_earnings} />
          )}
          <Row label="Gross Salary"         value={ps.gross_salary} bold highlight />
        </div>
      </div>

      {/* Deductions */}
      <div className="mb-5">
        <p className="text-xs font-bold text-neutral-500 uppercase tracking-wider mb-2 px-1">Deductions</p>
        <div className="bg-neutral-50 rounded-2xl overflow-hidden">
          <Row label="PAYE Tax (Income Tax)" value={ps.paye_tax}  deduction />
          <Row label="NHIF Contribution"     value={ps.nhif}      deduction />
          <Row label="NSSF Contribution"     value={ps.nssf}      deduction />
          {parseFloat(ps.other_deductions || 0) > 0 && (
            <Row label="Other Deductions"    value={ps.other_deductions} deduction />
          )}
          <Row label="Total Deductions"      value={totalDeductions} bold deduction highlight />
        </div>
      </div>

      {/* Net pay band */}
      <div className="flex justify-between items-center bg-gradient-to-r from-brand-700 to-brand-600 text-white px-5 py-4 rounded-2xl mb-5">
        <div>
          <p className="text-brand-200 text-xs uppercase tracking-wider">Net Pay</p>
          <p className="text-white text-xl font-bold mt-0.5">{fmtKES(ps.net_salary)}</p>
        </div>
        <Wallet size={28} className="text-white/40" />
      </div>

      {/* Download button */}
      

         <button
           onClick={e => { e.stopPropagation(); handleDownload(ps); }}
          disabled={downloading === ps.id}
          className="btn-primary btn-sm justify-center disabled:opacity-60"
            >
            {downloading === ps.id
              ? <Loader2 size={13} className="animate-spin" />
              : <Download size={13} />
              }
                  PDF
          </button>

      <p className="text-center text-xs text-neutral-400 mt-3">
        Computer-generated payslip — no signature required.
      </p>
    </Modal>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────

export default function PayslipsPage() {
  const { user }               = useAuth();
  const [selected, setSelected]    = useState(null);
  const [yearFilter, setYear]      = useState('');
  const [downloading, setDownloading] = useState(false);

  const { data, loading } = useFetch(
    () => payslipApi.list(yearFilter ? { year: yearFilter } : {}),
    [yearFilter]
  );

  const payslips = data?.payslips || [];
  const years    = [...new Set(payslips.map(p => p.pay_year))].sort((a, b) => b - a);

  // YTD totals
  const curYear = new Date().getFullYear();
  const ytdNet  = payslips
    .filter(p => p.pay_year === curYear)
    .reduce((s, p) => s + (parseFloat(p.net_salary) || 0), 0);
  const ytdTax  = payslips
    .filter(p => p.pay_year === curYear)
    .reduce((s, p) => s + (parseFloat(p.paye_tax)  || 0), 0);

  // ── Fetch full payslip details then generate PDF ──────────────────────────
  const handleDownload = async (ps) => {
    setDownloading(true);
    try {
      // Fetch the full record (includes basic_salary, house_allowance, etc.)
      const { data: full } = await payslipApi.get(ps.id);
      downloadPayslipPDF(full);
      toast.success('Payslip downloaded!');
    } catch (err) {
      console.error(err);
      toast.error('Could not generate PDF. Please try again.');
    } finally {
      setDownloading(false);
    }
  };

  const handlePreview = async (ps) => {
    try {
      const { data: full } = await payslipApi.get(ps.id);
      previewPayslipPDF(full);
    } catch (err) {
      toast.error('Could not open preview.');
    }
  };

  return (
    <div className="fade-in">
      {/* Page header */}
      <div className="page-header">
        <div>
          <h1 className="page-title">My Payslips</h1>
          <p className="page-subtitle">View and download your monthly payslips</p>
        </div>
        {years.length > 0 && (
          <select value={yearFilter} onChange={e => setYear(e.target.value)} className="input w-32">
            <option value="">All years</option>
            {years.map(y => <option key={y} value={y}>{y}</option>)}
          </select>
        )}
      </div>

      {/* YTD summary */}
      {payslips.length > 0 && (
        <div className="mb-8">
          <div className="card flex flex-col gap-1">
            <p className="text-xs font-bold text-neutral-400 uppercase tracking-wider">Total Payslips</p>
            <p className="text-2xl font-bold text-neutral-900">{payslips.length}</p>
            <p className="text-xs text-neutral-400">All time</p>
          </div>
        </div>
      )}

      {/* Payslip cards */}
      {loading ? <PageSpinner /> : payslips.length === 0 ? (
        <Empty
          icon={FileText}
          title="No payslips yet"
          description="Your payslips will appear here once HR generates them."
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {payslips.map(ps => (
            <div
              key={ps.id}
              className="bg-white border border-neutral-200 rounded-2xl overflow-hidden shadow-card hover:shadow-card-hover hover:-translate-y-0.5 transition-all duration-200 cursor-pointer group"
              onClick={() => setSelected(ps)}
            >
              {/* Top colour stripe */}
              <div className="h-1.5 bg-gradient-to-r from-brand-600 to-brand-400" />
              <div className="p-5">
                <div className="flex items-start justify-between mb-4">
                  <div className="w-11 h-11 bg-brand-50 rounded-xl flex items-center justify-center group-hover:bg-brand-100 transition-colors">
                    <FileText size={20} className="text-brand-600" />
                  </div>
                  <span className="badge bg-brand-50 text-brand-700 text-xs">✓ Issued</span>
                </div>
                <h3 className="font-bold text-neutral-900 text-base mb-0.5">{ps.pay_period}</h3>
                <p className="text-xs text-neutral-400 mb-4">Issued {fmtDate(ps.issue_date)}</p>

                {/* Mini breakdown */}
                <div className="bg-neutral-50 rounded-xl p-3 mb-4 space-y-1.5">
                  <div className="flex justify-between text-xs">
                    <span className="text-neutral-500">Gross</span>
                    <span className="font-semibold text-neutral-700">{fmtKES(ps.gross_salary)}</span>
                  </div>
                  <div className="flex justify-between text-xs">
                    <span className="text-neutral-500">Deductions</span>
                    <span className="font-semibold text-red-500">
                      ({fmtKES(
                        (parseFloat(ps.paye_tax) || 0) +
                        (parseFloat(ps.nhif)     || 0) +
                        (parseFloat(ps.nssf)     || 0) +
                        (parseFloat(ps.other_deductions) || 0)
                      )})
                    </span>
                  </div>
                  <div className="flex justify-between text-xs border-t border-neutral-200 pt-1.5">
                    <span className="font-bold text-neutral-700">Net Pay</span>
                    <span className="font-bold text-brand-600">{fmtKES(ps.net_salary)}</span>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    onClick={e => { e.stopPropagation(); setSelected(ps); }}
                    className="btn-secondary btn-sm justify-center"
                  >
                    <Eye size={13} />View
                  </button>
                  <button
                    onClick={e => { e.stopPropagation(); handleDownload(ps); }}
                    disabled={downloading}
                    className="btn-primary btn-sm justify-center disabled:opacity-60"
                  >
                    {downloading
                      ? <Loader2 size={13} className="animate-spin" />
                      : <Download size={13} />
                    }
                    PDF
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <PayslipDetail
        ps={selected}
        user={user}
        onClose={() => setSelected(null)}
        onDownload={handleDownload}
        downloading={downloading}
      />
    </div>
  );
}
