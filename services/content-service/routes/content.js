const express = require('express');
const router = express.Router();
const { Content } = require('../models');
const { fetchFromTMDB, getCachedOrFetch } = require('../tmdb');
const redisClient = require('../redis');

/**
 * @swagger
 * /movies/{id}:
 *   get:
 *     summary: Get movie details by ID
 *     tags: [Content]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *         description: Movie ID
 *     responses:
 *       200:
 *         description: Movie details
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/TMDBMovie'
 *       404:
 *         description: Movie not found
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       500:
 *         description: Internal server error
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 */
router.get('/movies/:id', async (req, res) => {
    try {
        const { id } = req.params;
        const cacheKey = `tmdb:movie:${id}`;
        const cached = await redisClient.get(cacheKey);
        if (cached) {
            res.set('X-Cache-Status', 'HIT');
            return res.json(JSON.parse(cached));
        }

        const data = await fetchFromTMDB(`/movie/${id}?append_to_response=credits,videos`);
        await Content.findOneAndUpdate(
            { tmdbId: parseInt(id), mediaType: 'movie' },
            { data, updatedAt: new Date() },
            { upsert: true, new: true, setDefaultsOnInsert: true }
        );

        await redisClient.setEx(cacheKey, 3600, JSON.stringify(data));
        res.set('X-Cache-Status', 'MISS');
        res.json(data);
    } catch (error) {
        if (error.response?.status === 404) {
            res.status(404).json({ error: 'Movie not found' });
        } else {
            res.status(500).json({ error: error.message });
        }
    }
});

/**
 * @swagger
 * /tv/{id}:
 *   get:
 *     summary: Get TV show details by ID
 *     tags: [Content]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *         description: TV show ID
 *     responses:
 *       200:
 *         description: TV show details
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/TMDBTV'
 *       404:
 *         description: TV show not found
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       500:
 *         description: Internal server error
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 */
router.get('/tv/:id', async (req, res) => {
    try {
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
    } catch (error) {
        if (error.response?.status === 404) {
            res.status(404).json({ error: 'TV show not found' });
        } else {
            res.status(500).json({ error: error.message });
        }
    }
});

/**
 * @swagger
 * /tv/{id}/season/{season_number}:
 *   get:
 *     summary: Get TV season details with episodes
 *     tags: [Content]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *         description: TV show ID
 *       - in: path
 *         name: season_number
 *         required: true
 *         schema:
 *           type: integer
 *         description: Season number
 *     responses:
 *       200:
 *         description: Season details with episodes
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *       404:
 *         description: Season not found
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       500:
 *         description: Internal server error
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 */
router.get('/tv/:id/season/:season_number', async (req, res) => {
    try {
        const { id, season_number } = req.params;
        const cacheKey = `tmdb:tv:${id}:season:${season_number}`;
        const cached = await redisClient.get(cacheKey);
        if (cached) {
            res.set('X-Cache-Status', 'HIT');
            return res.json(JSON.parse(cached));
        }

        const data = await fetchFromTMDB(`/tv/${id}/season/${season_number}`);
        await redisClient.setEx(cacheKey, 3600, JSON.stringify(data));
        res.set('X-Cache-Status', 'MISS');
        res.json(data);
    } catch (error) {
        if (error.response?.status === 404) {
            res.status(404).json({ error: 'Season not found' });
        } else {
            res.status(500).json({ error: error.message });
        }
    }
});

/**
 * @swagger
 * /tv/{id}/season/{season_number}/episode/{episode_number}:
 *   get:
 *     summary: Get TV episode details
 *     tags: [Content]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *         description: TV show ID
 *       - in: path
 *         name: season_number
 *         required: true
 *         schema:
 *           type: integer
 *         description: Season number
 *       - in: path
 *         name: episode_number
 *         required: true
 *         schema:
 *           type: integer
 *         description: Episode number
 *     responses:
 *       200:
 *         description: Episode details
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *       404:
 *         description: Episode not found
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       500:
 *         description: Internal server error
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 */
router.get('/tv/:id/season/:season_number/episode/:episode_number', async (req, res) => {
    try {
        const { id, season_number, episode_number } = req.params;
        const cacheKey = `tmdb:tv:${id}:season:${season_number}:episode:${episode_number}`;
        const cached = await redisClient.get(cacheKey);
        if (cached) {
            res.set('X-Cache-Status', 'HIT');
            return res.json(JSON.parse(cached));
        }

        const data = await fetchFromTMDB(`/tv/${id}/season/${season_number}/episode/${episode_number}`);
        await redisClient.setEx(cacheKey, 3600, JSON.stringify(data));
        res.set('X-Cache-Status', 'MISS');
        res.json(data);
    } catch (error) {
        if (error.response?.status === 404) {
            res.status(404).json({ error: 'Episode not found' });
        } else {
            res.status(500).json({ error: error.message });
        }
    }
});

