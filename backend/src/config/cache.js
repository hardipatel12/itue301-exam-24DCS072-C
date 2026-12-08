const NodeCache = require('node-cache');

const ttl = Number(process.env.CACHE_TTL_SECONDS) || 60;

// Shared cache instance with 60-second TTL for doctor listings
const doctorCache = new NodeCache({ stdTTL: ttl, checkperiod: 15 });

module.exports = doctorCache;
