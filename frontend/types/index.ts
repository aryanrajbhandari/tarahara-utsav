/** KrazyNepal — shared TypeScript types */

// ── Auth ──────────────────────────────────────────────────────────────────────
export interface User {
  id: string;
  email: string;
  first_name: string;
  last_name: string;
  phone?: string;
  avatar?: string;
  street?: string;
  city?: string;
  state?: string;
  country?: string;
  zip_code?: string;
  role: 'customer' | 'admin' | 'palace_owner' | 'hotel_owner';
  is_active: boolean;
  is_verified: boolean;
  pan_doc_url?: string;
  nagarikta_doc_url?: string;
  created_at: string;
}

// ── Party Palaces & Banquet Halls ─────────────────────────────────────────────
export interface Address {
  street: string;
  city: string;
  state: string;
  country: string;
  zip_code: string;
  latitude?: number;
  longitude?: number;
}
export type PalaceAddress = Address;

export interface PartyPalace {
  id: string;
  _id?: string;
  name: string;
  slug: string;
  description: string;
  address: PalaceAddress;
  type: 'Party Palace' | 'Banquet Hall' | 'Open Celebration Lawn' | 'Marriage Palace' | 'Convention Center' | string;
  amenities: string[];
  images: string[];
  cover_image?: string;
  sku?: string;
  capacity: number;
  event_start_time?: string;
  event_end_time?: string;
  check_in_time?: string;
  check_out_time?: string;
  catering_policy?: string;
  policies?: Record<string, string>;
  is_active: boolean;
  is_featured: boolean;
  avg_rating: number;
  review_count: number;
  owner_id?: string;
  halls?: BanquetHall[];
  rooms?: BanquetHall[]; // alias
}
export type Hotel = PartyPalace; // alias

export interface BanquetHall {
  id: string;
  _id?: string;
  palace_id: string;
  hotel_id?: string; // alias
  name: string;
  hall_number?: string;
  room_number?: string; // alias
  type: string;
  description: string;
  amenities: string[];
  images: string[];
  max_guests: number;
  base_price: number;
  weekend_price?: number;
  size_sqm?: number;
  shift_type?: string;
  is_available: boolean;
  booked_dates?: string[];
}
export type Room = BanquetHall; // alias

// ── Bookings ──────────────────────────────────────────────────────────────────
export type BookingStatus = 'pending' | 'confirmed' | 'cancelled' | 'completed';

export interface Booking {
  id: string;
  _id?: string;
  user_id: string;
  palace_id?: string;
  hall_id?: string;
  hotel_id?: string;
  room_id?: string;
  event_type?: string;
  check_in: string;
  check_out: string;
  guests: number;
  nights?: number;
  shift?: string;
  base_price: number;
  total_price: number;
  status: BookingStatus;
  special_requests?: string;
  cancellation_reason?: string;
  palace_name?: string;
  hall_name?: string;
  user_name?: string;
  user_email?: string;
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
  organizer_logo?: string;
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
  platform_id?: string;
  allocation_id?: string;
  created_at: string;
}

