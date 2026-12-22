# Architecture & Application Flow — Prowider Mini Lead Distribution System

> **Status:** Implemented Architecture — synced with the actual `backend/` (Bun + Express 5 + Prisma 6 + PostgreSQL) and `frontend/` (Next.js App Router + React + TypeScript + Tailwind CSS v4) codebase.

---

## 1. Project Overview

**Prowider (Mini Lead Distribution System)** is a full-stack lead generation and automated distribution platform built for the practical coding assignment.

### Main Functionalities
- **Public Customer Enquiry (`/request-service`):** Customers submit service enquiries with duplicate protection per mobile number + service (enforced at database level).
- **Automatic Lead Distribution:** Every enquiry is automatically assigned to **exactly 3 eligible providers** using persistent mandatory + fair rotation rules and monthly quota limits (`10` leads/month per provider).
- **Provider Dashboard (`/dashboard`):** Displays all 8 providers, quotas, received leads, search, service filter, pagination, and real-time updates without page refresh.
- **Subscription & Payment Webhook Simulation:** Supports creating pending subscription payments and processing signed gateway callbacks with duplicate event protection, failure logging, and one-time quota reset (`leadsReceivedThisMonth` reset to `0`, restoring `10` remaining leads).
- **Notification Failure & Retry:** Saves leads/assignments even if email notification fails, records the failure, and allows retrying the email without creating duplicate assignments.
- **Protected Testing Panel (`/test-tools`):** Admin-protected tools to generate 1 / 10 / 20 simultaneous leads, simulate payment webhooks (success, failed, duplicate, invalid signature), inspect quotas/pending leads, and retry failed notifications.

### Technology Stack
| Layer | Technology | Notes |
| :--- | :--- | :--- |
| **Runtime** | Bun | Matches `FloodGuardAi` backend runtime |
| **Backend** | Express 5 + TypeScript | Matches `FloodGuardAi` controller/route/middleware style |
| **Database** | PostgreSQL | Real relational DB (required by assignment) |
| **ORM** | Prisma 6 (`prisma-client`) | Same version and singleton setup as `FloodGuardAi` |
| **Validation** | Zod | Request body/query validation matching `FloodGuardAi` |
| **Auth** | JWT + bcrypt + SHA-256 DB token hash | Protects `/test-tools` and admin/test APIs |
| **Email** | Resend | Same provider as `FloodGuardAi`, with safe retry tracking |
| **Real-Time** | Server-Sent Events (SSE) | Simple one-way HTTP stream for instant dashboard updates |
| **Frontend** | Next.js (App Router) + React 19 + TypeScript + Tailwind CSS v4 | Axios client + AuthContext matching `FloodGuardAi` |

---

## 2. System Architecture

This diagram shows how the browser, backend API, middleware, database, email service, webhook caller, and real-time stream connect together.

```mermaid
flowchart TD
    CUST["Customer Browser (Public)"] --> RS["Frontend: /request-service"]
    VIEW["Viewer / Evaluator Browser"] --> DASH["Frontend: /dashboard"]
    ADMIN["Admin Browser (JWT Login)"] --> TEST["Frontend: /test-tools"]
    GW["Payment Gateway Simulator"] -->|"POST + HMAC Signature"| WH["POST /api/webhook/payment-success"]

    RS -->|"POST /api/leads (Axios)"| API["Express 5 Backend (Bun)"]
    DASH -->|"GET /api/providers, /api/leads"| API
    TEST -->|"Bearer JWT + /api/test/*, /api/subscribe"| API
    WH --> API

    subgraph BE["Backend Pipeline (FloodGuardAi Pattern)"]
        API --> MW["Middleware (CORS, Rate Limit, verifyToken)"]
        MW --> CTRL["Controllers (Zod Validation)"]
        CTRL --> SVC["Services (Business Logic)"]
        SVC --> ERR["Error Middleware (Zod, JWT, P2002, statusCode)"]
    end

    SVC -->|"Prisma 6 + Transactions + Row Locks"| DB[("PostgreSQL Database")]
    SVC -->|"Send Lead Alerts"| MAIL["Resend Email Service"]
    SVC -->|"Emit Events After Commit"| SSE["SSE Stream (/api/events/stream)"]
    SSE -->|"Live Updates (No Refresh)"| DASH
    SSE -->|"Live Quota & Log Updates"| TEST
```

