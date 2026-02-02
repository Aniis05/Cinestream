const express = require('express');
const amqp = require('amqplib');
const axios = require('axios');
const helmet = require('helmet');
const swaggerJSDoc = require('swagger-jsdoc');
const swaggerUi = require('swagger-ui-express');
const dotenv = require('dotenv');
const { requestLogger, startupLogger } = require('../../shared/logging');
const verifyAdmin = require('../../shared/middleware/verifyAdmin');

dotenv.config();

const app = express();
const PORT = process.env.PORT || 4005;

// Middleware
app.use(helmet());
app.use(express.json());
app.use(requestLogger);

// SSE connections: Map<userId, Set<Response>>
const sseConnections = new Map();

// RabbitMQ setup
let channel;
async function connectRabbit(retries = 10) {
    try {
        const url = process.env.RABBITMQ_URL || 'amqp://localhost:5672';
        console.log(`Connecting to RabbitMQ at ${url}...`);
        const conn = await amqp.connect(url);

        conn.on('error', (err) => {
            console.error('RabbitMQ connection error:', err);
            setTimeout(() => connectRabbit(), 5000);
        });

        conn.on('close', () => {
            console.error('RabbitMQ connection closed. Reconnecting...');
            setTimeout(() => connectRabbit(), 5000);
        });

        channel = await conn.createChannel();

        // Assert exchange
        await channel.assertExchange('cinestream.events', 'topic', { durable: true });

        // Assert queue for notifications
        const queue = await channel.assertQueue('notification-queue', { durable: true });

        // Bind to routing keys
        const routingKeys = [
            'comment.posted',
            'content.rated',
            'comment.liked',
            'comment.replied',
            'user.registered',
            'user.promoted',
            'user.demoted',
            'user.banned',
            'user.unbanned'
        ];

        for (const key of routingKeys) {
            await channel.bindQueue(queue.queue, 'cinestream.events', key);
        }

        // Consume messages
        channel.consume(queue.queue, async (msg) => {
            if (msg) {
                try {
                    const eventData = JSON.parse(msg.content.toString());
                    eventData.routingKey = msg.fields.routingKey;
                    console.log(`[Notification Service] Received event: ${eventData.routingKey}`, eventData);
                    await handleNotificationEvent(eventData);
                    channel.ack(msg);
                } catch (error) {
                    console.error('Error processing message:', error);
                    channel.nack(msg, false, false);
                }
            }
        });

        console.log('Successfully connected to RabbitMQ and consuming messages');
    } catch (error) {
        console.error('RabbitMQ connection error:', error.message);
        if (retries > 0) {
            console.log(`Retrying in 5 seconds... (${retries} retries left)`);
            setTimeout(() => connectRabbit(retries - 1), 5000);
        }
    }
}

// Get users who have content in their watchlist
async function getWatchlistUsers(contentId, contentType) {
    try {
        const userServiceUrl = process.env.USER_SERVICE_URL || 'http://localhost:4002';
        console.log(`Fetching watchlist users for contentId: ${contentId}, contentType: ${contentType}`);
        const response = await axios.get(`${userServiceUrl}/internal/users-by-watchlist`, {
            params: { contentId, contentType }
        });
        console.log(`Found ${response.data.userIds?.length || 0} watchlist users`);
        return response.data.userIds || [];
    } catch (error) {
        console.error('Error fetching watchlist users:', error.message);
        return [];
    }
}

// Get all admin user IDs
async function getAdminUserIds() {
    try {
        const authServiceUrl = process.env.AUTH_SERVICE_URL || 'http://localhost:4001';
        const response = await axios.get(`${authServiceUrl}/internal/admin-users`);
        return response.data.adminUserIds || [];
    } catch (error) {
        console.error('Error fetching admin users:', error);
        return [];
    }
}

