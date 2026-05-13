# Assumptions

This document captures the assumptions made during implementation.

---

## 1. Response Schema

**Problem statement:** Did not define what the API response should look like.

**Assumption:** I return a JSON object with `user_id` and an `assignments` array. Each assignment contains `experiment_id`, `variant`, and a `config` object with variant-specific metadata.

**Reasoning:** The frontend needs to know not just *which* variant was assigned, but also *what to do differently* for that variant. A bare `{ variant: "control" }` response would force the frontend to hardcode variant behaviour. Returning a `config` object makes the system genuinely useful.

---

## 2. Storage Mechanism

**Problem statement:** Only specified that variants must be consistent across requests and restarts.

**Assumption:** I used a JSON config file for experiment definitions and a hash function for assignment. No database.

**Reasoning:** Experiment definitions are read-only at runtime — they don't need to be written to. A JSON file is simpler, faster, and requires zero infrastructure. The consistency guarantee comes from the deterministic hash, not storage.

---

## 3. Multiple Experiments

**Problem statement:** Did not specify whether the system should handle one or many experiments simultaneously.

**Assumption:** The system supports multiple concurrent experiments. The `/experiment` endpoint returns assignments for all enabled experiments in one call.

**Reasoning:** Real-world A/B systems always run multiple experiments at the same time. Building for a single experiment would be a toy. Supporting multiple experiments also demonstrates that the bucketing logic is correct per-experiment (same user can be in "control" for one experiment and "variant_a" for another).

---

## 4. Experiment Enable/Disable

**Problem statement:** No mention of disabling experiments.

**Assumption:** Each experiment has an `enabled` flag. Disabled experiments are loaded but never returned in API responses.

**Reasoning:** You need to be able to turn experiments off without deleting them or rewriting config. This is a basic operational requirement.

---

## 5. Hash Function Choice

**Assumption:** SHA-256 is used to generate the bucket.

**Reasoning:** SHA-256 is available in Node's built-in `crypto` module (no extra dependency), is cryptographically well-distributed (ensuring our traffic splits are accurate), and is collision-resistant. MD5 would also have worked but is considered weak for new code.

---

## 6. Config Reload

**Assumption:** Updating `experiments.json` requires a container restart to take effect.

**Reasoning:** For this assignment scope, this is acceptable. The assignment doesn't require live config updates.

---

## 7. User ID Type

**Assumption:** `user_id` is treated as a string. Numeric IDs like `42` and string IDs like `"user_42abc"` are both accepted.

**Reasoning:** The hash function operates on strings. Converting everything to string is more permissive and avoids rejecting valid callers.