---

## 3. Folder Structure

The backend closely mirrors `FloodGuardAi`. The frontend keeps `services/api.ts`, `context/AuthContext.tsx`, `components/`, and Tailwind CSS organization consistent with `FloodGuardAi`.

```text
newProject/
├── architecture.md                     # This file (always synced with actual code)
├── README.md                           # Setup, env, API & deployment instructions
├── backend/
│   ├── prisma/
│   │   ├── schema.prisma               # Database tables, relations, unique constraints
│   │   ├── migrations/                 # Versioned SQL migrations
│   │   └── seed.ts                     # Idempotent seed: 3 services, 8 providers, rules, admin
│   ├── src/
│   │   ├── app.ts                      # Express setup, CORS, raw body capture, routes, 404, errorHandler
│   │   ├── server.ts                   # prisma.$connect() then app.listen(PORT)
│   │   ├── config/
│   │   │   ├── db.ts                   # Global PrismaClient singleton
│   │   │   └── env.ts                  # Typed environment variable access
│   │   ├── middlewares/
│   │   │   ├── jwt.middleware.ts       # verifyToken (JWT + SHA-256 hash lookup in DB)
│   │   │   ├── error.middleware.ts     # Centralized Zod, JWT, Prisma P2002 & HTTP error handler
│   │   │   └── rateLimit.middleware.ts # Login and public enquiry rate limiters
│   │   ├── routes/
│   │   │   ├── auth.routes.ts          # /api/auth/* (admin login, logout, me)
│   │   │   ├── service.routes.ts       # /api/services
│   │   │   ├── lead.routes.ts          # /api/leads, pending list, manual retry allocation
│   │   │   ├── provider.routes.ts      # /api/providers, provider leads, active toggle
│   │   │   ├── notification.routes.ts  # /api/notifications, retry failed notification
│   │   │   ├── payment.routes.ts       # /api/subscribe, /api/webhook/payment-success, history
│   │   │   ├── test.routes.ts          # Protected /api/test/* (bulk leads, webhook simulations)
│   │   │   └── event.routes.ts         # /api/events/stream (SSE)
│   │   ├── controllers/                # Thin async functions: validate -> service -> JSON response
│   │   │   ├── auth.controller.ts
│   │   │   ├── service.controller.ts
│   │   │   ├── lead.controller.ts
│   │   │   ├── provider.controller.ts
│   │   │   ├── notification.controller.ts
│   │   │   ├── payment.controller.ts
│   │   │   ├── test.controller.ts
│   │   │   └── event.controller.ts
│   │   ├── services/                   # Prisma queries, transactions & core business rules
│   │   │   ├── auth.service.ts
│   │   │   ├── lead.service.ts
│   │   │   ├── distribution.service.ts # Mandatory rules + locked fair rotation + quota checks
│   │   │   ├── provider.service.ts
│   │   │   ├── email.service.ts        # Resend integration + simulated failure support
│   │   │   ├── notification.service.ts # Failure logging + safe retry without re-assigning
│   │   │   ├── payment.service.ts      # Pending payment, webhook idempotency, quota reset
│   │   │   ├── test.service.ts         # 1/10/20 concurrent lead runner & webhook test helpers
│   │   │   └── event.service.ts        # Connected SSE clients & broadcast helper
│   │   ├── validators/                 # Zod schemas
│   │   │   ├── auth.validator.ts
│   │   │   ├── lead.validator.ts
│   │   │   ├── payment.validator.ts
│   │   │   └── test.validator.ts
│   │   ├── schemas/                    # TypeScript interfaces (AuthRequest, DTOs, responses)
│   │   │   ├── auth.schema.ts
│   │   │   └── lead.schema.ts
│   │   └── utils/
│   │       ├── hash.ts                 # SHA-256 token hashing
│   │       └── webhookSignature.ts     # HMAC-SHA256 generation + timing-safe verification
│   ├── .env.example
│   ├── package.json
│   └── tsconfig.json
└── frontend/
    ├── src/
    │   ├── app/
    │   │   ├── page.tsx                # Redirects to /dashboard
    │   │   ├── layout.tsx              # AuthProvider + AppShell wrapper
    │   │   ├── globals.css             # Tailwind v4 + color variables
    │   │   ├── request-service/page.tsx # Public customer enquiry form (no service pre-selected)
    │   │   ├── dashboard/page.tsx      # Common dashboard for all 8 providers + live SSE updates
    │   │   └── test-tools/page.tsx     # Admin-protected testing & webhook simulator panel
    │   ├── components/
    │   │   ├── AppShell.tsx            # Responsive sidebar + mobile header
    │   │   ├── StatCard.tsx            # Real DB summary metrics
    │   │   ├── QuotaBar.tsx            # Used / 10 visual indicator
    │   │   ├── QuotaOverviewChart.tsx  # Live quota bar chart across all 8 providers
    │   │   ├── ProviderCard.tsx        # Provider info, services, quota, expandable paginated leads
    │   │   ├── StatusBadge.tsx         # Assigned, Pending, Sent, Failed, Active badges
    │   │   └── AdminLoginCard.tsx      # Login gate for /test-tools
    │   ├── context/
    │   │   └── AuthContext.tsx         # Token storage & auth:unauthorized listener
    │   ├── services/
    │   │   ├── api.ts                  # Axios instance, Bearer interceptor, API helpers
    │   │   └── sse.ts                  # EventSource connection helper with reconnect
    │   └── types/
    │       └── index.ts                # Shared API response interfaces
    ├── .env.example
    ├── package.json
    └── tsconfig.json
```

