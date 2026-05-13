# TODO

Things I would add given more time, roughly in priority order.

---

## High Priority

### 1. Live config reload without restart
Currently, changing `experiments.json` requires restarting the container. A `POST /admin/reload` endpoint (protected by a secret header) would reload the config from disk at runtime. Alternatively, use `fs.watch()` to detect file changes automatically.

### 2. Unit tests
The hashing and variant resolution logic are pure functions — they're ideal for unit testing. I'd add tests for:
- Same user + experiment always returns same bucket
- Bucket boundaries (bucket 0, 49, 50, 99 map to correct variants)
- Weights that don't sum to 100 are rejected
- Missing `user_id` returns 400

Framework: Jest (zero config, well-known).

### 3. Analytics / exposure logging
Every variant assignment should be logged to an append-only store (could be a simple JSONL file or a Postgres table) so you can later analyze whether variant_a actually outperformed control. Without this, the experiment system produces assignments but never produces results.

---

## Medium Priority

### 4. Admin API
A set of authenticated endpoints to:
- `GET /admin/experiments` — view all experiments including disabled ones
- `POST /admin/experiments` — create a new experiment
- `PATCH /admin/experiments/:id` — enable/disable an experiment

### 5. Sticky bucketing override
Allow explicit overrides: "always put user_id=1 in 'control' regardless of hash". Useful for QA engineers who need to test a specific variant reproducibly.

### 6. Experiment targeting / exclusion rules
Only run an experiment for users matching a rule, e.g. "only users who signed up after 2024-01-01" or "only users in India". Currently all enabled experiments apply to all users.

---

## Lower Priority

### 7. Metrics endpoint
Expose a `GET /metrics` endpoint in Prometheus format for:
- Request count per experiment
- Variant distribution count
- Error count

### 8. Rate limiting
Add express-rate-limit to prevent abuse of the endpoint.

### 9. Multi-layer experiment support
Guard against "experiment collision" — if two experiments both change the checkout flow, a user could be in an inconsistent state. A layer/namespace concept prevents this.