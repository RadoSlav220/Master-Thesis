# Local Digital Twin — Orchestration Platform

The orchestration layer of a Local Digital Twin (a live digital model of a city). It
manages geospatial datasets and builds **reusable pipelines** over them — cleaning and
feature-engineering recipes, and a training stage — driving the **GraFlex** data platform
for everything that touches the data.

The platform does **no data processing itself**. GraFlex — a sibling repository
(`../graflex`) — owns the dataset rows in its own Postgres and does the reshaping, import,
cleaning, feature engineering, EDA, and training-config validation. The platform drives it
over HTTP, never via its database.

The platform DB stores only metadata: each dataset's column mapping (plus a pointer to its
GraFlex entities) and the pipelines. Cleaning and feature recipes live in GraFlex's config
registry.

## Architecture

```
React Frontend ──REST──► Spring Boot Backend ──HTTP──► GraFlex API ──► GraFlex Postgres
                         (orchestration)                (data, recipes)
                               │
                               ▼
                         Platform Postgres (metadata only)
```

Two databases by design; the frontend talks only to the backend.

## Quick start

GraFlex must be checked out next to this repository:

```
<parent>/
├── Project/   ← this repository
└── graflex/   ← GraFlex
```

Then, from this repository:

```bash
docker compose up --build
```

Open **http://localhost:3000** (backend on `:8080`, GraFlex on `:8001`; the platform and
GraFlex databases on `127.0.0.1:5433` and `:5434`). `docker compose down -v` stops the
stack and drops all data.

## Workflow

1. **Datasets** — upload station CSV(s) and assign each column a role. GraFlex reshapes
   and imports the rows.
2. **Cleaning** — build reusable cleaning recipes: named, versioned, not tied to a
   dataset. Preview a recipe against any dataset (rows, data quality, warnings for columns
   the dataset lacks); nothing is written.
3. **Features** — the same for feature-engineering recipes; a preview runs a dataset's raw
   data through a chosen cleaning recipe first, in memory.
4. **Pipelines** — add inputs (a dataset plus optional cleaning and feature recipes, by
   `name@version`) and model the training stage on a canvas of GraFlex training blocks,
   with model, optimisation and split settings. **Validate** checks the config in GraFlex;
   training itself is not executed yet.

## Stack

- **Backend:** Spring Boot, Java 25, PostgreSQL. Config via env:
  `SPRING_DATASOURCE_*`, `GRAFLEX_SERVICE_URL` (default `http://localhost:8001`).
- **Frontend:** React + TypeScript (Vite), MUI, TanStack Query, React Flow (pipeline
  canvas), dnd-kit (step reordering), MapLibre GL. Pages: Dashboard, Datasets, Dataset
  Details, Cleaning, Features, Pipelines.

## Local development (without Docker)

Needs **Java 25** + Maven 3.9+, **PostgreSQL 16** (db `orchestrator`), **Node 20+**, and
**GraFlex** running (see `../graflex`). Start GraFlex → backend → frontend:

```bash
cd backend && GRAFLEX_SERVICE_URL=http://localhost:8001 mvn spring-boot:run
cd frontend && npm install && npm run dev   # :5173, proxies /api → :8080
```
