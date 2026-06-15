import { useState, useEffect } from 'react';
import { NavLink, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import {
  LayoutDashboard, User, CalendarDays, CreditCard,
  Users, ClipboardList, DollarSign, ChevronLeft,
  ChevronRight, LogOut, Building2, Menu, X, Upload
} from 'lucide-react';
import toast from 'react-hot-toast';

const EMPLOYEE_NAV = [
  { to: '/dashboard',  label: 'Dashboard', icon: LayoutDashboard },
  { to: '/payslips',   label: 'Payslips',  icon: CreditCard },
  { to: '/leave',      label: 'Leave',     icon: CalendarDays },
  { to: '/profile',    label: 'Profile',   icon: User },
];

const ADMIN_NAV = [
  { to: '/dashboard',        label: 'Dashboard',       icon: LayoutDashboard },
  { to: '/employees',        label: 'Employees',       icon: Users },
  { to: '/leave',            label: 'Leave Requests',  icon: ClipboardList },
  { to: '/payroll',          label: 'Payroll',         icon: DollarSign },
];

export default function AppLayout({ children }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  const navItems = user?.role === 'admin' ? ADMIN_NAV : EMPLOYEE_NAV;

  // Close mobile sidebar on route change
  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);

  const handleLogout = async () => {
    await logout();
    toast.success('Signed out successfully');
    navigate('/login');
  };

  const SidebarContent = ({ mobile = false }) => (
    <>
      {/* Logo */}
      <div className={`flex items-center justify-between border-b border-white/10 ${collapsed && !mobile ? 'px-3.5 py-5' : 'px-5 py-5'}`}>
        {(!collapsed || mobile) && (
          <div>
            <div className="bg-[url('https://images.seeklogo.com/logo-png/22/2/tamu-logo-png_seeklogo-223317.png')] bg-cover bg-center h-39 text-white flex items-center justify-center">
              <span className="text-white font-bold text-base tracking-tight">TamuHR</span>
            </div>
            <p className="text-white/40 text-xs mt-0.5 pl-6">Portal</p>
          </div>
        )}
        {mobile ? (
          <button
            onClick={() => setMobileOpen(false)}
            className="w-8 h-8 flex items-center justify-center rounded-lg bg-white/8 hover:bg-white/15 text-white/60 hover:text-white transition-all flex-shrink-0 ml-auto"
          >
            <X size={15} />
          </button>
        ) : (
          <button
            onClick={() => setCollapsed(!collapsed)}
            className="w-8 h-8 flex items-center justify-center rounded-lg bg-white/8 hover:bg-white/15 text-white/60 hover:text-white transition-all flex-shrink-0"
          >
            {collapsed ? <ChevronRight size={15} /> : <ChevronLeft size={15} />}
          </button>
        )}
      </div>

      {/* Nav */}
      <nav className="flex-1 px-2.5 py-4 flex flex-col gap-1">
        {navItems.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            className={({ isActive }) =>
              `nav-item ${isActive ? 'nav-item-active' : 'nav-item-inactive'} ${collapsed && !mobile ? 'justify-center px-0' : ''}`
            }
            title={collapsed && !mobile ? label : undefined}
          >
            <Icon size={17} className="flex-shrink-0" />
            {(!collapsed || mobile) && <span>{label}</span>}
          </NavLink>
        ))}
      </nav>

      {/* User + logout */}
      <div className={`border-t border-white/10 ${collapsed && !mobile ? 'p-2.5' : 'p-3'}`}>
        {(!collapsed || mobile) && (
          <div className="flex items-center gap-2.5 px-2 py-2 mb-1">
            {user?.avatar_url ? (
              <img src={user.avatar_url} alt={user.name} className="w-8 h-8 rounded-full object-cover flex-shrink-0" />
            ) : (
              <div className="w-8 h-8 rounded-full bg-brand-600 flex items-center justify-center text-white text-xs font-bold flex-shrink-0">
                {user?.name?.split(' ').map(n => n[0]).join('').slice(0, 2)}
              </div>
            )}
            <div className="overflow-hidden">
              <p className="text-white text-xs font-semibold truncate">{user?.name}</p>
              <p className="text-white/40 text-xs capitalize">{user?.role}</p>
            </div>
          </div>
        )}
        <button
          onClick={handleLogout}
          className={`nav-item nav-item-inactive ${collapsed && !mobile ? 'justify-center px-0' : ''} w-full`}
          title={collapsed && !mobile ? 'Sign out' : undefined}
        >
          <LogOut size={16} className="flex-shrink-0" />
          {(!collapsed || mobile) && <span>Sign Out</span>}
        </button>
      </div>
    </>
  );

  return (
    <div className="flex min-h-screen bg-neutral-100">

      {/* ── Mobile overlay backdrop ── */}
      {mobileOpen && (
        <div
          className="fixed inset-0 bg-black/50 z-30 lg:hidden"
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* ── Mobile sidebar drawer ── */}
      <aside
        className={`fixed inset-y-0 left-0 w-64 bg-brand-800 flex flex-col z-40 transition-transform duration-300 lg:hidden ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <SidebarContent mobile={true} />
      </aside>

      {/* ── Desktop sidebar ── */}
      <aside className={`${collapsed ? 'w-[68px]' : 'w-60'} min-h-screen bg-brand-800 fixed flex-col flex-shrink-0 transition-all duration-250 z-20 hidden lg:flex`}>
        <SidebarContent />
      </aside>

      {/* ── Main ── */}
      <div className={`flex-1 flex flex-col min-h-screen transition-all duration-250 ${collapsed ? 'lg:ml-[68px]' : 'lg:ml-60'}`}>

        {/* ── Mobile top bar ── */}
        <header className="lg:hidden sticky top-0 z-20 bg-white border-b border-neutral-200 px-4 py-3 flex items-center gap-3 shadow-sm">
          <button
            onClick={() => setMobileOpen(true)}
            className="w-9 h-9 flex items-center justify-center rounded-xl bg-neutral-100 hover:bg-neutral-200 text-neutral-700 transition-all"
          >
            <Menu size={18} />
          </button>
          <div className="flex items-center gap-2">
            <Building2 size={16} className="text-brand-600" />
            <span className="font-bold text-brand-700 text-sm">TamuHR</span>
          </div>
          <div className="ml-auto flex items-center gap-2">
            {user?.avatar_url ? (
              <img src={user.avatar_url} alt={user.name} className="w-8 h-8 rounded-full object-cover" />
            ) : (
              <div className="w-8 h-8 rounded-full bg-brand-600 flex items-center justify-center text-white text-xs font-bold">
                {user?.name?.split(' ').map(n => n[0]).join('').slice(0, 2)}
              </div>
            )}
          </div>
        </header>

        {/* ── Page content ── */}
        <main className="flex-1 overflow-auto">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 lg:py-9">
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}
