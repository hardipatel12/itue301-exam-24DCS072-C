const NodeCache = require('node-cache');

// Single shared NodeCache instance with 60-second TTL for all requests
const doctorCache = new NodeCache({ stdTTL: 60, checkperiod: 15 });

module.exports = doctorCache;
