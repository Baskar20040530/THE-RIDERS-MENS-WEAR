# THE RIDERS MENS WEAR — EliteWear POS Management System

A full-stack Men's Wear POS Billing, Inventory & Store Management System built with **React 19 + TypeScript + Vite + Tailwind CSS**, **Spring Boot 3 + Java 21 + Spring Security (JWT) + Spring Data JPA**, and **MySQL 8**.

---

## Tech Stack

- **Frontend**: React 19, TypeScript, Vite 5, Tailwind CSS 3, Framer Motion, Recharts, Lucide Icons, React Hot Toast
- **Backend**: Java 21 LTS, Spring Boot 3.3.2, Spring Data JPA, Hibernate, Spring Security, JWT (`jjwt` 0.12.5), Lombok, iText PDF, Apache POI (Excel), ZXing (Barcode & QR)
- **Database**: MySQL 8.0 (`elitewear_pos`)
- **Build & Packaging**: Maven Wrapper (`mvnw.cmd`), Node.js / npm, Docker Compose (optional)

---

## Prerequisites (Windows 10 / 11 + VS Code)

1. **Java 21 LTS (JDK 21)** — e.g. `C:\Program Files\Java\jdk-21.x.x`
2. **Node.js LTS & npm** — `node -v` and `npm -v`
3. **MySQL Server 8.0** — Windows service `MySQL80` running on `localhost:3306`
4. **VS Code** (optional recommended extensions: *Extension Pack for Java*, *Spring Boot Extension Pack*)
5. Global Maven is **not** required — the backend includes `mvnw.cmd` (Maven Wrapper).

---

## Quick Start (One Click — Recommended)

From the project root directory (where `start-project.bat` is located):

1. Open the project folder in **VS Code** (or File Explorer).
2. Double-click **`start-project.bat`** (or run `.\start-project.bat` in the VS Code terminal).

The script will automatically:
1. Check/auto-detect Java 21 (`JAVA_HOME` or standard JDK 21 install paths).
2. Check Node.js and npm.
3. Verify MySQL is listening on port `3306` (and attempt to start `MySQL80` if stopped).
4. Start the **Spring Boot backend** (`http://localhost:8080`) in its own window.
5. Install `frontend\node_modules` if missing, then start the **React Vite frontend** (`http://localhost:3000`) in its own window.
6. Wait for both servers to respond and open `http://localhost:3000` in your default browser.

### Stopping the Project

Run **`stop-project.bat`** to safely stop the Backend (port `8080`) and Frontend (port `3000`) processes and close their launcher windows.  
*(MySQL `MySQL80` is left running so your database stays intact.)*

---

## Database Configuration

- **Database Name**: `elitewear_pos`
- **Host / Port**: `localhost:3306`
- **Default Username**: `eliteuser`
- **Default Password**: `password123`
- **Config File**: `backend/src/main/resources/application.yml`

All defaults can be overridden using environment variables:
- `SPRING_DATASOURCE_URL`
- `SPRING_DATASOURCE_USERNAME`
- `SPRING_DATASOURCE_PASSWORD`
- `PORT` (default `8080`)
- `JWT_SECRET`
- `JWT_EXPIRATION_MS` (default `86400000` = 24 hours)

On a **brand-new MySQL installation** without `eliteuser`, run these SQL commands once as `root`:

```sql
CREATE DATABASE IF NOT EXISTS elitewear_pos;
CREATE USER IF NOT EXISTS 'eliteuser'@'localhost' IDENTIFIED BY 'password123';
GRANT ALL PRIVILEGES ON elitewear_pos.* TO 'eliteuser'@'localhost';
FLUSH PRIVILEGES;
```

The schema and initial seed data in `backend/src/main/resources/schema.sql` execute automatically and idempotently on backend startup (no duplicate rows created on restarts).

---

## Manual Startup (Alternative)

### 1. Start Backend
```powershell
cd backend
$env:JAVA_HOME = "C:\Program Files\Java\jdk-21.0.11"   # adjust to your JDK 21 path if needed
.\mvnw.cmd spring-boot:run
```
Backend API runs at `http://localhost:8080/api`.

### 2. Start Frontend
```powershell
cd frontend
npm install   # first time only
npm run dev
```
Frontend runs at `http://localhost:3000` and proxies `/api` requests to `http://localhost:8080` via `frontend/vite.config.ts`.

---

## Option: Running with Docker Compose

```bash
docker-compose up --build
```
- **POS Client**: `http://localhost:3000`
- **Backend API**: `http://localhost:8080/api`
*(Docker Compose uses MySQL `root` / `root` inside the container.)*

---

## Default Login Credentials

| Role | Portal | Username | Password |
| :--- | :--- | :--- | :--- |
| **Administrator** | Admin Portal (`/admin/login`) | `admin` | `password123` |
| **Store Manager** | Employee Portal (`/employee`) | `manager` | `password123` |
| **Cashier / Staff** | Employee Portal (`/employee`) | `cashier` | `password123` |

---

## Seeded Product Barcode Cheat-Sheet (POS Billing Scan)

Click the **Barcode Scan icon** next to the POS search bar and enter any of these barcodes:

1. **Louis Philippe Formal White Shirt** (Size 38, White) — `8901234560012`
2. **Allen Solly Checked Casual Shirt** (Size M, Navy Blue) — `8901234560029`
3. **Raymond Premium Navy Blazer** (Size 40, Navy Blue) — `8901234560036`
4. **Levi's 511 Slim Fit Jeans** (Size 32, Indigo) — `8901234560043`
5. **Peter England Formal Black Trouser** (Size 30, Black) — `8901234560050`

---

## Troubleshooting

- **MySQL connection error / port 3306 not reachable**: Open `services.msc`, locate `MySQL80`, and click **Start**.
- **Port 8080 or 3000 already in use**: Run `stop-project.bat` before starting again.
- **Java not found or hangs**: Set `JAVA_HOME` to your JDK 21 folder (e.g. `C:\Program Files\Java\jdk-21.0.11`). `start-project.bat` auto-detects standard JDK 21 paths automatically.
- **Frontend shows empty data or 403**: Ensure you logged in via `/admin/login` or `/employee/login` so a valid JWT token is stored in `localStorage`.
- **Backup & Restore**: Admins can export/restore `.sql` backups directly from **Settings → Database Operations**.
