# Local Digital Twin — Orchestration Platform

The orchestration layer of a Local Digital Twin (a live digital model of a city). It
manages geospatial datasets, drives the **GraFlex** data platform to reshape/clean/analyse
them, and runs external analytical **components** (ML services over REST) against them.

The platform does **no data processing itself**. It coordinates:

- **GraFlex** — a sibling data platform (`../graflex`) that owns dataset rows in its own
  Postgres and handles reshaping, import, cleaning, feature engineering, and EDA. Driven
  over HTTP, never via its database.
- **Components** — ML models behind REST endpoints. Adding one needs only a new
  registered endpoint.

The platform DB stores only metadata (dataset mapping, pipeline recipes, components,
executions) plus a pointer to the GraFlex entity.

## Architecture

```
React Frontend ──REST──► Spring Boot Backend ──HTTP──► GraFlex (+ own Postgres)
                         (orchestration)        └────► Analytical Components
                               │
                               ▼
                         Platform Postgres (metadata only)
```

Two databases by design; the frontend talks only to the backend.

## Quick start

The full stack runs from the **parent-level** compose, one directory up (alongside
`graflex/`):

```bash
cd ..                    # directory containing Project/ and graflex/
docker compose up --build
```

Then open **http://localhost:3000** (backend on `:8080`, GraFlex on `:8001`).

> This repo's own `docker-compose.yml` runs the platform only; the backend still needs
> GraFlex separately (`GRAFLEX_SERVICE_URL`). For a self-contained run, use the
> parent-level compose. The backend starts with no components — register one first.

## Workflow

1. **Create a dataset** — upload station CSV(s), assign each column a role. GraFlex
   reshapes and imports the rows.
2. **Pipeline** — pick cleaning + feature steps, preview, commit. Recipes persist;
   view the EDA report (raw vs. cleaned).
3. **Execute** — select a dataset + component, map measurements, run. The result is
   stored on the execution.

## Stack

- **Backend:** Spring Boot, Java 25, PostgreSQL. Config via env:
  `SPRING_DATASOURCE_*`, `GRAFLEX_SERVICE_URL` (default `http://localhost:8001`).
- **Frontend:** React + TypeScript (Vite), MUI, TanStack Query, Zustand, MapLibre GL,
  Recharts. Pages: Dashboard, Datasets, Dataset Details, Pipeline, Components, Executions.

## Local development (without Docker)

Needs **Java 25** + Maven 3.9+, **PostgreSQL 16** (db `orchestrator`), **Node 20+**, and
**GraFlex** running (see `../graflex`). Start GraFlex → backend → frontend:

```bash
cd backend && GRAFLEX_SERVICE_URL=http://localhost:8001 mvn spring-boot:run
cd frontend && npm install && npm run dev   # :5173, proxies /api → :8080
```
