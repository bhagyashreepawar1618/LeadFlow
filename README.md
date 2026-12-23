# LeadFlow — Smart Lead Generation & Distribution Platform

A full-stack lead generation platform that automates customer enquiry collection, intelligent lead distribution, provider quota management, and activity monitoring through a centralized dashboard.

## 🌐 Live Deployment

| Application | Live URL |
|---|---|
| **Frontend** | [LeadFlow Dashboard](https://lead-flow-tau-ivory.vercel.app/dashboard) |
| **Backend API** | [LeadFlow Backend](https://leadflow-cmvc.onrender.com/) |

---

## 📸 Screenshots


### Dashboard
<img width="1882" height="907" alt="Screenshot 2026-12-23 125827" src="https://github.com/user-attachments/assets/902b18f0-2a70-40f4-82ed-e6ff1cddd71e" />


### Lead Management
<img width="1880" height="918" alt="Screenshot 2026-12-23 125920" src="https://github.com/user-attachments/assets/85997c84-1b63-446f-a619-16d4070f119a" />


### Provider Management
<img width="1867" height="873" alt="Screenshot 2026-12-23 130035" src="https://github.com/user-attachments/assets/5fb01a2e-3d9a-4b18-96a5-dd5e0f471ca1" />


### Customer Enquiry Form
<img width="1913" height="917" alt="Screenshot 2026-12-23 125902" src="https://github.com/user-attachments/assets/5e78bf55-92bc-469e-96ed-b8247523fc64" />


---

## 🛠️ Tech Stack

### Frontend
<p>
  <img src="https://skillicons.dev/icons?i=nextjs,react,ts,tailwind" alt="Next.js, React, TypeScript, Tailwind CSS"/>
</p>

- Next.js
- React
- TypeScript
- Tailwind CSS

### Backend
<p>
  <img src="https://skillicons.dev/icons?i=bun,express,ts,nodejs" alt="Bun, Express, TypeScript, Node.js"/>
</p>

- Bun Runtime
- Express 5
- TypeScript
- REST API Architecture

### Database & ORM
<p>
  <img src="https://skillicons.dev/icons?i=postgres,prisma" alt="PostgreSQL and Prisma"/>
</p>

- PostgreSQL
- Prisma ORM 6

### Authentication & Communication

<p>
  <img src="https://skillicons.dev/icons?i=jwt" alt="JWT"/>
  <img src="https://img.shields.io/badge/Bcrypt-Password%20Hashing-8A2BE2?style=for-the-badge" alt="Bcrypt"/>
  <img src="https://img.shields.io/badge/Resend-Email%20Service-000000?style=for-the-badge&logo=resend&logoColor=white" alt="Resend"/>
</p>

- JWT-based authentication
- Bcrypt password hashing
- Resend for email communication

### Deployment

<p>
  <img src="https://skillicons.dev/icons?i=vercel,render" alt="Vercel and Render"/>
</p>

- Vercel — Frontend deployment
- Render — Backend deployment

---

## ✨ Key Features

### 1. Public Customer Enquiry

- Customers can submit service enquiries without selecting a provider.
- Collects customer name, 10-digit mobile number, city, service type, and description.
- Validates enquiry data before processing.
- Database-level duplicate prevention.
- Same mobile number can enquire about different services.

### 2. Automated Rule-Based Lead Distribution

LeadFlow automatically assigns enquiries to service providers using predefined service-specific distribution rules.

**Distribution Configuration**

| Service | Mandatory Providers | Additional Rotated Providers |
|---|---|---|
| Service 1 | Provider 1 | 2 from Providers 2, 3, 4 |
| Service 2 | Provider 5 | 2 from Providers 6, 7, 8 |
| Service 3 | Providers 1 & 4 | 1 from Providers 2, 3, 5, 6, 7, 8 |

**Distribution Rules**

- Every provider has a monthly quota of 10 leads.
- Inactive providers are excluded from allocation.
- Additional providers are selected using fair rotation.
- Mandatory providers are included according to service configuration.
- If mandatory providers or the required number of eligible providers are unavailable, the enquiry is saved with `PENDING_ALLOCATION` status.

### 3. Provider Quota Management

- Monthly lead quota tracking.
- Provider eligibility based on active status.
- Prevents allocation beyond configured quotas.
- Supports monitoring provider allocation capacity.

### 4. Lead Management

- Centralized enquiry and lead management.
- Tracks lead allocation status.
- Supports visibility into pending allocations.
- Maintains service-provider assignment information.

### 5. Dashboard & Activity Monitoring

- Centralized dashboard for monitoring lead distribution.
- Provider and lead management visibility.
- Overview of allocation activities and statuses.

---

## 🧠 Engineering Highlights

LeadFlow focuses on practical backend engineering and business-rule implementation.

- **Database Constraints:** Uses a composite unique constraint on `mobileNumber` and `serviceId` to prevent duplicate enquiries.
- **Rule-Based Allocation:** Service-specific mandatory and rotated provider selection.
- **Quota Enforcement:** Provider eligibility is evaluated against monthly allocation limits.
- **Fair Distribution:** Rotational selection helps distribute additional leads across eligible providers.
- **Pending Allocation Handling:** Enquiries are retained even when allocation requirements cannot be fulfilled.
- **Separation of Concerns:** Frontend, backend, database, and business logic are organized into separate application layers.

---

## 🏗️ Architecture

LeadFlow follows a client-server architecture.

```text
                CUSTOMER
                    |
                    v
          NEXT.JS FRONTEND
                    |
                    v
             EXPRESS 5 API
                    |
          +---------+---------+
          |                   |
          v                   v
     AUTHENTICATION      BUSINESS LOGIC
          |                   |
          |                   v
          |            LEAD DISTRIBUTION
          |                   |
          |                   v
          |            PROVIDER QUOTAS
          |                   |
          +---------+---------+
                    |
                    v
              PRISMA ORM
                    |
                    v
               POSTGRESQL
                    |
                    v
             DATABASE STORAGE
```

For detailed architecture diagrams, database ER diagram, API documentation, authentication flow, concurrency design, and webhook flow, refer to:

📄 **[Architecture Documentation](./architecture.md)**

---

## 📂 Project Structure

```text
LeadFlow/
│
├── frontend/
│   ├── app/
│   ├── components/
│   ├── public/
│   └── package.json
│
├── backend/
│   ├── src/
│   │   ├── controllers/
│   │   ├── routes/
│   │   ├── middleware/
│   │   └── ...
│   ├── prisma/
│   └── package.json
│
├── architecture.md
└── README.md
```

---

## ⚙️ Local Setup

### Prerequisites

- Bun
- Node.js (for frontend tooling, if required)
- PostgreSQL
- Git

### 1. Clone the Repository

```bash
git clone <YOUR_GITHUB_REPOSITORY_URL>
cd LeadFlow
```

### 2. Setup Backend

```bash
cd backend
bun install
```

Create a `.env` file:

```env
DATABASE_URL="your_postgresql_connection_url"
JWT_SECRET="your_jwt_secret"
RESEND_API_KEY="your_resend_api_key"
```

Generate Prisma Client and apply migrations:

```bash
bunx prisma generate
bunx prisma migrate dev
```

Start the backend:

```bash
bun run dev
```

### 3. Setup Frontend

Open another terminal:

```bash
cd frontend
npm install
```

Create a `.env.local` file:

```env
NEXT_PUBLIC_API_URL="http://localhost:5000"
```

Start the frontend:

```bash
npm run dev
```

Open `http://localhost:3000` to access the application.

> Environment variable names, scripts, and ports should match your actual configuration.

---

## 🔐 Environment Variables

Never commit real credentials or secret keys to GitHub.

| Variable | Description |
|---|---|
| `DATABASE_URL` | PostgreSQL connection string |
| `JWT_SECRET` | JWT signing secret |
| `RESEND_API_KEY` | Resend API credentials |
| `NEXT_PUBLIC_API_URL` | Backend API base URL |

---

## 🚀 Deployment

| Layer | Platform |
|---|---|
| Frontend | Vercel |
| Backend | Render |
| Database | PostgreSQL |

---

## 🎯 Project Objective

The goal of LeadFlow is to solve a practical business problem: distributing incoming customer enquiries among service providers fairly while respecting predefined allocation rules, provider availability, and monthly lead quotas.

Rather than relying on manual assignment, the platform provides a structured and automated approach to lead management.

---

## 👩‍💻 Developer

**Bhagyashree Pawar**

Computer Engineering | Full Stack Developer

[GitHub](https://github.com/bhagyashreepawar1618)

---

<p align="center">
  Built with ❤️ using Next.js, Bun, Express, PostgreSQL and Prisma.
</p>
