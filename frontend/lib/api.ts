/**
 * KrazyNepal API Service Layer
 * Axios instance with JWT auth, auto-refresh, and typed response helpers.
 */

import axios, { AxiosInstance, AxiosRequestConfig, InternalAxiosRequestConfig } from 'axios';
import type { AppConfig } from '@/types';

const BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000/api/v1';

// ── Axios instance ────────────────────────────────────────────────────────────

const api: AxiosInstance = axios.create({
  baseURL: BASE_URL,
  headers: { 'Content-Type': 'application/json' },
  timeout: 35_000,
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

export const palacesApi = {
  getStatus: () => api.get<{ is_party_palace_section_enabled: boolean; is_hotel_section_enabled?: boolean }>('/palaces/status/enabled'),
  list: (params?: Record<string, unknown>) => api.get('/palaces', { params }),
  search: (q: string, params?: Record<string, unknown>) =>
    api.get('/palaces/search', { params: { q, ...params } }),
  get: (slug: string) => api.get(`/palaces/${slug}`),
  availability: (palaceId: string, params: Record<string, unknown>) =>
    api.get(`/palaces/${palaceId}/availability`, { params }),
  create: (data: unknown) => api.post('/palaces', data),
  update: (id: string, data: unknown) => api.patch(`/palaces/${id}`, data),
  delete: (id: string) => api.delete(`/palaces/${id}`),
};
export const hotelsApi = palacesApi; // Backward-compatible alias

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
  get: (id: string) => api.get(`/tickets/${id}`),
  getPass: (ticketIdentifier: string) => api.get(`/tickets/pass/${ticketIdentifier}`),
  validate: (ticketNumber: string) => api.get(`/tickets/validate/${ticketNumber}`),
  getCheckinInfo: (ticketNumber: string) => api.get(`/tickets/checkin-info/${ticketNumber}`),
  admitCheckin: (ticketNumber: string) => api.post(`/tickets/checkin-admit/${ticketNumber}`),
  verifyGateStaff: (data: { staff_id: string; access_code: string }) =>
    api.post('/tickets/staff/verify-credentials', data),
  autoAdmit: (data: { ticket_number: string; staff_id: string; access_code: string }) =>
    api.post('/tickets/auto-admit', data),
};

export const platformsApi = {
  list: (params?: Record<string, unknown>) => api.get('/platforms', { params }),
  get: (id: string) => api.get(`/platforms/${id}`),
  create: (data: unknown) => api.post('/platforms', data),
  update: (id: string, data: unknown) => api.patch(`/platforms/${id}`, data),
  regenerateApiKey: (id: string) => api.post(`/platforms/${id}/regenerate-key`),
  listAllocations: (params?: Record<string, unknown>) => api.get('/allocations', { params }),
  createAllocation: (data: unknown) => api.post('/allocations', data),
  updateAllocation: (id: string, data: unknown) => api.patch(`/allocations/${id}`, data),
  deleteAllocation: (id: string) => api.delete(`/allocations/${id}`),
  getEventSalesByPlatform: (eventId: string) => api.get(`/admin/events/${eventId}/sales-by-platform`),
  settlePlatformPayout: (eventId: string, data: { platform_id: string; settlement_reference?: string; note?: string }) =>
    api.post(`/admin/events/${eventId}/settle-platform`, data),
  getMySales: () => api.get('/platforms/my-sales'),
  autoSyncAllocations: (eventId?: string) => api.post('/allocations/auto-sync-all', { event_id: eventId }),
  updateOrganizerQuota: (data: { event_id: string; category_name: string; quota_allocated: number }) =>
    api.post('/allocations/organizer-quota', data),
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
  reconcile: (paymentId: string) =>
    api.post(`/payments/${paymentId}/reconcile`),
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
  updateMe: (data: {
    first_name?: string;
    last_name?: string;
    phone?: string;
    street?: string;
    city?: string;
    state?: string;
    country?: string;
    zip_code?: string;
  }) => api.patch('/users/me', data),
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
  castVote: (contestantId: string, data?: { quantity?: number; allocation_id?: string } | string) => {
    const payload = typeof data === 'string' ? { allocation_id: data } : (data ?? {});
    return api.post(`/voting/${contestantId}/vote`, payload);
  },
};

export const banquetHallsApi = {
  list: (params?: Record<string, unknown>) => api.get('/banquet-halls', { params }),
  get: (id: string) => api.get(`/banquet-halls/${id}`),
  create: (data: unknown) => api.post('/banquet-halls', data),
  update: (id: string, data: unknown) => api.patch(`/banquet-halls/${id}`, data),
  delete: (id: string) => api.delete(`/banquet-halls/${id}`),
  adminListHallsForPalace: (palaceId: string) => api.get(`/admin/palaces/${palaceId}/halls`),
  adminListRoomsForHotel: (hotelId: string) => api.get(`/admin/palaces/${hotelId}/halls`),
  adminCreate: (data: unknown) => api.post('/admin/halls', data),
  adminUpdate: (id: string, data: unknown) => api.patch(`/admin/halls/${id}`, data),
  adminDelete: (id: string) => api.delete(`/admin/halls/${id}`),
};
export const roomsApi = banquetHallsApi; // Backward-compatible alias


export const adminApi = {
  getConfig: () => api.get<AppConfig>('/admin/config'),
  updateConfig: (data: Partial<AppConfig>) => api.patch<AppConfig>('/admin/config', data),
  dashboard: () => api.get('/admin/dashboard'),
  monthlyRevenue: (months?: number) => api.get('/admin/analytics/revenue/monthly', { params: { months } }),
  topPalaces: (limit?: number) => api.get('/admin/analytics/top-palaces', { params: { limit } }),
  topProperties: (limit?: number) => api.get('/admin/analytics/top-palaces', { params: { limit } }),
  // Party Palaces CRUD
  listPalaces: (params?: Record<string, unknown>) => api.get('/admin/palaces', { params }),
  getPalace: (id: string) => api.get(`/admin/palaces/${id}`),
  createPalace: (data: unknown) => api.post('/admin/palaces', data),
  updatePalace: (id: string, data: unknown) => api.patch(`/admin/palaces/${id}`, data),
  deletePalace: (id: string) => api.delete(`/admin/palaces/${id}`),
  togglePalaceFeatured: (id: string) => api.patch(`/admin/palaces/${id}/feature`),
  // Palace Banquet Halls CRUD
  listHallsForPalace: (palaceId: string) => api.get(`/admin/palaces/${palaceId}/halls`),
  getHall: (id: string) => api.get(`/admin/halls/${id}`),
  createHall: (data: unknown) => api.post('/admin/halls', data),
  updateHall: (id: string, data: unknown) => api.patch(`/admin/halls/${id}`, data),
  deleteHall: (id: string) => api.delete(`/admin/halls/${id}`),
  // Hotels & Rooms backward compatibility aliases
  listHotels: (params?: Record<string, unknown>) => api.get('/admin/palaces', { params }),
  getHotel: (id: string) => api.get(`/admin/palaces/${id}`),
  createHotel: (data: unknown) => api.post('/admin/palaces', data),
  updateHotel: (id: string, data: unknown) => api.patch(`/admin/palaces/${id}`, data),
  deleteHotel: (id: string) => api.delete(`/admin/palaces/${id}`),
  toggleHotelFeatured: (id: string) => api.patch(`/admin/palaces/${id}/feature`),
  listRoomsForHotel: (hotelId: string) => api.get(`/admin/palaces/${hotelId}/halls`),
  // Events CRUD
  listEvents: (params?: Record<string, unknown>) => api.get('/admin/events', { params }),
  getEvent: (id: string) => api.get(`/admin/events/${id}`),
  createEvent: (data: unknown) => api.post('/admin/events', data),
  updateEvent: (id: string, data: unknown) => api.patch(`/admin/events/${id}`, data),
  deleteEvent: (id: string) => api.delete(`/admin/events/${id}`),
  listEventAttendees: (id: string) => api.get(`/admin/events/${id}/attendees`),
  getEventTicketInventory: (id: string) => api.get(`/admin/events/${id}/tickets/inventory`),
  updateEventTicketInventory: (id: string, data: { tiers: Array<{ name: string; price?: number; total_quantity?: number; add_quantity?: number; description?: string }> }) =>
    api.patch(`/admin/events/${id}/tickets/inventory`, data),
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
  // Voting Platforms & Allocations
  listVotingPlatforms: () => api.get('/admin/voting-platforms'),
  createVotingPlatform: (data: unknown) => api.post('/admin/voting-platforms', data),
  updateVotingPlatform: (id: string, data: unknown) => api.patch(`/admin/voting-platforms/${id}`, data),
  deleteVotingPlatform: (id: string) => api.delete(`/admin/voting-platforms/${id}`),
  listVoteAllocations: (params?: Record<string, unknown>) => api.get('/admin/vote-allocations', { params }),
  createVoteAllocation: (data: unknown) => api.post('/admin/vote-allocations', data),
  updateVoteAllocation: (id: string, data: unknown) => api.patch(`/admin/vote-allocations/${id}`, data),
  deleteVoteAllocation: (id: string) => api.delete(`/admin/vote-allocations/${id}`),
  getCampaignVoteReport: (campaignId: string) => api.get(`/admin/voting-campaigns/${campaignId}/report`),
  reconcileCampaign: (campaignId: string) => api.post(`/admin/voting-campaigns/${campaignId}/reconcile`),
  listCampaignVotes: (campaignId: string, params?: Record<string, unknown>) => api.get(`/admin/voting-campaigns/${campaignId}/votes`, { params }),
  listCampaignVoteAuditLogs: (campaignId: string, params?: Record<string, unknown>) => api.get(`/admin/voting-campaigns/${campaignId}/audit-logs`, { params }),
  // Ticket Platforms & Allocations
  listPlatforms: (params?: Record<string, unknown>) => api.get('/platforms', { params }),
  getPlatform: (id: string) => api.get(`/platforms/${id}`),
  createPlatform: (data: unknown) => api.post('/platforms', data),
  updatePlatform: (id: string, data: unknown) => api.patch(`/platforms/${id}`, data),
  regeneratePlatformKey: (id: string) => api.post(`/platforms/${id}/regenerate-key`),
  listTicketAllocations: (params?: Record<string, unknown>) => api.get('/allocations', { params }),
  createTicketAllocation: (data: unknown) => api.post('/allocations', data),
  updateTicketAllocation: (id: string, data: unknown) => api.patch(`/allocations/${id}`, data),
  deleteTicketAllocation: (id: string) => api.delete(`/allocations/${id}`),
  getEventSalesByPlatform: (eventId: string) => api.get(`/admin/events/${eventId}/sales-by-platform`),
  settlePlatformPayout: (eventId: string, data: { platform_id: string; settlement_reference?: string; note?: string }) =>
    api.post(`/admin/events/${eventId}/settle-platform`, data),
  autoSyncAllocations: (eventId?: string) => api.post('/allocations/auto-sync-all', { event_id: eventId }),
  updateOrganizerQuota: (data: { event_id: string; category_name: string; quota_allocated: number }) =>
    api.post('/allocations/organizer-quota', data),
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
  listAdInquiries: (params?: { status?: string }) => api.get('/ads/admin/inquiries', { params }),
  updateAdInquiryStatus: (id: string, status: string) => api.patch(`/ads/admin/inquiries/${id}`, { status }),
  updateAdConfig: (data: { is_top_banner_ads_enabled?: boolean; top_banner_ad_interval?: number; is_ads_enabled?: boolean }) =>
    api.patch('/ads/admin/config', data),
  uploadImage: (file: File, context: string = 'palace') => {
    const formData = new FormData();
    formData.append('file', file);
    return api.post('/upload/image', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
      params: { context },
      timeout: 60_000,
    });
  },
  // Gate Staff Management
  listGateStaff: () => api.get('/tickets/staff/all'),
  createGateStaff: (data: { name: string; access_code?: string; event_id?: string; staff_id?: string }) =>
    api.post('/tickets/staff', data),
  toggleGateStaff: (staffId: string) => api.patch(`/tickets/staff/${staffId}/toggle`),
  deleteGateStaff: (staffId: string) => api.delete(`/tickets/staff/${staffId}`),
};