---

## 4. Backend Architecture

### Request-Response Flow (Same Pattern as `FloodGuardAi`)
Every request follows a single, predictable path without unnecessary extra layers:

```mermaid
flowchart LR
    REQ["HTTP Request"] --> ROUTE["Route (*.routes.ts)"]
    ROUTE --> MW["Middleware (rateLimit / verifyToken)"]
    MW --> CTRL["Controller (*.controller.ts)"]
    CTRL --> ZOD["Zod Schema Parse"]
    ZOD --> SVC["Service (*.service.ts)"]
    SVC --> PRISMA["Prisma 6 -> PostgreSQL"]
    PRISMA --> SVC
    SVC --> CTRL
    CTRL --> RES["JSON { success, message, data, pagination? }"]
    ZOD -.->|"ZodError"| ERR["errorHandler (400)"]
    SVC -.->|"Error(statusCode)"| ERR2["errorHandler (401/403/404/409/500)"]
    PRISMA -.->|"P2002 Unique"| ERR3["errorHandler (409 Conflict)"]
```

### Key Backend Conventions
- **Standard Success Response:** `{ success: true, message: "...", data: ..., pagination?: { page, limit, total, totalPages } }`
- **Standard Error Response:** `{ success: false, message: "...", errors?: [{ field, message }] }`
- **Thin Controllers:** Only parse input with Zod, call one service function, return JSON, and forward errors via `next(error)`.
- **Service Error Style:** Throw a plain `Error` with `error.statusCode` set (`400`, `401`, `403`, `404`, `409`).
- **Database Access:** Only through the singleton `prisma` instance exported from `src/config/db.ts`, using explicit `select` clauses so secrets/hashes are never returned.
- **Webhook Raw Body:** Express captures `req.rawBody` for `/api/webhook/payment-success` so HMAC-SHA256 signature verification runs against the exact incoming bytes.

---

## 5. Frontend Architecture

