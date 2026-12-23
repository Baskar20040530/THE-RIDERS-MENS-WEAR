# THE RIDERS MENS WEAR — POS Management System

A full-stack Men's Wear **Point of Sale (POS), Billing, Inventory & Store Management System** built with **Java 21, Spring Boot 3.3.2, Spring Security (JWT), Spring Data JPA, MySQL, React 19, TypeScript, Vite, and Tailwind CSS**.

---

## Live Deployment

| Service | URL | Hosting |
| :--- | :--- | :--- |
| **Live Web App (Frontend)** | https://the-riders-mens-wear-nu.vercel.app | Vercel (Hobby) |
| **Backend Health Check** | https://backend-production-89b52c09.up.railway.app/api/health | Railway |

> Demo login credentials are not published in this repository. Request test credentials from the repository owner for interviewer walkthroughs.

---

## Key Features

- **JWT Authentication & Security**: Stateless HS256 JWT auth, BCrypt password hashing, environment-enforced production secrets (`JWT_SECRET` required in `prod`), strict origin-scoped CORS, `@JsonIgnore` on password hashes, and audit logging with safe client IP resolution.
- **Role-Based Access Control (RBAC)**: Independently enforced on both backend (`SecurityFilterChain` + `@PreAuthorize`) and frontend routing across 3 roles:
  - **ADMIN**: Full access (Settings, DB Backup/Restore, Staff Registration, Employees/Attendance, Expenses, Suppliers, Reports, POS, Inventory, Customers).
  - **MANAGER**: Operational access (Products, Categories, Brands, Suppliers, Expenses, Reports, POS, Customers).
  - **CASHIER**: Billing access (POS Terminal, Bill History, Returns, Customers — read-only on catalogs and blocked from tampering with wallet/loyalty/outstanding balances).
- **POS Billing & Cart**: Product search, Code128 barcode scan lookup, line-item and bill-level discounts (`%` or `₹ Flat`), proportional inclusive GST recalculation, Cash/Card/UPI/Wallet/Split payments, hold & resume bills (in-place transactional update — never loses held bills on failure), bill cancellation with stock/wallet/loyalty/outstanding reversal, and validated returns & refunds.
- **Product, Category & Brand Management**: Hierarchical categories (parent filters include descendant subcategories), low-stock alerts, bulk Excel (`.xlsx`) import/export (Apache POI), and server-generated **Code128 Barcode & QR Code PNGs** (ZXing).
- **Customer CRM**: Customer profiles, GSTIN, membership tiers (`SILVER`, `GOLD`, `PLATINUM`), loyalty points, wallet balance, and outstanding dues tracking.
- **Employee & Attendance Management**: Staff roster, designation, salary tracking, and daily attendance (`PRESENT`, `ABSENT`, `LEAVE`, `HALF DAY`).
- **Suppliers & Expenses**: Supplier ledger tracking and categorized store expense records.
- **Dashboard & Reports**: Live KPIs, dynamic daily sales trend comparison, sales/profit charts, top products, category revenue breakdown, and **PDF (iText)** / **Excel (Apache POI)** report exports (`sales`, `inventory`, `gst`, `expenses`).
- **Database Backup & Restore**: Admin-only `.sql` backup export and transactional restore.

---

## Architecture

```text
┌─────────────────────────────┐
│   React 19 + TypeScript     │  Vercel (SPA + /api rewrite proxy)
│   Vite 5 + Tailwind CSS     │
└──────────────┬──────────────┘
               │ HTTPS (/api/*)
               ▼
┌─────────────────────────────┐
│   Spring Boot 3.3.2         │  Railway (Docker, Java 21, prod profile)
│   Spring Security + JWT     │
│   Spring Data JPA/Hibernate │
│   iText PDF · Apache POI    │
│   ZXing Barcode & QR        │
└──────────────┬──────────────┘
               │ Private Network JDBC (HikariCP)
               ▼
┌─────────────────────────────┐
│   MySQL (elitewear_pos)     │  Railway Managed Volume (21 tables)
└─────────────────────────────┘
```

