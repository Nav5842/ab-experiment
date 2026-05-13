/**
 * hasher.js
 *
 * Responsible for deterministically assigning a user to a bucket (0-99)
 * for a given experiment.
 */

const crypto = require('crypto');

/**
 * Returns a bucket number between 0 and 99 (inclusive)
 * for a given userId and experimentId combination.
 *
 * @param {string} userId
 * @param {string} experimentId
 * @returns {number} bucket 0–99
 */
function getBucket(userId, experimentId) {
  const key = `${experimentId}:${userId}`;
  const hash = crypto.createHash('sha256').update(key).digest('hex');

  // Take the first 8 hex characters and convert to an integer.
  // Then mod 100 to get a bucket from 0 to 99.
  // 8 hex chars = 32 bits, max value ~4.2 billion — plenty of precision.
  const hashInt = parseInt(hash.substring(0, 8), 16);
  return hashInt % 100;
}

module.exports = { getBucket };