```mermaid
flowchart TD
    ROOT["App Shell (AuthProvider + Sidebar + Header)"]
    ROOT --> RS["/request-service (Public)"]
    ROOT --> DASH["/dashboard (Common Provider View)"]
    ROOT --> TEST["/test-tools (Protected by JWT)"]

    RS -->|"Submit Enquiry"| API["services/api.ts (Axios)"]
    DASH -->|"Load Providers & Leads (Search, Filter, Page)"| API
    DASH -->|"Subscribe"| SSE["services/sse.ts (EventSource)"]
    SSE -->|"lead:created / provider:updated / notification:updated"| DASH
    TEST -->|"If not logged in"| LOGIN["AdminLoginCard"]
    LOGIN -->|"POST /api/auth/login"| API
    TEST -->|"If logged in: Bulk Leads, Webhooks, Retries"| API
    TEST -->|"Subscribe"| SSE
```

- **State Management:** Simple React state + `AuthContext` (no Redux/Zustand needed).
- **API Integration:** Single Axios `apiClient` attaches `Authorization: Bearer <token>` and broadcasts `auth:unauthorized` on HTTP `401`.
- **UI Design Direction:** Light off-white background, dark green primary elements, sage green healthy indicators, muted lavender accents, and clear status badges (exact styling will be refined once the reference screenshot is attached).

---

## 6. Database Design (ER Diagram)

All critical business rules are enforced directly in PostgreSQL via unique constraints, foreign keys, and transactions.

```mermaid
erDiagram
    Service ||--o{ ProviderService : "offered by"
    Provider ||--o{ ProviderService : "offers"
    Service ||--|| RotationState : "tracks rotation"
    Service ||--o{ Lead : "categorizes"
    Lead ||--o{ LeadAssignment : "assigned via"
    Provider ||--o{ LeadAssignment : "receives"
    Lead ||--o{ NotificationLog : "triggers"
    Provider ||--o{ NotificationLog : "notified by"
    Provider ||--o{ SubscriptionPayment : "requests"
    SubscriptionPayment ||--o{ WebhookEvent : "updated by"

    Service {
        int id PK
        string code UK
        string name
        datetime createdAt
    }

    Provider {
        int id PK
        string code UK
        string name
        string email
        int monthlyQuota
        int leadsReceivedThisMonth
        string quotaMonth
        boolean isActive
        string subscriptionStatus
        datetime createdAt
        datetime updatedAt
    }

    ProviderService {
        int id PK
        int providerId FK
        int serviceId FK
        boolean isMandatory
    }

    RotationState {
        int serviceId PK, FK
        int lastProviderId
        datetime updatedAt
    }

    Lead {
        int id PK
        string customerName
        string mobileNumber
        string city
        int serviceId FK
        string description
        string status
        string pendingReason
        datetime createdAt
    }

    LeadAssignment {
        int id PK
        int leadId FK
        int providerId FK
        datetime assignedAt
    }

    NotificationLog {
        int id PK
        int leadId FK
        int providerId FK
        string channel
        string status
        int attempts
        string lastError
        datetime sentAt
        datetime updatedAt
    }

    SubscriptionPayment {
        int id PK
        int providerId FK
        int amount
        string orderId UK
        string status
        datetime createdAt
        datetime updatedAt
    }

    WebhookEvent {
        int id PK
        string eventId UK
        int paymentId FK
        string eventType
        boolean signatureValid
        string status
        json payload
        datetime receivedAt
    }

    AdminUser {
        int id PK
        string fullname
        string username UK
        string email UK
        string password
        string accessToken UK
        datetime createdAt
        datetime updatedAt
    }
```

### Critical Database Constraints
- **`Lead`:** `@@unique([mobileNumber, serviceId])` — prevents duplicate enquiries for the same phone + service even under 20 simultaneous requests; allows same phone for different services.
- **`ProviderService`:** `@@unique([providerId, serviceId])` — stores the exact mandatory and eligible mapping in PostgreSQL so rules survive restarts.
- **`LeadAssignment`:** `@@unique([leadId, providerId])` — guarantees no provider ever receives the same lead twice.
- **`WebhookEvent`:** `eventId @unique` — guarantees duplicate webhook callbacks cannot reset a provider's quota more than once.
- **`SubscriptionPayment`:** `orderId @unique` — prevents duplicate payment orders.

