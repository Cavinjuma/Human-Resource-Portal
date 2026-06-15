import { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import { employeeApi } from '../../api/client';
import { Avatar, Card, Button, Alert } from '../../components/common';
import { Pencil, Save, X, KeyRound, Upload, Loader2 } from 'lucide-react';
import { format } from 'date-fns';
import toast from 'react-hot-toast';

const fmtDate = (d) => d ? format(new Date(d), 'd MMMM yyyy') : '—';

export default function ProfilePage() {
  const { user, updateUser } = useAuth();
  const [profile, setProfile] = useState(null);        // Full profile from server
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [showPwForm, setShowPwForm] = useState(false);
  const [error, setError] = useState('');
  const [uploading, setUploading] = useState(false);

  // Form state includes all editable fields (personal + bank)
  const [form, setForm] = useState({
    email: '',
    phone: '',
    address: '',
    next_of_kin: '',
    bank_name: '',
    bank_branch: '',
    account_name: '',
    account_number: '',
  });

  const [pwForm, setPwForm] = useState({ currentPassword: '', newPassword: '', confirm: '' });
  const [pwError, setPwError] = useState('');
  const [pwSaving, setPwSaving] = useState(false);

  // Fetch latest profile from server
  const fetchProfile = async () => {
    setLoading(true);
    try {
      const { data } = await employeeApi.get(user.id);
      setProfile(data);
      // Populate form with fetched data
      setForm({
        email: data.email || '',
        phone: data.phone || '',
        address: data.address || '',
        next_of_kin: data.next_of_kin || '',
        bank_name: data.bank_name || '',
        bank_branch: data.bank_branch || '',
        account_name: data.account_name || '',
        account_number: data.account_number || '',
      });
    } catch (err) {
      toast.error('Failed to load profile data');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchProfile();
  }, [user.id]);

  const handleSave = async () => {
    setSaving(true);
    setError('');
    try {
      const { data } = await employeeApi.updateProfile(user.id, form);
      // data.employee contains the full updated employee record
      const updatedEmployee = data.employee;
      setProfile(updatedEmployee);
      // Update global auth context with the new data (only fields that exist in user object)
      updateUser({
        name: updatedEmployee.name,
        email: updatedEmployee.email,
        phone: updatedEmployee.phone,
        address: updatedEmployee.address,
        next_of_kin: updatedEmployee.next_of_kin,
        avatar_url: updatedEmployee.avatar_url,
        position: updatedEmployee.position,
        department: updatedEmployee.department,
      });
      setEditing(false);
      toast.success('Profile updated successfully!');
      // Optionally refetch to be absolutely sure
      await fetchProfile();
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to update profile.');
    } finally {
      setSaving(false);
    }
  };

  const handleCancel = () => {
    // Reset form to current profile data
    if (profile) {
      setForm({
        email: profile.email || '',
        phone: profile.phone || '',
        address: profile.address || '',
        next_of_kin: profile.next_of_kin || '',
        bank_name: profile.bank_name || '',
        bank_branch: profile.bank_branch || '',
        account_name: profile.account_name || '',
        account_number: profile.account_number || '',
      });
    }
    setEditing(false);
    setError('');
  };

  const handlePwChange = async () => {
    setPwError('');
    if (pwForm.newPassword !== pwForm.confirm) {
      setPwError('Passwords do not match.');
      return;
    }
    if (pwForm.newPassword.length < 6) {
      setPwError('Password must be at least 6 characters.');
      return;
    }
    setPwSaving(true);
    try {
      await employeeApi.changePassword(user.id, {
        currentPassword: pwForm.currentPassword,
        newPassword: pwForm.newPassword,
      });
      toast.success('Password changed!');
      setShowPwForm(false);
      setPwForm({ currentPassword: '', newPassword: '', confirm: '' });
    } catch (err) {
      setPwError(err.response?.data?.error || 'Failed to change password.');
    } finally {
      setPwSaving(false);
    }
  };

  const handleAvatarUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    setUploading(true);
    try {
      const { data } = await employeeApi.uploadAvatar(user.id, file);
      updateUser({ avatar_url: data.avatar_url });
      // Also update local profile state
      setProfile((prev) => ({ ...prev, avatar_url: data.avatar_url }));
      toast.success('Profile picture updated!');
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to upload avatar.');
    } finally {
      setUploading(false);
    }
  };

  // Helper to render a field either as input or plain text
  const Field = ({ label, value, field, type = 'text', placeholder = '' }) => (
    <div>
      <label className="input-label">{label}</label>
      {editing ? (
        <input
          type={type}
          value={form[field] || ''}
          placeholder={placeholder}
          onChange={(e) => setForm({ ...form, [field]: e.target.value })}
          className="input"
        />
      ) : (
        <p className="text-sm text-neutral-800 bg-neutral-50 px-3.5 py-2.5 rounded-xl min-h-[42px] flex items-center">
          {value || <span className="text-neutral-400 italic">Not set</span>}
        </p>
      )}
    </div>
  );

  if (loading) {
    return (
      <div className="flex justify-center items-center h-64">
        <Loader2 className="animate-spin text-brand-600" size={32} />
      </div>
    );
  }

  const data = profile || user; // fallback to user context if profile not loaded

  return (
    <div className="fade-in">
      <div className="page-header">
        <div>
          <h1 className="page-title">My Profile</h1>
          <p className="page-subtitle">View and update your personal information</p>
        </div>
        
      </div>

      {error && <Alert type="error" message={error} onDismiss={() => setError('')} className="mb-5" />}

      <div className="grid grid-cols-1 lg:grid-cols-[320px_1fr] gap-6">
        {/* Left column: Identity card + Security */}
        <div className="flex flex-col gap-4">
          <Card className="flex flex-col items-center text-center gap-3 py-7">
            <div className="relative group">
              <Avatar name={data.name} url={data.avatar_url} size="xl" />
              <label className="absolute inset-0 bg-black/50 text-white rounded-full flex flex-col items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer">
                {uploading ? <Loader2 size={24} className="animate-spin" /> : <Upload size={24} />}
                <input type="file" className="hidden" accept="image/*" onChange={handleAvatarUpload} disabled={uploading} />
              </label>
            </div>
            <div>
              <h2 className="font-bold text-neutral-900 text-lg">{data.name}</h2>
              <p className="text-sm text-neutral-500">{data.position || '—'}</p>
            </div>
            <div className="w-full bg-neutral-50 rounded-xl p-3 text-left mt-1 divide-y divide-neutral-100">
              {[
                ['Employee ID', data.employee_id || 'Admin'],
                ['Email', data.email || '-'],
                ['Phone', data.phone || '—'],
                ['Department', data.department || '—'],
                ['Joined', fmtDate(data.join_date)],
              ].map(([k, v]) => (
                <div key={k} className="flex justify-between py-2 text-xs">
                  <span className="text-neutral-500 font-semibold">{k}</span>
                  <span className="text-neutral-700 capitalize">{v}</span>
                </div>
              ))}
            </div>
          </Card>

          {/* Security (password change) */}
          <Card>
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-bold text-sm text-neutral-800">Security</h3>
              <Button variant="ghost" size="sm" onClick={() => setShowPwForm(!showPwForm)}>
                <KeyRound size={13} /> {showPwForm ? 'Cancel' : 'Change Password'}
              </Button>
            </div>
            {showPwForm && (
              <div className="flex flex-col gap-3 mt-2">
                {pwError && <Alert type="error" message={pwError} onDismiss={() => setPwError('')} />}
                {[
                  { label: 'Current Password', field: 'currentPassword' },
                  { label: 'New Password', field: 'newPassword' },
                  { label: 'Confirm New', field: 'confirm' },
                ].map(({ label, field }) => (
                  <div key={field}>
                    <label className="input-label">{label}</label>
                    <input
                      type="password"
                      value={pwForm[field]}
                      className="input"
                      onChange={(e) => setPwForm({ ...pwForm, [field]: e.target.value })}
                    />
                  </div>
                ))}
                <Button
                  variant="primary"
                  size="sm"
                  onClick={handlePwChange}
                  loading={pwSaving}
                  className="w-full justify-center mt-1"
                >
                  Update Password
                </Button>
              </div>
            )}
            {!showPwForm && <p className="text-xs text-neutral-400">Last changed: unknown</p>}
          </Card>
        </div>

        {/* Right column: Editable fields (Contact & Bank in edit mode) */}
        <div className="flex flex-col gap-6">
           {/* Bank Information Card */}
          <Card>
            <h3 className="font-bold text-sm text-neutral-800 mb-3">Bank Information</h3>
            <div className="w-full bg-neutral-50 rounded-xl p-3 text-left divide-y divide-neutral-100">
              {[
                ['Bank Name', data.bank_name || '—'],
                ['Branch', data.bank_branch || '—'],
                ['Account Name', data.account_name || '—'],
                ['Account Number', data.account_number || '—'],
              ].map(([k, v]) => (
                <div key={k} className="flex justify-between py-2 text-xs">
                  <span className="text-neutral-500 font-semibold">{k}</span>
                  <span className="text-neutral-700">{v}</span>
                </div>
              ))}
            </div>
          </Card>
          
              <div className="flex gap-2">
          {editing ? (
            <>
              <Button variant="secondary" onClick={handleCancel} disabled={saving}>
                <X size={15} /> Cancel
              </Button>
              <Button variant="primary" onClick={handleSave} loading={saving}>
                <Save size={15} /> Save Changes
              </Button>
            </>
          ) : (
            <Button variant="outline" onClick={() => setEditing(true)}>
              <Pencil size={15} /> Edit Profile
            </Button>
          )}
        </div>
          {/* Contact Information Card */}
          <Card>
            <h3 className="font-bold text-neutral-800 mb-5">Contact Information</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5 mb-5">
              <div className="md:col-span-2">
                <Field label="Home Address" value={data.address} field="address" placeholder="Street, City, Country" />
              </div>
              <div className="md:col-span-2">
                <Field label="Next of Kin" value={data.next_of_kin} field="next_of_kin" placeholder="Full name" />
              </div>
            </div>
          </Card>

         

          {editing && (
            <div className="flex gap-3 justify-end">
              <Button variant="secondary" onClick={handleCancel} disabled={saving}>
                <X size={15} /> Cancel
              </Button>
              <Button variant="primary" onClick={handleSave} loading={saving}>
                <Save size={15} /> Save Changes
              </Button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}


// import { useState } from 'react';
// import { useAuth } from '../../context/AuthContext';
// import { employeeApi } from '../../api/client';
// import { Avatar, Card, Button, Alert } from '../../components/common';
// import { Pencil, Save, X, KeyRound, Upload, Loader2 } from 'lucide-react';
// import { format } from 'date-fns';
// import toast from 'react-hot-toast';

// const fmtDate = (d) => d ? format(new Date(d), 'd MMMM yyyy') : '—';

// export default function ProfilePage() {
//   const { user, updateUser } = useAuth();
//   const [editing, setEditing]       = useState(false);
//   const [saving,  setSaving]        = useState(false);
//   const [showPwForm, setShowPwForm] = useState(false);
//   const [error, setError]           = useState('');
//   const [uploading, setUploading]   = useState(false);

//   const [form, setForm] = useState({
//     email:      user.email      || '',
//     phone:      user.phone      || '',
//     address:    user.address    || '',
//     nextOfKin:  user.next_of_kin || '',
//   });

//   const [pwForm, setPwForm] = useState({ currentPassword: '', newPassword: '', confirm: '' });
//   const [pwError, setPwError] = useState('');
//   const [pwSaving, setPwSaving] = useState(false);

//   const handleSave = async () => {
//     setSaving(true);
//     setError('');
//     try {
//       const { data } = await employeeApi.updateProfile(user.id, form);
//       updateUser({ email: data.employee.email, phone: data.employee.phone, address: data.employee.address, next_of_kin: data.employee.next_of_kin });
//       setEditing(false);
//       toast.success('Profile updated successfully!');
//     } catch (err) {
//       setError(err.response?.data?.error || 'Failed to update profile.');
//     } finally {
//       setSaving(false);
//     }
//   };

//   const handleCancel = () => {
//     setForm({ email: user.email, phone: user.phone || '', address: user.address || '', nextOfKin: user.next_of_kin || '' });
//     setEditing(false);
//     setError('');
//   };

//   const handlePwChange = async () => {
//     setPwError('');
//     if (pwForm.newPassword !== pwForm.confirm) { setPwError('Passwords do not match.'); return; }
//     if (pwForm.newPassword.length < 6) { setPwError('Password must be at least 6 characters.'); return; }
//     setPwSaving(true);
//     try {
//       await employeeApi.changePassword(user.id, { currentPassword: pwForm.currentPassword, newPassword: pwForm.newPassword });
//       toast.success('Password changed!');
//       setShowPwForm(false);
//       setPwForm({ currentPassword: '', newPassword: '', confirm: '' });
//     } catch (err) {
//       setPwError(err.response?.data?.error || 'Failed to change password.');
//     } finally {
//       setPwSaving(false);
//     }
//   };

//   const handleAvatarUpload = async (e) => {
//     const file = e.target.files[0];
//     if (!file) return;
//     setUploading(true);
//     try {
//       const { data } = await employeeApi.uploadAvatar(user.id, file);
//       updateUser({ avatar_url: data.avatar_url });
//       toast.success('Profile picture updated!');
//     } catch (err) {
//       toast.error(err.response?.data?.error || 'Failed to upload avatar.');
//     } finally {
//       setUploading(false);
//     }
//   };

//   const Field = ({ label, value, field, type = 'text', placeholder = '' }) => (
//     <div>
//       <label className="input-label">{label}</label>
//       {editing
//         ? <input type={type} value={form[field]} placeholder={placeholder}
//             onChange={e => setForm({ ...form, [field]: e.target.value })}
//             className="input" />
//         : <p className="text-sm text-neutral-800 bg-neutral-50 px-3.5 py-2.5 rounded-xl min-h-[42px] flex items-center">
//             {value || <span className="text-neutral-400 italic">Not set</span>}
//           </p>
//       }
//     </div>
//   );

//   return (
//     <div className="fade-in">
//       <div className="page-header">
//         <div>
//           <h1 className="page-title">My Profile</h1>
//           <p className="page-subtitle">View and update your personal information</p>
//         </div>
//         <div className="flex gap-2">
//           {editing ? (
//             <>
//               <Button variant="secondary" onClick={handleCancel} disabled={saving}><X size={15} />Cancel</Button>
//               <Button variant="primary"   onClick={handleSave}   loading={saving}><Save size={15} />Save Changes</Button>
//             </>
//           ) : (
//             <Button variant="outline" onClick={() => setEditing(true)}><Pencil size={15} />Edit Profile</Button>
//           )}
//         </div>
//       </div>

//       {error && <Alert type="error" message={error} onDismiss={() => setError('')} className="mb-5" />}

//       <div className="grid grid-cols-1 lg:grid-cols-[280px_1fr] gap-6">
//         {/* Left: identity card */}
//         <div className="flex flex-col gap-4">
//           <Card className="flex flex-col items-center text-center gap-3 py-7">
//             <div className="relative group">
//               <Avatar name={user.name} url={user.avatar_url} size="xl" />
//               <label className="absolute inset-0 bg-black/50 text-white rounded-full flex flex-col items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer">
//                 {uploading ? <Loader2 size={24} className="animate-spin" /> : <Upload size={24} />}
//                 <input type="file" className="hidden" accept="image/*" onChange={handleAvatarUpload} disabled={uploading} />
//               </label>
//             </div>
//             <div>
//               <h2 className="font-bold text-neutral-900 text-lg">{user.name}</h2>
//               <p className="text-sm text-neutral-500">{user.position || '—'}</p>
//             </div>
//             <div className="w-full bg-neutral-50 rounded-xl p-3 text-left mt-1 divide-y divide-neutral-100">
//               {[
//                 ['Employee ID:',  user.employee_id || 'Admin'],
//                 ['Email:',        user.email || '-'],
//                 ['Phone:',        user.phone || '—'],
//                 ['Department:',  user.department  || '—'],
//                 ['Joined:',      fmtDate(user.join_date)],
//               ].map(([k, v]) => (
//                 <div key={k} className="flex justify-between py-2 text-xs">
//                   <span className="text-neutral-500 font-semibold">{k}</span>
//                   <span className="text-neutral-700 capitalize">{v}</span>
//                 </div>
//               ))}
//             </div>
//           </Card>

//           {/* Password change */}
//           <Card>
//             <div className="flex items-center justify-between mb-3">
//               <h3 className="font-bold text-sm text-neutral-800">Security</h3>
//               <Button variant="ghost" size="sm" onClick={() => setShowPwForm(!showPwForm)}>
//                 <KeyRound size={13} />{showPwForm ? 'Cancel' : 'Change Password'}
//               </Button>
//             </div>
//             {showPwForm && (
//               <div className="flex flex-col gap-3 mt-2">
//                 {pwError && <Alert type="error" message={pwError} onDismiss={() => setPwError('')} />}
//                 {[
//                   { label: 'Current Password', field: 'currentPassword' },
//                   { label: 'New Password',     field: 'newPassword' },
//                   { label: 'Confirm New',      field: 'confirm' },
//                 ].map(({ label, field }) => (
//                   <div key={field}>
//                     <label className="input-label">{label}</label>
//                     <input type="password" value={pwForm[field]} className="input"
//                       onChange={e => setPwForm({ ...pwForm, [field]: e.target.value })} />
//                   </div>
//                 ))}
//                 <Button variant="primary" size="sm" onClick={handlePwChange} loading={pwSaving} className="w-full justify-center mt-1">
//                   Update Password
//                 </Button>
//               </div>
//             )}
//             {!showPwForm && <p className="text-xs text-neutral-400">Last changed: unknown</p>}
//           </Card>
//         </div>

//         {/* Right: editable fields */}
//         <div className="flex flex-col gap-6">
//         <Card>

//             <h3 className="font-bold text-neutral-800 mb-5">Bank Information</h3>
//          <div className="w-full bg-neutral-50 rounded-xl p-3 text-left mt-1 divide-y divide-neutral-100">
//               {[
//                 ['Bank Name:',  bankName || 'Bank XYZ'],
//                 ['Branch:',        bankBranch || 'branch'],
//                 ['Account Name:',   bankAccountName || '—'],
//                 ['Account Number:',  bankAccountNumber  || 'ACC.XXXXXX'],
                
//               ].map(([k, v]) => (
//                 <div key={k} className="flex justify-between py-2 text-xs">
//                   <span className="text-neutral-500 font-semibold">{k}</span>
//                   <span className="text-neutral-700 capitalize">{v}</span>
//                 </div>
//               ))}
//             </div>
//        </Card>
//          <Card>
            
//           <h3 className="font-bold text-neutral-800 mb-5">Contact Information</h3>
//           <div className="grid grid-cols-1 md:grid-cols-2 gap-5 mb-5">
            
//             <Field label="Next of Kin"    value={form.nextOfKin} field="nextOfKin" placeholder="Full name" />
//           </div>
//           <Field label="Home Address" value={form.address} field="address" placeholder="Street, City" />

//           {editing && (
//             <div className="flex gap-3 mt-6 pt-5 border-t border-neutral-100">
//               <Button variant="primary"   onClick={handleSave}   loading={saving}><Save size={15} />Save Changes</Button>
//               <Button variant="secondary" onClick={handleCancel} disabled={saving}><X size={15} />Cancel</Button>
//             </div>
//           )}
//         </Card>
//         </div>
//       </div>
//     </div>
//   );
// }
