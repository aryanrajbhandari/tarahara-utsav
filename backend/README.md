# TaraHarAutsav Backend API

High-performance asynchronous backend API powering **TaraHarAutsav** — a comprehensive festival platform featuring hotel reservations, room booking, event ticketing, artisan e-commerce, and voting.

Built with **FastAPI**, **Beanie (MongoDB ODM)**, **Motor**, and **Pydantic v2**.

---

## 🚀 Deploying to Render

This repository is ready for deployment on [Render](https://render.com) as a **Web Service**.

### Option 1: Automatic Blueprint (Recommended)
1. Go to your [Render Dashboard](https://dashboard.render.com/).
2. Click **New +** > **Blueprint**.
3. Connect the repository `taraharautsav6-droid/tarahara-utsav-backend`.
4. Render will parse `render.yaml` and prompt you for the missing environment variable:
   - `MONGODB_URL`: Your MongoDB Atlas connection string (e.g. `mongodb+srv://<user>:<password>@cluster0.xxx.mongodb.net/?retryWrites=true&w=majority`).
5. Click **Apply**.

---

### Option 2: Manual Web Service Setup
1. On [Render](https://dashboard.render.com/), click **New +** > **Web Service**.
2. Select your repository: `taraharautsav6-droid/tarahara-utsav-backend`.
3. Configure the following fields:
   - **Name**: `tarahara-utsav-backend`
   - **Language / Runtime**: `Python 3`
   - **Region**: Closest to your users (e.g., `Singapore` or `Oregon`)
   - **Branch**: `main`
   - **Build Command**:
     ```bash
     pip install --upgrade pip && pip install -r requirements.txt
     ```
   - **Start Command**:
     ```bash
     uvicorn app.main:app --host 0.0.0.0 --port $PORT --workers 2
     ```
   - **Health Check Path**: `/health`

4. Under **Environment Variables**, add:

| Key | Example Value | Description |
|---|---|---|
| `ENV` | `production` | Environment mode |
| `DEBUG` | `false` | Disable debug in production |
| `MONGODB_URL` | `mongodb+srv://<user>:<password>@...` | MongoDB connection URI |
| `DB_NAME` | `taraharautsav` | Database name |
| `SECRET_KEY` | `32+ characters random string` | App secret for security |
| `JWT_SECRET` | `32+ characters random string` | Secret for JWT authentication |
| `ALLOWED_ORIGINS` | `http://localhost:3000,https://taraharautsav.vercel.app` | Allowed CORS origins (comma-separated) |
| `ALLOWED_HOSTS` | `localhost,127.0.0.1,*.onrender.com` | Allowed Host headers (comma-separated) |
| `TRUST_PROXY_HEADERS` | `True` | Forward headers for proxies |
| `BREVO_API_KEY` | *(optional)* | Email notification API key |
| `CLOUDINARY_CLOUD_NAME`| *(optional)* | Media storage cloud name |
| `CLOUDINARY_API_KEY` | *(optional)* | Media storage API key |
| `CLOUDINARY_API_SECRET`| *(optional)* | Media storage API secret |
| `ADMIN_EMAIL` | *(optional)* `admin@taraharautsav.com` | Initial admin account email for seeding |
| `ADMIN_SEED_PASSWORD` | *(optional)* | Initial admin account password for seeding |

5. Click **Create Web Service**.

---

## 🛠 Local Development

### 1. Requirements
- Python 3.12+
- MongoDB 6+ running locally or a MongoDB Atlas cluster

### 2. Setup
```bash
# Create and activate virtual environment
python -m venv venv
# Windows:
venv\Scripts\activate
# Linux/macOS:
source venv/bin/activate

# Install dependencies
pip install -r requirements.txt

# Create .env from template
cp .env.example .env
```

### 3. Run Locally
```bash
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

- API Docs: [http://localhost:8000/api/docs](http://localhost:8000/api/docs)
- Alternative Docs: [http://localhost:8000/api/redoc](http://localhost:8000/api/redoc)
- Health Check: [http://localhost:8000/health](http://localhost:8000/health)

---

## 🧪 Running Tests
```bash
pytest
```
