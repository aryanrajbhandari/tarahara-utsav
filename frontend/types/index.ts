/** KrazyNepal — shared TypeScript types */

// ── Auth ──────────────────────────────────────────────────────────────────────
export interface User {
  id: string;
  email: string;
  first_name: string;
  last_name: string;
  phone?: string;
  avatar?: string;
  role: 'customer' | 'admin' | 'hotel_owner';
  is_active: boolean;
  is_verified: boolean;
  created_at: string;
}

// ── Hotels ────────────────────────────────────────────────────────────────────
export interface Address {
  street: string;
  city: string;
  state: string;
  country: string;
  zip_code: string;
  latitude?: number;
  longitude?: number;
}

export interface Hotel {
  id: string;
  name: string;
  slug: string;
  description: string;
  address: Address;
  type: 'Luxury' | 'Boutique' | 'Resort' | 'Villa';
  amenities: string[];
  images: string[];
  cover_image?: string;
  sku?: string;
  star_rating: number;
  check_in_time: string;
  check_out_time: string;
  is_active: boolean;
  is_featured: boolean;
  avg_rating: number;
  review_count: number;
  rooms?: Room[];
}

export interface Room {
  id: string;
  hotel_id: string;
  name: string;
  room_number: string;
  type: string;
  description: string;
  amenities: string[];
  images: string[];
  max_guests: number;
  base_price: number;
  weekend_price?: number;
  size_sqm?: number;
  bed_type?: string;
  floor?: number;
  is_available: boolean;
}

// ── Bookings ──────────────────────────────────────────────────────────────────
export type BookingStatus = 'pending' | 'confirmed' | 'cancelled' | 'completed';

export interface Booking {
  id: string;
  user_id: string;
  hotel_id: string;
  room_id: string;
  check_in: string;
  check_out: string;
  guests: number;
  nights: number;
  base_price: number;
  total_price: number;
  status: BookingStatus;
  special_requests?: string;
  created_at: string;
}

// ── Events ────────────────────────────────────────────────────────────────────
export interface TicketCategory {
  name: string;
  price: number;
  total_quantity: number;
  available_quantity: number;
  description?: string;
}

export interface Event {
  id: string;
  title: string;
  slug: string;
  description: string;
  category: string;
  venue: string;
  address: Address;
  start_datetime: string;
  end_datetime: string;
  images: string[];
  cover_image?: string;
  ticket_categories: TicketCategory[];
  sku?: string;
  is_active: boolean;
  is_featured: boolean;
  organizer?: string;
  tags: string[];
}

// ── Tickets ───────────────────────────────────────────────────────────────────
export type TicketStatus = 'pending_payment' | 'active' | 'used' | 'cancelled';

export interface Ticket {
  id: string;
  event_id: string;
  user_id: string;
  category_name: string;
  quantity: number;
  unit_price: number;
  total_price: number;
  qr_code: string;
  ticket_number: string;
  status: TicketStatus;
  attendee_name: string;
  attendee_email: string;
  created_at: string;
}

// ── Products ──────────────────────────────────────────────────────────────────
export interface Product {
  id: string;
  name: string;
  slug: string;
  description: string;
  category: string;
  images: string[];
  price: number;
  compare_price?: number;
  sku?: string;
  stock: number;
  tags: string[];
  is_active: boolean;
  is_featured: boolean;
  avg_rating: number;
  review_count: number;
}

// ── Orders ────────────────────────────────────────────────────────────────────
export type OrderStatus = 'pending' | 'confirmed' | 'shipped' | 'delivered' | 'cancelled';

export interface OrderItem {
  product_id: string;
  name: string;
  price: number;
  quantity: number;
  image?: string;
}

export interface Order {
  id: string;
  user_id: string;
  order_number: string;
  items: OrderItem[];
  subtotal: number;
  discount: number;
  coupon_code?: string;
  shipping: number;
  total: number;
  status: OrderStatus;
  shipping_address: Address;
  tracking_number?: string;
  created_at: string;
}

// ── Payments ──────────────────────────────────────────────────────────────────
export type PaymentGateway = 'connectips' | 'cod' | 'demo' | 'esewa' | 'khalti';
export type PaymentStatus = 'pending' | 'completed' | 'failed' | 'refunded';

export interface Payment {
  id: string;
  user_id: string;
  amount: number;
  currency: string;
  gateway: PaymentGateway;
  status: PaymentStatus;
  reference_id: string;
  reference_type: string;
  created_at: string;
}

// ── Reviews ───────────────────────────────────────────────────────────────────
export interface Review {
  id: string;
  user_id: string;
  target_id: string;
  target_type: 'hotel' | 'event' | 'product';
  rating: number;
  title?: string;
  body: string;
  images: string[];
  created_at: string;
  user?: Pick<User, 'first_name' | 'last_name' | 'avatar'>;
}

// ── Pagination ────────────────────────────────────────────────────────────────
export interface PaginatedResponse<T> {
  data: T[];
  total: number;
  page: number;
  pages: number;
  has_next: boolean;
  has_prev: boolean;
}

// ── Admin ─────────────────────────────────────────────────────────────────────
export interface AdminDashboard {
  total_users: number;
  total_hotels: number;
  total_events: number;
  total_products: number;
  bookings_this_month: number;
  tickets_this_month: number;
  orders_this_month: number;
  hotel_revenue: number;
  order_revenue: number;
  total_revenue: number;
  revenue_change_pct: number;
  booking_change_pct: number;
}

// ── Advertising & Sponsors ────────────────────────────────────────────────────
export interface AdCampaign {
  id?: string;
  _id?: string;
  title: string;
  advertiser_name: string;
  placement: 'palace_vendor' | 'palace_boost' | 'voting_sponsor' | 'event_hero' | 'ticket_voucher' | 'global_topbar' | string;
  vendor_category?: 'photography' | 'bridal_makeup' | 'decoration' | 'music_dj' | 'catering_liquor' | 'jewelry_attire' | 'cake_bakery' | 'other' | string;
  description?: string;
  image_url: string;
  mobile_image_url?: string;
  badge_label?: string;
  target_url?: string;
  whatsapp_number?: string;
  phone_number?: string;
  discount_code?: string;
  price_starting_from?: number;
  start_date: string;
  end_date: string;
  is_active: boolean;
  priority: number;
  impressions_count: number;
  clicks_count: number;
  leads_count: number;
  created_at?: string;
  updated_at?: string;
}