// Handle notification events
async function handleNotificationEvent(event) {
    const { routingKey } = event;
    let targetUsers = [];
    let adminUsers = [];
    let message = '';

    if (routingKey === 'comment.posted') {
        // Send to watchlist users and admins
        targetUsers = await getWatchlistUsers(event.contentId, event.contentType);
        adminUsers = await getAdminUserIds();
        message = `New comment on ${event.contentType} #${event.contentId}`;
    } else if (routingKey === 'content.rated') {
        // Send to watchlist users and admins
        targetUsers = await getWatchlistUsers(event.contentId, event.contentType);
        adminUsers = await getAdminUserIds();
        message = `New rating on ${event.contentType} #${event.contentId}`;
    } else if (routingKey === 'comment.liked') {
        targetUsers = [event.commentAuthorId];
        message = `Your comment was liked by ${event.likerName}`;
    } else if (routingKey === 'comment.replied') {
        targetUsers = [event.parentAuthorId];
        message = `${event.replierName} replied to your comment`;
    } else if (routingKey === 'user.registered') {
        // Send to admins only
        adminUsers = await getAdminUserIds();
        message = `New user registered: ${event.username || event.email}`;
    } else if (routingKey === 'user.promoted') {
        // Send to user and admins
        targetUsers = [event.userId];
        adminUsers = await getAdminUserIds();
        message = `You have been promoted to admin.`;
    } else if (routingKey === 'user.demoted') {
        // Send to user and admins
        targetUsers = [event.userId];
        adminUsers = await getAdminUserIds();
        message = `You have been demoted from admin.`;
    } else if (routingKey === 'user.banned') {
        // Send to user and admins
        targetUsers = [event.userId];
        adminUsers = await getAdminUserIds();
        message = `Your account has been banned.`;
    } else if (routingKey === 'user.unbanned') {
        // Send to user and admins
        targetUsers = [event.userId];
        adminUsers = await getAdminUserIds();
        message = `Your account has been unbanned.`;
    } else {
        console.log(`No handler for routingKey: ${routingKey}`);
        return;
    }

    // Create notification
    const notification = {
        id: Date.now(),
        type: routingKey,
        message,
        timestamp: new Date().toISOString(),
        data: event
    };

    // Combine target users and admin users, remove duplicates
    const allTargetUsers = [...new Set([...targetUsers, ...adminUsers])];

    // Send to all connected SSE clients for each target user
    allTargetUsers.forEach(userId => {
        console.log('Sending notification to user:', userId, 'message:', message);
        const connections = sseConnections.get(userId);
        if (connections && connections.size > 0) {
            console.log('Found', connections.size, 'connections for user', userId);
            connections.forEach(res => {
                try {
                    res.write(`data: ${JSON.stringify(notification)}\n\n`);
                } catch (error) {
                    console.error('Error writing to SSE connection:', error);
                }
            });
        } else {
            console.log('No connections found for user', userId);
        }
    });
}

// SSE endpoint
/**
 * @swagger
 * /notifications/stream:
 *   get:
 *     summary: Stream real-time notifications via SSE
 *     tags: [Notifications]
 *     parameters:
 *       - in: query
 *         name: userId
 *         required: true
 *         schema:
 *           type: string
 *         description: User ID to stream notifications for
 *     responses:
 *       200:
 *         description: SSE stream established
 *         content:
 *           text/event-stream:
 *             schema:
 *               type: string
 *       400:
 *         description: Missing userId parameter
 */
app.get('/notifications/stream', (req, res) => {
    const userId = req.query.userId;
    if (!userId) {
        return res.status(400).json({ error: 'userId query parameter required' });
    }

    // Set SSE headers
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Headers', 'Cache-Control');

    // Track connections per user
    if (!sseConnections.has(userId)) {
        sseConnections.set(userId, new Set());
    }
    sseConnections.get(userId).add(res);

    // Send initial connection message
    res.write(`data: ${JSON.stringify({ type: 'CONNECTED', userId, timestamp: new Date().toISOString() })}\n\n`);

    // Keep connection alive with heartbeat
    const heartbeat = setInterval(() => {
        res.write(': heartbeat\n\n');
    }, 15000); // 15 seconds as per spec

    // Handle client disconnect
    req.on('close', () => {
        clearInterval(heartbeat);
        const connections = sseConnections.get(userId);
        if (connections) {
            connections.delete(res);
            if (connections.size === 0) {
                sseConnections.delete(userId);
            }
        }
        res.end();
    });
});

// Swagger setup
const swaggerOptions = {
    definition: {
        openapi: '3.0.0',
        info: {
            title: 'Notification Service API',
            version: '1.0.0',
            description: 'Real-time notification service for CineStream using SSE',
        },
        servers: [
            {
                url: 'http://localhost:4005',
            },
        ],
        tags: [
            {
                name: 'Notifications',
                description: 'SSE notification endpoints'
            }
        ],
        components: {
            schemas: {
                Notification: {
                    type: 'object',
                    properties: {
                        id: { type: 'number' },
                        type: { type: 'string' },
                        message: { type: 'string' },
                        timestamp: { type: 'string', format: 'date-time' },
                        data: { type: 'object' }
                    }
                },
                ErrorResponse: {
                    type: 'object',
                    properties: {
                        error: { type: 'string' }
                    }
                }
            }
        },
    },
    apis: ['./server.js'], // files containing annotations
};

const swaggerSpec = swaggerJSDoc(swaggerOptions);
app.use('/docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec));


// Admin Routes
app.get('/api/notifications/admin/stats', verifyAdmin, (req, res) => {
    console.log("Notification service: Admin stats request received");
    let totalConnections = 0;
    sseConnections.forEach(connections => {
        totalConnections += connections.size;
    });

    res.json({
        totalUsersConnected: sseConnections.size,
        totalActiveConnections: totalConnections
    });
});

// Health check
app.get('/health', (req, res) => {
    res.json({
        status: 'Notification Service OK',
        activeConnections: sseConnections.size
    });
});

// Connect to RabbitMQ on startup
connectRabbit();

app.listen(PORT, () => {
    startupLogger('Notification Service', PORT);
});
