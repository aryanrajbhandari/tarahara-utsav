/**
 * KrazyNepal API Service Layer
 * Axios instance with JWT auth, auto-refresh, and typed response helpers.
 */

import axios, { AxiosInstance, AxiosRequestConfig, InternalAxiosRequestConfig } from 'axios';

const BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000/api/v1';

// ── Axios instance ────────────────────────────────────────────────────────────

const api: AxiosInstance = axios.create({
  baseURL: BASE_URL,
  headers: { 'Content-Type': 'application/json' },
  timeout: 10_000,
});

// ── Request interceptor — attach access token ─────────────────────────────────

api.interceptors.request.use((config: InternalAxiosRequestConfig) => {
  if (typeof window !== 'undefined') {
    const token = localStorage.getItem('access_token');
    if (token && config.headers) {
      config.headers.Authorization = `Bearer ${token}`;
    }
  }
  return config;
});

// ── Response interceptor — handle 401 + token refresh ─────────────────────────

let refreshing = false;
let queue: Array<(token: string) => void> = [];

api.interceptors.response.use(
  (res) => res,
  async (error) => {
    // Normalize FastAPI error responses into a single string to prevent React Error #31 in toasts
    if (error.response?.data?.detail) {
      const detail = error.response.data.detail;
      if (Array.isArray(detail)) {
        const first = detail[0];
        error.response.data.detail = typeof first === 'string' ? first : (first?.msg || 'Validation Error');
      } else if (typeof detail === 'object' && detail !== null) {
        error.response.data.detail = detail.msg || detail.message || JSON.stringify(detail);
      }
    }

    const original = error.config as AxiosRequestConfig & { _retry?: boolean };

    if (error.response?.status === 401 && !original._retry) {
      original._retry = true;

      if (refreshing) {
        return new Promise((resolve) => {
          queue.push((token) => {
            original.headers = { ...original.headers, Authorization: `Bearer ${token}` };
            resolve(api(original));
          });
        });
      }

      refreshing = true;
      const refreshToken = typeof window !== 'undefined' ? localStorage.getItem('refresh_token') : null;
      if (!refreshToken) {
        if (typeof window !== 'undefined' && !window.location.pathname.startsWith('/login')) {
          window.location.href = '/login';
        }
        return Promise.reject(error);
      }

      try {
        const { data } = await axios.post(`${BASE_URL}/auth/refresh`, {
          refresh_token: refreshToken,
        });
        if (typeof window !== 'undefined') {
          localStorage.setItem('access_token', data.access_token);
          localStorage.setItem('refresh_token', data.refresh_token);
        }
        queue.forEach((cb) => cb(data.access_token));
        queue = [];
        original.headers = { ...original.headers, Authorization: `Bearer ${data.access_token}` };
        return api(original);
      } catch {
        if (typeof window !== 'undefined') {
          localStorage.removeItem('access_token');
          localStorage.removeItem('refresh_token');
          if (!window.location.pathname.startsWith('/login')) {
            window.location.href = '/login';
          }
        }
        return Promise.reject(error);
      } finally {
        refreshing = false;
      }
    }

    return Promise.reject(error);
  }
);

// ── Typed API services ────────────────────────────────────────────────────────

export const authApi = {
  register: (data: {
    first_name: string; last_name: string; email: string; password: string;
    role?: string; pan_doc_url?: string; nagarikta_doc_url?: string;
  }) => api.post('/auth/register', data),
  login: (data: { email: string; password: string }) => api.post('/auth/login', data),
  logout: (refresh_token: string) => api.post('/auth/logout', { refresh_token }),
  forgotPassword: (email: string) => api.post('/auth/forgot-password', { email }),
  resetPassword: (token: string, new_password: string) =>
    api.post('/auth/reset-password', { token, new_password }),
  resendVerification: (email: string) => api.post('/auth/resend-verification', { email }),
  verifyEmail: (token: string) => api.post('/auth/verify-email', { token }),
};

export const hotelsApi = {
  getStatus: () => api.get<{ is_hotel_section_enabled: boolean }>('/hotels/status/enabled'),
  list: (params?: Record<string, unknown>) => api.get('/hotels', { params }),
  search: (q: string, params?: Record<string, unknown>) =>
    api.get('/hotels/search', { params: { q, ...params } }),
  get: (slug: string) => api.get(`/hotels/${slug}`),
  availability: (hotelId: string, params: Record<string, unknown>) =>
    api.get(`/hotels/${hotelId}/availability`, { params }),
  create: (data: unknown) => api.post('/hotels', data),
  update: (id: string, data: unknown) => api.patch(`/hotels/${id}`, data),
  delete: (id: string) => api.delete(`/hotels/${id}`),
};

export const bookingsApi = {
  create: (data: unknown) => api.post('/bookings', data),
  my: () => api.get('/bookings/my'),
  get: (id: string) => api.get(`/bookings/${id}`),
  cancel: (id: string, reason?: string) => api.patch(`/bookings/${id}/cancel`, { reason }),
  all: (params?: Record<string, unknown>) => api.get('/bookings', { params }),
  confirm: (id: string) => api.patch(`/bookings/${id}/confirm`),
};

