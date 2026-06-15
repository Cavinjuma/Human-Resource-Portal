import { useAuth } from '../../context/AuthContext';
import { useFetch } from '../../hooks';
import { leaveApi, payslipApi } from '../../api/client';
import { StatCard, Card, Badge, SkeletonCard } from '../../components/common';
import { CalendarDays, CreditCard, Clock, Briefcase, ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { format } from 'date-fns';

const fmtDate = (d) => format(new Date(d), 'd MMM yyyy');
const fmtKES  = (n) => `KES ${Number(n).toLocaleString('en-KE', { minimumFractionDigits: 0 })}`;

export default function EmployeeDashboard() {
  const { user } = useAuth();

  const { data: balance, loading: bLoading } = useFetch(
    () => leaveApi.getBalance(user.id), [user.id]
  );
  const { data: leavesData, loading: lLoading } = useFetch(
    () => leaveApi.list({ limit: 4 }), []
  );
  const { data: payData, loading: pLoading } = useFetch(
    () => payslipApi.list({ limit: 3 }), []
  );

  const annual     = balance?.find(b => b.name === 'Annual');
  const latestPay  = payData?.payslips?.[0];
  const myLeaves   = leavesData?.requests || [];
  const pendingCnt = myLeaves.filter(l => l.status === 'pending').length;

  const tenureYears = user?.join_date
    ? Math.floor((Date.now() - new Date(user.join_date)) / (365.25 * 24 * 3600 * 1000))
    : null;

  return (
    <div className="fade-in">
      {/* Header */}
      <div className="mb-6 sm:mb-8">
        <h1 className="page-title">Good day, {user?.name?.split(' ')[0]} 👋</h1>
        <p className="page-subtitle">Here's your HR overview for today</p>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 mb-6 sm:mb-8">
        {bLoading ? (
          [1,2,3,4].map(i => <SkeletonCard key={i} />)
        ) : (<>
          <StatCard
            label="Leave Balance"
            value={annual ? (annual.days_per_year - annual.days_used) : '—'}
            sub="Annual days remaining"
            icon={CalendarDays}
            accent="brand"
          />
          <StatCard
            label="Pending"
            value={pendingCnt}
            sub="Awaiting approval"
            icon={Clock}
            accent="amber"
          />
          <StatCard
            label="Net Salary"
            value={latestPay ? fmtKES(latestPay.net_salary) : '—'}
            sub={latestPay?.pay_period || 'Latest payslip'}
            icon={CreditCard}
            accent="blue"
          />
          <StatCard
            label="Tenure"
            value={tenureYears !== null ? `${tenureYears} yr${tenureYears !== 1 ? 's' : ''}` : '—'}
            sub={user?.join_date ? `Since ${fmtDate(user.join_date)}` : ''}
            icon={Briefcase}
            accent="purple"
          />
        </>)}
      </div>

      {/* Two column */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6">

        {/* Recent leaves */}
        <Card>
          <div className="flex items-center justify-between mb-4 sm:mb-5">
            <h2 className="font-bold text-neutral-800 text-sm sm:text-base">Recent Leave Requests</h2>
            <Link to="/leave" className="text-xs text-brand-600 hover:text-brand-700 font-semibold flex items-center gap-1 flex-shrink-0">
              View all <ArrowRight size={12} />
            </Link>
          </div>
          {lLoading ? (
            <div className="flex flex-col gap-3">{[1,2,3].map(i => <div key={i} className="skeleton h-12 rounded-lg" />)}</div>
          ) : myLeaves.length === 0 ? (
            <p className="text-sm text-neutral-400 text-center py-6">No leave requests yet.</p>
          ) : (
            <div className="divide-y divide-neutral-100">
              {myLeaves.map(leave => (
                <div key={leave.id} className="flex items-center justify-between py-3 gap-2">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-neutral-800 truncate">{leave.leave_type_name} Leave</p>
                    <p className="text-xs text-neutral-400">{fmtDate(leave.start_date)} · {leave.days_requested} day{leave.days_requested > 1 ? 's' : ''}</p>
                  </div>
                  <Badge status={leave.status} />
                </div>
              ))}
            </div>
          )}
        </Card>

        {/* Recent payslips */}
        <Card>
          <div className="flex items-center justify-between mb-4 sm:mb-5">
            <h2 className="font-bold text-neutral-800 text-sm sm:text-base">Recent Payslips</h2>
            <Link to="/payslips" className="text-xs text-brand-600 hover:text-brand-700 font-semibold flex items-center gap-1 flex-shrink-0">
              View all <ArrowRight size={12} />
            </Link>
          </div>
          {pLoading ? (
            <div className="flex flex-col gap-3">{[1,2,3].map(i => <div key={i} className="skeleton h-12 rounded-lg" />)}</div>
          ) : !payData?.payslips?.length ? (
            <p className="text-sm text-neutral-400 text-center py-6">No payslips yet.</p>
          ) : (
            <div className="divide-y divide-neutral-100">
              {payData.payslips.map(ps => (
                <div key={ps.id} className="flex items-center justify-between py-3 gap-2">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-neutral-800 truncate">{ps.pay_period}</p>
                    <p className="text-xs text-neutral-400">Net: <span className="text-brand-600 font-semibold">{fmtKES(ps.net_salary)}</span></p>
                  </div>
                  <Link
                    to="/payslips"
                    className="btn-outline btn-sm text-xs flex-shrink-0"
                  >
                    View
                  </Link>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
