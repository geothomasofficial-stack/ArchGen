# ArchGen 3D

**ArchGen 3D** is a web-based architectural CAD studio where a first-time homeowner answers simple plot and room questions, gets an editable 2D rectangular floor plan, inspects it as an interactive 3D house, and submits it to a verified architect for feasibility feedback.

> **Disclaimer:** Visualisation only. Not for construction or approval.

---

## Tech Stack

| Layer | Technology |
| --- | --- |
| **Frontend** | React 19 (Vite), Tailwind CSS v4, React Router, Three.js, SVG 2D Blueprint, Lucide Icons |
| **Backend** | Node.js, Express, REST JSON APIs *(dependencies initialized in `server/`)* |
| **Database** | PostgreSQL (Supabase free tier via `pg`) |
| **Auth** | Email & password, `bcrypt`, JWT (`jsonwebtoken`) |
| **AI (Optional)** | Gemini API (backend-only for layout explanations & colour suggestions; never layout generation) |
| **Testing & Linting** | Vitest, React Testing Library, Supertest, ESLint |

---

## Repository Structure

```text
archgen-3d/
├── .env.example                 # Environment variable template
├── .gitignore                   # Git ignore rules
├── README.md                    # Project overview and setup instructions
├── client/                      # React + Vite frontend
│   ├── index.html               # Dark-mode CAD entry HTML & Google Fonts
│   ├── vite.config.js           # Vite, Tailwind CSS v4, and Vitest config
│   ├── eslint.config.js         # ESLint flat config for React
│   └── src/
│       ├── App.jsx              # React Router (/login, /wizard, /studio, /admin)
│       ├── index.css            # Dark-Mode CAD Studio theme tokens & grid backgrounds
│       ├── pages/
│       │   ├── LoginPage.jsx    # Sign In / Register with role selector (Homeowner, Architect, Admin)
│       │   ├── WizardPage.jsx   # 4-step questionnaire + cents converter + live 2D/3D SVG preview
│       │   ├── StudioPage.jsx   # Rooms list, 2D Blueprint, Three.js 3D Orbit/Dollhouse/Walkthrough, Materials
│       │   └── AdminDashboard.jsx # Architect review queue, architect verification, design presets
│       ├── components/          # CadNavbar, DisclaimerBanner, Blueprint2D, Viewport3D, CadMassingViewport
│       ├── three/               # Procedural floor textures & 3D residence model builder
│       ├── data/                # Default CAD studio presets, swatches, and sample data
│       └── __tests__/           # Vitest + Testing Library page render tests
└── server/                      # Node.js + Express backend (package.json & dependencies initialized)
```

---

## Getting Started

### Prerequisites

- **Node.js** v20+ (verified on v24.22.1)
- **npm** v10+ (verified on v11.19.1)
- **Git**

### 1. Environment Variables

Copy `.env.example` to `.env` (never commit `.env` files):

```bash
cp .env.example .env
```

Key variables in `.env.example`:

- `PORT` — Backend server port (default `5000`)
- `NODE_ENV` — `development` or `production`
- `DATABASE_URL` — PostgreSQL / Supabase connection string
- `JWT_SECRET` — Secret key for signing JWT tokens
- `JWT_EXPIRES_IN` — Token lifetime (default `7d`)
- `CLIENT_URL` — Frontend origin for CORS (default `http://localhost:5173`)
- `GEMINI_API_KEY` — Optional backend-only Gemini API key (leave blank to run without AI features)

### 2. Install Dependencies

Install frontend and backend dependencies:

```bash
npm --prefix client install
npm --prefix server install
```

### 3. Run the Frontend (CAD Studio UI)

Start the Vite development server:

```bash
npm --prefix client run dev
```

Available routes:

- `/login` — Role-based Sign In & Registration (`Homeowner`, `Architect`, `Admin`)
- `/wizard` — 4-Step House Requirement Wizard with live `1 cent = 435.6 sq ft` conversion and CAD preview
- `/studio` — 2D Blueprint + Interactive Three.js 3D Viewport (`Orbit`, `Dollhouse Cutaway`, `Walk Inside`) & Material customizer
- `/admin` — Architect Feasibility Review, Architect Verification, and Design & Material Presets

### 4. Verify Lint, Tests, and Build

```bash
npm --prefix client run lint
npm --prefix client test
npm --prefix client run build
```

---

## Scope & Design Constraints (v1)

- **Rule-Based Layouts:** Floor plans are generated deterministically by code, never by AI. Gemini is strictly optional and used only for layout explanations, preset colour suggestions, and review summaries.
- **v1 Geometry Scope:** Rectangular plots, rectangular rooms, 1 to 2 floors (`Ground` or `G+1`), simple staircase blocks, and fixed door/window sizes.
- **Excluded from v1:** Irregular or sloped plots, curved or diagonal walls, furniture placement, cost estimation, payments, and in-app chat.
- **Roles:** `Homeowner`, `Architect` (registers as `pending` until Admin approval), and `Admin`.