export const eventsApi = {
  list: (params?: Record<string, unknown>) => api.get('/events', { params }),
  getPromoModal: () => api.get('/events/promo-modal'),
  get: (slug: string) => api.get(`/events/${slug}`),
  create: (data: unknown) => api.post('/events', data),
  update: (id: string, data: unknown) => api.patch(`/events/${id}`, data),
};

export const ticketsApi = {
  purchase: (data: unknown) => api.post('/tickets', data),
  my: () => api.get('/tickets/my'),
  validate: (ticketNumber: string) => api.get(`/tickets/validate/${ticketNumber}`),
  getCheckinInfo: (ticketNumber: string) => api.get(`/tickets/checkin-info/${ticketNumber}`),
  admitCheckin: (ticketNumber: string) => api.post(`/tickets/checkin-admit/${ticketNumber}`),
};

export const productsApi = {
  list: (params?: Record<string, unknown>) => api.get('/products', { params }),
  get: (slug: string) => api.get(`/products/${slug}`),
  categories: () => api.get('/products/categories'),
  create: (data: unknown) => api.post('/products', data),
  update: (id: string, data: unknown) => api.patch(`/products/${id}`, data),
  delete: (id: string) => api.delete(`/products/${id}`),
};

export const ordersApi = {
  create: (data: unknown) => api.post('/orders', data),
  my: () => api.get('/orders/my'),
  get: (id: string) => api.get(`/orders/${id}`),
  all: (params?: Record<string, unknown>) => api.get('/orders', { params }),
  updateStatus: (id: string, status: string) => api.patch(`/orders/${id}/status`, null, { params: { status } }),
  validateCoupon: (code: string, subtotal: number) => api.get('/orders/coupon/validate', { params: { code, subtotal } }),
};

export const paymentsApi = {
  initiateConnectIPS: (data: { amount: number; reference_id: string; reference_type: string; remarks?: string; particulars?: string }) => 
    api.post('/payments/connectips/initiate', data),
  verifyConnectIPS: (data: { txn_id: string; reference_id?: string; reference_type?: string }) => 
    api.post('/payments/connectips/verify', data),
  confirmCOD: (data: { amount: number; reference_id: string; reference_type: string }) =>
    api.post('/payments/cod/confirm', data),
  confirmDemo: (data: { amount: number; reference_id: string; reference_type: string }) =>
    api.post('/payments/demo/confirm', data),
  markPaid: (paymentId: string) =>
    api.patch(`/payments/${paymentId}/mark-paid`),
  refund: (paymentId: string) =>
    api.post(`/payments/${paymentId}/refund`),
};

export const reviewsApi = {
  list: (targetId: string, targetType: string, params?: Record<string, unknown>) =>
    api.get('/reviews', { params: { target_id: targetId, target_type: targetType, ...params } }),
  create: (data: { target_id: string; target_type: string; rating: number; title?: string; body: string; images?: string[] }) =>
    api.post('/reviews', data),
  delete: (id: string) => api.delete(`/reviews/${id}`),
};

export const usersApi = {
  me: () => api.get('/users/me'),
  updateMe: (data: { first_name?: string; last_name?: string; phone?: string }) =>
    api.patch('/users/me', data),
  changePassword: (data: unknown) =>
    api.patch('/users/me/password', data),
  updateAvatar: (avatar_url: string) =>
    api.patch('/users/me/avatar', { avatar_url }),
  deleteMe: () =>
    api.delete('/users/me'),
  activitySummary: () =>
    api.get('/users/me/activity-summary'),
};

export const votingApi = {
  list: (params?: Record<string, unknown>) => api.get('/voting', { params }),
  get: (slug: string) => api.get(`/voting/${slug}`),
  castVote: (contestantId: string, quantity: number = 1) => api.post(`/voting/${contestantId}/vote`, null, { params: { quantity } }),
};

export const roomsApi = {
  list: (params?: Record<string, unknown>) => api.get('/rooms', { params }),
  get: (id: string) => api.get(`/rooms/${id}`),
  create: (data: unknown) => api.post('/admin/rooms', data),
  update: (id: string, data: unknown) => api.patch(`/admin/rooms/${id}`, data),
  delete: (id: string) => api.delete(`/admin/rooms/${id}`),
  adminListRoomsForHotel: (hotelId: string) => api.get(`/admin/hotels/${hotelId}/rooms`),
  adminCreate: (data: unknown) => api.post('/admin/rooms', data),
  adminUpdate: (id: string, data: unknown) => api.patch(`/admin/rooms/${id}`, data),
  adminDelete: (id: string) => api.delete(`/admin/rooms/${id}`),
};


