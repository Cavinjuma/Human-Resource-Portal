import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { employeeApi } from '../../api/client';
import { useFetch, useAction, useDebounce } from '../../hooks';
import { Card, Avatar, Button, Modal, Input, Select, Alert, Empty, PageSpinner } from '../../components/common';
import {
  Search, UserPlus, Mail, Phone, Building2, Pencil,
  Save, X, User, CreditCard, ChevronRight, Upload, Download
} from 'lucide-react';
import { format } from 'date-fns';
import toast from 'react-hot-toast';

const fmtDate = (d) => d ? format(new Date(d), 'd MMM yyyy') : '—';

const INIT_CREATE = { name: '', email: '', password: '', departmentId: '', position: '', phone: '', address: '', nextOfKin: '' };

const STATUS_INFO = {
  active:    { label: 'Active',    cls: 'bg-brand-50 text-brand-700'   },
  resigned:  { label: 'Resigned',  cls: 'bg-neutral-200 text-neutral-600' },
  expelled:  { label: 'Expelled',  cls: 'bg-red-50 text-red-700'       },
  suspended: { label: 'Suspended', cls: 'bg-amber-50 text-amber-700'   },
};

// ── Employee Card ──────────────────────────────────────────────────────────────
function EmployeeCard({ emp, onSelect }) {
  const info = STATUS_INFO[emp.status] || STATUS_INFO.active;
  return (
    <div
      className="bg-white border border-neutral-200 rounded-2xl p-4 sm:p-5 shadow-card hover:shadow-card-hover hover:-translate-y-0.5 transition-all duration-200 cursor-pointer"
      onClick={() => onSelect(emp)}
    >
      <div className="flex items-start gap-3 mb-3 sm:mb-4">
        <Avatar name={emp.name} size="md" />
        <div className="flex-1 overflow-hidden">
          <p className="font-bold text-neutral-900 truncate text-sm sm:text-base">{emp.name}</p>
          <p className="text-xs text-neutral-400 truncate">{emp.position || '—'}</p>
        </div>
        <span className={`badge ${info.cls} flex-shrink-0`}>{info.label}</span>
      </div>
      <div className="flex flex-col gap-1.5">
        {[
          [Mail,      emp.email],
          [Phone,     emp.phone || '—'],
          [Building2, emp.department || '—'],
        ].map(([Icon, val], idx) => (
          <div key={idx} className="flex items-center gap-2 text-xs text-neutral-500">
            <Icon size={12} className="flex-shrink-0 text-neutral-300" />
            <span className="truncate">{val}</span>
          </div>
        ))}
      </div>
      <div className="mt-3 pt-3 border-t border-neutral-100 flex items-center justify-between text-xs text-neutral-400">
        <span>{emp.status === 'active' ? `Joined ${fmtDate(emp.join_date)}` : `Status: ${emp.status}`}</span>
        <ChevronRight size={13} className="text-neutral-300" />
      </div>
    </div>
  );
}

