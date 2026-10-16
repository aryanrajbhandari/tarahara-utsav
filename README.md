# KrazyNepal — Premium Booking & Ecommerce Platform

Full-stack hotel booking, event ticketing and ecommerce platform for Nepal.

## Quick Start

```bash
# Backend
cd backend
python -m venv venv && source venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
python -m app.utils.seed          # seed sample data
uvicorn app.main:app --reload     # http://localhost:8000/api/docs

# Frontend
cd frontend
npm install
cp .env.local.example .env.local
npm run dev                        # http://localhost:3000
```

Admin credentials: Set via ADMIN_EMAIL and ADMIN_SEED_PASSWORD environment variables (see backend/.env.example).

## Tech Stack
- Frontend: Next.js 14, TypeScript, Tailwind CSS, Framer Motion
- Backend:  FastAPI (Python), Beanie ODM, MongoDB Atlas
- Auth:     JWT access+refresh token rotation, bcrypt
- Payments: ConnectIPS, Cash on Delivery (COD), Demo
- Images:   Cloudinary
- Tests:    pytest + httpx (30+ async tests)

## Run Tests
```bash
cd backend
pip install -r tests/requirements-test.txt
pytest tests/ -v
```

## Docker
```bash
docker-compose up --build
# Frontend: :3000  Backend: :8000  Mongo Express: :8081
```

## Coupons (test)
WELCOME10 (10%), KRAZYNEPAL20 (20%), VIP30 (30%)

Full API docs: http://localhost:8000/api/docs
