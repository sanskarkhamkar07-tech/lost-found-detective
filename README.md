# Lost & Found Detective

An AI-powered campus Lost & Found web application built with **React + Tailwind CSS**, **Python + FastAPI**, **Supabase (PostgreSQL + pgvector)**, **CLIP embeddings**, and **Gemini API**.

## Architecture Overview

- `frontend/`: React + Vite + Tailwind CSS responsive UI (Landing, Auth, Student Dashboard, Report Lost, Report Found, Admin Dashboard).
- `backend/`: FastAPI REST API with modular services:
  - **Storage/DB (`supabase_store.py` + `local_store.py`)**: Uses Supabase when `SUPABASE_URL` & keys are configured, or an honest local SQLite dev store out of the box.
  - **Image Intelligence (`clip_service.py`)**: Computes real 512-dim CLIP image & text embeddings when `open-clip-torch` / `torch` are installed, and clearly reports engine availability via `/api/health`.
  - **Matching Engine (`matching_service.py`)**: Scores candidate pairs transparently across 4 signals: CLIP visual similarity (when available), lexical/semantic text similarity, campus zone proximity, and timestamp proximity.
  - **AI Agent (`gemini_service.py`)**: Uses Gemini (`google-genai`) for image intake attribute extraction and Detective Verification reasoning + ownership verification questions when `GEMINI_API_KEY` is configured.
- `supabase/schema.sql`: Full PostgreSQL + `pgvector` schema, RLS policies, and vector similarity RPC.

## Quick Start

### 1. Backend (FastAPI)

```bash
cd backend
python -m venv .venv
# Windows PowerShell:
.venv\Scripts\Activate.ps1
# macOS/Linux:
# source .venv/bin/activate

pip install -r requirements.txt
copy .env.example .env
uvicorn app.main:app --reload --port 8000
```

> **Optional AI Dependencies:** `requirements.txt` keeps core installs lightweight. To enable local CLIP image embeddings, install `requirements-clip.txt` (`torch`, `open-clip-torch`). Configure `GEMINI_API_KEY` in `backend/.env` to enable Gemini AI intake and match reasoning.

### 2. Frontend (React + Tailwind)

```bash
cd frontend
npm install
copy .env.example .env
npm run dev
```

Open `http://localhost:5173`.

### 3. Supabase Setup (Optional for Local Dev, Required for Production)

1. Create a Supabase project and open the SQL Editor.
2. Execute `supabase/schema.sql`.
3. Add `SUPABASE_URL`, `SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY` to `backend/.env`, and `VITE_SUPABASE_URL` + `VITE_SUPABASE_ANON_KEY` to `frontend/.env`.

