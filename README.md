# PrimeTrade Task Manager

A **secure, scalable REST API** built with **FastAPI** and **PostgreSQL**, featuring JWT authentication, role-based access control, and a full React.js frontend.

> Backend Developer Intern Assignment — Primetrade.ai

---

## Tech Stack

| Layer | Technology |
|-------|-----------|
| **Backend** | Python 3.11, FastAPI, Uvicorn |
| **Database** | PostgreSQL 16, SQLAlchemy 2 (async), Alembic |
| **Auth** | JWT (access + refresh tokens), bcrypt |
| **Cache** | Redis (optional, graceful fallback) |
| **Rate Limiting** | SlowAPI |
| **Frontend** | React 18, Vite, React Router v6, Axios |
| **Container** | Docker, Docker Compose |

---

## Project Structure

```
Primetrade.ai-Task/
├── backend/
│   ├── app/
│   │   ├── api/v1/          # Route handlers (auth, users, tasks)
│   │   ├── core/            # Security, dependencies
│   │   ├── models/          # SQLAlchemy ORM models
│   │   ├── schemas/         # Pydantic request/response schemas
│   │   ├── utils/           # Logger, Redis cache helpers
│   │   ├── config.py        # Pydantic settings
│   │   ├── database.py      # Async engine + session factory
│   │   └── main.py          # FastAPI app + middleware
│   ├── alembic/             # Database migrations
│   ├── create_admin.py      # CLI script to seed first admin
│   ├── requirements.txt
│   ├── .env.example
│   └── Dockerfile
├── frontend/
│   ├── src/
│   │   ├── api/client.js    # Axios instance + auto token refresh
│   │   ├── context/         # AuthContext (global auth state)
│   │   ├── components/      # Navbar, TaskModal, Toast, PrivateRoute
│   │   └── pages/           # Login, Register, Dashboard, Tasks, Admin
│   ├── package.json
│   └── Dockerfile
├── docker-compose.yml
└── README.md
```

---

## Features

### Backend
- **User Registration & Login** — bcrypt password hashing, email + username uniqueness
- **JWT Authentication** — short-lived access tokens (30 min) + long-lived refresh tokens (7 days) with **token rotation**
- **Role-Based Access Control** — `user` and `admin` roles
- **Task CRUD** — create, read, update, soft-delete with:
  - Status: `todo | in_progress | done | cancelled`
  - Priority: `low | medium | high | critical`
  - Category, tags (array), due date
  - Search, filter by status/priority/category, pagination
- **Admin Endpoints** — list all users, activate/deactivate, promote/demote
- **Rate Limiting** — 60 req/min per IP (configurable)
- **Redis Caching** — optional, graceful fallback if Redis unavailable
- **API Versioning** — all routes prefixed `/api/v1/`
- **Swagger UI** — auto-generated at `/api/docs`
- **Input Validation** — Pydantic v2 with custom validators

### Frontend
- Register, login, logout
- Password strength indicator on register
- Protected dashboard (JWT required) with task statistics + progress bar
- Full task management (create/edit/delete) with modal form
- Filters: search, status, priority, category
- Admin panel: user management, all tasks view
- Automatic token refresh via Axios interceptors
- Toast notifications for all actions

---

## Quick Start

### Option 1 — Docker Compose (Recommended)

```bash
# Clone the repository
git clone https://github.com/your-username/Primetrade.ai-Task.git
cd Primetrade.ai-Task

# Start all services
docker compose up --build -d

# Create the first admin user (after containers are up)
docker exec -it primetrade_backend python create_admin.py
```

Services:
| Service | URL |
|---------|-----|
| Frontend | http://localhost |
| Backend API | http://localhost:8000 |
| Swagger Docs | http://localhost:8000/api/docs |
| ReDoc | http://localhost:8000/api/redoc |

---

### Option 2 — Local Development

#### Prerequisites
- Python 3.11+
- Node.js 20+
- PostgreSQL 16
- Redis (optional)

#### Backend Setup

```bash
cd backend

# Create virtual environment
python -m venv .venv
# Windows:
.venv\Scripts\activate
# macOS/Linux:
source .venv/bin/activate

# Install dependencies
pip install -r requirements.txt

# Configure environment
cp .env.example .env
# Edit .env with your PostgreSQL credentials
```

**.env** (minimum required):
```env
DATABASE_URL=postgresql+asyncpg://postgres:yourpassword@localhost:5432/primetrade_db
SECRET_KEY=your-very-long-random-secret-key-minimum-32-chars
```

```bash
# Run database migrations (or let app auto-create tables on first start)
alembic upgrade head

# Create first admin user
python create_admin.py

# Start development server
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

#### Frontend Setup

```bash
cd frontend

# Install dependencies
npm install

# Configure environment
cp .env.example .env
# .env: VITE_API_BASE_URL=http://localhost:8000

