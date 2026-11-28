# DineFlow — handoff for building the real app

Paste or upload this file (and the `DineFlow-UI` folder) into a new chat and say:
"Build the backend and a real frontend for this app, following HANDOFF.md."

## 1. What DineFlow is

A restaurant floor manager that uses the restaurant's existing CCTV cameras.
A Python AI service detects and tracks people per table; a Java backend turns
that into table states, cleaning tasks, alerts and an automated waitlist; web
and phone screens show it live.

Scope for this semester (Phase 1): rule-based monitoring + waitlist.
Not in scope: prediction models (LSTM/CRF), multi-branch cloud, LLM assistant.

## 2. Required tech stack

| Part | Choice |
|---|---|
| Vision service | Python 3, OpenCV, YOLOv8 (Ultralytics), DeepSORT |
| Backend | Java 17, Spring Boot (Web, Data JPA, Security, WebSocket, Scheduling) |
| Database | MySQL 8 |
| Frontend | React + WebSocket (Thymeleaf acceptable if the team prefers Java-only) |
| SMS | MSG91 or Twilio (trial) |
| Testing input | Recorded restaurant video (no live CCTV access) |

Java is required by the course.

## 3. What is in this folder

- `standalone/` — the clickable prototype. Open `standalone/index.html` in any
  browser (works on phones too). Everything is sample data in the page scripts.
  `dc-runtime.js` is a small helper that makes these prototype files run; the
  real frontend should be rebuilt in React, using these screens as the design.
- `design-source/` — the same screens in their original design-canvas format.

Screens:

| File | Who | What it does |
|---|---|---|
| Login.dc.html | all | username, password, role (Manager, Host, Staff, Admin) |
| Main.dc.html | manager | headline occupancy, 4 KPIs, spatial floor map, selected-table panel with manager override + "Clear table", "Up next" list with progress bars, waitlist preview, live camera viewer (privacy boxes) |
| Waitlist.dc.html | host | 4 tab cards (waiting, free tables, being cleaned, avg wait by hour), queue actions (Notify by SMS → Seat), seat matched party at free table, "Add party" slide-over, toast notifications |
| TableSetup.dc.html | admin | camera picker, draw/select table zones on camera view, seats per table |
| StaffTasks.dc.html | staff (phone) | my tasks (Clean / Greet) with Mark done, done-today list, Available/Busy toggle |
| MobileManager.dc.html | manager (phone) | floor map, table bottom sheet with override, up-next, waitlist tabs, add party sheet, camera view, bottom tab bar |

Design palette: mocha #3B2A22, champagne #E6CFA1, burnt amber #B85A1C (only for
"act now"), olive #667A45 (available), gold #CFAE6B (seated), mocha-mid #6F5444
(eating), warm grey #B3A89C (guests left), ivory background #F6F0E7.
Fonts: Fraunces (headings), Inter (body).

## 4. Table state machine (core logic)

States: `AVAILABLE`, `SEATED`, `EATING`, `GUESTS_LEFT`, `NEEDS_CLEANING`.

| From | To | Rule |
|---|---|---|
| AVAILABLE | SEATED | ≥1 guest in the table zone for > 30 s |
| SEATED | EATING | order placed (POS) or plates/bowls detected |
| EATING | GUESTS_LEFT | zone empty of guests for > 60 s → start 5-min timer |
| GUESTS_LEFT | EATING | a guest returns before the timer ends → reset timer |
| GUESTS_LEFT | NEEDS_CLEANING | 5 min with no activity → create CLEAN task for nearest free staff |
| NEEDS_CLEANING | AVAILABLE | staff marks task done (or staff seen, then zone clear) |
| any | any | manager override (logged with `source = MANUAL`) |

Alerts:
- Seated and not greeted within 3 min → GREET task + alert.
- NEEDS_CLEANING not cleaned within 10 min → alert the manager.

All thresholds (30 s, 60 s, 5 min, 3 min, 10 min) must be configurable
(e.g. `application.properties`), not hard-coded.

## 5. Database (MySQL)

