# Fieldnotes Research Studio

Fieldnotes turns a research question into a structured, reviewed report. A Django API runs the existing Python research pipeline, while a Next.js workspace lets people start work, follow its progress, and read the report, source notes, and critique.

## What it does

The research pipeline uses Tavily to find recent web sources, LangChain agents to select and read relevant material, Groq to draft a report, and a second Groq pass to critique the result. The API stores each request as a job in SQLite so the UI can show progress and return to completed reports.

This is useful for getting an organized first pass on a topic, with source context and explicit review notes in one place. AI generated material can be incomplete or inaccurate; check important claims against the listed sources.

## Project structure

```text
.
├── agents.py                 # Search, reader, writer, and critic setup
├── pipeline.py               # Research workflow
├── tools.py                  # Tavily search and web page reader
├── requirements.txt          # Python dependencies
├── .env.example              # Environment variable template
├── backend/
│   ├── manage.py
│   ├── config/                # Django settings and URL routing
│   └── research/              # API, job model, and migrations
└── frontend/
    ├── package.json
    └── src/app/               # Next.js UI
```

## Requirements

- Python 3.11 or newer
- Node.js 20 or newer and npm
- A Groq API key and a Tavily API key

## Setup on Windows PowerShell

Open two terminals in the project directory.

### 1. Configure the API keys

```powershell
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
notepad .env
```

Add your `GROQ_API_KEY` and `TAVILY_API_KEY`. Keep `.env` private; it is excluded from Git. You can change `GROQ_MODEL` if your Groq account supports a different model.

### 2. Install and run Django

```powershell
py -3 -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install --upgrade pip
python -m pip install -r requirements.txt
python backend\manage.py makemigrations research
python backend\manage.py migrate
python backend\manage.py runserver
```

The API runs at `http://localhost:8000`. Check `http://localhost:8000/api/health/` to confirm it is available.

### 3. Install and run Next.js

In the second terminal:

```powershell
cd frontend
if (-not (Test-Path .env.local)) { Copy-Item .env.example .env.local }
npm install
npm run dev
```

Open `http://localhost:3000`.

## API reference

All endpoints are JSON and use the `/api/` prefix.

| Method | Endpoint | Purpose |
| --- | --- | --- |
| `GET` | `/api/health/` | API health check |
| `GET` | `/api/research/` | List the latest 50 research jobs |
| `POST` | `/api/research/` | Start a research job |
| `GET` | `/api/research/<id>/` | Read a job, its status, report, sources, and review |

Start a job with:

```json
{ "topic": "How is urban farming changing food security in growing cities?" }
```

The create endpoint returns HTTP `202` and the job record. Poll its detail endpoint until `status` is `completed` or `failed`. The status progression is `queued`, `running`, then `completed` or `failed`.

## Useful commands

```powershell
# Django development server
python backend\manage.py runserver

# Create database migrations after changing models
python backend\manage.py makemigrations research

# Apply database migrations
python backend\manage.py migrate

# Check Django configuration
python backend\manage.py check

# Check frontend code style
cd frontend; npm run lint

# Next.js development server
cd frontend; npm run dev

# Create the optimized frontend build
cd frontend; npm run build

# Serve the production frontend build
cd frontend; npm run start
```

## Configuration

The root `.env` file supports `GROQ_API_KEY`, `TAVILY_API_KEY`, `GROQ_MODEL`, `DJANGO_SECRET_KEY`, `DJANGO_DEBUG`, `DJANGO_ALLOWED_HOSTS`, and `FRONTEND_ORIGIN`. The frontend reads `NEXT_PUBLIC_API_URL` from `frontend/.env.local`; it defaults to `http://localhost:8000/api`.

For deployment, set `DJANGO_DEBUG=false`, use a private random Django secret, configure `DJANGO_ALLOWED_HOSTS` for your deployment, and use a production database and task queue for long-running jobs. The API has no user authentication in this starter app, so add authentication and rate limits before exposing it publicly. The included SQLite and in-process job runner are intended for local development and small demos.