### Project Structure

```text
THE-RIDERS-MENS-WEAR/
├── backend/                  # Spring Boot 3.3.2 + Maven Wrapper (Java 21)
│   ├── Dockerfile            # Multi-stage Maven build -> Eclipse Temurin 21 JRE
│   ├── pom.xml
│   ├── .env.example          # Environment variable placeholders
│   └── src/
│       ├── main/java/com/elitewear/pos/
│       │   ├── config/       # SecurityConfig, JWT provider/filter, ClientIpUtil
│       │   ├── controller/   # 12 REST controllers
│       │   ├── dto/          # Request/response DTOs
│       │   ├── entity/       # 16 JPA entities
│       │   ├── repository/   # 15 Spring Data JPA repositories
│       │   └── service/      # Export (PDF/Excel/ZXing), Backup, Auth, Notifications
│       ├── main/resources/   # application.yml, application-prod.yml, schema.sql
│       └── test/java/        # JUnit 5, Mockito & Spring Security MockMvc tests
├── frontend/                 # React 19 + TypeScript + Vite 5 + Tailwind CSS
│   ├── vercel.json           # SPA routing + /api proxy rewrite
│   └── src/
│       ├── context/          # AuthContext (JWT expiry check) & CartContext
│       ├── components/       # Role-based dashboard routing
│       └── pages/            # Admin/Employee Auth, Dashboard, POS, Stock, CRM, Reports, HR, Expenses, Settings
├── docker-compose.yml        # Optional local multi-container setup
├── render.yaml               # Alternative Render deployment blueprint
└── schema.sql                # Standalone MySQL schema script
```

---

## Tech Stack

- **Backend**: Java 21 LTS, Spring Boot 3.3.2, Spring Security, `jjwt` 0.12.5, Spring Data JPA / Hibernate 6.5, Lombok, iText PDF 5, Apache POI 5.2, ZXing 3.5
- **Frontend**: React 19, TypeScript 5, Vite 5, Tailwind CSS 3, React Router 6, Framer Motion, Recharts, Lucide Icons, React Hot Toast
- **Database**: MySQL 8/9 (`21` normalized tables, InnoDB, `utf8mb4`)
- **Testing**: JUnit 5, Mockito, Spring Security Test (`27/27` automated tests passing)
- **Deployment**: Docker, Railway (Backend + MySQL), Vercel (Frontend)

---

## API Documentation (Summary)

All endpoints except `/api/health` and `/api/auth/login` require `Authorization: Bearer <JWT>`.

| Module | Endpoints | Access |
| :--- | :--- | :--- |
| **Health** | `GET /api/health` | Public |
| **Auth** | `POST /api/auth/login`, `GET /api/auth/me`, `POST /api/auth/register` | Login: Public · Me: Auth · Register: `ADMIN` |
| **Products** | `GET /api/products`, `GET /api/products/{id}`, `GET /api/products/barcode/{code}`, `GET /api/products/low-stock`, `GET /api/products/{id}/barcode`, `GET /api/products/{id}/qrcode` | `ADMIN`, `MANAGER`, `CASHIER` |
| **Products (Write/IO)** | `POST /api/products`, `PUT /api/products/{id}`, `DELETE /api/products/{id}`, `GET /api/products/export`, `POST /api/products/import` | `ADMIN`, `MANAGER` |
| **Categories & Brands** | `GET /api/categories`, `GET /api/brands` (Write: `POST`, `PUT`, `DELETE`) | Read: All Roles · Write: `ADMIN`, `MANAGER` |
| **Customers** | `GET`, `POST`, `PUT /api/customers/{id}` (`DELETE` restricted; balance fields protected for non-privileged roles) | Read/Create/Profile Edit: All Roles · Delete/Balances: `ADMIN`, `MANAGER` |
| **Sales & Returns** | `GET/POST /api/sales`, `GET /api/sales/hold`, `PUT /api/sales/{id}/resume`, `GET /api/sales/{id}/invoice/pdf`, `GET /api/sales/returns`, `POST /api/sales/{id}/return` (`DELETE /api/sales/{id}`) | Billing/Returns: All Roles · Cancel/Delete: `ADMIN` |
| **Suppliers & Expenses** | `GET`, `POST`, `PUT`, `DELETE` on `/api/suppliers` and `/api/expenses` | `ADMIN`, `MANAGER` |
| **Reports** | `GET /api/reports/dashboard`, `GET /api/reports/data`, `GET /api/reports/export/pdf`, `GET /api/reports/export/excel` | `ADMIN`, `MANAGER` |
| **Employees & Attendance** | `GET/POST/PUT/DELETE /api/employees`, `GET/POST /api/employees/attendance` | `ADMIN` |
| **Settings & Backup** | `GET/POST/PUT /api/settings`, `GET /api/settings/backup`, `POST /api/settings/restore` | `ADMIN` |