# Start development server
npm run dev
```

Frontend runs at: **http://localhost:5173**

---

## API Documentation

Interactive Swagger UI is available at **`/api/docs`** when the backend is running.

### Authentication Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| `POST` | `/api/v1/auth/register` | Register new user |
| `POST` | `/api/v1/auth/login` | Login (returns JWT pair) |
| `POST` | `/api/v1/auth/refresh` | Refresh access token |
| `POST` | `/api/v1/auth/logout` | Revoke refresh token |

### User Endpoints

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| `GET` | `/api/v1/users/me` | User | Get my profile |
| `PUT` | `/api/v1/users/me` | User | Update my profile |
| `POST` | `/api/v1/users/me/change-password` | User | Change password |
| `GET` | `/api/v1/users/` | Admin | List all users |
| `GET` | `/api/v1/users/{id}` | Admin | Get user by ID |
| `PATCH` | `/api/v1/users/{id}/toggle-status` | Admin | Activate/deactivate user |
| `PATCH` | `/api/v1/users/{id}/promote` | Admin | Promote to admin |
| `PATCH` | `/api/v1/users/{id}/demote` | Admin | Demote to user |

### Task Endpoints

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| `POST` | `/api/v1/tasks/` | User | Create task |
| `GET` | `/api/v1/tasks/` | User | List my tasks (filtered, paginated) |
| `GET` | `/api/v1/tasks/stats` | User | Get task statistics |
| `GET` | `/api/v1/tasks/{id}` | User | Get single task |
| `PUT` | `/api/v1/tasks/{id}` | User | Update task |
| `DELETE` | `/api/v1/tasks/{id}` | User | Soft-delete task |
| `GET` | `/api/v1/tasks/admin/all` | Admin | List all users' tasks |

### Query Parameters (Task List)

| Param | Type | Description |
|-------|------|-------------|
| `page` | int | Page number (default: 1) |
| `per_page` | int | Items per page (1-100, default: 20) |
| `status` | str | Filter by status |
| `priority` | str | Filter by priority |
| `category` | str | Filter by category (partial match) |
| `search` | str | Search title & description |

---

## Database Schema

```
┌─────────────┐       ┌─────────────┐       ┌────────────────┐
│    users    │       │    tasks    │       │ refresh_tokens │
├─────────────┤       ├─────────────┤       ├────────────────┤
│ id (UUID)   │──┐    │ id (UUID)   │       │ id (UUID)      │
│ email       │  │    │ title       │       │ token          │
│ username    │  │    │ description │       │ user_id (FK)   │
│ hashed_pw   │  │    │ status      │       │ expires_at     │
│ role        │  └───▶│ owner_id    │       │ is_revoked     │
│ is_active   │  │    │ priority    │  ┌───▶│ user_id (FK)   │
│ is_verified │  │    │ category    │  │    │ created_at     │
│ full_name   │  │    │ tags[]      │  │    └────────────────┘
│ created_at  │──┘    │ due_date    │  │
│ updated_at  │       │ is_deleted  │  │
└─────────────┘       │ created_at  │  │
                      │ updated_at  │  │
                      └─────────────┘  │
                                       │
                      users ───────────┘
```

---

## Environment Variables

### Backend (`backend/.env`)

| Variable | Default | Description |
|----------|---------|-------------|
| `DATABASE_URL` | — | PostgreSQL async connection string |
| `SECRET_KEY` | — | JWT signing key (min 32 chars) |
| `ALGORITHM` | `HS256` | JWT algorithm |
| `ACCESS_TOKEN_EXPIRE_MINUTES` | `30` | Access token lifetime |
| `REFRESH_TOKEN_EXPIRE_DAYS` | `7` | Refresh token lifetime |
| `REDIS_URL` | `None` | Redis URL (optional) |
| `CORS_ORIGINS` | `[...]` | Allowed frontend origins |
| `RATE_LIMIT_PER_MINUTE` | `60` | Requests per minute per IP |
| `DEBUG` | `false` | Enable verbose SQL logging |

### Frontend (`frontend/.env`)

| Variable | Default | Description |
|----------|---------|-------------|
| `VITE_API_BASE_URL` | `http://localhost:8000` | Backend API base URL |

---

## Security Practices

- Passwords hashed with **bcrypt** (work factor ~12)
- **JWT token rotation** — refresh tokens are single-use; old token revoked on refresh
- **Short-lived access tokens** (30 min) limit exposure window
- **Rate limiting** on all endpoints (SlowAPI)
- Input validation via Pydantic v2 field validators
- SQL injection prevention via SQLAlchemy ORM (parameterized queries)
- **CORS** restricted to configured origins
- Non-root Docker user for backend container
- Soft delete — tasks are never permanently deleted

---

## Running Migrations

```bash
cd backend

# Generate a new migration after model changes
alembic revision --autogenerate -m "description of change"

# Apply migrations
alembic upgrade head

# Rollback one step
alembic downgrade -1
```

---

## Scalability Notes

See [SCALABILITY.md](./SCALABILITY.md) for a detailed discussion on scaling this system.

**TL;DR:**
- Async FastAPI + asyncpg for non-blocking I/O
- Connection pooling (10 base + 20 overflow)
- Redis caching layer (optional, graceful fallback)
- Stateless JWT — horizontal scaling ready
- Soft delete enables future archival/audit pipelines
- Docker Compose → Kubernetes migration path is straightforward

---

## License

MIT
