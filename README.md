# UniVerse — Autonomous University Intelligence System

**UniVerse** is a full-stack, responsive **Autonomous University Intelligence** web application built with **React (Vite + Tailwind CSS + Framer Motion + Recharts)** and **Python (FastAPI + SQLite)**. It enables administrators, faculty, and analysts to explore interconnected university records using natural language — without writing manual SQL.

---

## Key Features

- **Modern Landing Page & Responsive UI**
  - Executive obsidian-slate & cyan design with smooth scrolling, Framer Motion transitions, and full laptop + mobile support (desktop top bar + mobile bottom navigation).
- **Authentication & Security-Question Password Recovery**
  - **Sign Up** & **Sign In** backed by PBKDF2-HMAC-SHA256 password hashing and HMAC-SHA256 signed bearer tokens.
  - **Forgot Password** flow using a registered **Security Question & Answer** (case-insensitive verification).
- **Interactive University Dashboard**
  - Live SQLite KPI cards with animated counters and SVG radial progress rings.
  - Dynamic **Department Filter Pills** (`All`, `BSc Data Science`, `BCA`, `MCA`) updating every KPI, Bar Chart, Capability Radar Chart, Fee Ratio Donut, Semester Trend Area Chart, and Course Performance table.
  - **Export Everywhere**: Download any chart as a crisp **2x PNG** image and export tables as native **Excel (`.xlsx`)** files.
- **UniVerse AI — 5-Stage Autonomous Query Workspace**
  - **Multi-Stage Agent Pipeline**:
    1. *Intent & Context Analysis* (handles follow-ups and requests clarification for incomplete/out-of-scope inputs without fabricating data)
    2. *Schema & Relationship Mapping*
    3. *Autonomous Query Planning* (neural planner when `GROQ_API_KEY` is configured + deterministic relational fallback)
    4. *Read-Only Execution & Self-Correction* (strictly `SELECT` / `WITH ... SELECT` in SQLite `?mode=ro`)
    5. *Insight Synthesis & Visualization Selection*
  - **Multi-Chat Sessions**: Create **New Chats**, revisit **Chat History** across sessions, delete individual chats, toggle **Full Screen** (`Esc` to exit), and inspect/copy generated SQL.
- **Relational Schema Explorer**
  - Live read-only introspection of all 6 interconnected SQLite tables (`students`, `courses`, `enrollments`, `attendance`, `assessments`, `fee_payments`), primary keys, and foreign keys.

---

## Tech Stack

| Layer | Technology |
| --- | --- |
| **Frontend** | React 19, Vite, Tailwind CSS v4, Framer Motion, Recharts, Lucide Icons, SheetJS (`xlsx`) |
| **Backend** | Python 3.12, FastAPI, Uvicorn, HTTPX, Pydantic |
| **Database** | SQLite (`university_intelligence.db` in read-only mode + `universe_app.db` for auth & chat sessions) |

---

## Local Development Setup

### 1. Backend
```bash
cd backend
pip install -r requirements.txt
```

Create `backend/.env` from `backend/.env.example`:
```env
GROQ_API_KEY=your_api_key_here
UNIVERSE_AI_MODEL=openai/gpt-oss-120b
```
*(Optional: if `GROQ_API_KEY` is omitted, UniVerse AI automatically uses its built-in autonomous relational query planner.)*

Start the backend server:
```bash
python -m uvicorn main:app --reload --port 8000
```

### 2. Frontend
```bash
cd frontend
npm install
npm run dev
```
Open `http://localhost:5173/` in your browser.

---

## Deploying to Render

This repository includes a [`render.yaml`](render.yaml) Blueprint that builds the React frontend and serves both the SPA and FastAPI API from a single Render Web Service:

1. Push this repository to GitHub.
2. In the [Render Dashboard](https://dashboard.render.com/), click **New +** → **Blueprint** and connect `gurudattagbhat/UniVerse`.
3. Set the **`GROQ_API_KEY`** environment variable in Render's Environment tab (`UNIVERSE_JWT_SECRET` is auto-generated).
4. Deploy — Render builds `frontend/dist` and starts `uvicorn main:app --host 0.0.0.0 --port $PORT`.

---

## Security Notes
- `university_intelligence.db` is opened strictly in **read-only mode** (`?mode=ro`) with SQL keyword validation blocking any non-`SELECT` operations.
- Never commit `backend/.env`, `backend/.jwt_secret`, or `backend/universe_app.db` to version control (all are excluded via `.gitignore`).
