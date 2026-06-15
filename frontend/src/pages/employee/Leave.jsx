import { useState, useCallback } from 'react';
import { useAuth } from '../../context/AuthContext';
import { leaveApi } from '../../api/client';
import { useFetch, useAction } from '../../hooks';
import { Card, Badge, Button, Modal, Select, Textarea, Alert, Empty, PageSpinner } from '../../components/common';
import { CalendarPlus, CalendarDays, XCircle } from 'lucide-react';
import { format, differenceInBusinessDays } from 'date-fns';
import toast from 'react-hot-toast';

const fmtDate = (d) => format(new Date(d), 'd MMM yyyy');

export default function LeavePage() {
  const { user } = useAuth();
  const [showModal, setShowModal]   = useState(false);
  const [filterStatus, setFilter]   = useState('all');
  const [form, setForm] = useState({ leaveTypeId: '', startDate: '', endDate: '', reason: '' });
  const [formError, setFormError]   = useState('');

  const { data: balance, loading: bLoad, refetch: refetchBalance } = useFetch(
    () => leaveApi.getBalance(user.id), [user.id]
  );
  const { data: types } = useFetch(() => leaveApi.getTypes(), []);

  const fetchLeaves = useCallback(() => {
    const params = filterStatus !== 'all' ? { status: filterStatus } : {};
    return leaveApi.list(params);
  }, [filterStatus]);

  const { data: leavesData, loading: lLoad, refetch: refetchLeaves } = useFetch(fetchLeaves, [filterStatus]);
  const { execute: apply,  loading: applying  } = useAction(leaveApi.apply);
  const { execute: cancel, loading: cancelling } = useAction((id) => leaveApi.cancel(id));

  const leaves = leavesData?.requests || [];

  const calcDays = () => {
    if (!form.startDate || !form.endDate) return 0;
    const days = differenceInBusinessDays(new Date(form.endDate), new Date(form.startDate)) + 1;
    return Math.max(0, days);
  };

  const handleApply = async () => {
    setFormError('');
    if (!form.leaveTypeId || !form.startDate || !form.endDate || !form.reason.trim()) {
      setFormError('Please fill in all fields.');
      return;
    }
    try {
      await apply({ ...form, leaveTypeId: parseInt(form.leaveTypeId) });
      toast.success('Leave application submitted!');
      setShowModal(false);
      setForm({ leaveTypeId: '', startDate: '', endDate: '', reason: '' });
      refetchLeaves();
      refetchBalance();
    } catch (err) {
      setFormError(err.response?.data?.error || 'Failed to submit application.');
    }
  };

  const handleCancel = async (id) => {
    if (!confirm('Cancel this leave request?')) return;
    try {
      await cancel(id);
      toast.success('Leave request cancelled.');
      refetchLeaves();
      refetchBalance();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Could not cancel.');
    }
  };

  const balanceColors = [
    { accent: 'bg-brand-500', bg: 'bg-brand-50', text: 'text-brand-700' },
    { accent: 'bg-blue-500',  bg: 'bg-blue-50',  text: 'text-blue-700'  },
    { accent: 'bg-purple-500',bg: 'bg-purple-50', text: 'text-purple-700'},
    { accent: 'bg-amber-500', bg: 'bg-amber-50',  text: 'text-amber-700' },
  ];

  const annualBalance = balance?.filter(b => b.name?.toLowerCase() === 'annual') || [];
  const STATUSES = ['all', 'pending', 'approved', 'rejected', 'cancelled'];

  return (
    <div className="fade-in">
      <div className="page-header">
        <div>
          <h1 className="page-title">Leave Management</h1>
          <p className="page-subtitle">View balances and manage your leave requests</p>
        </div>
        <Button variant="primary" onClick={() => setShowModal(true)}>
          <CalendarPlus size={16} />
          <span className="hidden xs:inline">Apply for Leave</span>
          <span className="xs:hidden">Apply</span>
        </Button>
      </div>

      {/* Balance card */}
      <div className="mb-6 sm:mb-8">
        {bLoad ? (
          <div className="skeleton h-24 sm:h-28 rounded-2xl" />
        ) : annualBalance.length === 0 ? (
          <div className="text-center text-neutral-500 text-sm py-4">
            No annual leave balance data available.
          </div>
        ) : (
          annualBalance.map((b, i) => {
            const c = balanceColors[i % balanceColors.length];
            const remaining = Math.max(0, b.days_per_year - b.days_used - b.days_pending);
            const pct = b.days_per_year > 0 ? Math.min(100, (b.days_used / b.days_per_year) * 100) : 0;
            return (
              <div key={b.id} className="bg-white border border-neutral-200 rounded-2xl p-4 shadow-card">
                <div className="flex items-center justify-between mb-2">
                  <p className="text-xs font-bold text-neutral-600 truncate">{b.name}</p>
                  {b.days_pending > 0 && <p className="text-xs text-amber-500 font-medium">{b.days_pending} pending</p>}
                </div>
                <p className={`text-2xl font-bold ${c.text} mb-2`}>{remaining} <span className="text-sm font-normal text-neutral-400">days remaining</span></p>
                <div className="h-1.5 bg-neutral-100 rounded-full overflow-hidden mb-1.5">
                  <div className={`h-full ${c.accent} rounded-full`} style={{ width: `${pct}%` }} />
                </div>
                <p className="text-xs text-neutral-400">{b.days_used}/{b.days_per_year} days used</p>
              </div>
            );
          })
        )}
      </div>

      {/* History */}
      <Card>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
          <h2 className="font-bold text-neutral-800">Leave History</h2>
          {/* Filter pills — wrap on mobile */}
          <div className="flex flex-wrap gap-1.5">
            {STATUSES.map(s => (
              <button key={s} onClick={() => setFilter(s)}
                className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-all ${filterStatus === s ? 'bg-brand-600 text-white' : 'bg-neutral-100 text-neutral-500 hover:bg-neutral-200'}`}>
                {s.charAt(0).toUpperCase() + s.slice(1)}
              </button>
            ))}
          </div>
        </div>

        {lLoad ? <PageSpinner /> : leaves.length === 0 ? (
          <Empty icon={CalendarDays} title="No leave requests" description="Apply for leave using the button above." />
        ) : (
          <>
            {/* Desktop table */}
            <div className="hidden sm:block overflow-x-auto">
              <table className="w-full">
                <thead><tr className="table-head">
                  {['Type', 'Period', 'Days', 'Reason', 'Status', 'Applied', ''].map(h =>
                    <th key={h}>{h}</th>
                  )}
                </tr></thead>
                <tbody>
                  {leaves.map(leave => (
                    <tr key={leave.id} className="table-row">
                      <td className="font-semibold text-neutral-800">{leave.leave_type_name}</td>
                      <td className="text-neutral-600 whitespace-nowrap">{fmtDate(leave.start_date)} – {fmtDate(leave.end_date)}</td>
                      <td className="font-bold text-neutral-800">{leave.days_requested}</td>
                      <td className="text-neutral-500 max-w-[160px] truncate">{leave.reason}</td>
                      <td><Badge status={leave.status} /></td>
                      <td className="text-neutral-400 whitespace-nowrap">{fmtDate(leave.applied_on)}</td>
                      <td>
                        {leave.status === 'pending' && (
                          <button onClick={() => handleCancel(leave.id)} disabled={cancelling}
                            className="btn-ghost btn-sm text-red-500 hover:text-red-700 hover:bg-red-50">
                            <XCircle size={14} />
                          </button>
                        )}
                        {leave.review_note && (
                          <span className="text-xs text-neutral-400 italic" title={leave.review_note}>Note ℹ</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile cards */}
            <div className="sm:hidden flex flex-col gap-3">
              {leaves.map(leave => (
                <div key={leave.id} className="bg-neutral-50 rounded-xl p-4">
                  <div className="flex items-start justify-between mb-2">
                    <div>
                      <p className="text-sm font-semibold text-neutral-800">{leave.leave_type_name} Leave</p>
                      <p className="text-xs text-neutral-400 mt-0.5">{fmtDate(leave.start_date)} – {fmtDate(leave.end_date)}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge status={leave.status} />
                      {leave.status === 'pending' && (
                        <button onClick={() => handleCancel(leave.id)} disabled={cancelling}
                          className="text-red-400 hover:text-red-600 transition-colors">
                          <XCircle size={16} />
                        </button>
                      )}
                    </div>
                  </div>
                  <div className="flex gap-4 text-xs text-neutral-500 mt-1">
                    <span><span className="font-medium">{leave.days_requested}</span> days</span>
                    <span className="truncate max-w-[160px] italic">{leave.reason}</span>
                  </div>
                  {leave.review_note && (
                    <p className="text-xs text-neutral-400 mt-1 italic">Note: {leave.review_note}</p>
                  )}
                </div>
              ))}
            </div>
          </>
        )}
      </Card>

      {/* Apply Modal */}
      <Modal open={showModal} onClose={() => { setShowModal(false); setFormError(''); }} title="Apply for Leave" maxWidth="max-w-xl">
        {formError && <Alert type="error" message={formError} onDismiss={() => setFormError('')} className="mb-4" />}
        <div className="flex flex-col gap-4">
          <Select label="Leave Type" value={form.leaveTypeId} onChange={e => setForm({ ...form, leaveTypeId: e.target.value })}>
            <option value="">— Select type —</option>
            {types?.map(t => <option key={t.id} value={t.id}>{t.name} ({t.days_per_year} days/yr)</option>)}
          </Select>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="input-label">
                Start Date {form.startDate && form.endDate && <span className="text-brand-600 normal-case">({calcDays()} day{calcDays() !== 1 ? 's' : ''})</span>}
              </label>
              <input type="date" className="input" value={form.startDate}
                onChange={e => setForm({ ...form, startDate: e.target.value })}
                min={format(new Date(), 'yyyy-MM-dd')} />
            </div>
            <div>
              <label className="input-label">End Date</label>
              <input type="date" className="input" value={form.endDate}
                onChange={e => setForm({ ...form, endDate: e.target.value })}
                min={form.startDate || format(new Date(), 'yyyy-MM-dd')} />
            </div>
          </div>
          <Textarea label="Reason" rows={3} placeholder="Briefly describe the reason for your leave…"
            value={form.reason} onChange={e => setForm({ ...form, reason: e.target.value })} />
          <div className="flex gap-3 mt-2">
            <Button variant="primary" onClick={handleApply} loading={applying} className="flex-1 justify-center">Submit Application</Button>
            <Button variant="secondary" onClick={() => { setShowModal(false); setFormError(''); }}>Cancel</Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
