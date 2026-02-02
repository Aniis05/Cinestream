const express = require('express');
const router = express.Router();
const { Content } = require('../models');
const verifyAdmin = require('../../../shared/middleware/verifyAdmin');
const redisClient = require('../redis');

router.get('/admin/stats', verifyAdmin, async (req, res) => {
    console.log("Content service: Admin stats request received");
    try {
        const totalItems = await Content.countDocuments();
        const typeBreakdown = await Content.aggregate([
            { $group: { _id: '$mediaType', count: { $sum: 1 } } }
        ]);

        const thirtyDaysAgo = new Date();
        thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

        const growthTrend = await Content.aggregate([
            { $match: { createdAt: { $gte: thirtyDaysAgo } } },
            {
                $group: {
                    _id: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt" } },
                    count: { $sum: 1 }
                }
            },
            { $sort: { _id: 1 } }
        ]);

        // Fetch TMDB metrics from Redis
        const totalRequests = await redisClient.get('tmdb:request_count') || '0';
        const remaining = await redisClient.get('tmdb:rate_limit_remaining') || '0';
        const reset = await redisClient.get('tmdb:rate_limit_reset') || '0';
        const limit = await redisClient.get('tmdb:rate_limit_limit') || '0';

        const tmdbMetrics = {
            totalRequests: parseInt(totalRequests),
            remainingRequests: parseInt(remaining),
            resetTime: parseInt(reset),
            rateLimit: parseInt(limit)
        };

        res.json({
            totalItems,
            typeBreakdown,
            growthTrend,
            tmdbMetrics
        });
    } catch (err) {
        console.error('Admin stats error:', err);
        res.status(500).json({ error: 'Internal server error' });
    }
});

module.exports = router;
