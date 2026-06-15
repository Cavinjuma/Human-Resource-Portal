import { useFetch } from '../../hooks';
import { employeeApi, leaveApi, payslipApi } from '../../api/client';
import { StatCard, Card, Badge, Avatar, PageSpinner } from '../../components/common';
import { Users, Clock, CheckCircle, Building2, ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { format } from 'date-fns';


const fmtDate = (d) => format(new Date(d), 'd MMM yyyy');

export default function AdminDashboard() {
  const { data: empData,   loading: eLoad } = useFetch(() => employeeApi.list({ limit: 100 }), []);
  const { data: leaveData, loading: lLoad } = useFetch(() => leaveApi.list({ limit: 100 }), []);
  const { data: payData,   loading: pLoad } = useFetch(() => payslipApi.list({ limit: 100 }), []);

  const employees    = empData?.employees || [];
  const allLeaves    = leaveData?.requests || [];
  const pending      = allLeaves.filter(l => l.status === 'pending');
  const approved     = allLeaves.filter(l => l.status === 'approved');
  const departments  = [...new Set(employees.map(e => e.department).filter(Boolean))];

  if (eLoad || lLoad) return <PageSpinner />;

  return (
    <div className="fade-in">
      <div className="mb-6 sm:mb-8">
        <h1 className="page-title">HR Dashboard</h1>
        <p className="page-subtitle">Workforce overview — {new Date().toLocaleDateString('en-KE', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</p>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 mb-6 sm:mb-8">
        <StatCard label="Employees"       value={empData?.total || 0}  sub="Active staff"       icon={Users}       accent="brand"  />
        <StatCard label="Pending Leaves"  value={pending.length}        sub="Awaiting review"    icon={Clock}       accent="amber"  />
        <StatCard label="Approved Leaves" value={approved.length}       sub="This year"          icon={CheckCircle} accent="blue"   />
        <StatCard label="Departments"     value={departments.length}    sub="Active"             icon={Building2}   accent="purple" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 sm:gap-6">
        {/* Pending leaves — main card */}
        <Card className="lg:col-span-2">
          <div className="flex items-center justify-between mb-4 sm:mb-5">
            <h2 className="font-bold text-neutral-800 text-sm sm:text-base">Pending Leave Requests</h2>
            <Link to="/leave" className="text-xs text-brand-600 hover:underline font-semibold flex items-center gap-1 flex-shrink-0">
              Manage all <ArrowRight size={12} />
            </Link>
          </div>
          {pending.length === 0 ? (
            <p className="text-sm text-neutral-400 text-center py-8">✓ No pending leave requests</p>
          ) : (
            <>
              {/* Desktop table */}
              <div className="hidden sm:block overflow-x-auto">
                <table className="w-full">
                  <thead><tr className="table-head">
                    {['Employee', 'Type', 'Period', 'Days', 'Status'].map(h => <th key={h}>{h}</th>)}
                  </tr></thead>
                  <tbody>
                    {pending.slice(0, 6).map(leave => (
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
                        <td>{leave.leave_type_name}</td>
                        <td className="text-neutral-500 text-xs">{fmtDate(leave.start_date)} – {fmtDate(leave.end_date)}</td>
                        <td className="font-bold">{leave.days_requested}</td>
                        <td><Badge status="pending" /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {/* Mobile list */}
              <div className="sm:hidden divide-y divide-neutral-100">
                {pending.slice(0, 6).map(leave => (
                  <div key={leave.id} className="py-3 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Avatar name={leave.employee_name} size="sm" />
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-neutral-800 truncate">{leave.employee_name}</p>
                        <p className="text-xs text-neutral-400">{leave.leave_type_name} · {leave.days_requested}d</p>
                      </div>
                    </div>
                    <Badge status="pending" />
                  </div>
                ))}
              </div>
            </>
          )}
        </Card>

        {/* Quick stats column */}
        <div className="flex flex-col gap-4">
          <Card>
            <h3 className="font-bold text-sm text-neutral-700 mb-4">Department Breakdown</h3>
            <div className="flex flex-col gap-2">
              {departments.map(dept => {
                const count = employees.filter(e => e.department === dept).length;
                const pct   = Math.round((count / employees.length) * 100);
                return (
                  <div key={dept}>
                    <div className="flex justify-between text-xs mb-1">
                      <span className="text-neutral-600 font-medium truncate">{dept}</span>
                      <span className="text-neutral-400">{count}</span>
                    </div>
                    <div className="h-1.5 bg-neutral-100 rounded-full overflow-hidden">
                      <div className="h-full bg-brand-500 rounded-full" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          </Card>

          <Card>
            <h3 className="font-bold text-sm text-neutral-700 mb-3">Leave by Status</h3>
            {[
              { label: 'Pending',  val: pending.length,   color: 'bg-amber-400' },
              { label: 'Approved', val: approved.length,  color: 'bg-brand-500' },
              { label: 'Rejected', val: allLeaves.filter(l => l.status === 'rejected').length, color: 'bg-red-400' },
            ].map(({ label, val, color }) => (
              <div key={label} className="flex items-center gap-3 py-2 border-b border-neutral-100 last:border-0">
                <div className={`w-2.5 h-2.5 rounded-full ${color} flex-shrink-0`} />
                <span className="text-sm text-neutral-600 flex-1">{label}</span>
                <span className="text-sm font-bold text-neutral-800">{val}</span>
              </div>
            ))}
          </Card>
        </div>
      </div>

      {/* Recent employees */}
      <Card className="mt-4 sm:mt-6">
        <div className="flex items-center justify-between mb-4 sm:mb-5">
          <h2 className="font-bold text-neutral-800 text-sm sm:text-base">Recent Employees</h2>
          <Link to="/employees" className="text-xs text-brand-600 hover:underline font-semibold flex items-center gap-1">
            View all <ArrowRight size={12} />
          </Link>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          {employees.slice(0, 4).map(emp => (
            <div key={emp.id} className="bg-neutral-50 rounded-2xl p-4 flex items-center gap-3">
              <Avatar name={emp.name} size="md" />
              <div className="overflow-hidden">
                <p className="text-sm font-bold text-neutral-800 truncate">{emp.name}</p>
                <p className="text-xs text-neutral-400 truncate">{emp.position}</p>
                <span className="badge bg-brand-50 text-brand-700 mt-1">{emp.employee_id}</span>
              </div>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}