### Seeded Provider Rules (Initial Setup)
| Provider | Services Offered | Mandatory For | Monthly Quota |
| :--- | :--- | :--- | :---: |
| Provider 1 | Service 1, Service 3 | Service 1, Service 3 | 10 |
| Provider 2 | Service 1, Service 3 | — (rotation pool) | 10 |
| Provider 3 | Service 1, Service 3 | — (rotation pool) | 10 |
| Provider 4 | Service 1, Service 3 | Service 3 | 10 |
| Provider 5 | Service 2, Service 3 | Service 2 | 10 |
| Provider 6 | Service 2, Service 3 | — (rotation pool) | 10 |
| Provider 7 | Service 2, Service 3 | — (rotation pool) | 10 |
| Provider 8 | Service 2, Service 3 | — (rotation pool) | 10 |

---

## 7. API Documentation (Planned Endpoints)

| Method | Endpoint | Auth | Purpose |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/health` | Public | Server & database health check |
| `POST` | `/api/auth/login` | Public | Admin login for `/test-tools` (issues JWT, stores SHA-256 hash) |
| `POST` | `/api/auth/logout` | JWT | Clears stored hashed token |
| `GET` | `/api/auth/me` | JWT | Returns current admin profile |
| `GET` | `/api/services` | Public | Lists the 3 services for dropdowns/filters |
| `POST` | `/api/leads` | Public | Validates, saves lead, runs automatic distribution |
| `GET` | `/api/leads` | Public | Paginated lead list (search, service, status filter) |
| `GET` | `/api/leads/pending` | Public | Lists leads with `PENDING_ALLOCATION` and reason |
| `POST` | `/api/leads/:id/retry-allocation` | JWT | Retries distributing a pending lead |
| `GET` | `/api/providers` | Public | All 8 providers with services, quota, received & remaining counts |
| `GET` | `/api/providers/:id/leads` | Public | Paginated leads for a provider (search & service filter) |
| `PATCH` | `/api/providers/:id/status` | JWT | Toggle provider `isActive` for rule testing |
| `GET` | `/api/notifications` | JWT | View notification logs (filter by `FAILED`) |
| `POST` | `/api/notifications/:id/retry` | JWT | Retries sending a failed notification without re-assigning |
| `POST` | `/api/subscribe` | JWT | Creates a `PENDING` subscription payment record |
| `POST` | `/api/webhook/payment-success` | HMAC Signature | Processes signed payment gateway callback (idempotent) |
| `GET` | `/api/payments/history` | JWT | Lists subscription payments & webhook event history |
| `POST` | `/api/test/generate-leads` | JWT | Fires 1, 10, or 20 concurrent enquiries and returns summary |
| `POST` | `/api/test/simulate-webhook` | JWT | Sends success, failed, duplicate, or invalid-signature webhook |
| `GET` | `/api/events/stream` | Public | SSE stream pushing live updates to dashboards |

---

## 8. Authentication Flow (Protected `/test-tools`)

Only `/test-tools` and privileged actions (bulk simulation, payment triggers, retries, provider status toggles) require admin login. `/request-service` is public and `/dashboard` is a common testing view for all 8 providers.

```mermaid
sequenceDiagram
    actor Admin
    participant FE as Frontend (/test-tools)
    participant API as Express API
    participant DB as PostgreSQL

    Admin->>FE: Enter admin email & password
    FE->>API: POST /api/auth/login
    API->>DB: Find AdminUser by email
    DB-->>API: User row (hashed password)
    API->>API: bcrypt.compare(password, hash)
    API->>API: Sign JWT + compute SHA-256(jwt)
    API->>DB: Save accessToken hash in AdminUser
    API-->>FE: 200 OK { token, admin profile }
    FE->>FE: Store token in localStorage / AuthContext

    Note over FE,DB: Subsequent Protected Requests
    FE->>API: POST /api/test/generate-leads (Bearer JWT)
    API->>API: verifyToken -> jwt.verify + SHA-256(jwt)
    API->>DB: Check accessToken matches stored hash
    DB-->>API: Match confirmed
    API-->>FE: 200 OK { results }