/**
 * @swagger
 * /movies/{id}/recommendations:
 *   get:
 *     summary: Get movie recommendations
 *     tags: [Content]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *         description: Movie ID
 *       - in: query
 *         name: page
 *         schema:
 *           type: integer
 *           default: 1
 *         description: Page number
 *     responses:
 *       200:
 *         description: Movie recommendations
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
router.get('/movies/:id/recommendations', async (req, res) => {
    try {
        const { id } = req.params;
        const page = parseInt(req.query.page) || 1;
        const result = await getCachedOrFetch(`tmdb:movie:${id}:recommendations:${page}`, () => fetchFromTMDB(`/movie/${id}/recommendations?page=${page}`));
        res.set('X-Cache-Status', result.cached ? 'HIT' : 'MISS');
        res.json({ data: result.data });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

/**
 * @swagger
 * /tv/{id}/recommendations:
 *   get:
 *     summary: Get TV show recommendations
 *     tags: [Content]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *         description: TV show ID
 *       - in: query
 *         name: page
 *         schema:
 *           type: integer
 *           default: 1
 *         description: Page number
 *     responses:
 *       200:
 *         description: TV show recommendations
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/TrendingTVResponse'
 *       500:
 *         description: Internal server error
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 */
router.get('/tv/:id/recommendations', async (req, res) => {
    try {
        const { id } = req.params;
        const page = parseInt(req.query.page) || 1;
        const result = await getCachedOrFetch(`tmdb:tv:${id}:recommendations:${page}`, () => fetchFromTMDB(`/tv/${id}/recommendations?page=${page}`));
        res.set('X-Cache-Status', result.cached ? 'HIT' : 'MISS');
        res.json({ data: result.data });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

/**
 * @swagger
 * /content/recommendations:
 *   get:
 *     summary: Get recommendations for content
 *     tags: [Content]
 *     parameters:
 *       - in: query
 *         name: contentId
 *         required: true
 *         schema:
 *           type: integer
 *         description: Content ID
 *       - in: query
 *         name: contentType
 *         required: true
 *         schema:
 *           type: string
 *           enum: [movie, tv]
 *         description: Content type
 *     responses:
 *       200:
 *         description: Recommendations retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/TrendingResponse'
 *       400:
 *         description: Bad request
 *       500:
 *         description: Internal server error
 */
router.get('/content/recommendations', async (req, res) => {
    try {
        const { contentId, contentType } = req.query;
        if (!contentId || !contentType || !['movie', 'tv'].includes(contentType)) {
            return res.status(400).json({ error: 'contentId and valid contentType (movie or tv) are required' });
        }
        const id = parseInt(contentId);
        const cacheKey = `tmdb:recommendations:${contentType}:${id}`;
        const result = await getCachedOrFetch(cacheKey, () => fetchFromTMDB(`/${contentType}/${id}/recommendations`), 86400);
        res.set('X-Cache-Status', result.cached ? 'HIT' : 'MISS');
        res.json({ data: result.data });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

/**
 * @swagger
 * /content/similar:
 *   get:
 *     summary: Get similar content
 *     tags: [Content]
 *     parameters:
 *       - in: query
 *         name: contentId
 *         required: true
 *         schema:
 *           type: integer
 *         description: Content ID
 *       - in: query
 *         name: contentType
 *         required: true
 *         schema:
 *           type: string
 *           enum: [movie, tv]
 *         description: Content type
 *     responses:
 *       200:
 *         description: Similar content retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/TrendingResponse'
 *       400:
 *         description: Bad request
 *       500:
 *         description: Internal server error
 */
router.get('/similar', async (req, res) => {
    try {
        const { contentId, contentType } = req.query;
        if (!contentId || !contentType || !['movie', 'tv'].includes(contentType)) {
            return res.status(400).json({ error: 'contentId and valid contentType (movie or tv) are required' });
        }
        const id = parseInt(contentId);
        if (isNaN(id)) {
            return res.status(400).json({ error: 'contentId must be a valid integer' });
        }
        const cacheKey = `tmdb:similar:${contentType}:${id}`;
        const result = await getCachedOrFetch(cacheKey, () => fetchFromTMDB(`/${contentType}/${id}/similar`), 86400);
        // Normalize results to ensure consistency
        const normalizedResults = result.data.results.map(item => ({
            ...item,
            media_type: contentType,
            title: item.title || item.name
        }));
        const normalizedData = {
            ...result.data,
            results: normalizedResults
        };
        res.set('X-Cache-Status', result.cached ? 'HIT' : 'MISS');
        res.json(normalizedData);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

/**
 * @swagger
 * /content/{type}/{id}:
 *   get:
 *     summary: Get content details by type and ID
 *     tags: [Content]
 *     parameters:
 *       - in: path
 *         name: type
 *         required: true
 *         schema:
 *           type: string
 *           enum: [movie, tv]
 *         description: Content type
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *         description: Content ID
 *     responses:
 *       200:
 *         description: Content details
 *         content:
 *           application/json:
 *             schema:
 *               oneOf:
 *                 - $ref: '#/components/schemas/TMDBMovie'
 *                 - $ref: '#/components/schemas/TMDBTV'
 *       400:
 *         description: Invalid type parameter
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       404:
 *         description: Content not found
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       500:
 *         description: Internal server error
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 */
router.get('/content/:type/:id', async (req, res) => {
    try {
        const { type, id } = req.params;

        if (type !== 'movie' && type !== 'tv') {
            return res.status(400).json({ error: 'Invalid type parameter. Must be "movie" or "tv"' });
        }

        const cacheKey = `tmdb:${type}:${id}`;
        const cached = await redisClient.get(cacheKey);
        if (cached) {
            res.set('X-Cache-Status', 'HIT');
            return res.json(JSON.parse(cached));
        }

        const endpoint = type === 'movie' ? `/movie/${id}?append_to_response=credits,videos` : `/tv/${id}?append_to_response=credits,videos`;
        const data = await fetchFromTMDB(endpoint);

        await Content.findOneAndUpdate(
            { tmdbId: parseInt(id), mediaType: type },
            { data, updatedAt: new Date() },
            { upsert: true, new: true, setDefaultsOnInsert: true }
        );

        await redisClient.setEx(cacheKey, 3600, JSON.stringify(data));
        res.set('X-Cache-Status', 'MISS');
        res.json(data);
    } catch (error) {
        if (error.response?.status === 404) {
            res.status(404).json({ error: `${req.params.type} not found` });
        } else {
            res.status(500).json({ error: error.message });
        }
    }
});

module.exports = router;