export const adsApi = {
  list: (params?: { placement?: string; category?: string; limit?: number }) =>
    api.get('/ads', { params }),
  recordImpression: (id: string) => api.post(`/ads/${id}/impression`),
  recordClick: (id: string) => api.post(`/ads/${id}/click`),
  recordLead: (id: string) => api.post(`/ads/${id}/lead`),
  submitInquiry: (data: unknown) => api.post('/ads/inquiry', data),
};

export const bannersApi = {
  list: () => api.get('/banners'),
  adminList: () => api.get('/banners/admin'),
  create: (data: unknown) => api.post('/banners/admin', data),
  update: (id: string, data: unknown) => api.patch(`/banners/admin/${id}`, data),
  delete: (id: string) => api.delete(`/banners/admin/${id}`),
  updateInterval: (interval: number) => api.patch('/banners/admin/interval', { interval }),
  getUrgentAlert: () => api.get('/banners/urgent-alert'),
  updateUrgentAlert: (data: unknown) => api.patch('/banners/admin/urgent-alert', data),
};

export const inquiriesApi = {
  submitPartner: (data: {
    name: string;
    email: string;
    phone: string;
    listing_type: 'party_palace' | 'event' | 'both';
    business_name: string;
    city: string;
    capacity?: string;
    message?: string;
  }) => api.post('/inquiries/partner', data),
  adminList: (params?: { status?: string; listing_type?: string; page?: number; limit?: number }) =>
    api.get('/inquiries/admin/list', { params }),
  adminUpdate: (id: string, data: { status?: string; notes?: string }) =>
    api.patch(`/inquiries/admin/${id}`, data),
  adminDelete: (id: string) => api.delete(`/inquiries/admin/${id}`),
};

export default api;