```

---

## 9. Lead Distribution & Concurrency Flow

All database reads, quota checks, rotation updates, and assignments happen inside **one PostgreSQL transaction** with a row lock on `RotationState`.

```mermaid
flowchart TD
    START["POST /api/leads"] --> VAL["Validate with Zod"]
    VAL --> TX["Start prisma.$transaction"]
    TX --> INSERT["Insert Lead (UNIQUE mobileNumber + serviceId)"]
    INSERT -->|"P2002 Duplicate"| DUP["Return 409 Conflict (Same mobile + service)"]
    INSERT -->|"Created"| LOCK["SELECT RotationState FOR UPDATE (locks service row)"]
    LOCK --> MAND["Load Mandatory Provider(s) from ProviderService"]
    MAND --> CHECKM{"All mandatory providers active & leadsReceivedThisMonth < 10?"}
    CHECKM -->|"No"| PEND1["Update Lead: PENDING_ALLOCATION + pendingReason"]
    CHECKM -->|"Yes"| POOL["Load Rotation Pool (active & quota remaining, sorted by code)"]
    POOL --> PICK["Pick needed count (2 for S1/S2, 1 for S3) starting after lastProviderId"]
    PICK --> CHECK3{"Total selected == 3?"}
    CHECK3 -->|"No"| PEND2["Update Lead: PENDING_ALLOCATION + pendingReason"]
    CHECK3 -->|"Yes"| UPD["Atomic increment leadsReceivedThisMonth WHERE < monthlyQuota AND isActive"]
    UPD --> ASSIGN["Create 3 LeadAssignment rows + 3 NotificationLog (PENDING)"]
    ASSIGN --> ROT["Update RotationState.lastProviderId"]
    ROT --> COMMIT["Commit Transaction"]
    PEND1 --> COMMIT
    PEND2 --> COMMIT

    COMMIT --> SSE["Broadcast SSE: lead:created & provider:updated"]
    SSE --> MAIL["Post-Commit: Send Resend Emails"]
    MAIL -->|"Success"| SENT["NotificationLog -> SENT"]
    MAIL -->|"Failure"| FAIL["NotificationLog -> FAILED + lastError (Lead stays saved!)"]
    FAIL --> SSEM["Broadcast SSE: notification:updated"]
```

---

## 10. Payment & Webhook Security Flow

A subscription is **never** activated from the frontend alone. Only a properly signed, non-duplicate webhook callback activates it and resets `leadsReceivedThisMonth` to `0` (restoring `10` remaining leads).

```mermaid
sequenceDiagram
    actor Admin
    participant FE as Frontend (/test-tools)
    participant API as Express API
    participant DB as PostgreSQL

    Admin->>FE: Click "Request Subscription" for Provider X
    FE->>API: POST /api/subscribe (Bearer JWT)
    API->>DB: Insert SubscriptionPayment (status: PENDING, unique orderId)
    DB-->>API: Pending payment record
    API-->>FE: 201 Created { paymentId, orderId, status: PENDING }
    Note over FE,DB: Provider quota is NOT changed yet!

    Note over FE,API: Gateway (or Protected Simulator) sends callback
    FE->>API: POST /api/webhook/payment-success + x-webhook-signature
    API->>API: Verify HMAC-SHA256(rawBody, WEBHOOK_SECRET) via timingSafeEqual

    alt Invalid signature
        API->>DB: Log WebhookEvent (signatureValid: false, REJECTED_INVALID_SIG)
        API-->>FE: 401 Invalid webhook signature
    else Valid signature & duplicate eventId
        API->>DB: Detect existing WebhookEvent.eventId
        API-->>FE: 200 OK (Already processed — quota NOT reset again)
    else Valid signature & payment.failed
        API->>DB: TX: Save WebhookEvent (PROCESSED) + Payment (FAILED)
        API-->>FE: 200 OK (Failure recorded, quota unchanged)
    else Valid signature & payment.succeeded (First time)
        API->>DB: TX: Save WebhookEvent (PROCESSED)
        API->>DB: TX: Payment -> SUCCEEDED
        API->>DB: TX: Provider -> subscriptionStatus: ACTIVE, leadsReceivedThisMonth: 0
        API->>API: Emit SSE: payment:updated & provider:updated
        API-->>FE: 200 OK (Subscription active, quota reset to 10 remaining)
    end
