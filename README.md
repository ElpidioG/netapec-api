# NetAPEC API · authentication and profiles

[![CI](https://github.com/ElpidioG/netapec-api/actions/workflows/ci.yml/badge.svg)](https://github.com/ElpidioG/netapec-api/actions/workflows/ci.yml)

The first built slice of **NetAPEC**, the networking platform for UNAPEC students, alumni and teachers that
Christina Santana, Félix Guzmán and I designed in our Software Engineering thesis (UNAPEC, 2026). The thesis
covered analysis and design only. This repository implements two of its seven API services:

| Thesis service | What is built here |
| --- | --- |
| Authentication | Admin-enabled accounts with institutional email, one-time activation, bcrypt passwords, JWT login |
| Profiles | View and edit your profile, search members, public vs private fields |

Stack: **Node.js 22 · Express 4 · PostgreSQL 16 · zod · JWT · bcrypt · Jest + Supertest · GitHub Actions · OpenAPI (Swagger UI)**.

## How it works

```
Mobile app (React Native, future)
        │  HTTPS + JSON, Authorization: Bearer <JWT>
        ▼
Express API ── helmet ─ JSON body limit ─ zod validation ─ JWT auth ─ role check
   ├─ /api/auth      activate · login · me
   ├─ /api/admin     create users · list · change role · new activation token
   ├─ /api/profiles  me · update me · search · by id
   └─ /api/careers   list
        │  parameterized SQL (pg)
        ▼
PostgreSQL: rol · carrera · usuario   (from the thesis data dictionary, TBL-01..03)
```

**Account lifecycle (thesis CUS-04).** Members don't sign up on their own. An administrator enables the account
with the person's institutional `@unapec.edu.do` email and role. The API returns a one-time activation token,
stored only as a SHA-256 hash and valid for 72 hours. The person sends the token with a new password to
`/api/auth/activate`; after that, `/api/auth/login` returns a JWT that expires in one hour.

**Privacy.** Search and other members' profiles return public fields only (name, role, career, employment status,
email). National ID, birth date, phone and address are visible only to the owner and administrators, following
the thesis requirements RNF-13 and RNF-14 and the Dominican data-protection law 172-13.

## Endpoints

| Method | Path | Who | Purpose |
| --- | --- | --- | --- |
| POST | `/api/auth/activate` | anyone with a token | Set a password, activate the account |
| POST | `/api/auth/login` | anyone | Get a JWT (rate-limited: 10 tries / 15 min) |
| GET | `/api/auth/me` | member | The logged-in user |
| POST | `/api/admin/users` | admin | Enable an account (CUS-04) |
| GET | `/api/admin/users` | admin | List users, filter by role and active state |
| PATCH | `/api/admin/users/:id/role` | admin | Change role, e.g. student to alumnus |
| POST | `/api/admin/users/:id/activation` | admin | Issue a new activation token |
| GET | `/api/profiles/me` | member | My full profile |
| PATCH | `/api/profiles/me` | member | Update my profile (RF-03) |
| GET | `/api/profiles` | member | Search members by name, role, career (RF-06) |
| GET | `/api/profiles/:id` | member | One member's profile |
| GET | `/api/careers` | anyone | Careers and faculties |
| GET | `/health` | anyone | Service and database status |

Full contract: `docs/openapi.yaml`, served as Swagger UI at `/docs` when the server runs.

## Run it

```bash
docker compose up -d            # PostgreSQL 16 with netapec and netapec_test databases
cp .env.example .env            # then set JWT_SECRET
npm install
npm run migrate                 # create tables and roles
ADMIN_EMAIL=admin@unapec.edu.do ADMIN_PASSWORD='choose-a-strong-password' npm run seed
npm run dev                     # http://localhost:3000/docs
```

## Tests

```bash
npm test
```

33 integration tests run the real Express app against a real PostgreSQL database (rebuilt before each run).
They cover the activation flow, login failures that don't reveal which emails exist, expired and forged tokens,
role checks, institutional-email validation, duplicate detection, public vs private profile fields, and SQL
injection attempts in search. GitHub Actions runs them on every push and pull request.

## Not built yet

The other five thesis services (networking, mentoring, events, job postings, messaging), push notifications
(Firebase Cloud Messaging), email delivery of activation links, the React Native app, Azure deployment and the
data warehouse. Design decisions and deviations from the thesis are in [`docs/DESIGN.md`](docs/DESIGN.md).
