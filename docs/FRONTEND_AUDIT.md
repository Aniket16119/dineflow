# DineFlow — Project Scan & Frontend Audit

## 1. Current Workspace Status

| Component | Status | Location | Notes |
|---|---|---|---|
| Original UI Prototype | Complete | `DineFlow-UI/` | Static HTML/JS (`dc-runtime.js`) reference screens |
| React Frontend (`dineflow-web`) | Complete (sample-data mode) | `dineflow-web/` | React 19 + Vite 8 + React Router 7; 0 lint errors, production build verified |
| Java 21 / Spring Boot Backend | Not yet built | `backend/` (missing) | Requires Java 21 + Maven/Gradle (currently only Java 8 path is on host; Maven/Gradle not installed) |
| Python Vision Service | Not yet built | `vision-service/` (missing) | YOLOv8 + DeepSORT + FastAPI control plane |
| Infrastructure & Compose | Not yet built | `infra/` (missing) | Docker Desktop is installed but daemon is not running |
| Simulator & Load Tests | Not yet built | `tools/` (missing) | Synthetic event generator & k6 scenarios |

## 2. Frontend Stack (`dineflow-web`)

- **Framework**: React `19.3.1`
- **Build tool**: Vite `8.4.0` (`@vitejs/plugin-react` `6.3.0`)
- **Language**: JavaScript (JSX, ES Modules)
- **Routing**: `react-router-dom` `7.18.7`
- **Linter**: `oxlint` `1.94.0`
- **Styling**: Custom CSS variables & inline styles matching the prototype design system (`src/design.css`), Google Fonts (`Fraunces`, `Inter`)

## 3. Route & Screen Inventory

| Route | Component | Audience | Purpose & Actions |
|---|---|---|---|
| `/login` | `Login.jsx` | All roles | Username, password, role selector (`Manager`, `Host`, `Staff`, `Admin`) routing to role-appropriate screen |
| `/main` | `Main.jsx` | Manager | Occupancy %, 4 KPIs, interactive Main Hall floor map (12 tables), selected-table panel with manager override & "Clear table", "Up next" alerts, waitlist preview, Live Cameras modal (3 cameras with bounding-box privacy view) |
| `/waitlist` | `Waitlist.jsx` | Host | 4 tab cards (`Parties waiting`, `Free tables now`, `Being cleaned`, `Avg. wait today`), queue actions (`Notify by SMS` → `Seat`), match & seat free tables, mark table cleaned, "Add party" slide-over drawer, toast notifications |
| `/table-setup` | `TableSetup.jsx` | Admin | Camera picker (`Camera 1 · Main Hall`, `Camera 2 · Terrace`), interactive zone boxes on camera view, edit table label & seats, `Save zone`, `Add new table` |
| `/staff` | `StaffTasks.jsx` | Staff (mobile) | `Available` / `Busy` shift toggle, open `Clean` / `Greet` tasks with `Mark done`, `Done today` history |
| `/mobile` | `MobileManager.jsx` | Manager (phone) | Mobile floor map with bottom sheet override, waitlist tabs + add-party sheet, camera setup list, full-screen live camera modal, bottom tab bar |

## 4. What Is Left To Do (For Full Production Deployment)

1. **Backend (`backend/`)**: Java 21 + Spring Boot 3.x multi-module service (`api`, `domain`, `ingest`, `automation`, `notify`, `analytics`) with PostgreSQL 16 + Flyway + RLS multi-tenancy, Redis, Kafka, STOMP WebSockets, and OpenAPI 3 spec.
2. **Vision Service (`vision-service/`)**: Python service with OpenCV, Ultralytics YOLOv8, `deep-sort-realtime`, ROI polygon assignment, SQLite offline buffer, and FastAPI control plane.
3. **Frontend API Integration**: Replace in-memory state in `dineflow-web/src/pages/*` with generated OpenAPI client + STOMP WebSocket subscriptions and JWT auth.
4. **Simulator & Infra (`tools/`, `infra/`)**: `docker-compose.yml` bringing up Postgres, Redis, Kafka, Backend, Frontend, Vision Simulator, Prometheus, and Grafana.
5. **Security & Testing**: Testcontainers integration tests, Playwright E2E tests, k6 load tests, and `docs/SECURITY.md`.
