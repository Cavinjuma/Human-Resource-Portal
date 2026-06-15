import { useState, useCallback } from 'react';
import { payslipApi, employeeApi } from '../../api/client';
import { useFetch, useAction } from '../../hooks';
import {
  Card, StatCard, Avatar, Button, Modal, Select, Alert,
  Empty, PageSpinner, Input,
} from '../../components/common';
import {
  Download, FilePlus, DollarSign, TrendingUp, Minus,
  Users, Zap, Eye, Trash2, BadgeDollarSign,
  CheckCircle, AlertCircle, SkipForward, Loader2,
} from 'lucide-react';
import { format } from 'date-fns';
import toast from 'react-hot-toast';
import { downloadPayslipPDF } from '../../utils/payslipPDF';

const fmtKES   = (n) => n != null ? `KES ${Number(n).toLocaleString('en-KE', { minimumFractionDigits: 0 })}` : '—';
const MONTHS   = ['January','February','March','April','May','June','July','August','September','October','November','December'];
const CUR_YEAR = new Date().getFullYear();
const YEARS    = [CUR_YEAR, CUR_YEAR - 1, CUR_YEAR - 2];


// ─── Generate Panel ───────────────────────────────────────────────────────────
function GeneratePanel({ employees, onSuccess }) {
  const [tab, setTab]               = useState('single');
  const [genForm, setGenForm]       = useState({ employeeId: '', payYear: CUR_YEAR, payMonth: '', otherEarnings: '', otherDeductions: '' });
  const [bulkForm, setBulkForm]     = useState({ payYear: CUR_YEAR, payMonth: '' });
  const [preview, setPreview]       = useState(null);
  const [previewing, setPreviewing] = useState(false);
  const [genError, setGenError]     = useState('');
  const [bulkResult, setBulkResult] = useState(null);

  const { execute: generate,     loading: generating  } = useAction(payslipApi.generate);
  const { execute: bulkGenerate, loading: bulkRunning } = useAction(payslipApi.bulkGenerate);

  const handlePreview = async () => {
    if (!genForm.employeeId) return;
    setPreviewing(true);
    try {
      const { data } = await payslipApi.preview(genForm.employeeId, {
        otherEarnings:   genForm.otherEarnings   || 0,
        otherDeductions: genForm.otherDeductions || 0,
      });
      setPreview(data);
    } catch (err) {
      toast.error(err.response?.data?.error || 'Preview failed.');
    } finally {
      setPreviewing(false);
    }
  };

  const handleGenerate = async () => {
    setGenError('');
    if (!genForm.employeeId || !genForm.payMonth) { setGenError('Select employee and pay month.'); return; }
    try {
      await generate({
        employeeId:      parseInt(genForm.employeeId),
        payYear:         parseInt(genForm.payYear),
        payMonth:        parseInt(genForm.payMonth),
        otherEarnings:   parseFloat(genForm.otherEarnings  || 0),
        otherDeductions: parseFloat(genForm.otherDeductions || 0),
      });
      toast.success('Payslip generated! Employee can now download it.');
      setGenForm({ employeeId: '', payYear: CUR_YEAR, payMonth: '', otherEarnings: '', otherDeductions: '' });
      setPreview(null);
      onSuccess();
    } catch (err) {
      setGenError(err.response?.data?.error || 'Generation failed.');
    }
  };

  const handleBulkGenerate = async () => {
    if (!bulkForm.payMonth) { toast.error('Select a pay month.'); return; }
    if (!confirm(`Generate payslips for ALL active employees for ${MONTHS[bulkForm.payMonth - 1]} ${bulkForm.payYear}?\n\nEmployees without salary records will be skipped.`)) return;
    try {
      const { data } = await payslipApi.bulkGenerate({
        payYear:  parseInt(bulkForm.payYear),
        payMonth: parseInt(bulkForm.payMonth),
      });
      setBulkResult(data);
      onSuccess();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Bulk generation failed.');
    }
  };

  return (
    <Card>
      <h3 className="font-bold text-neutral-800 mb-5 flex items-center gap-2">
        <FilePlus size={17} className="text-brand-600" /> Generate Payslips
      </h3>

      <div className="flex gap-2 mb-6 bg-neutral-100 p-1 rounded-xl w-fit">
        {[['single','Single Employee'],['bulk','Bulk (All Employees)']].map(([k,l]) => (
          <button key={k} onClick={() => { setTab(k); setGenError(''); setPreview(null); setBulkResult(null); }}
            className={`px-4 py-1.5 rounded-lg text-sm font-semibold transition-all ${tab === k ? 'bg-white text-neutral-900 shadow-sm' : 'text-neutral-500 hover:text-neutral-700'}`}>
            {l}
          </button>
        ))}
      </div>

      {/* Single */}
      {tab === 'single' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="flex flex-col gap-4">
            {genError && <Alert type="error" message={genError} onDismiss={() => setGenError('')} />}
            <Select label="Employee *" value={genForm.employeeId} onChange={e => { setGenForm(f => ({ ...f, employeeId: e.target.value })); setPreview(null); }}>
              <option value="">— Select employee —</option>
              {employees.map(e => <option key={e.id} value={e.id}>{e.name}</option>)}
            </Select>
            <div className="grid grid-cols-2 gap-3">
              <Select label="Year *" value={genForm.payYear} onChange={e => setGenForm(f => ({ ...f, payYear: parseInt(e.target.value) }))}>
                {YEARS.map(y => <option key={y} value={y}>{y}</option>)}
              </Select>
              <Select label="Month *" value={genForm.payMonth} onChange={e => setGenForm(f => ({ ...f, payMonth: e.target.value }))}>
                <option value="">— Month —</option>
                {MONTHS.map((m, i) => <option key={i + 1} value={i + 1}>{m}</option>)}
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Input label="Other Earnings (KES)" type="number" min="0" step="100" placeholder="0"
                value={genForm.otherEarnings} onChange={e => setGenForm(f => ({ ...f, otherEarnings: e.target.value }))} />
              <Input label="Other Deductions (KES)" type="number" min="0" step="100" placeholder="0"
                value={genForm.otherDeductions} onChange={e => setGenForm(f => ({ ...f, otherDeductions: e.target.value }))} />
            </div>
            <div className="flex gap-3">
              <Button variant="outline" onClick={handlePreview} loading={previewing} disabled={!genForm.employeeId}>
                <Eye size={14} />Preview
              </Button>
              <Button variant="primary" onClick={handleGenerate} loading={generating} className="flex-1 justify-center">
                <FilePlus size={14} />Generate Payslip
              </Button>
            </div>
          </div>

          {/* Preview */}
          <div>
            {preview ? (
              <div className="bg-neutral-50 border border-neutral-200 rounded-2xl p-4">
                <p className="text-xs font-bold text-neutral-500 uppercase tracking-wider mb-3">Payslip Preview</p>
                <p className="font-bold text-neutral-900 mb-0.5">{preview.employee?.name}</p>
                <p className="text-xs text-neutral-400 mb-4">{preview.employee?.department} · {preview.employee?.position}</p>
                {[
                  ['Gross Salary', preview.grossSalary, false],
                  ['Basic',        preview.basic,        false],
                  ['House Allow.', preview.house,        false],
                  ['Transport',    preview.transport,    false],
                  ...(preview.otherEarnings > 0 ? [['Other Earnings', preview.otherEarnings, false]] : []),
                  ['PAYE Tax',     preview.paye,         true],
                  ['NHIF',         preview.nhif,         true],
                  ['NSSF',         preview.nssf,         true],
                  ...(preview.otherDeductions > 0 ? [['Other Ded.', preview.otherDeductions, true]] : []),
                ].map(([l, v, ded]) => (
                  <div key={l} className="flex justify-between text-xs py-1.5 border-b border-neutral-100">
                    <span className="text-neutral-500">{l}</span>
                    <span className={`font-semibold ${ded ? 'text-red-600' : 'text-neutral-800'}`}>
                      {ded ? `(${fmtKES(v)})` : fmtKES(v)}
                    </span>
                  </div>
                ))}
                <div className="flex justify-between mt-3 pt-2 border-t-2 border-brand-200">
                  <span className="text-sm font-bold text-neutral-700">NET PAY</span>
                  <span className="text-sm font-bold text-brand-700">{fmtKES(preview.netSalary)}</span>
                </div>
              </div>
            ) : (
              <div className="h-full min-h-[200px] flex items-center justify-center bg-neutral-50 border-2 border-dashed border-neutral-200 rounded-2xl">
                <div className="text-center">
                  <Eye size={28} className="text-neutral-300 mx-auto mb-2" />
                  <p className="text-sm text-neutral-400">Select an employee and click</p>
                  <p className="text-sm font-semibold text-neutral-500">Preview to see calculations</p>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Bulk */}
      {tab === 'bulk' && (
        <div className="max-w-lg">
          {bulkResult ? (
            <div className="flex flex-col gap-4">
              <div className="grid grid-cols-3 gap-3">
                {[
                  { icon: CheckCircle, label: 'Generated', val: bulkResult.summary.generated, color: 'text-brand-600 bg-brand-50' },
                  { icon: SkipForward, label: 'Skipped',   val: bulkResult.summary.skipped,   color: 'text-amber-600 bg-amber-50' },
                  { icon: AlertCircle, label: 'Errors',    val: bulkResult.summary.errors,    color: 'text-red-600   bg-red-50' },
                ].map(({ icon: Icon, label, val, color }) => (
                  <div key={label} className={`rounded-2xl p-4 ${color.split(' ')[1]}`}>
                    <Icon size={20} className={`${color.split(' ')[0]} mb-1`} />
                    <p className="text-2xl font-bold text-neutral-900">{val}</p>
                    <p className="text-xs text-neutral-500">{label}</p>
                  </div>
                ))}
              </div>
              <p className="text-sm text-neutral-600 bg-neutral-50 rounded-xl px-4 py-3">{bulkResult.message}</p>
              {bulkResult.details?.errors?.length > 0 && (
                <div className="bg-red-50 rounded-xl p-3">
                  <p className="text-xs font-bold text-red-700 mb-2">Errors</p>
                  {bulkResult.details.errors.map(e => (
                    <p key={e.id} className="text-xs text-red-600">{e.name}: {e.reason}</p>
                  ))}
                </div>
              )}
              <Button variant="secondary" onClick={() => setBulkResult(null)}>Run Another</Button>
            </div>
          ) : (
            <div className="flex flex-col gap-5">
              <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 text-sm text-amber-800">
                <p className="font-bold mb-1">⚡ Bulk Generation</p>
                Generates payslips for <strong>all active employees</strong> with salary records.
                Employees already having a payslip for the selected period will be skipped.
              </div>
              <div className="grid grid-cols-2 gap-4">
                <Select label="Year *" value={bulkForm.payYear} onChange={e => setBulkForm(f => ({ ...f, payYear: parseInt(e.target.value) }))}>
                  {YEARS.map(y => <option key={y} value={y}>{y}</option>)}
                </Select>
                <Select label="Month *" value={bulkForm.payMonth} onChange={e => setBulkForm(f => ({ ...f, payMonth: e.target.value }))}>
                  <option value="">— Month —</option>
                  {MONTHS.map((m, i) => <option key={i + 1} value={i + 1}>{m}</option>)}
                </Select>
              </div>
              <Button variant="primary" onClick={handleBulkGenerate} loading={bulkRunning} className="w-full justify-center py-3">
                <Zap size={16} />Generate for All Employees
              </Button>
            </div>
          )}
        </div>
      )}
    </Card>
  );
}


// ─── Salary Management Panel ──────────────────────────────────────────────────
function SalaryPanel({ employees }) {
  const [selected, setSelected]   = useState(null);
  const [histEmpId, setHistEmpId] = useState(null);
  const [form, setForm] = useState({ grossSalary: '', effectiveFrom: format(new Date(), 'yyyy-MM-dd') });
  const [saving, setSaving]       = useState(false);
  const [error, setError]         = useState('');

  const { data: salaries, loading: sLoad, refetch: refetchSalaries } = useFetch(
    () => payslipApi.listSalaries(), []
  );
  const { data: history, loading: hLoad } = useFetch(
    () => histEmpId ? payslipApi.getSalaryHistory(histEmpId) : Promise.resolve({ data: [] }),
    [histEmpId]
  );

  const handleSetSalary = async () => {
    setError('');
    if (!selected || !form.grossSalary || parseFloat(form.grossSalary) <= 0) {
      setError('Select employee and enter a valid gross salary.');
      return;
    }
    setSaving(true);
    try {
      await payslipApi.setSalary({
        employeeId:   parseInt(selected),
        grossSalary:  parseFloat(form.grossSalary),
        effectiveFrom: form.effectiveFrom,
      });
      toast.success('Salary updated!');
      setForm({ grossSalary: '', effectiveFrom: format(new Date(), 'yyyy-MM-dd') });
      setSelected(null);
      refetchSalaries();
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to update salary.');
    } finally {
      setSaving(false);
    }
  };

  const salaryMap = {};
  if (salaries) salaries.forEach(s => { salaryMap[s.id] = s.gross_salary; });

  return (
    <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
      {/* Set salary form */}
      <Card className="lg:col-span-2">
        <h3 className="font-bold text-neutral-800 mb-5 flex items-center gap-2">
          <BadgeDollarSign size={17} className="text-brand-600" /> Set / Update Salary
        </h3>
        {error && <Alert type="error" message={error} onDismiss={() => setError('')} className="mb-4" />}
        <div className="flex flex-col gap-4">
          <Select label="Employee *" value={selected || ''} onChange={e => setSelected(e.target.value)}>
            <option value="">— Choose employee —</option>
            {employees.map(e => (
              <option key={e.id} value={e.id}>
                {e.name} {salaryMap[e.id] ? `· ${fmtKES(salaryMap[e.id])}` : '· No salary'}
              </option>
            ))}
          </Select>
          <Input
            label="Gross Monthly Salary (KES) *"
            type="number" min="0" step="500" placeholder="e.g. 180000"
            value={form.grossSalary}
            onChange={e => setForm(f => ({ ...f, grossSalary: e.target.value }))}
          />
          <Input
            label="Effective From *"
            type="date"
            value={form.effectiveFrom}
            onChange={e => setForm(f => ({ ...f, effectiveFrom: e.target.value }))}
          />
          {form.grossSalary && parseFloat(form.grossSalary) > 0 && (
            <div className="bg-brand-50 border border-brand-200 rounded-xl p-3 text-xs space-y-1">
              <p className="font-bold text-brand-700 mb-1.5">Live Tax Preview</p>
              {(() => {
                const g    = parseFloat(form.grossSalary);
                let paye   = g <= 24000 ? g*0.10 : g <= 32333 ? 2400+(g-24000)*0.25 : 2400+2083+(g-32333)*0.30;
                paye = Math.max(0, paye - 2400);
                const nhif = g<6000?150:g<8000?300:g<12000?400:g<15000?500:g<20000?600:g<25000?750:g<30000?850:g<35000?900:g<40000?950:g<45000?1000:g<50000?1100:g<60000?1200:g<70000?1300:g<80000?1400:g<90000?1500:g<100000?1600:1700;
                const nssf = Math.min(Math.round(g*0.06),1080);
                const net  = g - Math.max(0,paye) - nhif - nssf;
                return (<>
                  <div className="flex justify-between"><span className="text-neutral-600">PAYE</span><span className="font-semibold text-red-600">{fmtKES(Math.max(0,paye))}</span></div>
                  <div className="flex justify-between"><span className="text-neutral-600">NHIF</span><span className="font-semibold text-red-600">{fmtKES(nhif)}</span></div>
                  <div className="flex justify-between"><span className="text-neutral-600">NSSF</span><span className="font-semibold text-red-600">{fmtKES(nssf)}</span></div>
                  <div className="flex justify-between border-t border-brand-200 pt-1.5 mt-1"><span className="font-bold text-neutral-700">Net Pay</span><span className="font-bold text-brand-700">{fmtKES(net)}</span></div>
                </>);
              })()}
            </div>
          )}
          <Button variant="primary" onClick={handleSetSalary} loading={saving} className="w-full justify-center">
            <BadgeDollarSign size={15} />Save Salary
          </Button>
        </div>
      </Card>

      {/* Salary list */}
      <Card className="lg:col-span-3">
        <h3 className="font-bold text-neutral-800 mb-4 flex items-center gap-2">
          <Users size={16} className="text-brand-600" /> Current Salaries
        </h3>
        {sLoad ? <PageSpinner /> : (
          <div className="overflow-y-auto max-h-[420px]">
            <table className="w-full">
              <thead className="sticky top-0 bg-white z-10">
                <tr className="table-head">
                  {['Employee','Department','Gross Salary','Effective',''].map(h => <th key={h}>{h}</th>)}
                </tr>
              </thead>
              <tbody>
                {employees.map(emp => {
                  const sal = salaries?.find(s => s.id === emp.id);
                  return (
                    <tr key={emp.id} className="table-row">
                      <td>
                        <div className="flex items-center gap-2">
                          <Avatar name={emp.name} size="sm" />
                          <div>
                            <p className="text-sm font-semibold text-neutral-800">{emp.name}</p>
                            <p className="text-xs text-neutral-400">{emp.employee_id}</p>
                          </div>
                        </div>
                      </td>
                      <td className="text-xs text-neutral-500">{emp.department || '—'}</td>
                      <td>
                        {sal?.gross_salary
                          ? <span className="font-bold text-brand-700">{fmtKES(sal.gross_salary)}</span>
                          : <span className="text-xs text-red-500 font-semibold">Not set</span>}
                      </td>
                      <td className="text-xs text-neutral-400">
                        {sal?.effective_from ? format(new Date(sal.effective_from), 'd MMM yyyy') : '—'}
                      </td>
                      <td>
                        <button
                          onClick={() => { setSelected(String(emp.id)); setHistEmpId(emp.id); }}
                          className="btn-ghost btn-sm btn-icon" title="View history & edit">
                          <Eye size={14} />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Salary history modal */}
      <Modal open={!!histEmpId} onClose={() => setHistEmpId(null)} title="Salary History" maxWidth="max-w-md">
        {hLoad ? <PageSpinner /> : (
          <div>
            <p className="text-sm font-semibold text-neutral-700 mb-3">
              {employees.find(e => e.id === histEmpId)?.name}
            </p>
            {!(history?.data?.length || history?.length) ? (
              <p className="text-sm text-neutral-400 text-center py-6">No salary history found.</p>
            ) : (
              <table className="w-full">
                <thead><tr className="table-head"><th>Gross Salary</th><th>Effective From</th><th>Effective To</th></tr></thead>
                <tbody>
                  {(history?.data || history || []).map(r => (
                    <tr key={r.id} className="table-row">
                      <td className="font-semibold text-brand-700">{fmtKES(r.gross_salary)}</td>
                      <td className="text-xs">{format(new Date(r.effective_from), 'd MMM yyyy')}</td>
                      <td className="text-xs text-neutral-400">{r.effective_to ? format(new Date(r.effective_to), 'd MMM yyyy') : 'Current'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────
export default function AdminPayroll() {
  const [activeTab, setActiveTab]  = useState('payslips');
  const [yearFilter, setYear]      = useState(String(CUR_YEAR));
  const [empFilter, setEmpFilter]  = useState('');
  const [deleting, setDeleting]    = useState(null);
  const [downloading, setDownloading] = useState(null); // payslip id being downloaded

  const { data, loading, refetch } = useFetch(
    () => payslipApi.list({
      ...(yearFilter  ? { year:       yearFilter  } : {}),
      ...(empFilter   ? { employeeId: empFilter   } : {}),
      limit: 200,
    }),
    [yearFilter, empFilter]
  );
  const { data: empData } = useFetch(() => employeeApi.list({ limit: 200 }), []);

  const payslips  = data?.payslips  || [];
  const employees = empData?.employees || [];

  const totalGross = payslips.reduce((s, p) => s + (parseFloat(p.gross_salary) || 0), 0);
  const totalNet   = payslips.reduce((s, p) => s + (parseFloat(p.net_salary)   || 0), 0);
  const totalTax   = payslips.reduce((s, p) => s + (parseFloat(p.paye_tax)     || 0), 0);

  // ── jsPDF download ─────────────────────────────────────────────────────────
  const handleDownload = async (ps) => {
    setDownloading(ps.id);
    try {
      // Always fetch full record to get all salary breakdown fields
      const { data: full } = await payslipApi.get(ps.id);
      downloadPayslipPDF(full);
      toast.success(`Payslip downloaded for ${ps.employee_name}`);
    } catch (err) {
      console.error(err);
      toast.error('Could not generate PDF. Please try again.');
    } finally {
      setDownloading(null);
    }
  };

  // ── Delete ──────────────────────────────────────────────────────────────────
  const handleDelete = async (ps) => {
    if (!confirm(`Delete payslip for ${ps.employee_name} (${ps.pay_period})?\nThis can be regenerated afterwards.`)) return;
    setDeleting(ps.id);
    try {
      await payslipApi.delete(ps.id);
      toast.success('Payslip deleted.');
      refetch();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Delete failed.');
    } finally {
      setDeleting(null);
    }
  };

  const TABS = [
    { key: 'payslips', label: 'Payslips', icon: DollarSign },
    { key: 'salaries', label: 'Salaries',  icon: BadgeDollarSign },
    { key: 'generate', label: 'Generate',  icon: FilePlus },
  ];

  return (
    <div className="fade-in">
      <div className="page-header">
        <div>
          <h1 className="page-title">Payroll</h1>
          <p className="page-subtitle">Generate payslips, manage salaries, and download PDFs</p>
        </div>
      </div>

      {/* Summary stats */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4 mb-6">
        <StatCard label={`Gross Payroll (${yearFilter || 'All'})`} value={fmtKES(totalGross)} sub={`${payslips.length} payslips`} icon={DollarSign} accent="brand" />
        <StatCard label="Total Net Paid"   value={fmtKES(totalNet)}  sub="After all deductions" icon={TrendingUp} accent="blue" />
        <StatCard label="PAYE Collected"   value={fmtKES(totalTax)}  sub="Statutory tax"        icon={Minus}     accent="red"  />
      </div>

      {/* Tab bar */}
      <div className="flex gap-0 mb-6 border-b border-neutral-200 overflow-x-auto">
        {TABS.map(({ key, label, icon: Icon }) => (
          <button key={key} onClick={() => setActiveTab(key)}
            className={`flex items-center gap-1.5 px-3 sm:px-5 py-2.5 text-sm font-semibold border-b-2 transition-all -mb-px whitespace-nowrap ${
              activeTab === key ? 'border-brand-600 text-brand-700' : 'border-transparent text-neutral-400 hover:text-neutral-700'
            }`}>
            <Icon size={15} />{label}
          </button>
        ))}
      </div>

      {/* ── Payslips tab ── */}
      {activeTab === 'payslips' && (
        <Card>
          <div className="flex gap-3 mb-5">
            <select value={yearFilter} onChange={e => setYear(e.target.value)} className="input w-28">
              <option value="">All years</option>
              {YEARS.map(y => <option key={y} value={y}>{y}</option>)}
            </select>
            <select value={empFilter} onChange={e => setEmpFilter(e.target.value)} className="input w-52">
              <option value="">All employees</option>
              {employees.map(e => <option key={e.id} value={e.id}>{e.name}</option>)}
            </select>
          </div>

          {loading ? <PageSpinner /> : payslips.length === 0 ? (
            <Empty icon={DollarSign} title="No payslips found" description='Switch to the "Generate" tab to create payslips.' />
          ) : (
            <>
              {/* Desktop table */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="table-head">
                      {['Employee','Period','Gross','PAYE','NHIF','NSSF','Net Pay','Issued','Actions'].map(h => <th key={h}>{h}</th>)}
                    </tr>
                  </thead>
                  <tbody>
                    {payslips.map(ps => (
                      <tr key={ps.id} className="table-row">
                        <td>
                          <div className="flex items-center gap-2.5">
                            <Avatar name={ps.employee_name} size="sm" />
                            <div>
                              <p className="text-sm font-semibold text-neutral-800">{ps.employee_name}</p>
                              <p className="text-xs text-neutral-400">{ps.department}</p>
                            </div>
                          </div>
                        </td>
                        <td className="font-medium text-neutral-700">{ps.pay_period}</td>
                        <td className="font-semibold text-neutral-800">{fmtKES(ps.gross_salary)}</td>
                        <td className="text-red-600 text-sm">{fmtKES(ps.paye_tax)}</td>
                        <td className="text-red-500 text-sm">{fmtKES(ps.nhif)}</td>
                        <td className="text-red-500 text-sm">{fmtKES(ps.nssf)}</td>
                        <td className="font-bold text-brand-700">{fmtKES(ps.net_salary)}</td>
                        <td className="text-neutral-400 text-xs">{format(new Date(ps.issue_date), 'd MMM yyyy')}</td>
                        <td>
                          <div className="flex items-center gap-1.5">
                            <button onClick={() => handleDownload(ps)} disabled={downloading === ps.id}
                              className="btn-outline btn-sm btn-icon disabled:opacity-50" title="Download PDF">
                              {downloading === ps.id ? <Loader2 size={13} className="animate-spin" /> : <Download size={13} />}
                            </button>
                            <button onClick={() => handleDelete(ps)} disabled={deleting === ps.id}
                              className="btn-danger btn-sm btn-icon disabled:opacity-50" title="Delete payslip">
                              <Trash2 size={13} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {/* Mobile cards */}
              <div className="md:hidden flex flex-col gap-3">
                {payslips.map(ps => (
                  <div key={ps.id} className="bg-neutral-50 rounded-xl p-4">
                    <div className="flex items-center justify-between gap-3 mb-3">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <Avatar name={ps.employee_name} size="sm" />
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-neutral-800 truncate">{ps.employee_name}</p>
                          <p className="text-xs text-neutral-400 truncate">{ps.department}</p>
                        </div>
                      </div>
                      <div className="flex gap-1.5 flex-shrink-0">
                        <button onClick={() => handleDownload(ps)} disabled={downloading === ps.id}
                          className="btn-outline btn-sm btn-icon disabled:opacity-50" title="Download">
                          {downloading === ps.id ? <Loader2 size={13} className="animate-spin" /> : <Download size={13} />}
                        </button>
                        <button onClick={() => handleDelete(ps)} disabled={deleting === ps.id}
                          className="btn-danger btn-sm btn-icon disabled:opacity-50" title="Delete">
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-xs">
                      <div><span className="text-neutral-400">Period: </span><span className="font-medium text-neutral-700">{ps.pay_period}</span></div>
                      <div><span className="text-neutral-400">Gross: </span><span className="font-semibold text-neutral-800">{fmtKES(ps.gross_salary)}</span></div>
                      <div><span className="text-neutral-400">PAYE: </span><span className="text-red-600">{fmtKES(ps.paye_tax)}</span></div>
                      <div><span className="text-neutral-400">Net Pay: </span><span className="font-bold text-brand-700">{fmtKES(ps.net_salary)}</span></div>
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
        </Card>
      )}

      
      {/* ── Salaries tab ── */}
      {activeTab === 'salaries' && (
        <SalaryPanel employees={employees} />
      )}

      {/* ── Generate tab ── */}
      {activeTab === 'generate' && (
        <GeneratePanel employees={employees} onSuccess={() => { refetch(); setActiveTab('payslips'); }} />
      )}

    </div>
  );
}
