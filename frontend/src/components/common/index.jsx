import { forwardRef } from 'react';
import { Loader2 } from 'lucide-react';

// ── Avatar ────────────────────────────────────────────────────────────────────
export const Avatar = ({ name = '', url = '', size = 'md', className = '' }) => {
  const initials = name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);
  const sizes = { sm: 'w-8 h-8 text-xs', md: 'w-10 h-10 text-sm', lg: 'w-14 h-14 text-lg', xl: 'w-20 h-20 text-2xl' };
  return (
    <div className={`${sizes[size]} rounded-full bg-brand-600 text-white flex items-center justify-center font-bold flex-shrink-0 overflow-hidden ${className}`}>
      {url ? <img src={url} alt={name} className="w-full h-full object-cover" /> : (initials || '?')}
    </div>
  );
};

// ── Badge ─────────────────────────────────────────────────────────────────────
export const Badge = ({ status, label }) => {
  const map = {
    approved:  'badge-approved',
    pending:   'badge-pending',
    rejected:  'badge-rejected',
    cancelled: 'badge-cancelled',
    active:    'badge-approved',
    inactive:  'badge-cancelled',
  };
  return <span className={map[status] || 'badge bg-neutral-200 text-neutral-600'}>{label || status}</span>;
};

// ── Button ────────────────────────────────────────────────────────────────────
export const Button = forwardRef(({ children, variant = 'primary', size = '', loading = false, className = '', ...props }, ref) => {
  const variants = {
    primary:   'btn-primary',
    secondary: 'btn-secondary',
    outline:   'btn-outline',
    danger:    'btn-danger',
    ghost:     'btn-ghost',
  };
  return (
    <button ref={ref} className={`${variants[variant]} ${size === 'sm' ? 'btn-sm' : ''} ${className}`} disabled={loading || props.disabled} {...props}>
      {loading ? <Loader2 size={15} className="animate-spin" /> : null}
      {children}
    </button>
  );
});
Button.displayName = 'Button';

// ── Input ─────────────────────────────────────────────────────────────────────
export const Input = forwardRef(({ label, error, className = '', ...props }, ref) => (
  <div className="flex flex-col gap-1.5">
    {label && <label className="input-label">{label}</label>}
    <input ref={ref} className={`input ${error ? 'input-error' : ''} ${className}`} {...props} />
    {error && <p className="text-xs text-red-500 mt-0.5">{error}</p>}
  </div>
));
Input.displayName = 'Input';

// ── Select ────────────────────────────────────────────────────────────────────
export const Select = forwardRef(({ label, error, children, className = '', ...props }, ref) => (
  <div className="flex flex-col gap-1.5">
    {label && <label className="input-label">{label}</label>}
    <select ref={ref} className={`input ${error ? 'input-error' : ''} ${className}`} {...props}>
      {children}
    </select>
    {error && <p className="text-xs text-red-500 mt-0.5">{error}</p>}
  </div>
));
Select.displayName = 'Select';

// ── Textarea ──────────────────────────────────────────────────────────────────
export const Textarea = forwardRef(({ label, error, className = '', ...props }, ref) => (
  <div className="flex flex-col gap-1.5">
    {label && <label className="input-label">{label}</label>}
    <textarea ref={ref} className={`input resize-none ${error ? 'input-error' : ''} ${className}`} {...props} />
    {error && <p className="text-xs text-red-500 mt-0.5">{error}</p>}
  </div>
));
Textarea.displayName = 'Textarea';

// ── Card ──────────────────────────────────────────────────────────────────────
export const Card = ({ children, className = '', ...props }) => (
  <div className={`card ${className}`} {...props}>{children}</div>
);