---

## Local Installation

### Prerequisites
- **Java 21 LTS (JDK 21)**
- **Node.js 18+ & npm**
- **MySQL 8.0+** (or Docker Desktop)

### 1. Clone the Repository
```bash
git clone https://github.com/Baskar20040530/THE-RIDERS-MENS-WEAR.git
cd THE-RIDERS-MENS-WEAR
```

### 2. Configure Database & Backend Environment
Create a local MySQL database named `elitewear_pos` and supply credentials via environment variables (see [`backend/.env.example`](backend/.env.example)):

```bash
SPRING_DATASOURCE_URL=jdbc:mysql://localhost:3306/elitewear_pos?useSSL=false&allowPublicKeyRetrieval=true&serverTimezone=UTC
SPRING_DATASOURCE_USERNAME=<your-mysql-user>
SPRING_DATASOURCE_PASSWORD=<your-mysql-password>
JWT_SECRET=<your-strong-random-32plus-char-secret>
```

### 3. Run Backend & Tests
```bash
cd backend
./mvnw clean test          # Run 27 automated unit & security tests
./mvnw spring-boot:run     # Starts API on http://localhost:8080
```
*(On Windows, use `.\mvnw.cmd`.)*

### 4. Run Frontend
```bash
cd frontend
npm install
npm run dev                # Starts Vite UI on http://localhost:3000 (proxies /api to :8080)
```

For a production frontend build:
```bash
npm run build              # Runs TypeScript check (tsc) + Vite build
```

### Optional: Docker Compose
```bash
docker-compose up --build
```

---

## Automated Testing

- **Backend**: `27` passing tests (`0` failures, `0` errors, `0` skipped) across:
  - `SecurityRbacTest` (10 tests): unauthenticated `401`, Admin/Manager/Cashier RBAC `403`/`200`, forced `ROLE_CASHIER` on registration, cashier balance-tampering prevention, strict prod CORS, prod `JWT_SECRET` enforcement.
  - `SaleControllerIntegrityTest` (9 tests): held-sale resume rollback safety, stock/wallet/loyalty/outstanding restoration on cancellation, conflict protection when returns exist, negative amount rejection, return product/quantity validation.
  - `DocumentAndCrudFixesTest` (8 tests): PDF invoice generation, numeric Excel cell import safety, date-filtered expense reports, null-safe dashboard/QR handling, `User.password` JSON exclusion, client IP parsing.
- **Frontend**: Strict TypeScript check (`tsc`) + Vite production bundle build verified cleanly.

---

## Notes & Known Limitations

- Notification sending (`NotificationService`) is currently simulated in logs (`[SIMULATED]`); no live SMS/WhatsApp provider is integrated.
- Store screenshots can be added under a `docs/` folder if desired.

---

## Author

**Baskar E** — Java Full Stack Developer  
GitHub: [@Baskar20040530](https://github.com/Baskar20040530)
