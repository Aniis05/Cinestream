const axios = require('axios');
const redisClient = require('./redis');

// TMDB API helper
async function fetchFromTMDB(endpoint, additionalParams = {}) {
    const url = `https://api.themoviedb.org/3${endpoint}`;
    const config = {
        headers: {
            Authorization: `Bearer ${process.env.TMDB_API_KEY}`
        },
        params: {
            language: 'en-US',
            ...additionalParams
        }
    };
    const res = await axios.get(url, config);

    // Increment total TMDB requests counter
    await redisClient.incr('tmdb:request_count');

    // Parse and store rate limit headers
    const remaining = res.headers['x-ratelimit-remaining'];
    const reset = res.headers['x-ratelimit-reset'];
    const limit = res.headers['x-ratelimit-limit'];

    if (remaining !== undefined) await redisClient.set('tmdb:rate_limit_remaining', remaining);
    if (reset !== undefined) await redisClient.set('tmdb:rate_limit_reset', reset);
    if (limit !== undefined) await redisClient.set('tmdb:rate_limit_limit', limit);

    return res.data;
}

// Caching logic
async function getCachedOrFetch(key, fetchFn, ttl = 3600) {
    const cached = await redisClient.get(key);
    if (cached) return { data: JSON.parse(cached), cached: true };
    const data = await fetchFn();
    await redisClient.setEx(key, ttl, JSON.stringify(data));
    return { data, cached: false };
}

module.exports = { fetchFromTMDB, getCachedOrFetch };