// ── Stat Card ─────────────────────────────────────────────────────────────────
export const StatCard = ({ label, value, sub, icon: Icon, accent = 'brand' }) => {
  const colors = {
    brand:  'bg-brand-50 text-brand-600',
    amber:  'bg-amber-50 text-amber-600',
    blue:   'bg-blue-50 text-blue-600',
    red:    'bg-red-50 text-red-600',
    purple: 'bg-purple-50 text-purple-600',
  };
  return (
    <div className="stat-card">
      <div className="flex items-start justify-between mb-2">
        <span className="text-xs font-semibold text-neutral-500 uppercase tracking-wider leading-tight">{label}</span>
        {Icon && <div className={`p-2 rounded-lg flex-shrink-0 ${colors[accent]}`}><Icon size={16} /></div>}
      </div>
      <span className={`text-2xl sm:text-3xl font-bold tracking-tight ${accent === 'brand' ? 'text-brand-600' : accent === 'amber' ? 'text-amber-600' : accent === 'blue' ? 'text-blue-600' : accent === 'red' ? 'text-red-600' : 'text-purple-600'}`}>
        {value ?? '—'}
      </span>
      {sub && <span className="text-xs text-neutral-400 mt-1 leading-tight">{sub}</span>}
    </div>
  );
};

// ── Modal ─────────────────────────────────────────────────────────────────────
export const Modal = ({ open, onClose, title, children, maxWidth = 'max-w-lg' }) => {
  if (!open) return null;
  return (
    <div className="modal-overlay" onClick={onClose}>
      <div
        className={`bg-white shadow-modal w-full ${maxWidth} fade-in`}
        style={{ borderRadius: 'inherit' }}
        onClick={e => e.stopPropagation()}
      >
        {title && (
          <div className="flex items-center justify-between px-5 sm:px-7 pt-5 sm:pt-6 pb-4 border-b border-neutral-200">
            <h2 className="text-lg font-bold text-neutral-900">{title}</h2>
            <button onClick={onClose} className="w-8 h-8 flex items-center justify-center rounded-lg hover:bg-neutral-100 text-neutral-400 text-xl">&times;</button>
          </div>
        )}
        <div className="p-5 sm:p-7">{children}</div>
      </div>
    </div>
  );
};

// ── Empty state ────────────────────────────────────────────────────────────────
export const Empty = ({ icon: Icon, title, description }) => (
  <div className="flex flex-col items-center justify-center py-12 sm:py-16 text-center">
    {Icon && <div className="w-14 h-14 bg-neutral-100 rounded-2xl flex items-center justify-center mb-4"><Icon size={24} className="text-neutral-400" /></div>}
    <p className="text-sm font-semibold text-neutral-600">{title}</p>
    {description && <p className="text-xs text-neutral-400 mt-1">{description}</p>}
  </div>
);

// ── Skeleton loaders ──────────────────────────────────────────────────────────
export const Skeleton = ({ className = '' }) => <div className={`skeleton ${className}`} />;

export const SkeletonCard = () => (
  <div className="card flex flex-col gap-3">
    <Skeleton className="h-4 w-1/3" />
    <Skeleton className="h-8 w-1/2" />
    <Skeleton className="h-3 w-2/3" />
  </div>
);

// ── Alert ─────────────────────────────────────────────────────────────────────
export const Alert = ({ type = 'error', message, onDismiss }) => {
  if (!message) return null;
  const styles = {
    error:   'bg-red-50   border-red-300   text-red-700',
    success: 'bg-brand-50 border-brand-300 text-brand-700',
    warning: 'bg-amber-50 border-amber-300 text-amber-700',
    info:    'bg-blue-50  border-blue-300  text-blue-700',
  };
  return (
    <div className={`flex items-start gap-3 px-4 py-3 rounded-xl border text-sm font-medium ${styles[type]}`}>
      <span className="flex-1">{message}</span>
      {onDismiss && <button onClick={onDismiss} className="text-lg leading-none opacity-60 hover:opacity-100">&times;</button>}
    </div>
  );
};

// ── Page spinner ─────────────────────────────────────────────────────────────
export const PageSpinner = () => (
  <div className="flex items-center justify-center min-h-[40vh]">
    <div className="flex flex-col items-center gap-3">
      <Loader2 size={32} className="text-brand-600 animate-spin" />
      <p className="text-sm text-neutral-500">Loading…</p>
    </div>
  </div>
);
