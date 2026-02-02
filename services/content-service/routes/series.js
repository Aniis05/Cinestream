const express = require('express');
const router = express.Router();
const { Content } = require('../models');
const { fetchFromTMDB, getCachedOrFetch } = require('../tmdb');
const redisClient = require('../redis');

// Series routes (aliases for TV routes)
router.get('/series/trending', async (req, res) => {
    const page = parseInt(req.query.page) || 1;
    const result = await getCachedOrFetch('tmdb:trending:tv:week', () => fetchFromTMDB('/trending/tv/week'));
    if (!result.cached) {
        for (const item of result.data.results) {
            await Content.findOneAndUpdate(
                { tmdbId: item.id, mediaType: 'tv' },
                { data: item, updatedAt: new Date() },
                { upsert: true, new: true, setDefaultsOnInsert: true }
            );
        }
    }
    res.set('X-Cache-Status', result.cached ? 'HIT' : 'MISS');
    res.json(result.data);
});

router.get('/series/popular', async (req, res) => {
    const page = parseInt(req.query.page) || 1;
    const result = await getCachedOrFetch(`tmdb:popular:tv:${page}`, () => fetchFromTMDB(`/tv/popular?page=${page}`));
    if (!result.cached) {
        for (const item of result.data.results) {
            await Content.findOneAndUpdate(
                { tmdbId: item.id, mediaType: 'tv' },
                { data: item, updatedAt: new Date() },
                { upsert: true, new: true, setDefaultsOnInsert: true }
            );
        }
    }
    res.set('X-Cache-Status', result.cached ? 'HIT' : 'MISS');
    res.json(result.data);
});

router.get('/series/:id', async (req, res) => {
    const { id } = req.params;
    const cacheKey = `tmdb:tv:${id}`;
    const cached = await redisClient.get(cacheKey);
    if (cached) {
        res.set('X-Cache-Status', 'HIT');
        return res.json(JSON.parse(cached));
    }

    const data = await fetchFromTMDB(`/tv/${id}?append_to_response=credits,videos,seasons`);
    await Content.findOneAndUpdate(
        { tmdbId: parseInt(id), mediaType: 'tv' },
        { data, updatedAt: new Date() },
        { upsert: true, new: true, setDefaultsOnInsert: true }
    );

    await redisClient.setEx(cacheKey, 3600, JSON.stringify(data));
    res.set('X-Cache-Status', 'MISS');
    res.json(data);
});

router.get('/series/:id/recommendations', async (req, res) => {
    const { id } = req.params;
    const page = parseInt(req.query.page) || 1;
    const result = await getCachedOrFetch(`tmdb:tv:${id}:recommendations:${page}`, () => fetchFromTMDB(`/tv/${id}/recommendations?page=${page}`));
    res.set('X-Cache-Status', result.cached ? 'HIT' : 'MISS');
    res.json(result.data);
});

module.exports = router;
