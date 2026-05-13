/**
 * index.js
 *
 * Entry point. Sets up the Express server and mounts all routes.
 */

const express = require('express');
const { loadExperiments, getEnabledExperiments } = require('./experimentStore');
const { getBucket } = require('./hasher');
const { resolveVariant } = require('./variantResolver');
const logger = require('./logger');

const app = express();
const PORT = process.env.PORT || 8080;

// ─── Middleware ────────────────────────────────────────────────────────────────

// Log every incoming request for observability
app.use((req, res, next) => {
  logger.info('Incoming request', {
    method: req.method,
    path: req.path,
    query: req.query,
    ip: req.ip,
  });
  next();
});

// ─── Routes ───────────────────────────────────────────────────────────────────

/**
 * GET /health
 * Simple liveness check. Useful for Docker health checks and load balancers.
 */
app.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

/**
 * GET /experiment?user_id=<id>
 *
 * Returns the variant assignments for all active experiments for a given user.
 */
app.get('/experiment', (req, res) => {
  const { user_id } = req.query;

  // Validate input
  if (!user_id || String(user_id).trim() === '') {
    logger.warn('Request missing user_id');
    return res.status(400).json({
      error: 'Bad Request',
      message: 'user_id query parameter is required',
    });
  }

  const userId = String(user_id).trim();
  const enabledExperiments = getEnabledExperiments();

  if (enabledExperiments.length === 0) {
    logger.warn('No enabled experiments found');
    return res.json({
      user_id: userId,
      assignments: [],
    });
  }

  // Resolve variant for each enabled experiment
  const assignments = enabledExperiments.map((experiment) => {
    const bucket = getBucket(userId, experiment.id);
    const variant = resolveVariant(bucket, experiment);

    logger.info('Variant resolved', {
      userId,
      experimentId: experiment.id,
      bucket,
      variant: variant ? variant.name : 'unresolved',
    });

    if (!variant) {
      // Weights didn't sum to 100 somehow — shouldn't happen after startup
      // validation, but we handle it defensively
      logger.error('Variant resolution failed', { userId, experimentId: experiment.id, bucket });
      return {
        experiment_id: experiment.id,
        error: 'Could not resolve variant',
      };
    }

    return {
      experiment_id: experiment.id,
      variant: variant.name,
      config: variant.config || {},
    };
  });

  return res.json({
    user_id: userId,
    assignments,
  });
});

/**
 * GET /experiments
 * Returns all loaded experiments and their definitions.
 * Useful for debugging — lets you see what config is currently loaded.
 */
app.get('/experiments', (req, res) => {
  const experiments = getEnabledExperiments();
  res.json({ experiments });
});

// ─── 404 Handler ──────────────────────────────────────────────────────────────

app.use((req, res) => {
  res.status(404).json({
    error: 'Not Found',
    message: `Route ${req.method} ${req.path} does not exist`,
  });
});

// ─── Global Error Handler ─────────────────────────────────────────────────────

app.use((err, req, res, next) => {
  logger.error('Unhandled error', { error: err.message, stack: err.stack });
  res.status(500).json({
    error: 'Internal Server Error',
    message: 'An unexpected error occurred',
  });
});

// ─── Startup ──────────────────────────────────────────────────────────────────

try {
  // Load and validate experiment config before accepting traffic.
  // If this throws, the process exits
  loadExperiments();
} catch (err) {
  logger.error('Failed to load experiments at startup', { error: err.message });
  process.exit(1);
}

app.listen(PORT, () => {
  logger.info('Server started', { port: PORT });
});

module.exports = app;