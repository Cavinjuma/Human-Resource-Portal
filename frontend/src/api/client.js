import axios from 'axios';

const api = axios.create({
  baseURL: '/api',
  timeout: 30000,
  headers: { 'Content-Type': 'application/json' },
});

// ── Request: attach access token ─────────────────────────────────────────────
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('accessToken');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// ── Response: auto-refresh on 401 ────────────────────────────────────────────
let isRefreshing = false;
let failedQueue  = [];

const processQueue = (error, token = null) => {
  failedQueue.forEach(p => error ? p.reject(error) : p.resolve(token));
  failedQueue = [];
};

api.interceptors.response.use(
  (res) => res,
  async (error) => {
    const original = error.config;
    if (
      error.response?.status === 401 &&
      error.response?.data?.code === 'TOKEN_EXPIRED' &&
      !original._retry
    ) {
      original._retry = true;
      if (isRefreshing) {
        return new Promise((resolve, reject) => {
          failedQueue.push({
            resolve: (token) => { original.headers.Authorization = `Bearer ${token}`; resolve(api(original)); },
            reject,
          });
        });
      }
      isRefreshing = true;
      const refreshToken = localStorage.getItem('refreshToken');
      try {
        const { data } = await axios.post('/api/auth/refresh', { refreshToken });
        localStorage.setItem('accessToken', data.accessToken);
        api.defaults.headers.common.Authorization = `Bearer ${data.accessToken}`;
        processQueue(null, data.accessToken);
        original.headers.Authorization = `Bearer ${data.accessToken}`;
        return api(original);
      } catch (err) {
        processQueue(err, null);
        localStorage.clear();
        window.location.href = '/login';
        return Promise.reject(err);
      } finally {
        isRefreshing = false;
      }
    }
    return Promise.reject(error);
  }
);

export default api;

// ── Auth ──────────────────────────────────────────────────────────────────────
export const authApi = {
  login:   (data)  => api.post('/auth/login', data),
  logout:  (data)  => api.post('/auth/logout', data),
  me:      ()      => api.get('/auth/me'),
  refresh: (token) => api.post('/auth/refresh', { refreshToken: token }),
};

// ── Employees ─────────────────────────────────────────────────────────────────
export const employeeApi = {
  list:           (params)   => api.get('/employees', { params }),
  get:            (id)       => api.get(`/employees/${id}`),
  create:         (data)     => api.post('/employees', data),
  updateProfile:  (id, data) => api.patch(`/employees/${id}/profile`, data),
  adminUpdate:    (id, data) => api.patch(`/employees/${id}/admin-update`, data),
  changePassword: (id, data) => api.patch(`/employees/${id}/password`, data),
  updateStatus:   (id, status) => api.patch(`/employees/${id}/status`, { status }),
  deactivate:     (id)       => api.delete(`/employees/${id}`),
  getDepartments: ()         => api.get('/employees/departments'),
  uploadAvatar:   (id, file) => {
    const fd = new FormData();
    fd.append('avatar', file);
    return api.post(`/employees/${id}/avatar`, fd, { headers: { 'Content-Type': 'multipart/form-data' } });
  },
};

// ── Leave ─────────────────────────────────────────────────────────────────────
export const leaveApi = {
  getTypes:   ()           => api.get('/leave/types'),
  getBalance: (id, year)   => api.get(`/leave/balance/${id}`, { params: { year } }),
  list:       (params)     => api.get('/leave', { params }),
  get:        (id)         => api.get(`/leave/${id}`),
  apply:      (data)       => api.post('/leave', data),
  review:     (id, data)   => api.patch(`/leave/${id}/review`, data),
  cancel:     (id)         => api.delete(`/leave/${id}`),
};

// ── Payslips ──────────────────────────────────────────────────────────────────
export const payslipApi = {
  // Listing & fetching
  list:        (params)   => api.get('/payslips', { params }),
  get:         (id)       => api.get(`/payslips/${id}`),
  downloadUrl: (id)       => `/api/payslips/${id}/download`,

  // Admin: generation
  generate:    (data)     => api.post('/payslips', data),
  bulkGenerate:(data)     => api.post('/payslips/bulk', data),
  preview:     (employeeId, params) => api.get(`/payslips/preview/${employeeId}`, { params }),
  delete:      (id)       => api.delete(`/payslips/${id}`),

  // Admin: salary management
  listSalaries:    ()         => api.get('/payslips/salaries'),
  getSalaryHistory:(empId)    => api.get(`/payslips/salaries/${empId}`),
  setSalary:       (data)     => api.post('/payslips/salaries', data),
};
// ── Import (Admin only) ──────────────────────────────────────────────────────
export const importApi = {
  uploadCSV: (file) => {
    const formData = new FormData();
    formData.append('file', file);
    return api.post('/import/csv', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
  },
};