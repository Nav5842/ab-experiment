/**
 * experimentStore.js
 *
 * Loads experiment configuration from disk and provides a lookup interface.
 */

const fs = require('fs');
const path = require('path');
const { validateWeights } = require('./variantResolver');

let experiments = [];

/**
 * Loads and validates experiments from the JSON config file.
 * Should be called once at application startup.
 * Throws if the config is missing or malformed — fail fast.
 */
function loadExperiments() {
  const configPath = path.join(__dirname, '..', 'config', 'experiments.json');

  if (!fs.existsSync(configPath)) {
    throw new Error(`Config file not found at: ${configPath}`);
  }

  const raw = fs.readFileSync(configPath, 'utf-8');
  let parsed;

  try {
    parsed = JSON.parse(raw);
  } catch (err) {
    throw new Error(`Failed to parse experiments.json: ${err.message}`);
  }

  if (!Array.isArray(parsed.experiments)) {
    throw new Error('experiments.json must have a top-level "experiments" array');
  }

  // Validate each experiment before accepting it
  const valid = [];
  for (const exp of parsed.experiments) {
    if (!exp.id || !exp.variants) {
      console.warn(`[experimentStore] Skipping experiment with missing id or variants:`, exp);
      continue;
    }

    if (!validateWeights(exp)) {
      const total = exp.variants.reduce((s, v) => s + v.weight, 0);
      console.warn(`[experimentStore] Skipping "${exp.id}" — variant weights sum to ${total}, expected 100`);
      continue;
    }

    valid.push(exp);
  }

  experiments = valid;
  console.log(`[experimentStore] Loaded ${experiments.length} valid experiment(s)`);
}

/**
 * Returns all enabled experiments.
 * @returns {Array}
 */
function getEnabledExperiments() {
  return experiments.filter(e => e.enabled === true);
}

/**
 * Finds a single experiment by its id. Returns undefined if not found.
 * @param {string} id
 * @returns {Object|undefined}
 */
function getExperimentById(id) {
  return experiments.find(e => e.id === id);
}

module.exports = { loadExperiments, getEnabledExperiments, getExperimentById };