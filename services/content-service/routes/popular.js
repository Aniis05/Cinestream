const express = require('express');
const router = express.Router();
const { Content } = require('../models');
const { fetchFromTMDB, getCachedOrFetch } = require('../tmdb');

/**
 * @swagger
 * /movies/popular:
 *   get:
 *     summary: Get popular movies
 *     tags: [Content]
 *     parameters:
 *       - in: query
 *         name: page
 *         schema:
 *           type: integer
 *           default: 1
 *         description: Page number
 *     responses:
 *       200:
 *         description: List of popular movies
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/TrendingResponse'
 *       500:
 *         description: Internal server error
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 */
router.get('/movies/popular', async (req, res) => {
    try {
        const page = parseInt(req.query.page) || 1;
        const result = await getCachedOrFetch(`tmdb:popular:movie:${page}`, () => fetchFromTMDB(`/movie/popular?page=${page}`));
        if (!result.cached) {
            for (const item of result.data.results) {
                await Content.findOneAndUpdate(
                    { tmdbId: item.id, mediaType: 'movie' },
                    { data: item, updatedAt: new Date() },
                    { upsert: true, new: true, setDefaultsOnInsert: true }
                );
            }
        }
        res.set('X-Cache-Status', result.cached ? 'HIT' : 'MISS');
        res.json(result.data);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

router.get('/tv/popular', async (req, res) => {
    try {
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
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

router.get('/movies/now-playing', async (req, res) => {
    try {
        const page = parseInt(req.query.page) || 1;
        const result = await getCachedOrFetch(`tmdb:now-playing:movie:${page}`, () => fetchFromTMDB(`/movie/now_playing?page=${page}`));
        if (!result.cached) {
            for (const item of result.data.results) {
                await Content.findOneAndUpdate(
                    { tmdbId: item.id, mediaType: 'movie' },
                    { data: item, updatedAt: new Date() },
                    { upsert: true, new: true, setDefaultsOnInsert: true }
                );
            }
        }
        res.set('X-Cache-Status', result.cached ? 'HIT' : 'MISS');
        res.json(result.data);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

router.get('/tv/on-the-air', async (req, res) => {
    try {
        const page = parseInt(req.query.page) || 1;
        const result = await getCachedOrFetch(`tmdb:on-the-air:tv:${page}`, () => fetchFromTMDB(`/tv/on_the_air?page=${page}`));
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
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

module.exports = router;
