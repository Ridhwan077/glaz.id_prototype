import axios from 'axios';

const api = axios.create({
  baseURL: '/api',
  headers: {
    'Content-Type': 'application/json',
  },
});

// Request interceptor - add JWT token
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('glazid_token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Response interceptor - handle 401
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem('glazid_token');
      localStorage.removeItem('glazid_user');
      window.location.href = '/login';
    }
    return Promise.reject(error);
  }
);

export default api;

// Auth API
export const authAPI = {
  login: (username, password) => api.post('/auth/login', { username, password }),
  me: () => api.get('/auth/me'),
};

// Customer API
export const customerAPI = {
  getAll: (params) => api.get('/customers', { params }),
  getById: (id) => api.get(`/customers/${id}`),
  create: (data) => api.post('/customers', data),
  update: (id, data) => api.put(`/customers/${id}`, data),
  delete: (id) => api.delete(`/customers/${id}`),
};

// Vehicle API
export const vehicleAPI = {
  getByCustomer: (customerId) => api.get(`/vehicles/customer/${customerId}`),
  getById: (id) => api.get(`/vehicles/${id}`),
  create: (data) => api.post('/vehicles', data),
  update: (id, data) => api.put(`/vehicles/${id}`, data),
  delete: (id) => api.delete(`/vehicles/${id}`),
};

// Service Package API
export const serviceAPI = {
  getCategories: () => api.get('/services/categories'),
  getPackages: (params) => api.get('/services/packages', { params }),
  getPackageById: (id) => api.get(`/services/packages/${id}`),
  getPrice: (packageId, vehicleSize) => api.get(`/services/packages/${packageId}/price/${vehicleSize}`),
  createCategory: (data) => api.post('/services/categories', data),
  updateCategory: (id, data) => api.put(`/services/categories/${id}`, data),
  createPackage: (data) => api.post('/services/packages', data),
  updatePackage: (id, data) => api.put(`/services/packages/${id}`, data),
  updatePrice: (packageId, data) => api.put(`/services/packages/${packageId}/prices`, data),
};

// Booking API
export const bookingAPI = {
  getAll: (params) => api.get('/bookings', { params }),
  getById: (id) => api.get(`/bookings/${id}`),
  create: (data) => api.post('/bookings', data),
  update: (id, data) => api.put(`/bookings/${id}`, data),
  updateStatus: (id, status) => api.patch(`/bookings/${id}/status`, { status }),
  reschedule: (id, data) => api.post(`/bookings/${id}/reschedule`, data),
  delete: (id) => api.delete(`/bookings/${id}`),
  getByDate: (date) => api.get('/bookings', { params: { date } }),
  getCalendar: (params) => api.get('/bookings/calendar', { params }),
  // Open pool (staff): pekerjaan belum ditugaskan + ambil tugas
  getOpen: () => api.get('/bookings/open'),
  claim: (id) => api.post(`/bookings/${id}/claim`),
};

// Staff API
export const staffAPI = {
  getAll: () => api.get('/staff'),
  getById: (id) => api.get(`/staff/${id}`),
  create: (data) => api.post('/staff', data),
  update: (id, data) => api.put(`/staff/${id}`, data),
  // Siap dipakai begitu backend menambah endpoint hapus permanen (lihat docs/PERMINTAAN-BACKEND.md).
  delete: (id) => api.delete(`/staff/${id}`),
  getTasks: (staffId, date) => api.get(`/staff/${staffId}/tasks`, { params: { date } }),
};

// Finance API
export const financeAPI = {
  getSummary: (params) => api.get('/finance/summary', { params }),
  getTransactions: (params) => api.get('/finance/transactions', { params }),
  createExpense: (data) => api.post('/finance/expenses', data),
  getMonthlyReport: (year, month) => api.get(`/finance/report/${year}/${month}`),
};

// Dashboard API
export const dashboardAPI = {
  getOwnerDashboard: () => api.get('/dashboard/owner'),
  getStaffDashboard: () => api.get('/dashboard/staff'),
};

// AI Forecast API (bridges to the FastAPI model service)
export const aiAPI = {
  // Auto-aggregates DONE bookings into weekly history and requests a prediction.
  forecastAuto: (params = { ringkasan: true }) =>
    api.post('/ai/forecast/auto', {}, { params }),
  forecast: (payload, params = { ringkasan: true }) =>
    api.post('/ai/forecast', payload, { params }),
  ragAsk: (payload) => api.post('/ai/rag/ask', payload),
  health: () => api.get('/ai/health'),
  modelInfo: () => api.get('/ai/model-info'),
  logs: () => api.get('/ai/logs'),
};

// Maintenance Reminder API
export const reminderAPI = {
  getAll: (status) => api.get('/reminders', { params: status ? { status } : {} }),
  updateStatus: (id, data) => api.patch(`/reminders/${id}/status`, data),
};

// Owner-editable application settings (pay rates, commission)
export const appSettingAPI = {
  getAll: () => api.get('/settings'),
  update: (key, data) => api.put(`/settings/${key}`, data),
};

// Staff attendance API
export const attendanceAPI = {
  getAll: (params) => api.get('/attendance', { params }),
  checkIn: (data) => api.post('/attendance/check-in', data || {}),
  checkOut: (data) => api.post('/attendance/check-out', data || {}),
};

// Public booking form (tanpa login) — token & session ditangani backend
export const publicBookingAPI = {
  validate: (token) => api.get(`/public/booking-links/${token}`),
  submit: (token, data) =>
    api.post('/public/bookings', data, { params: token ? { token } : {} }),
};

// Generate & kelola link booking sekali pakai untuk customer (owner)
export const bookingLinkAPI = {
  create: () => api.post('/booking-links'),
  getActive: () => api.get('/booking-links/active'),
};

// Antrean pengisian form publik (owner: review, confirm, reject)
export const bookingRequestAPI = {
  getQueue: () => api.get('/booking-requests'),
  getOne: (id) => api.get(`/booking-requests/${id}`),
  confirm: (id, data) => api.post(`/booking-requests/${id}/confirm`, data),
  reject: (id) => api.delete(`/booking-requests/${id}`),
};

// Cek koneksi sistem & database (probe endpoint publik; status < 500 = terhubung)
export const systemAPI = {
  health: () =>
    api.get('/public/booking-links/__healthcheck__', { validateStatus: () => true }),
};