```
cameras(camera_id PK, name, stream_url)
dining_tables(table_id PK, label, seats, current_state, pos_x, pos_y, zone_polygon JSON, camera_id FK)
table_status_log(log_id PK, table_id FK, from_state, to_state, source ENUM('AI','MANUAL'), changed_by FK users NULL, changed_at)
staff(staff_id PK, name, phone, role, is_available)
users(user_id PK, username, password_hash, role, staff_id FK NULL)
tasks(task_id PK, table_id FK, staff_id FK, type ENUM('CLEAN','GREET'), status, created_at, completed_at)
alerts(alert_id PK, table_id FK, type, message, created_at, resolved_at)
waitlist_entries(entry_id PK, name, phone, party_size, status ENUM('WAITING','HELD','READY','NOTIFIED','SEATED','REMOVED'), joined_at, table_id FK NULL, seated_at)
```

Relationships: camera 1–N tables; table 1–N status_log / tasks / alerts /
waitlist_entries; staff 1–N tasks; user 0..1–1 staff.

Privacy: no face recognition, no video stored, only events. Delete waitlist
phone numbers 24 h after the visit. Staff metrics are team-level only.

KPIs (computed): greeting time = GREET task created→completed; cleaning time =
CLEAN task created→completed; turnover = SEATED→AVAILABLE from the log;
occupancy = non-available tables / all tables; waitlist length = active entries.

## 6. Java classes (Spring Boot)

Entities: `DiningTable`, `Camera`, `TableStatusLog`, `Staff`, `User`, `Task`,
`Alert`, `WaitlistEntry`; enum `TableState`; DTO `DetectionEvent`.

Services:
- `TableStateEngine` — `processEvent(DetectionEvent)`, `transition(table, state)`, `isValidTransition()`, `overrideState(tableId, state, userId)`
- `CleaningTimerService` — `startTimer(tableId)`, `resetTimer(tableId)`, `onExpired(tableId)`
- `TaskAssignmentService` — `assignTask(table, type)`, `findNearestFreeStaff()`, `escalate(task)`
- `WaitlistService` — `addParty()`, `estimateWait(partySize)`, `matchTable(table)`, `notifyGuest(entry)`, `seat(entry, table)`
- `AlertService`, `NotificationService` (SMS), `KpiService`

## 7. API the frontend needs

REST:
```
POST   /api/auth/login
GET    /api/tables                        floor map (state, seats, pos, timers)
POST   /api/tables/{id}/override          {state}        manager only
POST   /api/tables/{id}/clear                             manager only
GET    /api/kpis
GET    /api/alerts?active=true
GET    /api/waitlist
POST   /api/waitlist                      {name, phone, partySize}
POST   /api/waitlist/{id}/notify          sends SMS
POST   /api/waitlist/{id}/seat            {tableId}
DELETE /api/waitlist/{id}
GET    /api/waitlist/stats/hourly
GET    /api/staff/me/tasks
POST   /api/tasks/{id}/complete
PATCH  /api/staff/me                      {isAvailable}
GET    /api/cameras    PUT /api/tables/{id}/zone          admin only
POST   /api/events                        from the Python vision service
```

WebSocket topics (STOMP): `/topic/tables`, `/topic/alerts`, `/topic/waitlist`,
`/user/queue/tasks`.

Vision service → backend event (about once per second per table):
```json
{ "tableId": 5, "cameraId": 1, "guestCount": 0, "staffCount": 0,
  "objects": ["plate", "cup"], "timestamp": "2026-11-28T20:42:17Z" }
```

Live camera preview (manager only, on the restaurant network): the vision
service can expose an MJPEG/WebRTC stream with boxes drawn, no recording.

## 8. Build order (10 weeks)

1–2 setup + YOLO on sample video · 3–4 tracking, zones, events → backend ·
5–6 state engine, 5-min rule, tasks, dashboard · 7–8 waitlist, SMS, staff app,
login · 9–10 testing on recorded video, fixes, demo.

Targets to measure in the pilot: dashboard update < 3 s; ≥ 90 % correct
table status; alert precision/recall; greeting/cleaning time before vs after.
