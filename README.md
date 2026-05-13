# A/B Experimentation Service

A backend-controlled A/B experimentation system that deterministically assigns users to experiment variants and serves configurations to frontend clients.

---

## Architecture

```
┌─────────────────────────────────────────────────────────────┐
│  Client (browser / mobile / curl)                           │
│  GET /experiment?user_id=42                                 │
└────────────────────────┬────────────────────────────────────┘
                         │ HTTP
                         ▼
┌─────────────────────────────────────────────────────────────┐
│  Express HTTP Server (port 8080)                            │
│                                                             │
│  ┌──────────────┐   ┌─────────────┐   ┌─────────────────┐  │
│  │ Request      │   │  Hasher     │   │ Variant         │  │
│  │ Validation   │──▶│  (SHA-256)  │──▶│ Resolver        │  │
│  └──────────────┘   └─────────────┘   └────────┬────────┘  │
│                                                 │           │
│  ┌──────────────────────────────────────────────▼────────┐  │
│  │  Experiment Store (in-memory, loaded from JSON)       │  │
│  └───────────────────────────────────────────────────────┘  │
└─────────────────────────────────────────────────────────────┘
```

### Key Design Decisions

**Stateless hashing for determinism**
User-to-variant assignment uses SHA-256 over `experimentId:userId`. Same input always yields same output — no database or cache needed.

**JSON config file over a database**
Experiment definitions are read-only at runtime. A file is simpler and has zero infra overhead. Config changes require a container restart which is fine for this scope.

**Validate weights at startup**
If variant weights don't sum to 100, the experiment is skipped at startup with a warning. The service never serves a broken experiment.

**Structured JSON logging to stdout**
All logs are JSON lines to stdout. Docker captures stdout automatically via `docker logs`.

---

## Project Structure

```
ab-experiment/
├── src/
│   ├── index.js            # Express app, routes, middleware
│   ├── hasher.js           # SHA-256 bucketing logic
│   ├── variantResolver.js  # Bucket → variant mapping
│   ├── experimentStore.js  # Config loading and in-memory store
│   └── logger.js           # Structured JSON logger
├── config/
│   └── experiments.json    # Experiment definitions
├── Dockerfile
├── README.md
├── assumptions.md
└── todo.md
```

---

## How to Build

```bash
docker build -t ab-experiment .
```

---

## How to Run

```bash
docker run -p 8080:8080 ab-experiment
```

The service will be available at `http://localhost:8080`.

To run in the background:

```bash
docker run -d -p 8080:8080 ab-experiment
```

To stop:

```bash
docker ps
docker stop <container_id>
```

---

## How to Trigger Core Functionality

### Assign a user to experiments

```bash
curl "localhost:8080/experiment?user_id=42"
```

Example response:

```json
{
  "user_id": "42",
  "assignments": [
    {
      "experiment_id": "checkout_flow",
      "variant": "control",
      "config": {
        "steps": 3,
        "show_progress_bar": false
      }
    },
    {
      "experiment_id": "homepage_banner",
      "variant": "promo_banner",
      "config": {
        "show_banner": true,
        "banner_text": "Limited time offer!"
      }
    }
  ]
}
```

### Verify determinism (same user always gets same variant)

Run the same request multiple times — the response must never change:

```bash
curl "localhost:8080/experiment?user_id=42"
curl "localhost:8080/experiment?user_id=42"
curl "localhost:8080/experiment?user_id=42"
```

### Verify different users get different variants

```bash
curl "localhost:8080/experiment?user_id=1"
curl "localhost:8080/experiment?user_id=2"
curl "localhost:8080/experiment?user_id=3"
```

### List all active experiments

```bash
curl "localhost:8080/experiments"
```

### Health check

```bash
curl "localhost:8080/health"
```

### Error case — missing user_id

```bash
curl "localhost:8080/experiment"
# Returns 400 Bad Request
```

### Verify persistence across restarts

```bash
curl "localhost:8080/experiment?user_id=42"   # note the variant
docker restart <container_id>
curl "localhost:8080/experiment?user_id=42"   # must be identical
```

---

## Observability

All logs are structured JSON emitted to stdout. View them with:

```bash
docker logs <container_id>
```

Each request log line contains: `timestamp`, `level`, `message`, `userId`, `experimentId`, `bucket`, `variant`.

---

## API Reference

| Endpoint | Method | Description |
|---|---|---|
| `/experiment?user_id=<id>` | GET | Get variant assignments for a user |
| `/experiments` | GET | List all enabled experiments |
| `/health` | GET | Liveness check |