export const adminApi = {
  getConfig: () => api.get<{ is_hotel_section_enabled: boolean }>('/admin/config'),
  updateConfig: (data: { is_hotel_section_enabled: boolean }) => api.patch('/admin/config', data),
  dashboard: () => api.get('/admin/dashboard'),
  monthlyRevenue: (months?: number) => api.get('/admin/analytics/revenue/monthly', { params: { months } }),
  topProperties: (limit?: number) => api.get('/admin/analytics/top-properties', { params: { limit } }),
  // Hotels CRUD
  listHotels: (params?: Record<string, unknown>) => api.get('/admin/hotels', { params }),
  getHotel: (id: string) => api.get(`/admin/hotels/${id}`),
  createHotel: (data: unknown) => api.post('/admin/hotels', data),
  updateHotel: (id: string, data: unknown) => api.patch(`/admin/hotels/${id}`, data),
  deleteHotel: (id: string) => api.delete(`/admin/hotels/${id}`),
  toggleHotelFeatured: (id: string) => api.patch(`/admin/hotels/${id}/feature`),
  // Events CRUD
  listEvents: (params?: Record<string, unknown>) => api.get('/admin/events', { params }),
  getEvent: (id: string) => api.get(`/admin/events/${id}`),
  createEvent: (data: unknown) => api.post('/admin/events', data),
  updateEvent: (id: string, data: unknown) => api.patch(`/admin/events/${id}`, data),
  deleteEvent: (id: string) => api.delete(`/admin/events/${id}`),
  listEventAttendees: (id: string) => api.get(`/admin/events/${id}/attendees`),
  // Products CRUD
  listProducts: (params?: Record<string, unknown>) => api.get('/admin/products', { params }),
  getProduct: (id: string) => api.get(`/admin/products/${id}`),
  createProduct: (data: unknown) => api.post('/admin/products', data),
  updateProduct: (id: string, data: unknown) => api.patch(`/admin/products/${id}`, data),
  deleteProduct: (id: string) => api.delete(`/admin/products/${id}`),
  adjustStock: (id: string, delta: number) => api.patch(`/admin/products/${id}/stock`, null, { params: { delta } }),
  // CMS
  toggleFeatured: (data: { target_id: string; target_type: string; is_featured: boolean }) => api.post('/admin/cms/feature', data),
  getFeatured: () => api.get('/admin/cms/featured'),
  // Voting
  listVotingCampaigns: (params?: Record<string, unknown>) => api.get('/admin/voting-campaigns', { params }),
  listCampaignContestants: (campaignId: string) => api.get(`/admin/voting-campaigns/${campaignId}/contestants`),
  createVotingCampaign: (data: unknown) => api.post('/admin/voting-campaigns', data),
  updateVotingCampaign: (id: string, data: unknown) => api.patch(`/admin/voting-campaigns/${id}`, data),
  deleteVotingCampaign: (id: string) => api.delete(`/admin/voting-campaigns/${id}`),
  createContestant: (data: unknown) => api.post('/admin/contestants', data),
  updateContestant: (id: string, data: unknown) => api.patch(`/admin/contestants/${id}`, data),
  deleteContestant: (id: string) => api.delete(`/admin/contestants/${id}`),
  // Other
  listBookings: (params?: Record<string, unknown>) => api.get('/admin/bookings', { params }),
  updateBookingStatus: (id: string, status: string, cancellationReason?: string) => api.patch(`/admin/bookings/${id}/status`, null, { params: { status, cancellation_reason: cancellationReason } }),
  listOrders: (params?: Record<string, unknown>) => api.get('/admin/orders', { params }),
  updateOrderStatus: (id: string, status: string, trackingNumber?: string) => api.patch(`/admin/orders/${id}/status`, null, { params: { status, tracking_number: trackingNumber } }),
  listUsers: (params?: Record<string, unknown>) => api.get('/admin/users', { params }),
  updateUser: (id: string, data: Record<string, unknown>) => api.patch(`/admin/users/${id}`, data),
  listReviews: (params?: Record<string, unknown>) => api.get('/admin/reviews', { params }),
  // Advertising & Sponsors
  listAds: (params?: Record<string, unknown>) => api.get('/ads/admin/list', { params }),
  createAd: (data: unknown) => api.post('/ads/admin/create', data),
  updateAd: (id: string, data: unknown) => api.patch(`/ads/admin/${id}`, data),
  deleteAd: (id: string) => api.delete(`/ads/admin/${id}`),
  uploadImage: (file: File, context: string = 'hotel') => {
    const formData = new FormData();
    formData.append('file', file);
    return api.post('/upload/image', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
      params: { context },
      timeout: 60_000,
    });
  },
};

export const adsApi = {
  list: (params?: { placement?: string; category?: string; limit?: number }) =>
    api.get('/ads', { params }),
  recordImpression: (id: string) => api.post(`/ads/${id}/impression`),
  recordClick: (id: string) => api.post(`/ads/${id}/click`),
  recordLead: (id: string) => api.post(`/ads/${id}/lead`),
};

export default api;
