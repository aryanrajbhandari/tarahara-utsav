# Tarahara Utsav: Comprehensive Event, Hotel, and E-commerce Platform

## 📌 Project Overview
**Tarahara Utsav** is a full-stack, production-ready web platform developed for an active client. The platform serves as a unified digital ecosystem, seamlessly integrating three core business verticals:
1. **Event Ticketing & Management**
2. **Hotel & Room Bookings**
3. **E-commerce (Products & Merchandising)**

Designed with scalability and performance in mind, the platform provides a robust, responsive customer-facing storefront and a powerful, comprehensive **Admin CMS Dashboard** for managing business operations, analytics, and user interactions.

---

## 🛠️ Technology Stack & Frameworks

### **Frontend Architecture**
Built for high performance, SEO optimization, and a seamless user experience using modern React ecosystems.
* **Framework**: [Next.js 14](https://nextjs.org/) (App Router)
* **UI Library**: [React 18](https://reactjs.org/)
* **Language**: [TypeScript](https://www.typescriptlang.org/) for robust, type-safe code.
* **Styling**: [Tailwind CSS](https://tailwindcss.com/) for rapid, utility-first styling and fully responsive design.
* **State Management**: [Zustand](https://github.com/pmndrs/zustand) for lightweight, fast global state.
* **Animations**: [Framer Motion](https://www.framer.com/motion/) for fluid, professional micro-interactions and page transitions.
* **API Communication**: [Axios](https://axios-http.com/) configured with interceptors for seamless JWT token refresh and error handling.
* **Toast Notifications**: [Sonner](https://sonner.emilkowal.ski/)
* **Payments integration**: `@stripe/react-stripe-js` & `@stripe/stripe-js`

### **Backend Architecture**
Engineered for speed, high concurrency, and secure data processing.
* **Framework**: [FastAPI](https://fastapi.tiangolo.com/) (Python) - chosen for its high performance, automatic interactive API documentation (Swagger UI), and async support.
* **Server**: [Uvicorn](https://www.uvicorn.org/) (ASGI web server implementation for Python).
* **Database**: **MongoDB** (NoSQL), accessed asynchronously via [Motor](https://motor.readthedocs.io/) and [Beanie ODM](https://beanie-odm.dev/) for structured document modeling.
* **Data Validation**: [Pydantic v2](https://docs.pydantic.dev/) for strict schema validation and serialization.
* **Authentication**: JWT (JSON Web Tokens) using `python-jose` and `passlib` (Bcrypt password hashing).
* **Media Storage**: [Cloudinary](https://cloudinary.com/) for secure, optimized image uploads and delivery.
* **Rate Limiting**: `slowapi` to protect endpoints against brute-force and DDoS attacks.
* **Payments integration**: Stripe Python SDK.

### **DevOps & Infrastructure**
* **Containerization**: **Docker** & **Docker Compose** for consistent, reproducible environments across development and production.
* **Environment Configuration**: Robust multi-environment support using `.env` for both frontend and backend services.

---

## ✨ Key Features & Modules

### 1. Unified Customer Storefront
* **Dynamic Product Catalog**: Browse products, events, and hotel rooms with fast, server-side rendered pages.
* **Advanced Cart & Checkout**: Unified cart system that handles physical products, digital event tickets, and hotel bookings simultaneously.
* **Stripe Payment Gateway**: Secure, PCI-compliant payment processing localized to the Nepalese Rupee (NPR/Rs.).
* **QR Code Ticketing**: Automatically generated QR codes for event tickets, allowing for quick scanning and validation at the venue.

### 2. Powerful Admin Dashboard (CMS)
A centralized hub for the client to manage all aspects of the business:
* **Real-time Analytics**: Visualized revenue metrics, booking statistics, and user signups.
* **Resource Management**: Full CRUD (Create, Read, Update, Delete) capabilities for Hotels, Rooms, Events, and Products.
* **Order & Booking Fulfillment**: Track order statuses, confirm hotel bookings, and manage inventory.
* **User & Review Management**: Moderate user-generated reviews, manage customer accounts, and assign roles.
* **Audit Logs**: Comprehensive system-wide activity tracking for security and accountability.

### 3. Security & Scalability
* **Role-Based Access Control (RBAC)**: Distinct privileges for Customers vs. Administrators.
* **Secure Token Rotation**: Short-lived Access Tokens paired with HTTP-only Refresh Tokens for hardened session security.
* **Data Integrity**: Enforced via Pydantic models on the backend to ensure clean, valid data enters the database.
* **Optimized Queries**: Paginated API endpoints with dynamically configured query limits to prevent frontend data starvation while mitigating payload bloat.

---

## 📈 Business Impact & Client Value
By consolidating three distinct revenue streams (Events, Hospitality, Retail) into a single, cohesive web application, this platform dramatically reduces the client's operational overhead. The adoption of modern, fast technologies (Next.js & FastAPI) ensures that as the client's customer base grows, the application can scale horizontally without degrading the user experience.
