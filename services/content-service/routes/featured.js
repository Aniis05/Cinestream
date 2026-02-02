const express = require('express');
const router = express.Router();
const { Content, FeaturedContent } = require('../models');
const { fetchFromTMDB, getCachedOrFetch } = require('../tmdb');
const verifyAdmin = require('../../../shared/middleware/verifyAdmin');

/**
 * @swagger
 * /featured/popular/movies:
 *   get:
 *     summary: Get popular movies for featured carousel
 *     tags: [Content]
 *     responses:
 *       200:
 *         description: List of popular movies
 *         content:
 *           application/json:
 *             schema:
 *               type: array
 *               items:
 *                 type: object
 *                 properties:
 *                   id: { type: number }
 *                   title: { type: string }
 *                   description: { type: string }
 *                   rating: { type: number }
 *                   poster: { type: string }
 *                   backdrop: { type: string }
 *       500:
 *         description: Internal server error
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 */
router.get('/featured/popular/movies', async (req, res) => {
    try {
        const result = await getCachedOrFetch(`tmdb:popular:movie:1`, () => fetchFromTMDB(`/movie/popular?page=1`));
        if (!result.cached) {
            for (const item of result.data.results) {
                await Content.findOneAndUpdate(
                    { tmdbId: item.id, mediaType: 'movie' },
                    { data: item, updatedAt: new Date() },
                    { upsert: true, new: true, setDefaultsOnInsert: true }
                );
            }
        }

        // Transform to match frontend expectation
        const movies = result.data.results.slice(0, 10).map(movie => ({
            id: movie.id,
            title: movie.title,
            description: movie.overview,
            rating: movie.vote_average,
            poster: movie.poster_path ? `https://image.tmdb.org/t/p/w500${movie.poster_path}` : '/fallback-poster.svg',
            backdrop: movie.backdrop_path ? `https://image.tmdb.org/t/p/original${movie.backdrop_path}` : null
        }));

        res.set('X-Cache-Status', result.cached ? 'HIT' : 'MISS');
        res.json(movies);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

/**
 * @swagger
 * /featured/popular/series:
 *   get:
 *     summary: Get popular TV series for featured carousel
 *     tags: [Content]
 *     responses:
 *       200:
 *         description: List of popular TV series
 *         content:
 *           application/json:
 *             schema:
 *               type: array
 *               items:
 *                 type: object
 *                 properties:
 *                   id: { type: number }
 *                   title: { type: string }
 *                   description: { type: string }
 *                   rating: { type: number }
 *                   poster: { type: string }
 *                   backdrop: { type: string }
 *       500:
 *         description: Internal server error
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 */
router.get('/featured/popular/series', async (req, res) => {
    try {
        const result = await getCachedOrFetch(`tmdb:popular:tv:1`, () => fetchFromTMDB(`/tv/popular?page=1`));
        if (!result.cached) {
            for (const item of result.data.results) {
                await Content.findOneAndUpdate(
                    { tmdbId: item.id, mediaType: 'tv' },
                    { data: item, updatedAt: new Date() },
                    { upsert: true, new: true, setDefaultsOnInsert: true }
                );
            }
        }

        // Transform to match frontend expectation
        const series = result.data.results.slice(0, 10).map(show => ({
            id: show.id,
            title: show.name,
            description: show.overview,
            rating: show.vote_average,
            poster: show.poster_path ? `https://image.tmdb.org/t/p/w500${show.poster_path}` : '/fallback-poster.svg',
            backdrop: show.backdrop_path ? `https://image.tmdb.org/t/p/original${show.backdrop_path}` : null
        }));

        res.set('X-Cache-Status', result.cached ? 'HIT' : 'MISS');
        res.json(series);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Admin Routes
// Featured Movies Management
router.get('/featured', async (req, res) => {
    try {
        const featured = await FeaturedContent.find().sort({ addedAt: -1 });
        res.json({ contentIds: featured.map(f => ({ id: f.contentId, type: f.mediaType })) });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// Get featured content based on settings
router.get('/featured', async (req, res) => {
    try {
        // Fetch settings from auth service
        const axios = require('axios');
        let settings;
        try {
            const authServiceUrl = process.env.AUTH_SERVICE_URL || 'http://localhost:4001';
            const settingsResponse = await axios.get(`${authServiceUrl}/api/settings`);
            settings = settingsResponse.data;
        } catch (error) {
            console.error('Error fetching settings:', error.message);
            // Default to auto movies if settings unavailable
            settings = { featuredMode: 'auto', featuredContentType: 'movies' };
        }

        const { featuredMode, featuredContentType } = settings;

        if (featuredMode === 'auto') {
            // Use popular endpoints
            const endpoint = featuredContentType === 'movies' ? '/featured/popular/movies' : '/featured/popular/series';
            // Redirect to the popular endpoint
            return res.redirect(endpoint);
        } else {
            // Manual mode - use featured collection
            const featured = await FeaturedContent.find().sort({ addedAt: -1 });

            if (featured.length === 0) {
                return res.json([]);
            }

            // Fetch full movie data from TMDB for each featured movie
            const featuredMoviesData = [];
            for (const featuredMovie of featured) {
                try {
                    const movieData = await fetchFromTMDB(`/movie/${featuredMovie.movieId}`);
                    featuredMoviesData.push({
                        id: movieData.id,
                        title: movieData.title,
                        description: movieData.overview,
                        rating: movieData.vote_average,
                        poster: movieData.poster_path ? `https://image.tmdb.org/t/p/w500${movieData.poster_path}` : '/fallback-poster.svg',
                        backdrop: movieData.backdrop_path ? `https://image.tmdb.org/t/p/original${movieData.backdrop_path}` : null
                    });
                } catch (error) {
                    console.error(`Error fetching movie ${featuredMovie.movieId}:`, error.message);
                    // Continue with other movies if one fails
                }
            }

            res.json(featuredMoviesData);
        }
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// Get featured movies with full data for Hero carousel
router.get('/featured/movies', async (req, res) => {
    try {
        // Fetch settings from auth service
        const axios = require('axios');
        let settings;
        try {
            const authServiceUrl = process.env.AUTH_SERVICE_URL || 'http://localhost:4001';
            const settingsResponse = await axios.get(`${authServiceUrl}/api/settings`);
            settings = settingsResponse.data;
        } catch (error) {
            console.error('Error fetching settings:', error.message);
            // Default to auto if settings unavailable
            settings = { featuredMode: 'auto' };
        }

        const { featuredMode } = settings;

        if (featuredMode === 'auto') {
            // Use popular movies - fetch directly instead of redirect
            const result = await getCachedOrFetch(`tmdb:popular:movie:1`, () => fetchFromTMDB(`/movie/popular?page=1`));
            if (!result.cached) {
                for (const item of result.data.results) {
                    await Content.findOneAndUpdate(
                        { tmdbId: item.id, mediaType: 'movie' },
                        { data: item, updatedAt: new Date() },
                        { upsert: true, new: true, setDefaultsOnInsert: true }
                    );
                }
            }

            // Transform to match frontend expectation
            const movies = result.data.results.slice(0, 10).map(movie => ({
                id: movie.id,
                title: movie.title,
                description: movie.overview,
                rating: movie.vote_average,
                poster: movie.poster_path ? `https://image.tmdb.org/t/p/w500${movie.poster_path}` : '/fallback-poster.svg',
                backdrop: movie.backdrop_path ? `https://image.tmdb.org/t/p/original${movie.backdrop_path}` : null
            }));

            res.set('X-Cache-Status', result.cached ? 'HIT' : 'MISS');
            return res.json(movies);
        } else {
            // Manual mode - use featured collection
            const featured = await FeaturedContent.find({ mediaType: 'movie' }).sort({ addedAt: -1 });

            if (featured.length === 0) {
                return res.json([]);
            }

            // Fetch full movie data from TMDB for each featured movie
            const featuredMoviesData = [];
            for (const featuredItem of featured) {
                try {
                    const movieData = await fetchFromTMDB(`/movie/${featuredItem.contentId}`);
                    featuredMoviesData.push({
                        id: movieData.id,
                        title: movieData.title,
                        description: movieData.overview,
                        rating: movieData.vote_average,
                        poster: movieData.poster_path ? `https://image.tmdb.org/t/p/w500${movieData.poster_path}` : '/fallback-poster.svg',
                        backdrop: movieData.backdrop_path ? `https://image.tmdb.org/t/p/original${movieData.backdrop_path}` : null
                    });
                } catch (error) {
                    console.error(`Error fetching movie ${featuredItem.contentId}:`, error.message);
                    // Continue with other movies if one fails
                }
            }

            res.json(featuredMoviesData);
        }
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// Get featured series with full data for Hero carousel
router.get('/featured/series', async (req, res) => {
    try {
        // Fetch settings from auth service
        const axios = require('axios');
        let settings;
        try {
            const authServiceUrl = process.env.AUTH_SERVICE_URL || 'http://localhost:4001';
            const settingsResponse = await axios.get(`${authServiceUrl}/api/settings`);
            settings = settingsResponse.data;
        } catch (error) {
            console.error('Error fetching settings:', error.message);
            // Default to auto if settings unavailable
            settings = { featuredMode: 'auto' };
        }

        const { featuredMode } = settings;

        if (featuredMode === 'auto') {
            // Use popular series - fetch directly instead of redirect
            const result = await getCachedOrFetch(`tmdb:popular:tv:1`, () => fetchFromTMDB(`/tv/popular?page=1`));
            if (!result.cached) {
                for (const item of result.data.results) {
                    await Content.findOneAndUpdate(
                        { tmdbId: item.id, mediaType: 'tv' },
                        { data: item, updatedAt: new Date() },
                        { upsert: true, new: true, setDefaultsOnInsert: true }
                    );
                }
            }

            // Transform to match frontend expectation
            const series = result.data.results.slice(0, 10).map(show => ({
                id: show.id,
                title: show.name,
                description: show.overview,
                rating: show.vote_average,
                poster: show.poster_path ? `https://image.tmdb.org/t/p/w500${show.poster_path}` : '/fallback-poster.svg',
                backdrop: show.backdrop_path ? `https://image.tmdb.org/t/p/original${show.backdrop_path}` : null
            }));

            res.set('X-Cache-Status', result.cached ? 'HIT' : 'MISS');
            return res.json(series);
        } else {
            // Manual mode - use featured collection
            const featured = await FeaturedContent.find({ mediaType: 'tv' }).sort({ addedAt: -1 });

            if (featured.length === 0) {
                return res.json([]);
            }

            // Fetch full series data from TMDB for each featured series
            const featuredSeriesData = [];
            for (const featuredItem of featured) {
                try {
                    const seriesData = await fetchFromTMDB(`/tv/${featuredItem.contentId}`);
                    featuredSeriesData.push({
                        id: seriesData.id,
                        title: seriesData.name,
                        description: seriesData.overview,
                        rating: seriesData.vote_average,
                        poster: seriesData.poster_path ? `https://image.tmdb.org/t/p/w500${seriesData.poster_path}` : '/fallback-poster.svg',
                        backdrop: seriesData.backdrop_path ? `https://image.tmdb.org/t/p/original${seriesData.backdrop_path}` : null
                    });
                } catch (error) {
                    console.error(`Error fetching series ${featuredItem.contentId}:`, error.message);
                    // Continue with other series if one fails
                }
            }

            res.json(featuredSeriesData);
        }
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

router.post('/admin/featured', verifyAdmin, async (req, res) => {
    try {
        const { contentId, mediaType } = req.body;
        if (!contentId || !mediaType) return res.status(400).json({ error: 'Content ID and media type are required' });
        if (!['movie', 'tv'].includes(mediaType)) return res.status(400).json({ error: 'Invalid media type' });

        // verify valid content
        try {
            await fetchFromTMDB(`/${mediaType}/${contentId}`);
        } catch (e) {
            return res.status(404).json({ error: 'Content not found on TMDB' });
        }

        const existing = await FeaturedContent.findOne({ contentId, mediaType });
        if (existing) return res.status(400).json({ error: 'Content already featured' });

        const featured = new FeaturedContent({
            contentId,
            mediaType,
            addedBy: req.user.id
        });
        await featured.save();
        res.status(201).json(featured);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

router.delete('/admin/featured/:id', verifyAdmin, async (req, res) => {
    try {
        const { id } = req.params;
        const result = await FeaturedContent.findOneAndDelete({ contentId: parseInt(id) });
        if (!result) return res.status(404).json({ error: 'Featured content not found' });
        res.json({ message: 'Removed from featured' });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

module.exports = router;