export interface Platform {
  id?: string;
  _id?: string;
  name: string;
  slug: string;
  description?: string;
  contact_email?: string;
  commission_rate: number;
  api_key?: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface TicketAllocation {
  id?: string;
  _id?: string;
  event_id: string;
  category_name: string;
  platform_id: string;
  platform_name?: string;
  platform_slug?: string;
  commission_rate?: number;
  allocated_quantity: number;
  sold_quantity: number;
  remaining_quantity: number;
  status: 'active' | 'paused' | 'depleted';
  created_at: string;
  updated_at: string;
}

export interface PlatformSaleBreakdown {
  platform_id: string;
  platform_name: string;
  platform_slug: string;
  commission_rate: number;
  allocated_quantity: number;
  sold_quantity: number;
  remaining_quantity: number;
  gross_revenue: number;
  commission_amount: number;
  organizer_payout: number;
}

export interface MultiPlatformSalesReport {
  event_id: string;
  event_title: string;
  event_slug: string;
  organizer_name?: string;
  total_capacity: number;
  total_sold: number;
  total_remaining: number;
  total_gross_revenue: number;
  total_platform_commission: number;
  net_organizer_payout: number;
  categories: {
    category_name: string;
    unit_price: number;
    total_capacity: number;
    sold_quantity: number;
    remaining_quantity: number;
  }[];
  platforms: PlatformSaleBreakdown[];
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
export type PaymentGateway = 'connectips' | 'cod' | 'demo';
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
  total_palaces: number;
  total_hotels?: number;
  total_events: number;
  total_products: number;
  bookings_this_month: number;
  tickets_this_month: number;
  orders_this_month: number;
  palace_revenue: number;
  hotel_revenue?: number;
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
  placement: 'homepage_billboard' | 'palace_vendor' | 'palace_boost' | 'voting_sponsor' | 'event_hero' | 'ticket_voucher' | 'global_topbar' | string;
  ad_type?: 'image' | 'animated' | 'video' | 'rich_text' | string;
  vendor_category?: 'photography' | 'bridal_makeup' | 'decoration' | 'music_dj' | 'catering_liquor' | 'jewelry_attire' | 'cake_bakery' | 'other' | string;
  description?: string;
  image_url: string;
  mobile_image_url?: string;
  video_url?: string;
  badge_label?: string;
  target_url?: string;
  cta_text?: string;
  whatsapp_number?: string;
  phone_number?: string;
  advertiser_email?: string;
  advertiser_phone?: string;
  discount_code?: string;
  price_starting_from?: number;
  start_date: string;
  end_date: string;
  is_active: boolean;
  priority: number;
  impressions_count: number;
  clicks_count: number;
  leads_count: number;
  ctr_pct?: number;
  created_at?: string;
  updated_at?: string;
}
export interface AppConfig {
  is_party_palace_section_enabled?: boolean;
  is_hotel_section_enabled: boolean;
  is_ads_enabled?: boolean;
  is_party_palace_vendors_enabled?: boolean;
  is_promoted_venues_enabled?: boolean;
  is_voting_sponsors_enabled?: boolean;
  shipping_fee?: number;
  free_shipping_threshold?: number;
  promo_modal?: Record<string, unknown>;
  [key: string]: unknown;
}

export interface HeroBanner {
  id?: string;
  _id?: string;
  title?: string;
  subtitle?: string;
  eyebrow?: string;
  image_url: string;
  mobile_image_url?: string;
  cta_text?: string;
  cta_link?: string;
  priority: number;
  is_active: boolean;
  event_id?: string;
  event_date?: string;
  event_slug?: string;
  created_at?: string;
  updated_at?: string;
}

export interface CarouselSlide {
  id: string;
  _id?: string;
  title: string;
  subtitle?: string;
  eyebrow?: string;
  image_url: string;
  mobile_image_url?: string;
  cta_text?: string;
  cta_link?: string;
  priority?: number;
  is_active?: boolean;
  is_event?: boolean;
  event_id?: string;
  event_slug?: string;
  event_start_datetime?: string;
  event_end_datetime?: string;
  event_venue?: string;
  event_category?: string;
}

export interface PartnerInquiry {
  id: string;
  _id?: string;
  name: string;
  email: string;
  phone: string;
  listing_type: 'party_palace' | 'event' | 'both';
  business_name: string;
  city: string;
  capacity?: string;
  message?: string;
  status: 'pending' | 'contacted' | 'approved' | 'archived';
  notes?: string;
  created_at: string;
  updated_at: string;
}

export interface UrgentAlertConfig {
  is_active: boolean;
  badge: string;
  message: string;
  link_text?: string | null;
  link_href?: string | null;
}

export interface AdInquiry {
  id?: string;
  _id?: string;
  business_name: string;
  contact_person: string;
  email: string;
  phone: string;
  requested_placement: string;
  budget_range?: string;
  preferred_duration_days?: number;
  message?: string;
  status: 'pending' | 'contacted' | 'onboarded' | 'rejected' | string;
  created_at: string;
  updated_at: string;
}

