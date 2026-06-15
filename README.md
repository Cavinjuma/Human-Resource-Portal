# 🏢 TamuHR — HR Portal

Full-stack HR web application built with **React + Vite**, **Express.js**, **Node.js**, and **PostgreSQL**.

---

## ✨ Features

### 👤 Employee
- JWT login with session auto-refresh
- Dashboard — leave balance, payslip summary, tenure stats
- Profile — edit email, phone, address, next of kin, change password
- Leave management — view balance, apply, cancel pending requests
- Payslips — view breakdown, download PDF (generated in-browser with jsPDF)
- Tickets — submit complaints or resignation notices

### 🔑 HR Admin
- Dashboard — workforce stats, pending leave queue, department chart
- Employees — list, search, add new, view details
- Leave requests — approve / reject with notes, filter by status
- Payroll — manage salaries, single / bulk payslip generation, PDF download
- Tickets — view and update status of complaints and resignations

---

## 🗂️ Project Structure

```
hr-portal/
├── backend/                    Express.js API
│   ├── .env                    ← your environment config (edit before running)
│   ├── .env.example            ← template with all required variables
│   ├── package.json
│   └── src/
│       ├── server.js
│       ├── controllers/        auth, employee, leave, payslip, ticket
│       ├── db/                 pool, migrate, seed, queryBuilder
│       ├── middleware/         auth, error, upload, payslipAuth
│       ├── routes/             auth, employees, leave, payslips, tickets
│       └── utils/              apiResponse
│
├── frontend/                   React 18 + Vite + Tailwind CSS
│   ├── package.json
│   ├── vite.config.js          (proxies /api → backend:5000)
│   ├── tailwind.config.js
│   └── src/
│       ├── App.jsx             router + auth guards
│       ├── index.css           Tailwind + component classes
│       ├── api/client.js       Axios + JWT auto-refresh
│       ├── context/            AuthContext
│       ├── hooks/              useFetch, useAction, useDebounce
│       ├── components/         common UI + AppLayout sidebar
│       ├── utils/
│       │   ├── payslipPDF.js   ← jsPDF payslip generator (browser-side)
│       │   ├── apiClient.js    enhanced API client
│       │   └── errorHandler.js
│       └── pages/
│           ├── LoginPage.jsx
│           ├── employee/       Dashboard, Profile, Leave, Payslips, Tickets
│           └── admin/          Dashboard, Employees, LeaveManagement, Payroll, Tickets
│
└── uploads/avatars/            employee avatar images
```

---

## 🚀 Quick Start

### Prerequisites
- **Node.js** v18+
- **PostgreSQL** 14+

### 1 — Configure the backend

```bash
cd backend
# Edit .env — set your DB password and a strong JWT_SECRET
```

Key variables in `backend/.env`:
```env
DB_PASSWORD=your_postgres_password
JWT_SECRET=a_random_string_at_least_32_characters
COMPANY_NAME=Your Company Name
```

### 2 — Set up the database

```bash
# Create the database
psql -U postgres -c "CREATE DATABASE hr_portal;"

# Run migrations (creates all tables)
cd backend
node src/db/migrate.js

# Seed with demo data
node src/db/seed.js
```

### 3 — Run both servers

```bash
# Terminal 1 — Backend (port 5000)
cd backend
npm install
npm run dev

# Terminal 2 — Frontend (port 3000)
cd frontend
npm install
npm run dev
```

Open **http://localhost:3000**

---

## 🔐 Demo Accounts

| Role     | Email                     | Password  |
|----------|---------------------------|-----------|
| Employee | james.mwangi@acme.com     | emp123    |
| Employee | faith.njeri@acme.com      | emp123    |
| HR Admin | admin@acme.com            | admin123  |

> Seed data creates these accounts automatically.

---

## 📄 Payslip PDF Generation

Payslip PDFs are generated **entirely in the browser** using **jsPDF** and **jspdf-autotable** — no backend streaming required. When any user clicks Download:

1. The frontend fetches the payslip JSON from `GET /api/payslips/:id`
2. `src/utils/payslipPDF.js` builds the PDF with:
   - Company header with logo initials
   - Pay period ribbon + employee info cards
   - Earnings table (green) — basic, house, transport, other
   - Deductions table (red) — PAYE, NHIF, NSSF
   - Employer contributions reference section
   - Net pay band
   - Confidential footer with generation timestamp
3. The browser saves `Payslip_EMP-001_October_2025.pdf` locally

---

## 📡 API Endpoints

### Auth
| Method | Path | Description |
|--------|------|-------------|
| POST | /api/auth/login | Login, returns JWT tokens |
| GET  | /api/auth/me | Current user |
| POST | /api/auth/refresh | Refresh access token |
| POST | /api/auth/logout | Invalidate refresh token |

### Employees
| Method | Path | Description |
|--------|------|-------------|
| GET    | /api/employees | List all (admin) |
| POST   | /api/employees | Create (admin) |
| GET    | /api/employees/:id | Get one |
| PATCH  | /api/employees/:id/profile | Update profile |
| PATCH  | /api/employees/:id/password | Change password |
| GET    | /api/employees/departments | List departments |

### Leave
| Method | Path | Description |
|--------|------|-------------|
| GET    | /api/leave/types | Leave type catalogue |
| GET    | /api/leave/balance/:id | Employee balance |
| GET    | /api/leave | List requests |
| POST   | /api/leave | Apply for leave |
| PATCH  | /api/leave/:id/review | Approve/reject (admin) |
| DELETE | /api/leave/:id | Cancel pending |

### Payslips
| Method | Path | Description |
|--------|------|-------------|
| GET    | /api/payslips | List payslips |
| POST   | /api/payslips | Generate single (admin) |
| POST   | /api/payslips/bulk | Generate for all (admin) |
| GET    | /api/payslips/salaries | List salaries (admin) |
| POST   | /api/payslips/salaries | Set salary (admin) |
| GET    | /api/payslips/preview/:id | Preview calculations (admin) |
| GET    | /api/payslips/:id | Get payslip details |
| DELETE | /api/payslips/:id | Delete (admin) |

### Tickets
| Method | Path | Description |
|--------|------|-------------|
| GET    | /api/tickets | List tickets |
| POST   | /api/tickets | Submit ticket |
| GET    | /api/tickets/:id | Get ticket |
| PATCH  | /api/tickets/:id/status | Update status (admin) |

---

## 🛠️ Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | React 18, Vite 5, Tailwind CSS 3, React Router v6 |
| PDF | jsPDF 4, jspdf-autotable 5 |
| HTTP | Axios with JWT interceptors |
| Backend | Express.js 4, Node.js 18 |
| Database | PostgreSQL 14+, node-postgres (pg) |
| Auth | JSON Web Tokens, bcryptjs |
| Security | Helmet, CORS, express-rate-limit |
| Uploads | Multer |

---

*TamuHR Portal v1.0 🇰🇪*
