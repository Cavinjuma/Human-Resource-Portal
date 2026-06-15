import { useState } from 'react';
import { useNavigate, Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { Building2, Eye, EyeOff, Loader2 } from 'lucide-react';
import toast from 'react-hot-toast';

export default function LoginPage() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const [form, setForm]       = useState({ email: '', password: '' });
  const [showPw, setShowPw]   = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError]     = useState('');

  if (user) return <Navigate to="/dashboard" replace />;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const u = await login(form.email, form.password);
      toast.success(`Welcome back, ${u.name.split(' ')[0]}!`);
      navigate('/dashboard');
    } catch (err) {
      setError(err.response?.data?.error || 'Login failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const fillDemo = (role) => {
    if (role === 'admin')    setForm({ email: 'admin@tamuhr.com',           password: 'admin123' });
    if (role === 'employee') setForm({ email: 'james.mwangi@tamuhr.com',    password: 'emp123'   });
  };

  return (
    <div className="min-h-screen flex">
      {/* ── Left panel ── */}
      <div className="hidden lg:flex w-[45%] flex-col justify-between p-12"
        style={{ background: 'linear-gradient(145deg, #051510 0%, #0a2a1a 50%, #0F6E56 100%)' }}>
        <div className="flex items-center gap-3">
            <div className="bg-[url('https://images.seeklogo.com/logo-png/22/2/tamu-logo-png_seeklogo-223317.png')] bg-cover bg-center h-80 w-80 text-white flex items-center justify-center">
                <span className="text-white font-bold text-base tracking-tight">TamuHR</span>
            </div>
        </div>

        <div>
          <h1 className="text-4xl font-bold text-white leading-tight mb-4">
            Your people.<br />All in one place.
          </h1>
          <p className="text-white/50 text-base leading-relaxed mb-10">
            Manage leave, payslips, and employee profiles — seamlessly.
          </p>
          {/* Feature pills */}
          {['Leave management & approval', 'Payslip generation & download', 'Employee self-service portal', 'Real-time HR dashboard'].map(f => (
            <div key={f} className="flex items-center gap-3 mb-3">
              <div className="w-5 h-5 rounded-full bg-brand-500/30 flex items-center justify-center flex-shrink-0">
                <div className="w-2 h-2 rounded-full bg-brand-400" />
              </div>
              <span className="text-white/70 text-sm">{f}</span>
            </div>
          ))}
        </div>

        <p className="text-white/25 text-xs">© 2026 TamuHR · Portal v1.0</p>
      </div>

      {/* ── Right panel ── */}
      <div className="flex-1 flex items-center justify-center px-6 py-12 bg-neutral-50">
        <div className="w-full max-w-md">
          <div className="lg:hidden flex items-center gap-2 mb-8">
            <Building2 size={20} className="text-brand-600" />
            <span className="text-brand-700 font-bold text-lg">TamuHR Portal</span>
          </div>

          <h2 className="text-2xl font-bold text-neutral-900 mb-1">Sign in</h2>
          <p className="text-neutral-500 text-sm mb-8">Enter your credentials to access the portal</p>

          {error && (
            <div className="flex items-start gap-3 bg-red-50 border border-red-200 text-red-700 rounded-xl px-4 py-3 text-sm mb-5">
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="flex flex-col gap-5">
            <div>
              <label className="input-label">Email Address</label>
              <input
                type="email" required autoFocus autoComplete="email"
                className="input"
                placeholder="you@tamuhr.com"
                value={form.email}
                onChange={e => setForm({ ...form, email: e.target.value })}
              />
            </div>
            <div>
              <label className="input-label">Password</label>
              <div className="relative">
                <input
                  type={showPw ? 'text' : 'password'} required autoComplete="current-password"
                  className="input pr-11"
                  placeholder="••••••••"
                  value={form.password}
                  onChange={e => setForm({ ...form, password: e.target.value })}
                />
                <button type="button" onClick={() => setShowPw(!showPw)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-neutral-600">
                  {showPw ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            <button type="submit" disabled={loading}
              className="btn-primary w-full justify-center py-3 text-base mt-1">
              {loading ? <Loader2 size={18} className="animate-spin" /> : 'Sign In'}
            </button>
          </form>

          {/* Demo shortcuts */}
          <div className="mt-7 p-4 bg-neutral-100 rounded-2xl">
            <p className="text-xs font-semibold text-neutral-500 uppercase tracking-wider mb-3">Demo Accounts</p>
            <div className="grid grid-cols-2 gap-2">
              <button onClick={() => fillDemo('employee')}
                className="flex flex-col items-start px-3 py-2.5 bg-white rounded-xl border border-neutral-200 hover:border-brand-400 hover:bg-brand-50 transition-all text-left">
                <span className="text-xs font-semibold text-neutral-700">👤 Employee</span>
                <span className="text-xs text-neutral-400 mt-0.5">James Mwangi</span>
              </button>
              <button onClick={() => fillDemo('admin')}
                className="flex flex-col items-start px-3 py-2.5 bg-white rounded-xl border border-neutral-200 hover:border-brand-400 hover:bg-brand-50 transition-all text-left">
                <span className="text-xs font-semibold text-neutral-700">🔑 HR Admin</span>
                <span className="text-xs text-neutral-400 mt-0.5">Sandra Ochieng</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
