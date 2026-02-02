const swaggerJsdoc = require('swagger-jsdoc');

const swaggerOptions = {
    definition: {
        openapi: '3.0.0',
        info: {
            title: 'Content Service API',
            version: '1.0.0',
            description: 'API for fetching movie and TV content from TMDB',
        },
        servers: [
            {
                url: `http://localhost:${process.env.PORT || 4003}`,
            },
        ],
        tags: [
            {
                name: 'Content',
                description: 'Content fetching endpoints'
            }
        ],
        components: {
            schemas: {
                TMDBMovie: {
                    type: 'object',
                    properties: {
                        id: { type: 'number' },
                        title: { type: 'string' },
                        poster_path: { type: 'string' },
                        release_date: { type: 'string', format: 'date' },
                        overview: { type: 'string' },
                        vote_average: { type: 'number' },
                        genre_ids: {
                            type: 'array',
                            items: { type: 'number' }
                        }
                    }
                },
                TMDBTV: {
                    type: 'object',
                    properties: {
                        id: { type: 'number' },
                        name: { type: 'string' },
                        poster_path: { type: 'string' },
                        first_air_date: { type: 'string', format: 'date' },
                        overview: { type: 'string' },
                        vote_average: { type: 'number' },
                        genre_ids: {
                            type: 'array',
                            items: { type: 'number' }
                        }
                    }
                },
                TMDBSearchResult: {
                    type: 'object',
                    properties: {
                        id: { type: 'number' },
                        title: { type: 'string' },
                        name: { type: 'string' },
                        poster_path: { type: 'string' },
                        media_type: { type: 'string', enum: ['movie', 'tv', 'person'] },
                        release_date: { type: 'string', format: 'date' },
                        first_air_date: { type: 'string', format: 'date' },
                        overview: { type: 'string' },
                        vote_average: { type: 'number' }
                    }
                },
                TrendingResponse: {
                    type: 'object',
                    properties: {
                        page: { type: 'number' },
                        results: {
                            type: 'array',
                            items: { $ref: '#/components/schemas/TMDBMovie' }
                        },
                        total_pages: { type: 'number' },
                        total_results: { type: 'number' }
                    }
                },
                TrendingTVResponse: {
                    type: 'object',
                    properties: {
                        page: { type: 'number' },
                        results: {
                            type: 'array',
                            items: { $ref: '#/components/schemas/TMDBTV' }
                        },
                        total_pages: { type: 'number' },
                        total_results: { type: 'number' }
                    }
                },
                SearchResponse: {
                    type: 'object',
                    properties: {
                        page: { type: 'number' },
                        results: {
                            type: 'array',
                            items: { $ref: '#/components/schemas/TMDBSearchResult' }
                        },
                        total_pages: { type: 'number' },
                        total_results: { type: 'number' }
                    }
                },
                ErrorResponse: {
                    type: 'object',
                    properties: {
                        error: { type: 'string' }
                    }
                }
            }
        }
    },
    apis: ['./routes/*.js'], // files containing annotations
};

const swaggerSpec = swaggerJsdoc(swaggerOptions);

module.exports = { swaggerSpec };
