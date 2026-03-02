# 🚀 GrowNova OS

> **WhatsApp-First Business Operating System for Indian MSMEs**

GrowNova OS is a production-ready MVP for India's 63M+ micro, small, and medium enterprises. Built WhatsApp-native, GST-ready, and designed to work for businesses that live on their phones.

---

## ✨ Features

- 📲 **WhatsApp Bot** — NLP-powered commands for stock, pricing, expenses, and daily summaries
- 🧾 **GST-Ready Invoicing** — Generate GST-compliant invoices with PDF export
- 📦 **Inventory Management** — Real-time stock tracking with low-stock alerts
- 💸 **Expense Tracking** — Manual entry + OCR receipt scanning
- 🔔 **Smart Alert Engine** — Cron-based alerts for stock, payments, and GST
- 🌐 **Multilingual** — Hindi, Tamil, Marathi, Hinglish support
- 🔐 **Secure Auth** — JWT + refresh tokens, role-based access (Admin/Staff/Sales Agent)
- 📊 **Admin Dashboard** — Next.js dashboard with KPI cards, inventory, invoices, expenses

---

## 🏗 Tech Stack

| Layer | Technology |
|-------|-----------|
| Backend | Node.js 20 + Express.js |
| Database | PostgreSQL 15 |
| Cache/Queue | Redis 7 |
| Frontend | Next.js 14 + Tailwind CSS |
| Auth | JWT + bcrypt + OTP |
| WhatsApp | Meta Cloud API (WABA) |
| OCR | Tesseract.js |
| Scheduler | node-cron |
| Deployment | Docker + docker-compose |

---

## 🚀 Quick Start

### Prerequisites
- Node.js 20+
- Docker & Docker Compose
- PostgreSQL 15 (or use Docker)
- Redis 7 (or use Docker)

### 1. Clone & Configure
```bash
git clone https://github.com/your-org/grownova-os.git
cd grownova-os
cp .env.example .env
# Edit .env with your values
```

### 2. Start with Docker (Recommended)
```bash
docker-compose up --build
```
- Backend API: http://localhost:4000
- Frontend Dashboard: http://localhost:3001
- Swagger Docs: http://localhost:4000/api/docs

### 3. Start Without Docker
```bash
# Backend
cd backend
npm install
npm run migrate   # Run DB migrations
npm run dev       # Starts on port 4000

# Frontend (new terminal)
cd frontend
npm install
npm run dev       # Starts on port 3001
```

---

## 📁 Project Structure

```
grownova-os/
├── backend/
│   ├── src/
│   │   ├── config/          # DB, Redis, env config
│   │   ├── controllers/     # Route handlers
│   │   ├── db/
│   │   │   └── migrations/  # SQL migration files
│   │   ├── middleware/      # Auth, rate limit, audit
│   │   ├── routes/          # Express route definitions
│   │   ├── services/        # Business logic services
│   │   ├── workers/         # Cron alert workers
│   │   ├── docs/            # Swagger YAML
│   │   ├── app.js           # Express app
│   │   └── server.js        # HTTP server
│   ├── Dockerfile
│   └── package.json
├── frontend/
│   ├── app/                 # Next.js App Router
│   │   ├── (auth)/          # Login, Signup pages
│   │   └── (dashboard)/     # Protected dashboard pages
│   ├── components/          # Shared UI components
│   ├── lib/                 # API client, hooks, utils
│   ├── Dockerfile
│   └── package.json
├── docker-compose.yml
├── .env.example
└── README.md
```

---

## 🔌 WhatsApp Setup

1. Create a Meta Developer App at https://developers.facebook.com
2. Enable WhatsApp Business API
3. Add your `WHATSAPP_PHONE_NUMBER_ID` and `WHATSAPP_ACCESS_TOKEN` to `.env`
4. Set webhook URL to: `https://your-domain.com/webhook`
5. Set `WHATSAPP_VERIFY_TOKEN` in `.env` and in Meta dashboard

### Sample WhatsApp Commands
| Command | Example |
|---------|---------|
| Update Price | `Update Price: Steel Rods to ₹72/kg` |
| Add Stock | `Add 500kg Steel Rods` |
| Check Stock | `Stock check: Blue Denim XL` |
| Log Expense | `Expense: ₹450 for Petrol` |
| Get Catalog | `Send catalog` |
| Daily Summary | `Summary` |

---

## 🔐 Environment Variables

See `.env.example` for the full list. Key variables:

```env
DATABASE_URL=postgresql://user:pass@localhost:5432/grownova
REDIS_URL=redis://localhost:6379
JWT_SECRET=your-super-secret-key
WHATSAPP_ACCESS_TOKEN=your-waba-token
WHATSAPP_PHONE_NUMBER_ID=your-phone-id
```

---

## 📋 API Documentation

Full Swagger UI available at `http://localhost:4000/api/docs`

---

## 🛡 Security

- Passwords hashed with bcrypt (12 rounds)
- JWT access tokens (15 min) + refresh tokens (7 days)
- Helmet.js security headers
- Rate limiting: 100 req/15min per IP
- Audit log for all write operations
- DPDP Act compliant data handling

---

## 🗺 Roadmap

- [ ] Payment gateway integration (Razorpay)
- [ ] Real GSP integration for GSTR filing
- [ ] Mobile app (React Native)
- [ ] AI-powered demand forecasting
- [ ] WhatsApp payment collection

---

## 📄 License

MIT License — © 2026 GrowNova

