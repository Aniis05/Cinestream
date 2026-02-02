const { createProxyMiddleware } = require('http-proxy-middleware');
const verifyAdmin = require('../../shared/middleware/verifyAdmin');

// Import authentication middlewares
const { authenticateToken, optionalAuthenticateToken } = require('./server');
const axios = require('axios');

const AUTH_SERVICE_URL = process.env.AUTH_SERVICE_URL || 'http://localhost:4001';
const USER_SERVICE_URL = process.env.USER_SERVICE_URL || 'http://localhost:4002';
const CONTENT_SERVICE_URL = process.env.CONTENT_SERVICE_URL || 'http://localhost:4003';
const INTERACTION_SERVICE_URL = process.env.INTERACTION_SERVICE_URL || 'http://localhost:4004';
const NOTIFICATION_SERVICE_URL = process.env.NOTIFICATION_SERVICE_URL || 'http://localhost:4005';

module.exports = (app) => {
    app.get('/docs', (req, res) => {
        const services = [
            { name: 'Auth Service', url: 'http://localhost:4001/docs' },
            { name: 'User Service', url: 'http://localhost:4002/docs' },
            { name: 'Content Service', url: 'http://localhost:4003/docs' },
            { name: 'Interaction Service', url: 'http://localhost:4004/docs' },
            { name: 'Notification Service', url: 'http://localhost:4005/docs' }
        ];

        const html = `
            <html>
            <head><title>API Documentation</title></head>
            <body>
                <h1>CineStream API Documentation</h1>
                <p>Access the Swagger documentation for each microservice:</p>
                <ul>
                    ${services.map(service => `<li><a href="${service.url}" target="_blank">${service.name}</a></li>`).join('')}
                </ul>
            </body>
            </html>
        `;
        res.send(html);
    });

    app.get('/api/admin/overview', verifyAdmin, async (req, res) => {
        console.log("API Gateway: Admin overview request received, section:", req.query.section);
        try {
            const fetchStats = async (url) => {
                console.log(`API Gateway: Fetching stats from ${url}`);
                try {
                    const response = await axios.get(url, {
                        headers: { Authorization: req.headers.authorization }
                    });
                    return response.data;
                } catch (err) {
                    console.error(`Error fetching stats from ${url}:`, err.message);
                    return { error: 'Service unavailable' };
                }
            };

            const [authStats, interactionStats, contentStats, userStats, notificationStats] = await Promise.all([
                fetchStats(`${AUTH_SERVICE_URL}/api/auth/admin/stats`),
                fetchStats(`${INTERACTION_SERVICE_URL}/api/interactions/admin/stats`),
                fetchStats(`${CONTENT_SERVICE_URL}/admin/stats`),
                fetchStats(`${USER_SERVICE_URL}/api/user/admin/stats`),
                fetchStats(`${NOTIFICATION_SERVICE_URL}/api/notifications/admin/stats`)
            ]);

            // Fetch health
            const fetchHealth = async (url) => {
                try {
                    const response = await axios.get(url, { timeout: 2000 });
                    // Check if the response actually contains the expected status field
                    if (response.data && response.data.status) {
                        return { status: 'OK' }; // Normalize to 'OK' if service is responsive
                    }
                    return { status: 'Down' };
                } catch (err) {
                    return { status: 'Down' };
                }
            };

            const [authHealth, userHealth, contentHealth, interactionHealth, notificationHealth] = await Promise.all([
                fetchHealth(`${AUTH_SERVICE_URL}/health`),
                fetchHealth(`${USER_SERVICE_URL}/health`),
                fetchHealth(`${CONTENT_SERVICE_URL}/health`),
                fetchHealth(`${INTERACTION_SERVICE_URL}/health`),
                fetchHealth(`${NOTIFICATION_SERVICE_URL}/health`)
            ]);

            res.json({
                stats: {
                    auth: authStats,
                    interactions: interactionStats,
                    content: contentStats,
                    user: userStats,
                    notifications: notificationStats
                },
                health: {
                    auth: authHealth,
                    user: userHealth,
                    content: contentHealth,
                    interactions: interactionHealth,
                    notifications: notificationHealth
                }
            });
        } catch (err) {
            console.error('Admin overview error:', err);
            res.status(500).json({ error: 'Internal server error' });
        }
    });

    // Public settings endpoint
    app.use('/api/settings', createProxyMiddleware({
        target: AUTH_SERVICE_URL,
        changeOrigin: true,
        pathRewrite: { '^/api/settings': '/api/settings' }
    }));

    // Admin settings endpoints
    app.use('/api/admin/settings', createProxyMiddleware({
        target: AUTH_SERVICE_URL,
        changeOrigin: true,
        pathRewrite: { '^/api/admin/settings': '/api/admin/settings' },
        onProxyReq: (proxyReq, req, res) => {
            // Ensure content-type is preserved and body is forwarded for POST/PUT/PATCH
            if ((req.method === 'POST' || req.method === 'PUT' || req.method === 'PATCH') && req.body) {
                const bodyData = JSON.stringify(req.body);
                proxyReq.setHeader('Content-Type', 'application/json');
                proxyReq.setHeader('Content-Length', Buffer.byteLength(bodyData));
                proxyReq.write(bodyData);
            }
        }
    }));

    app.use('/api/auth', createProxyMiddleware({
        target: AUTH_SERVICE_URL,
        changeOrigin: true,
        timeout: 60000, // 60 seconds timeout
        proxyTimeout: 60000, // 60 seconds proxy timeout
        followRedirects: true,
        selfHandleResponse: false,
        onProxyReq: (proxyReq, req, res) => {
            // Ensure content-type is preserved
            if (req.body) {
                const bodyData = JSON.stringify(req.body);
                proxyReq.setHeader('Content-Length', Buffer.byteLength(bodyData));
                proxyReq.write(bodyData);
            }
        },
        onError: (err, req, res) => {
            console.error(`API Gateway: Proxy error for ${req.method} ${req.url}:`, err);
            res.status(500).json({ error: 'Proxy error' });
        }
    }));
    app.use('/api/user/recommanded', createProxyMiddleware({
        target: USER_SERVICE_URL,
        changeOrigin: true,
        pathRewrite: { '^/api/user/recommanded': '/user/recommanded' },
    }));
    app.use('/api/user', createProxyMiddleware({
        target: USER_SERVICE_URL,
        changeOrigin: true,
        pathRewrite: { '^/api/user': '' },
        onProxyReq: (proxyReq, req, res) => {
            // Ensure content-type is preserved and body is forwarded for POST/PUT/PATCH
            if ((req.method === 'POST' || req.method === 'PUT' || req.method === 'PATCH') && req.body) {
                const bodyData = JSON.stringify(req.body);
                proxyReq.setHeader('Content-Type', 'application/json');
                proxyReq.setHeader('Content-Length', Buffer.byteLength(bodyData));
                proxyReq.write(bodyData);
            }
        },
    }));
    app.use('/api/watchlist', createProxyMiddleware({
        target: USER_SERVICE_URL,
        changeOrigin: true,
        pathRewrite: { '^/api/watchlist': '/watchlist' },
        onProxyReq: (proxyReq, req, res) => {
            // Ensure content-type is preserved and body is forwarded for POST/PUT/PATCH
            if ((req.method === 'POST' || req.method === 'PUT' || req.method === 'PATCH') && req.body) {
                const bodyData = JSON.stringify(req.body);
                proxyReq.setHeader('Content-Type', 'application/json');
                proxyReq.setHeader('Content-Length', Buffer.byteLength(bodyData));
                proxyReq.write(bodyData);
            }
        },
    }));
    app.use('/api/interactions', createProxyMiddleware({
        target: INTERACTION_SERVICE_URL,
        changeOrigin: true,
        pathRewrite: {
            '^/api/interactions': '/interactions'
        },
        timeout: 60000, // 60 seconds timeout
        proxyTimeout: 60000, // 60 seconds proxy timeout
        onProxyReq: (proxyReq, req, res) => {
            // Ensure content-type is preserved and body is forwarded for POST/PUT/PATCH
            if ((req.method === 'POST' || req.method === 'PUT' || req.method === 'PATCH') && req.body) {
                const bodyData = JSON.stringify(req.body);
                proxyReq.setHeader('Content-Type', 'application/json');
                proxyReq.setHeader('Content-Length', Buffer.byteLength(bodyData));
                proxyReq.write(bodyData);
            }
        },
        onError: (err, req, res) => {
            console.error(`API Gateway: Proxy error for ${req.method} ${req.url}:`, err);
            res.status(500).json({ error: 'Proxy error' });
        }
    }));
    app.use('/api/notifications', createProxyMiddleware({
        target: NOTIFICATION_SERVICE_URL,
        changeOrigin: true,
        pathRewrite: { '^/api/notifications': '/notifications' },
        cookieDomainRewrite: false,
        onProxyRes: (proxyRes, req, res) => {
            if (req.url && req.url.includes('/stream')) {
                // Disable buffering for SSE
                proxyRes.headers['X-Accel-Buffering'] = 'no';
                proxyRes.headers['Cache-Control'] = 'no-cache';
            }
        }
    }));
    app.use('/api/browse', createProxyMiddleware({
        target: CONTENT_SERVICE_URL,
        changeOrigin: true,
        pathRewrite: { '^/api/browse': '/browse' }
    }));
    app.use('/api/content', createProxyMiddleware({
        target: CONTENT_SERVICE_URL,
        changeOrigin: true,
        pathRewrite: { '^/api/content': '' }
    }));
    app.use('/api/featured', createProxyMiddleware({
        target: CONTENT_SERVICE_URL,
        changeOrigin: true,
        pathRewrite: { '^/api/featured': '/featured' }
    }));
    app.use('/api/admin/featured', createProxyMiddleware({
        target: CONTENT_SERVICE_URL,
        changeOrigin: true,
        pathRewrite: { '^/api/admin/featured': '/admin/featured' },
        onProxyReq: (proxyReq, req, res) => {
            if ((req.method === 'POST' || req.method === 'PUT' || req.method === 'DELETE' || req.method === 'PATCH') && req.body) {
                const bodyData = JSON.stringify(req.body);
                proxyReq.setHeader('Content-Type', 'application/json');
                proxyReq.setHeader('Content-Length', Buffer.byteLength(bodyData));
                proxyReq.write(bodyData);
            }
        }
    }));

};