```

---

## 11. Real-Time Communication Flow (SSE)

When a lead is submitted in one browser tab, all open `/dashboard` and `/test-tools` tabs update automatically without refreshing.

```mermaid
sequenceDiagram
    participant Tab1 as Tab 1: /dashboard
    participant Tab2 as Tab 2: /request-service
    participant API as Express API (event.service.ts)
    participant DB as PostgreSQL

    Tab1->>API: GET /api/events/stream (EventSource)
    API-->>Tab1: 200 text/event-stream (connected heartbeat)

    Tab2->>API: POST /api/leads (Customer submits enquiry)
    API->>DB: Transaction commits Lead + 3 Assignments + Quota updates
    DB-->>API: Committed
    API-->>Tab2: 201 Created { lead, assignments }
    API--)Tab1: SSE event: lead:created / provider:updated
    Tab1->>API: Refetch affected stats & provider leads (or update state)
    Tab1->>Tab1: Dashboard updates counts, remaining quota & lead list live
```

### Planned SSE Events
- `connected`: Confirms live stream connection.
- `lead:created`: Fired after a lead is saved (assigned or pending).
- `provider:updated`: Fired when quotas, active status, or subscription change.
- `notification:updated`: Fired when an email finishes sending, fails, or is retried.
- `payment:updated`: Fired when a subscription payment or webhook is recorded.

---

## 12. Notification Failure & Retry Flow

```mermaid
flowchart TD
    COMMIT["Lead + 3 LeadAssignments already committed in DB"] --> LOOP["For each assigned provider"]
    LOOP --> SEND{"Send email via Resend (or simulated fail mode)"}
    SEND -->|"Success"| OK["Mark NotificationLog = SENT, sentAt = now()"]
    SEND -->|"Error"| FAIL["Mark NotificationLog = FAILED, lastError = msg, attempts + 1"]
    FAIL --> KEEP["Lead & LeadAssignments remain completely intact!"]
    KEEP --> RETRY["Admin clicks Retry in /test-tools (POST /api/notifications/:id/retry)"]
    RETRY --> RESEND["Attempt email resend ONLY (never touches LeadAssignment)"]
    RESEND -->|"Success"| OK
    RESEND -->|"Error"| FAIL
```

---

## 13. Environment Variables

Configure these using `.env` files locally (never commit actual secrets or passwords to Git).

### `backend/.env`
```env
PORT=5000
NODE_ENV=development
CORS_ORIGIN=http://localhost:3000

# PostgreSQL connection string
DATABASE_URL=postgresql://<DB_USER>:<DB_PASSWORD>@<DB_HOST>:<DB_PORT>/<DB_NAME>?schema=public

# JWT secret for protected /test-tools admin login
ACCESS_TOKEN_SECRET=<STRONG_RANDOM_SECRET>

# Shared secret for HMAC-SHA256 webhook signature verification
WEBHOOK_SECRET=<STRONG_WEBHOOK_SECRET>

# Resend email configuration
RESEND_API_KEY=re_<YOUR_RESEND_API_KEY>
RESEND_FROM_EMAIL=Prowider <onboarding@resend.dev>

# Default seeded admin login for /test-tools (change in production)
ADMIN_EMAIL=<ADMIN_EMAIL>
ADMIN_PASSWORD=<ADMIN_PASSWORD>
```

### `frontend/.env.local`
```env
NEXT_PUBLIC_API_URL=http://localhost:5000/api
```

---

## 14. Application Execution (Planned)

### Backend
```bash
cd backend
bun install
bun run prisma:generate
bun run prisma:migrate
bun run seed
bun run dev
```

### Frontend
```bash
cd frontend
bun install
bun run dev
```

### Verification Checklist
- Open `/request-service` and submit enquiries (test duplicate mobile + same service vs. same mobile + different service).
- Open `/dashboard` in a separate tab and verify live updates without refreshing.
- Log in to `/test-tools` and test 10/20 simultaneous leads, quota limits, pending allocations, webhook scenarios (success, failure, duplicate, invalid signature), and notification retries.
