import { useState, useCallback } from 'react';
import { leaveApi } from '../../api/client';
import { useFetch, useAction } from '../../hooks';
import { Card, Badge, Avatar, Button, Empty, PageSpinner, Modal, Alert } from '../../components/common';
import { CheckCircle2, XCircle, CalendarDays } from 'lucide-react';
import { format } from 'date-fns';
import toast from 'react-hot-toast';

const fmtDate = (d) => format(new Date(d), 'd MMM yyyy');

export default function AdminLeave() {
  const [status, setStatus]       = useState('pending');
  const [reviewTarget, setTarget] = useState(null);
  const [note, setNote]           = useState('');
  const [noteError, setNoteError] = useState('');

  const fetchLeaves = useCallback(() => {
    const params = status !== 'all' ? { status } : {};
    return leaveApi.list(params);
  }, [status]);

  const { data, loading, refetch } = useFetch(fetchLeaves, [status]);
  const { execute: review, loading: reviewing } = useAction(
    (id, payload) => leaveApi.review(id, payload)
  );

  const leaves = data?.requests || [];

  const handleReview = async () => {
    setNoteError('');
    try {
      await review(reviewTarget.leave.id, { status: reviewTarget.action, reviewNote: note });
      toast.success(`Leave request ${reviewTarget.action}!`);
      setTarget(null);
      setNote('');
      refetch();
    } catch (err) {
      setNoteError(err.response?.data?.error || 'Failed to update request.');
    }
  };

  const TABS = [
    { key: 'pending',  label: 'Pending'  },
    { key: 'approved', label: 'Approved' },
    { key: 'rejected', label: 'Rejected' },
    { key: 'all',      label: 'All'      },
  ];

  return (
    <div className="fade-in">
      <div className="page-header">
        <div>
          <h1 className="page-title">Leave Requests</h1>
          <p className="page-subtitle">Review and manage employee leave applications</p>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-1.5 sm:gap-2 mb-6 bg-neutral-200 p-1 rounded-xl w-fit flex-wrap">
        {TABS.map(t => (
          <button key={t.key} onClick={() => setStatus(t.key)}
            className={`px-3 sm:px-4 py-1.5 rounded-lg text-sm font-semibold transition-all ${status === t.key ? 'bg-white text-neutral-900 shadow-sm' : 'text-neutral-500 hover:text-neutral-700'}`}>
            {t.label}
          </button>
        ))}
      </div>

      <Card>
        {loading ? <PageSpinner /> : leaves.length === 0 ? (
          <Empty icon={CalendarDays} title={`No ${status === 'all' ? '' : status} leave requests`} description="Nothing to show here." />
        ) : (
          <>
            {/* Desktop table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full">
                <thead><tr className="table-head">
                  {['Employee', 'Type', 'Period', 'Days', 'Reason', 'Applied', 'Status', 'Actions'].map(h =>
                    <th key={h}>{h}</th>
                  )}
                </tr></thead>
                <tbody>
                  {leaves.map(leave => (
                    <tr key={leave.id} className="table-row">
                      <td>
                        <div className="flex items-center gap-2.5">
                          <Avatar name={leave.employee_name} size="sm" />
                          <div>
                            <p className="text-sm font-semibold text-neutral-800">{leave.employee_name}</p>
                            <p className="text-xs text-neutral-400">{leave.department}</p>
                          </div>
                        </div>
                      </td>
                      <td className="font-medium text-neutral-700">{leave.leave_type_name}</td>
                      <td className="text-xs text-neutral-500 whitespace-nowrap">{fmtDate(leave.start_date)} – {fmtDate(leave.end_date)}</td>
                      <td className="font-bold text-neutral-800">{leave.days_requested}</td>
                      <td className="text-neutral-500 max-w-[140px] truncate text-xs" title={leave.reason}>{leave.reason}</td>
                      <td className="text-xs text-neutral-400 whitespace-nowrap">{fmtDate(leave.applied_on)}</td>
                      <td>
                        <div>
                          <Badge status={leave.status} />
                          {leave.review_note && (
                            <p className="text-xs text-neutral-400 mt-1 italic truncate max-w-[100px]" title={leave.review_note}>{leave.review_note}</p>
                          )}
                        </div>
                      </td>
                      <td>
                        {leave.status === 'pending' ? (
                          <div className="flex gap-1.5">
                            <button onClick={() => setTarget({ leave, action: 'approved' })}
                              className="w-7 h-7 flex items-center justify-center rounded-lg bg-brand-50 hover:bg-brand-100 text-brand-600 transition-colors"
                              title="Approve">
                              <CheckCircle2 size={15} />
                            </button>
                            <button onClick={() => setTarget({ leave, action: 'rejected' })}
                              className="w-7 h-7 flex items-center justify-center rounded-lg bg-red-50 hover:bg-red-100 text-red-500 transition-colors"
                              title="Reject">
                              <XCircle size={15} />
                            </button>
                          </div>
                        ) : (
                          <span className="text-xs text-neutral-300">—</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile cards */}
            <div className="md:hidden flex flex-col gap-3">
              {leaves.map(leave => (
                <div key={leave.id} className="bg-neutral-50 rounded-xl p-4">
                  <div className="flex items-start justify-between gap-2 mb-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Avatar name={leave.employee_name} size="sm" />
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-neutral-800 truncate">{leave.employee_name}</p>
                        <p className="text-xs text-neutral-400 truncate">{leave.department}</p>
                      </div>
                    </div>
                    <Badge status={leave.status} />
                  </div>
                  <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-xs mt-2 mb-3">
                    <div>
                      <span className="text-neutral-400">Type: </span>
                      <span className="font-medium text-neutral-700">{leave.leave_type_name}</span>
                    </div>
                    <div>
                      <span className="text-neutral-400">Days: </span>
                      <span className="font-bold text-neutral-800">{leave.days_requested}</span>
                    </div>
                    <div className="col-span-2">
                      <span className="text-neutral-400">Period: </span>
                      <span className="text-neutral-600">{fmtDate(leave.start_date)} – {fmtDate(leave.end_date)}</span>
                    </div>
                    <div className="col-span-2 truncate">
                      <span className="text-neutral-400">Reason: </span>
                      <span className="text-neutral-500 italic">{leave.reason}</span>
                    </div>
                  </div>
                  {leave.status === 'pending' && (
                    <div className="flex gap-2 mt-2">
                      <button onClick={() => setTarget({ leave, action: 'approved' })}
                        className="flex-1 flex items-center justify-center gap-1.5 py-1.5 rounded-lg bg-brand-50 hover:bg-brand-100 text-brand-600 text-xs font-semibold transition-colors">
                        <CheckCircle2 size={13} /> Approve
                      </button>
                      <button onClick={() => setTarget({ leave, action: 'rejected' })}
                        className="flex-1 flex items-center justify-center gap-1.5 py-1.5 rounded-lg bg-red-50 hover:bg-red-100 text-red-500 text-xs font-semibold transition-colors">
                        <XCircle size={13} /> Reject
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </>
        )}
      </Card>

      {/* Review modal */}
      <Modal
        open={!!reviewTarget}
        onClose={() => { setTarget(null); setNote(''); setNoteError(''); }}
        title={`${reviewTarget?.action === 'approved' ? 'Approve' : 'Reject'} Leave Request`}
        maxWidth="max-w-md"
      >
        {reviewTarget && (
          <div className="flex flex-col gap-4">
            {noteError && <Alert type="error" message={noteError} />}
            <div className="bg-neutral-50 rounded-xl p-4">
              <p className="text-sm font-bold text-neutral-800">{reviewTarget.leave.employee_name}</p>
              <p className="text-xs text-neutral-500 mt-1">{reviewTarget.leave.leave_type_name} · {reviewTarget.leave.days_requested} days</p>
              <p className="text-xs text-neutral-500">{fmtDate(reviewTarget.leave.start_date)} – {fmtDate(reviewTarget.leave.end_date)}</p>
              <p className="text-xs text-neutral-400 mt-2 italic">"{reviewTarget.leave.reason}"</p>
            </div>
            <div>
              <label className="input-label">Review Note (optional)</label>
              <textarea rows={3} className="input resize-none" placeholder="Add a note for the employee…"
                value={note} onChange={e => setNote(e.target.value)} />
            </div>
            <div className="flex gap-3">
              <Button
                variant={reviewTarget.action === 'approved' ? 'primary' : 'danger'}
                onClick={handleReview} loading={reviewing} className="flex-1 justify-center">
                {reviewTarget.action === 'approved' ? <CheckCircle2 size={15} /> : <XCircle size={15} />}
                Confirm {reviewTarget.action === 'approved' ? 'Approval' : 'Rejection'}
              </Button>
              <Button variant="secondary" onClick={() => { setTarget(null); setNote(''); }}>Cancel</Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
