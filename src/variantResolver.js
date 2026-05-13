/**
 * variantResolver.js
 *
 * Takes a bucket number (0–99) and an experiment definition,
 * and returns which variant that bucket maps to.
 */

/**
 * Resolves which variant a bucket belongs to for a given experiment.
 *
 * @param {number} bucket - 0 to 99
 * @param {Object} experiment - experiment definition from experiments.json
 * @returns {Object|null} the matched variant object, or null if weights don't add up
 */
function resolveVariant(bucket, experiment) {
  let cursor = 0;

  for (const variant of experiment.variants) {
    cursor += variant.weight;
    if (bucket < cursor) {
      return variant;
    }
  }
  return null;
}

/**
 * Validates that an experiment's variant weights sum to exactly 100.
 * Called at startup to catch config errors early (fail fast principle).
 *
 * @param {Object} experiment
 * @returns {boolean}
 */
function validateWeights(experiment) {
  const total = experiment.variants.reduce((sum, v) => sum + v.weight, 0);
  return total === 100;
}

module.exports = { resolveVariant, validateWeights };