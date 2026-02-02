const express = require('express');
const router = express.Router();
const { Content } = require('../models');
const { fetchFromTMDB, getCachedOrFetch } = require('../tmdb');

/**
 * @swagger
 * /random:
 *   get:
 *     summary: Get a random movie or TV show
 *     tags: [Content]
 *     parameters:
 *       - in: query
 *         name: type
 *         required: true
 *         schema:
 *           type: string
 *           enum: [movie, tv]
 *         description: Content type
 *     responses:
 *       200:
 *         description: Random content
 *         content:
 *           application/json:
 *             schema:
 *               oneOf:
 *                 - $ref: '#/components/schemas/TMDBMovie'
 *                 - $ref: '#/components/schemas/TMDBTV'
 *       400:
 *         description: Bad request - Invalid type parameter
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       404:
 *         description: No content found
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
router.get('/random', async (req, res) => {
    const { type } = req.query;
    if (!['movie', 'tv'].includes(type)) {
        return res.status(400).json({ error: 'Invalid type. Must be movie or tv' });
    }
    try {
        const randomContent = await Content.aggregate([
            { $match: { mediaType: type } },
            { $sample: { size: 1 } }
        ]);
        if (randomContent.length === 0) {
            return res.status(404).json({ error: 'No content found' });
        }
        res.json(randomContent[0].data);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

/**
 * @swagger
 * /search:
 *   get:
 *     summary: Search for movies and TV shows
 *     tags: [Content]
 *     parameters:
 *       - in: query
 *         name: q
 *         required: true
 *         schema:
 *           type: string
 *         description: Search query
 *     responses:
 *       200:
 *         description: Search results
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/SearchResponse'
 *       400:
 *         description: Bad request - Query parameter q is required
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
router.get('/search', async (req, res) => {
    const { q } = req.query;
    if (!q) return res.status(400).json({ error: 'Query parameter q is required' });
    try {
        const result = await getCachedOrFetch(`tmdb:search:multi:${q}`, () => fetchFromTMDB(`/search/multi?query=${encodeURIComponent(q)}`));
        if (!result.cached) {
            for (const item of result.data.results) {
                await Content.findOneAndUpdate(
                    { tmdbId: item.id, mediaType: item.media_type },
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

/**
 * @swagger
 * /browse:
 *   get:
 *     summary: Browse content with filters
 *     tags: [Content]
 *     parameters:
 *       - in: query
 *         name: type
 *         schema:
 *           type: string
 *           enum: [movie, tv]
 *           default: movie
 *         description: Content type
 *       - in: query
 *         name: genre
 *         schema:
 *           type: string
 *           default: all
 *         description: Genre filter
 *       - in: query
 *         name: year
 *         schema:
 *           type: string
 *           default: all
 *         description: Year filter
 *       - in: query
 *         name: rating
 *         schema:
 *           type: string
 *           default: all
 *         description: Minimum rating filter
 *       - in: query
 *         name: sortBy
 *         schema:
 *           type: string
 *           enum: [popular, top_rated, newest, trending]
 *           default: popular
 *         description: Sort option
 *       - in: query
 *         name: language
 *         schema:
 *           type: string
 *           default: all
 *         description: Language filter
 *       - in: query
 *         name: page
 *         schema:
 *           type: integer
 *           default: 1
 *         description: Page number
 *     responses:
 *       200:
 *         description: Browse results
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                 results:
 *                   type: array
 *                   items:
 *                     oneOf:
 *                       - $ref: '#/components/schemas/TMDBMovie'
 *                       - $ref: '#/components/schemas/TMDBTV'
 *                 page:
 *                   type: integer
 *                 totalPages:
 *                   type: integer
 *                 totalResults:
 *                   type: integer
 *       400:
 *         description: Invalid parameters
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
router.get('/browse', async (req, res) => {
    try {
        const {
            type = 'movie',
            genre = 'all',
            year = 'all',
            rating = 'all',
            sortBy = 'popular',
            language = 'all',
            page = 1
        } = req.query;

        const pageNum = parseInt(page) || 1;

        // Normalize genre to lowercase
        const normalizedGenre = genre.toLowerCase();

        // Validate type parameter
        if (type !== 'movie' && type !== 'tv') {
            return res.status(400).json({
                success: false,
                error: 'Invalid type parameter. Must be "movie" or "tv".',
            });
        }

        // Build TMDB parameters
        const params = { page: pageNum };

        // Genre mapping (simplified) - using lowercase keys to match frontend
        const movieGenreMap = {
            'action': 28, 'adventure': 12, 'animation': 16, 'comedy': 35, 'crime': 80,
            'documentary': 99, 'drama': 18, 'fantasy': 14, 'horror': 27, 'mystery': 9648,
            'romance': 10749, 'sci-fi': 878, 'thriller': 53, 'war': 10752, 'western': 37
        };

        const tvGenreMap = {
            'action': 10759, 'adventure': 10759, 'animation': 16, 'comedy': 35, 'crime': 80,
            'documentary': 99, 'drama': 18, 'fantasy': 10765, 'horror': 9648, 'mystery': 9648,
            'romance': 10765, 'sci-fi': 10765, 'thriller': 9648, 'war': 10768, 'western': 37
        };

        const genreMap = type === 'tv' ? tvGenreMap : movieGenreMap;

        // Only add filters if not using trending (TMDB trending API doesn't support filters)
        if (sortBy !== 'trending') {
            // Only add genre filter if it's not 'all'
            if (normalizedGenre !== 'all' && genreMap[normalizedGenre]) {
                params.with_genres = genreMap[normalizedGenre];
            }

            // Only add year filter if it's not 'all'
            if (year !== 'all') {
                params[type === 'movie' ? 'primary_release_year' : 'first_air_date_year'] = year;
            }

            // Only add rating filter if it's not 'all'
            if (rating !== 'all') {
                params['vote_average.gte'] = parseFloat(rating.replace('+', '')); // Remove '+' from rating values like '8+'
            }

            // Only add language filter if it's not 'all'
            if (language !== 'all') {
                params.with_original_language = language.toLowerCase();
            }
        }

        // Sort options
        const sortMap = {
            'popular': 'popularity.desc',
            'top_rated': 'vote_average.desc',
            'newest': type === 'movie' ? 'primary_release_date.desc' : 'first_air_date.desc'
        };

        if (sortBy !== 'trending' && sortMap[sortBy]) {
            params.sort_by = sortMap[sortBy];
        }

        let endpoint;
        if (sortBy === 'trending') {
            endpoint = `/trending/${type}/week`;
        } else {
            endpoint = `/discover/${type}`;
            // If it's discover and no sort_by is provided, default to popularity.desc
            if (!params.sort_by) {
                params.sort_by = 'popularity.desc';
            }
        }

        let data = await fetchFromTMDB(endpoint, params);

        // For trending with filters, apply client-side filtering since TMDB trending API doesn't support filters
        if (sortBy === 'trending' && (normalizedGenre !== 'all' || year !== 'all' || rating !== 'all' || language !== 'all')) {
            // Fetch more results to filter from (since trending might not have enough items after filtering)
            const extendedParams = { ...params, page: 1 };
            const extendedData = await fetchFromTMDB(endpoint, extendedParams);
            let filteredResults = extendedData.results;

            // Apply genre filter
            if (normalizedGenre !== 'all' && genreMap[normalizedGenre]) {
                const targetGenreId = genreMap[normalizedGenre];
                filteredResults = filteredResults.filter(item =>
                    item.genre_ids && item.genre_ids.includes(targetGenreId)
                );
            }

            // Apply year filter
            if (year !== 'all') {
                filteredResults = filteredResults.filter(item => {
                    const itemYear = item.release_date ? item.release_date.substring(0, 4) :
                        item.first_air_date ? item.first_air_date.substring(0, 4) : null;
                    return itemYear === year;
                });
            }

            // Apply rating filter
            if (rating !== 'all') {
                const minRating = parseFloat(rating.replace('+', ''));
                filteredResults = filteredResults.filter(item =>
                    item.vote_average >= minRating
                );
            }

            // Apply language filter
            if (language !== 'all') {
                filteredResults = filteredResults.filter(item =>
                    item.original_language && item.original_language.toLowerCase() === language.toLowerCase()
                );
            }

            // Use filtered results, but limit to original page size
            data = {
                ...data,
                results: filteredResults.slice(0, 20), // TMDB default page size
                total_results: filteredResults.length,
                total_pages: Math.ceil(filteredResults.length / 20)
            };
        }

        // Transform results to match frontend expectations
        const results = data.results.map(item => {
            const isMovie = item.title !== undefined;

            return {
                id: item.id,
                title: isMovie ? item.title : item.name,
                poster: item.poster_path ? `https://image.tmdb.org/t/p/w500${item.poster_path}` : null,
                rating: item.vote_average,
                year: isMovie ? (item.release_date ? item.release_date.substring(0, 4) : 'N/A') : (item.first_air_date ? item.first_air_date.substring(0, 4) : 'N/A'),
                genres: item.genre_ids || [],
                type: type
            };
        });

        res.json({
            success: true,
            results,
            page: data.page,
            totalPages: data.total_pages,
            totalResults: data.total_results
        });

    } catch (error) {
        console.error('Error in browse route:', error);
        res.status(500).json({
            success: false,
            error: 'Failed to fetch browse content',
        });
    }
});

module.exports = router;