// ── Edit Employee Modal (uses unified updateProfile) ──────────────────────────
function EditEmployeeModal({ emp, depts, open, onClose, onSaved }) {
  const [tab, setTab] = useState('personal');
  const [saving, setSaving] = useState(false);
  const [error, setError]   = useState('');

  const [form, setForm] = useState({
    name:          emp?.name          || '',
    email:         emp?.email         || '',
    phone:         emp?.phone         || '',
    address:       emp?.address       || '',
    next_of_kin:   emp?.next_of_kin   || '',
    position:      emp?.position      || '',
    department_id: emp?.department_id ? String(emp.department_id) : '',
    bank_name:     emp?.bank_name     || '',
    bank_branch:   emp?.bank_branch   || '',
    account_name:  emp?.account_name  || '',
    account_number: emp?.account_number|| '',
  });

  if (!emp) return null;

  const setField = (field) => (e) => setForm(f => ({ ...f, [field]: e.target.value }));

  const handleSave = async () => {
    setError('');
    if (!form.name.trim()) { setError('Full name is required.'); return; }
    if (!form.email.trim()) { setError('Email is required.'); return; }
    setSaving(true);
    try {
      const { data } = await employeeApi.updateProfile(emp.id, {
        name: form.name,
        email: form.email,
        phone: form.phone,
        address: form.address,
        next_of_kin: form.next_of_kin,
        position: form.position,
        department_id: form.department_id ? parseInt(form.department_id) : undefined,
        bank_name: form.bank_name,
        bank_branch: form.bank_branch,
        account_name: form.account_name,
        account_number: form.account_number,
      });
      toast.success(`${data.employee.name}'s profile saved.`);
      onSaved(data.employee);
      onClose();
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to save changes.');
    } finally {
      setSaving(false);
    }
  };

  const TABS = [
    { key: 'personal', label: 'Personal Details', icon: User },
    { key: 'bank',     label: 'Bank Information', icon: CreditCard },
  ];

  return (
   
    <Modal open={open} onClose={onClose} title={`Edit — ${emp.name}`} maxWidth="max-w-2xl">
      {error && <Alert type="error" message={error} onDismiss={() => setError('')} className="mb-4" />}

      <div className="flex border-b border-neutral-200 mb-5 -mt-2">
        {TABS.map(({ key, label, icon: Icon }) => (
          <button key={key} onClick={() => setTab(key)}
            className={`flex items-center gap-2 px-4 py-2.5 text-sm font-semibold border-b-2 transition-all -mb-px ${
              tab === key
                ? 'border-brand-600 text-brand-700'
                : 'border-transparent text-neutral-400 hover:text-neutral-600'
            }`}>
            <Icon size={14} />{label}
          </button>
        ))}
      </div>
      {tab === 'personal' && (
        <div className="flex flex-col gap-4">
          <div className="w-full">
            <div className="bg-neutral-50 rounded-xl p-4 divide-y divide-neutral-100">
              {[
                ['Name: ', <b key="name">{form.name?.toUpperCase() || '—'}</b>],
                ['Next of Kin: ', form.next_of_kin || '—'],
              ].map(([k, v]) => (
                <div key={k} className="flex justify-between py-2 text-sm">
                  <span className="text-neutral-500 font-semibold">{k}</span>
                  <span className="text-neutral-700">{v}</span>
                </div>
              ))}
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input label="Phone" value={form.phone} onChange={setField('phone')}
              placeholder="+254 7XX XXX XXX" />
            <Select label="Department" value={form.department_id} onChange={setField('department_id')}>
              <option value="">— No department —</option>
              {depts?.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
            </Select>
            <Input label="Email *" type="email" value={form.email} onChange={setField('email')}
              placeholder="email@company.com" />
            <Input label="Position / Job Title" value={form.position} onChange={setField('position')}
              placeholder="e.g. Software Engineer" />
          </div>
        </div>
      )}

      {tab === 'bank' && (
        <div>
          <div className="bg-blue-50 border border-blue-200 rounded-xl px-4 py-3 mb-5 text-sm text-blue-700">
            <p className="font-semibold mb-0.5">Sensitive Information</p>
            <p className="text-xs text-blue-600">Bank details are used for payroll processing. Only HR admins can view and edit this information.</p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input label="Bank Name" value={form.bank_name} onChange={setField('bank_name')}
              placeholder="e.g. KCB Bank" />
            <Input label="Branch" value={form.bank_branch} onChange={setField('bank_branch')}
              placeholder="e.g. Westlands Branch" />
            <Input label="Account Name" value={form.account_name} onChange={setField('account_name')}
              placeholder="Name as it appears on account" className="sm:col-span-2" />
            <Input label="Account Number" value={form.account_number} onChange={setField('account_number')}
              placeholder="e.g. 1234567890" className="sm:col-span-2" />
          </div>
          {(form.bank_name || form.bank_branch || form.account_name || form.account_number) && (
            <div className="mt-5 bg-neutral-50 border border-neutral-200 rounded-2xl overflow-hidden">
              <div className="px-5 py-3 border-b border-neutral-200 bg-neutral-100">
                <p className="text-xs font-bold text-neutral-600 uppercase tracking-wider">Bank Information Preview</p>
              </div>
              <div className="divide-y divide-neutral-100">
                {[
                  ['Bank Name',      form.bank_name      || '—'],
                  ['Branch',         form.bank_branch    || '—'],
                  ['Account Name',   form.account_name   || '—'],
                  ['Account Number', form.account_number || '—'],
                ].map(([k, v]) => (
                  <div key={k} className="flex justify-between items-center px-5 py-3">
                    <span className="text-sm text-neutral-500">{k}:</span>
                    <span className="text-sm font-semibold text-neutral-800">{v}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      <div className="flex flex-col sm:flex-row gap-3 mt-6 pt-5 border-t border-neutral-100">
        <Button variant="primary" onClick={handleSave} loading={saving} className="flex-1 justify-center">
          <Save size={15} /> Save Changes
        </Button>
        <Button variant="secondary" onClick={onClose} className="sm:w-auto">
          <X size={15} /> Cancel
        </Button>
      </div>
    </Modal>
  );
}

// ── Main Page ─────────────────────────────────────────────────────────────────
export default function AdminEmployees() {
  const navigate = useNavigate();
  const [search, setSearch]           = useState('');
  const [selectedDepartment, setSelectedDepartment] = useState(''); // '' = all departments
  const [tab, setTab]                 = useState('active');
  const [showAdd, setShowAdd]         = useState(false);
  const [selected, setSelected]       = useState(null);
  const [editTarget, setEditTarget]   = useState(null);
  const [createForm, setCreateForm]   = useState(INIT_CREATE);
  const [formError, setFormError]     = useState('');

  const debSearch = useDebounce(search);

  // Fetch departments list first
  const { data: depts } = useFetch(() => employeeApi.getDepartments(), []);

  // Build API params: send department NAME (not ID) because backend filters by name
  const fetchEmployees = () => {
    const params = { status: 'all' };
    if (debSearch) params.search = debSearch;
    if (selectedDepartment && tab === 'active') {
      const deptName = depts?.find(d => d.id === parseInt(selectedDepartment))?.name;
      if (deptName) params.department = deptName;
    }
    return employeeApi.list(params);
  };

  const { data: empData, loading, refetch } = useFetch(fetchEmployees, [debSearch, selectedDepartment, tab, depts]);
  const { execute: create,       loading: creating  } = useAction(employeeApi.create);
  const { execute: updateStatus, loading: updatingStatus } = useAction(
    (id, status) => employeeApi.updateStatus(id, status)
  );

  const allEmployees    = empData?.employees || [];
  const activeEmployees = allEmployees.filter(e => e.status === 'active');
  const exEmployees     = allEmployees.filter(e => e.status !== 'active');

  const groupedByStatus = exEmployees.reduce((acc, emp) => {
    if (!acc[emp.status]) acc[emp.status] = [];
    acc[emp.status].push(emp);
    return acc;
  }, {});

  const setField = (field) => (e) => setCreateForm(f => ({ ...f, [field]: e.target.value }));

  const handleCreate = async () => {
    setFormError('');
    if (!createForm.name || !createForm.email || !createForm.password) {
      setFormError('Name, email and password are required.');
      return;
    }
    try {
      await create(createForm);
      toast.success(`${createForm.name} added successfully!`);
      setShowAdd(false);
      setCreateForm(INIT_CREATE);
      refetch();
    } catch (err) {
      setFormError(err.response?.data?.error || 'Failed to create employee.');
    }
  };

  const handleStatusChange = async (e) => {
    const newStatus = e.target.value;
    try {
      await updateStatus(selected.id, newStatus);
      toast.success('Status updated');
      const updated = { ...selected, status: newStatus };
      setSelected(updated);
      refetch();
    } catch {
      toast.error('Failed to update status');
    }
  };

  const handleEditSaved = (updatedEmp) => {
    setSelected(updatedEmp);
    refetch();
  };

  const openEdit = () => {
    setEditTarget(selected);
  };

  const getDepartmentDisplay = () => {
    if (!selectedDepartment) return 'All Departments';
    const dept = depts?.find(d => d.id === parseInt(selectedDepartment));
    return dept ? dept.name : selectedDepartment;
  };

  return (
    <div className="fade-in">
      <div className="page-header">
        <div>
          <h1 className="page-title">Employees</h1>
          <p className="page-subtitle">
            {tab === 'active'
              ? `${activeEmployees.length} active employee${activeEmployees.length !== 1 ? 's' : ''} · ${getDepartmentDisplay()}`
              : `${exEmployees.length} ex-employees`}
          </p>
        </div>
        {tab === 'active' && (
          <Button variant="primary" onClick={() => setShowAdd(true)}>
            <UserPlus size={16} />
            <span className="hidden xs:inline">Add Employee</span>
            <span className="xs:hidden">Add</span>
          </Button>
        )}
        {tab === 'active' && (
          <Button variant="primary" onClick={() => navigate('/import-employees')}>
            <Download size={16} />
            <span className="hidden xs:inline">Bulk Import</span>
            <span className="xs:hidden">Import</span>
          </Button>
        )}
      </div>

      {/* Tabs */}
      <div className="flex gap-0 mb-6 border-b border-neutral-200">
        {[
          { key: 'active',      label: `Active (${allEmployees.filter(e => e.status === 'active').length})` },
          { key: 'exemployees', label: `Ex-Employees (${exEmployees.length})` },
        ].map(({ key, label }) => (
          <button key={key} onClick={() => setTab(key)}
            className={`px-3 sm:px-4 py-3 font-medium text-xs sm:text-sm transition-colors relative ${
              tab === key ? 'text-brand-600' : 'text-neutral-500 hover:text-neutral-700'
            }`}>
            {label}
            {tab === key && <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-brand-600" />}
          </button>
        ))}
      </div>

      {/* Search and Department Filter (only for active tab) */}
      <div className="flex flex-col sm:flex-row gap-3 mb-6">
        <div className="relative w-full sm:max-w-sm">
          <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-neutral-400" />
          <input className="input pl-9" placeholder="Search by name, email or ID…"
            value={search} onChange={e => setSearch(e.target.value)} />
        </div>
        {tab === 'active' && (
          <div className="w-full sm:w-64">
            <Select
              value={selectedDepartment}
              onChange={(e) => setSelectedDepartment(e.target.value)}
            >
              <option value="">All Departments</option>
              {depts?.map(dept => (
                <option key={dept.id} value={dept.id}>{dept.name}</option>
              ))}
            </Select>
          </div>
        )}
      </div>

      {loading ? (
        <PageSpinner />
      ) : tab === 'active' ? (
        activeEmployees.length === 0 ? (
          <Empty icon={Building2} title="No active employees"
            description={search ? 'Try a different search term.' : 'Add your first employee above.'} />
        ) : (
          // Flat grid – all active employees, optionally filtered by department
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4 sm:gap-5">
            {activeEmployees.map(emp => (
              <EmployeeCard key={emp.id} emp={emp} onSelect={setSelected} />
            ))}
          </div>
        )
      ) : (
        // Ex-employees tab – grouped by status
        Object.keys(groupedByStatus).length === 0 ? (
          <Empty icon={Building2} title="No ex-employees" description="All staff are currently active." />
        ) : (
          <div className="space-y-8">
            {Object.entries(groupedByStatus).map(([status, emps]) => {
              const info = STATUS_INFO[status] || STATUS_INFO.active;
              return (
                <div key={status}>
                  <div className="flex items-center gap-2 mb-4 pb-3 border-b-2 border-neutral-100">
                    <h3 className="font-bold text-lg text-neutral-800">{info.label} ({emps.length})</h3>
                    <span className={`badge ${info.cls}`}>{info.label}</span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4 sm:gap-5">
                    {emps.map(emp => (
                      <EmployeeCard key={emp.id} emp={emp} onSelect={setSelected} />
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        )
      )}

      {/* Employee Detail Modal */}
      <Modal open={!!selected && !editTarget} onClose={() => setSelected(null)}
        title="Employee Profile" maxWidth="max-w-lg">
        {selected && (
          <div>
            <div className="flex items-center gap-4 mb-5 pb-5 border-b border-neutral-100">
              <Avatar name={selected.name} url={selected.avatar_url} size="lg" />
              <div className="flex-1 min-w-0">
                <h3 className="font-bold text-neutral-900 text-lg truncate">{selected.name}</h3>
                <p className="text-sm text-neutral-500 truncate">{selected.position || '—'} · {selected.department || 'No dept'}</p>
                <div className="flex flex-wrap gap-2 mt-1.5">
                  <span className="badge bg-neutral-100 text-neutral-600">{selected.employee_id}</span>
                  <span className={`badge ${(STATUS_INFO[selected.status] || STATUS_INFO.active).cls}`}>
                    {(STATUS_INFO[selected.status] || STATUS_INFO.active).label}
                  </span>
                </div>
              </div>
            </div>

            <h4 className="text-xs font-bold text-neutral-400 uppercase tracking-wider mb-3">Personal Details</h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3 mb-5">
              {[
                ['Email',       selected.email],
                ['Phone',       selected.phone || '—'],
                ['Address',     selected.address || '—'],
                ['Next of Kin', selected.next_of_kin || '—'],
                ['Joined',      fmtDate(selected.join_date)],
                ['Department',  selected.department || '—'],
              ].map(([k, v]) => (
                <div key={k}>
                  <p className="text-xs font-bold text-neutral-400 uppercase tracking-wide">{k}</p>
                  <p className="text-sm text-neutral-800 break-words">{v}</p>
                </div>
              ))}
            </div>

            {(selected.bank_name || selected.account_number) && (
              <>
                <h4 className="text-xs font-bold text-neutral-400 uppercase tracking-wider mb-3">Bank Information</h4>
                <div className="bg-neutral-50 border border-neutral-200 rounded-2xl overflow-hidden mb-5">
                  {[
                    ['Bank Name',      selected.bank_name      || '—'],
                    ['Branch',         selected.bank_branch    || '—'],
                    ['Account Name',   selected.account_name   || '—'],
                    ['Account Number', selected.account_number || '—'],
                  ].map(([k, v]) => (
                    <div key={k} className="flex justify-between items-center px-4 py-2.5 border-b border-neutral-100 last:border-0">
                      <span className="text-sm text-neutral-500">{k}:</span>
                      <span className="text-sm font-semibold text-neutral-800">{v}</span>
                    </div>
                  ))}
                </div>
              </>
            )}

            {!selected.bank_name && !selected.account_number && (
              <div className="bg-amber-50 border border-amber-200 rounded-xl px-4 py-3 mb-5 flex items-center gap-2.5">
                <CreditCard size={16} className="text-amber-500 flex-shrink-0" />
                <p className="text-sm text-amber-700">No bank information on file. Click Edit to add it.</p>
              </div>
            )}

            <div className="flex flex-col sm:flex-row gap-3 pt-4 border-t border-neutral-100">
              <Button variant="primary" onClick={openEdit} className="flex-1 justify-center">
                <Pencil size={14} /> Edit Employee
              </Button>
              <Select value={selected.status} onChange={handleStatusChange}
                disabled={updatingStatus} className="sm:w-40">
                <option value="active">Active</option>
                <option value="suspended">Suspended</option>
                <option value="resigned">Resigned</option>
                <option value="expelled">Expelled</option>
              </Select>
            </div>
          </div>
        )}
      </Modal>

      {/* Edit Employee Modal */}
      <EditEmployeeModal
        key={editTarget?.id}
        emp={editTarget}
        depts={depts}
        open={!!editTarget}
        onClose={() => setEditTarget(null)}
        onSaved={handleEditSaved}
      />

      {/* Add Employee Modal */}
      <Modal open={showAdd} onClose={() => { setShowAdd(false); setFormError(''); setCreateForm(INIT_CREATE); }}
        title="Add New Employee" maxWidth="max-w-xl">
        {formError && <Alert type="error" message={formError} onDismiss={() => setFormError('')} className="mb-4" />}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Input label="Full Name *" value={createForm.name} onChange={setField('name')}
            placeholder="John Doe" className="sm:col-span-2" />
          <Input label="Email *" type="email" value={createForm.email} onChange={setField('email')}
            placeholder="john@acme.com" />
          <Input label="Password *" type="password" value={createForm.password} onChange={setField('password')}
            placeholder="Min 6 characters" />
          <Select label="Department" value={createForm.departmentId} onChange={setField('departmentId')}>
            <option value="">— Select —</option>
            {depts?.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
          </Select>
          <Input label="Position" value={createForm.position} onChange={setField('position')}
            placeholder="Senior Developer" />
          <Input label="Phone" value={createForm.phone} onChange={setField('phone')}
            placeholder="+254 7XX XXX XXX" />
          <Input label="Next of Kin" value={createForm.nextOfKin} onChange={setField('nextOfKin')}
            placeholder="Contact name" className="sm:col-span-2" />
          <Input label="Address" value={createForm.address} onChange={setField('address')}
            placeholder="Street, City" className="sm:col-span-2" />
        </div>
        <div className="flex flex-col sm:flex-row gap-3 mt-5">
          <Button variant="primary" onClick={handleCreate} loading={creating} className="flex-1 justify-center">
            <UserPlus size={15} /> Create Employee
          </Button>
          <Button variant="secondary"
            onClick={() => { setShowAdd(false); setFormError(''); setCreateForm(INIT_CREATE); }}>
            Cancel
          </Button>
        </div>
      </Modal>
    </div>
  );
}