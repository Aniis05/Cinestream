const express = require('express');
const mongoose = require('mongoose');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const amqp = require('amqplib');
const helmet = require('helmet');
const swaggerJSDoc = require('swagger-jsdoc');
const swaggerUi = require('swagger-ui-express');
const dotenv = require('dotenv');
const { requestLogger, startupLogger } = require('../../shared/logging');

dotenv.config();

const app = express();
const PORT = process.env.PORT || 4001;

// Middleware
app.use(requestLogger);
app.use(helmet());
app.use(express.json());

const bootstrapAdmin = require('./scripts/bootstrapAdmin');


// Schemas
const userSchema = new mongoose.Schema({
    email: { type: String, required: true, unique: true },
    passwordHash: { type: String, required: true },
    username: { type: String, default: '' },
    name: { type: String, default: '' },
    avatar: { type: Number, default: 0, min: 0, max: 19 },
    role: { type: String, enum: ['user', 'admin'], default: 'user' },
    banned: { type: Boolean, default: false },
    promotedAt: { type: Date },
    createdAt: { type: Date, default: Date.now }
});

const refreshTokenSchema = new mongoose.Schema({
    token: { type: String, required: true, unique: true },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    expiresAt: { type: Date, required: true }
});

const siteSettingsSchema = new mongoose.Schema({
    siteTitle: { type: String, default: 'CineStream' },
    logoIcon: { type: String, default: 'Film' },
    footerContent: { type: String, default: '© 2025 CineStream. All rights reserved.' },
    sampleVideoUrl: { type: String, default: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ElephantsDream.mp4' },
    featuredMode: { type: String, enum: ['auto', 'manual'], default: 'auto' },
    featuredContentType: { type: String, enum: ['movies', 'series'], default: 'movies' },
    updatedAt: { type: Date, default: Date.now },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' }
});

const User = mongoose.model('User', userSchema);
const RefreshToken = mongoose.model('RefreshToken', refreshTokenSchema);
const SiteSettings = mongoose.model('SiteSettings', siteSettingsSchema);

// MongoDB connection
mongoose.connect(process.env.MONGO_URI, {
    useNewUrlParser: true,
    useUnifiedTopology: true,
}).then(async () => {
    console.log('Connected to MongoDB');
    // Run bootstrap script
    await bootstrapAdmin(User);
})
    .catch(err => console.error('MongoDB connection error:', err));

// JWT helpers
const generateAccessToken = (user) => {
    return jwt.sign({ id: user._id, email: user.email, role: user.role }, process.env.JWT_SECRET, { expiresIn: '15m' });
};

const generateRefreshToken = (user) => {
    return jwt.sign({ id: user._id }, process.env.JWT_SECRET, { expiresIn: '7d' });
};

// Middleware
const verifyToken = (req, res, next) => {
    const token = req.headers.authorization?.split(' ')[1];
    if (!token) return res.status(401).json({ error: 'No token provided' });
    jwt.verify(token, process.env.JWT_SECRET, (err, decoded) => {
        if (err) return res.status(401).json({ error: 'Invalid token' });
        req.user = decoded;
        next();
    });
};

const verifyAdmin = (req, res, next) => {
    verifyToken(req, res, () => {
        if (req.user.role !== 'admin') {
            return res.status(403).json({ error: 'Access denied: Admin only' });
        }
        next();
    });
};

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
        await channel.assertExchange('cinestream.events', 'topic', { durable: true });
        console.log('Connected to RabbitMQ');
    } catch (error) {
        console.error('RabbitMQ connection error:', error.message);
        if (retries > 0) {
            console.log(`Retrying in 5 seconds... (${retries} retries left)`);
            setTimeout(() => connectRabbit(retries - 1), 5000);
        }
    }
}

function publishEvent(routingKey, payload) {
    if (channel) {
        channel.publish('cinestream.events', routingKey, Buffer.from(JSON.stringify(payload)));
    }
}

// Routes

/**
 * @swagger
 * /register:
 *   post:
 *     summary: Register a new user
 *     tags: [Auth]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - email
 *               - password
 *             properties:
 *               email:
 *                 type: string
 *                 format: email
 *               password:
 *                 type: string
 *                 minLength: 1
 *     responses:
 *       201:
 *         description: User registered successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/AuthResponse'
 *       400:
 *         description: Bad request - Email and password required
 *       409:
 *         description: User already exists
 *       500:
 *         description: Internal server error
 */
app.post('/api/auth/register', async (req, res) => {
    console.log('Auth service: Register request received at', new Date().toISOString());
    console.log('Request body:', req.body);
    try {
        const { email, password, name } = req.body;
        console.log('Email:', email, 'Password provided:', !!password, 'Name:', name);
        if (!email || !password) return res.status(400).json({ error: 'Email and password required' });

        const existingUser = await User.findOne({ email });
        if (existingUser) return res.status(409).json({ error: 'An account with this email address already exists' });

        const passwordHash = await bcrypt.hash(password, 10);

        // Generate username from name if provided
        let username = '';
        if (name && name.trim()) {
            const base = name.toLowerCase().replace(/\s+/g, '');
            let attempts = 0;
            let tag;
            do {
                tag = Math.floor(Math.random() * 9000 + 1000);
                username = `${base}#${tag.toString().padStart(4, '0')}`;
                attempts++;
            } while (await User.findOne({ username }) && attempts < 10);
            if (attempts >= 10) {
                // Fallback, unlikely
                username = `${base}#${Date.now().toString().slice(-4)}`;
            }
        }

        const user = new User({ email, passwordHash, name, username });
        await user.save();

        // Publish user registered event
        publishEvent('user.registered', {
            userId: user._id.toString(),
            email: user.email,
            username: user.username,
            name: user.name
        });

        const accessToken = generateAccessToken(user);
        const refreshToken = generateRefreshToken(user);

        const refreshTokenDoc = new RefreshToken({
            token: refreshToken,
            userId: user._id,
            expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000) // 7 days
        });
        await refreshTokenDoc.save();

        res.status(201).json({ accessToken, refreshToken });
    } catch (err) {
        res.status(500).json({ error: 'Internal server error' });
    }
});

/**
* @swagger
* /login:
*   post:
*     summary: Login user
*     tags: [Auth]
*     requestBody:
*       required: true
*       content:
*         application/json:
*           schema:
*             type: object
*             required:
*               - email
*               - password
*             properties:
*               email:
*                 type: string
*                 format: email
*               password:
*                 type: string
*                 minLength: 1
*     responses:
*       200:
*         description: Login successful
*         content:
*           application/json:
*             schema:
*               $ref: '#/components/schemas/AuthResponse'
*       400:
*         description: Bad request - Email and password required
*       401:
*         description: Invalid credentials
*       500:
*         description: Internal server error
*/
app.post('/api/auth/login', async (req, res) => {
    console.log('Login route hit');
    console.log('Auth service: Login request received at', new Date().toISOString());
    console.log('Request body:', req.body);
    try {
        const { email, password } = req.body;
        console.log('Email:', email, 'Password provided:', !!password);
        if (!email || !password) return res.status(400).json({ error: 'Email and password required' });

        console.log('Finding user in database...');
        const user = await User.findOne({ email });
        console.log('User found:', !!user);

        if (!user) {
            console.log('User not found');
            return res.status(401).json({ error: 'The email or password you entered is incorrect. Please try again.' });
        }

        console.log('Comparing password...');
        // Temporarily log password comparison for debugging
        console.log('Input password:', password);
        console.log('Stored hash:', user.passwordHash);
        const isPasswordValid = await bcrypt.compare(password, user.passwordHash);
        console.log('Password comparison result:', isPasswordValid);

        if (!isPasswordValid) {
            return res.status(401).json({ error: 'The email or password you entered is incorrect. Please try again.' });
        }

        console.log('Generating access token...');
        const accessToken = generateAccessToken(user);
        console.log('Generating refresh token...');
        const refreshToken = generateRefreshToken(user);

        console.log('Removing old refresh tokens...');
        // Remove old refresh tokens for user
        await RefreshToken.deleteMany({ userId: user._id });

        console.log('Creating new refresh token document...');
        const refreshTokenDoc = new RefreshToken({
            token: refreshToken,
            userId: user._id,
            expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
        });
        await refreshTokenDoc.save();
        console.log('Refresh token saved.');

        console.log('Login successful for user:', user.email);
        res.json({ accessToken, refreshToken });
    } catch (err) {
        console.error('Login error:', err);
        res.status(500).json({ error: 'Internal server error' });
    }
});

/**
 * @swagger
 * /refresh:
 *   post:
 *     summary: Refresh access token
 *     tags: [Auth]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - refreshToken
 *             properties:
 *               refreshToken:
 *                 type: string
 *     responses:
 *       200:
 *         description: New access token generated
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 accessToken:
 *                   type: string
 *       400:
 *         description: Bad request - Refresh token required
 *       401:
 *         description: Invalid or expired refresh token
 *       500:
 *         description: Internal server error
 */
app.post('/api/auth/refresh', async (req, res) => {
    try {
        const { refreshToken } = req.body;
        if (!refreshToken) return res.status(400).json({ error: 'Refresh token required' });

        const tokenDoc = await RefreshToken.findOne({ token: refreshToken });
        if (!tokenDoc || tokenDoc.expiresAt < new Date()) {
            return res.status(401).json({ error: 'Invalid or expired refresh token' });
        }

        jwt.verify(refreshToken, process.env.JWT_SECRET, async (err, decoded) => {
            if (err) return res.status(401).json({ error: 'Invalid refresh token' });

            const user = await User.findById(decoded.id);
            if (!user) return res.status(401).json({ error: 'User not found' });

            const newAccessToken = generateAccessToken(user);
            res.json({ accessToken: newAccessToken });
        });
    } catch (err) {
        res.status(500).json({ error: 'Internal server error' });
    }
});

/**
   * @swagger
   * /verify:
   *   post:
   *     summary: Verify access token
   *     tags: [Auth]
   *     requestBody:
   *       required: true
   *       content:
   *         application/json:
   *           schema:
   *             type: object
   *             required:
   *               - token
   *             properties:
   *               token:
   *                 type: string
   *     responses:
   *       200:
   *         description: Token verified successfully
   *         content:
   *           application/json:
   *             schema:
   *               $ref: '#/components/schemas/VerifyResponse'
   *       400:
   *         description: Bad request - Token required
   *       401:
   *         description: Invalid token
   *       500:
   *         description: Internal server error
   */
app.post('/verify', async (req, res) => {
    try {
        const { token } = req.body;
        if (!token) return res.status(400).json({ error: 'Token required' });

        jwt.verify(token, process.env.JWT_SECRET, async (err, decoded) => {
            if (err) return res.status(401).json({ error: 'Invalid token' });

            const user = await User.findById(decoded.id);
            if (!user) return res.status(401).json({ error: 'User not found' });

            res.json({ user: { id: user._id, email: user.email, role: user.role, username: user.username, avatar: user.avatar, banned: user.banned, promotedAt: user.promotedAt } });
        });
    } catch (err) {
        res.status(500).json({ error: 'Internal server error' });
    }
});

/**
   * @swagger
   * /dashboard:
   *   get:
   *     summary: Get user dashboard data
   *     tags: [Auth]
   *     security:
   *       - bearerAuth: []
   *     responses:
   *       200:
   *         description: Dashboard data retrieved successfully
   *       401:
   *         description: Unauthorized
   *       500:
   *         description: Internal server error
   */
app.get('/api/dashboard', verifyToken, async (req, res) => {
    try {
        const user = await User.findById(req.user.id);
        if (!user) return res.status(404).json({ error: 'User not found' });

        res.json({
            message: `Welcome back, ${user.name || user.username || user.email}!`,
            user: {
                uid: user._id.toString(),
                email: user.email,
                role: user.role
            }
        });
    } catch (err) {
        res.status(500).json({ error: 'Internal server error' });
    }
});

/**
    * @swagger
    * /logout:
    *   post:
    *     summary: Logout user
    *     tags: [Auth]
    *     responses:
    *       200:
    *         description: Logout successful
    *       500:
    *         description: Internal server error
    */
app.post('/api/auth/logout', async (req, res) => {
    try {
        // Logout is handled client-side by clearing tokens
        res.json({ message: 'Logout successful' });
    } catch (err) {
        res.status(500).json({ error: 'Internal server error' });
    }
});

/**
   * @swagger
   * /token:
   *   get:
   *     summary: Get current JWT token
   *     tags: [Auth]
   *     responses:
   *       200:
   *         description: Token retrieved successfully
   *         content:
   *           application/json:
   *             schema:
   *               type: object
   *               properties:
   *                 token:
   *                   type: string
   *       401:
   *         description: No token available
   *       500:
   *         description: Internal server error
   */
app.get('/api/auth/token', (req, res) => {
    try {
        const token = req.headers.authorization?.split(' ')[1];
        if (!token) {
            return res.status(401).json({ error: 'No token available' });
        }
        res.json({ token });
    } catch (err) {
        res.status(500).json({ error: 'Internal server error' });
    }
});

/**
   * @swagger
   * /profile:
   *   put:
   *     summary: Update user profile
   *     tags: [Auth]
   *     security:
   *       - bearerAuth: []
   *     requestBody:
   *       required: true
   *       content:
   *         application/json:
   *           schema:
   *             type: object
   *             properties:
   *               username:
   *                 type: string
   *               name:
   *                 type: string
   *               avatar:
   *                 type: number
   *     responses:
   *       200:
   *         description: Profile updated successfully
   *       400:
   *         description: Bad request
   *       401:
   *         description: Unauthorized
   *       500:
   *         description: Internal server error
   */
app.put('/api/auth/profile', verifyToken, async (req, res) => {
    try {
        const { username, name, avatar, currentPassword, newPassword } = req.body;
        const userId = req.user.id;

        const user = await User.findById(userId);
        if (!user) return res.status(404).json({ error: 'User not found' });

        const updateData = {};
        if (username !== undefined) updateData.username = username;
        if (name !== undefined) updateData.name = name;
        if (avatar !== undefined) updateData.avatar = avatar;

        // Handle password change
        if (newPassword) {
            if (!currentPassword) {
                return res.status(400).json({ error: 'Current password is required to change password' });
            }
            const isCurrentPasswordValid = await bcrypt.compare(currentPassword, user.passwordHash);
            if (!isCurrentPasswordValid) {
                return res.status(401).json({ error: 'Current password is incorrect' });
            }
            if (newPassword.length < 6) {
                return res.status(400).json({ error: 'New password must be at least 6 characters' });
            }
            updateData.passwordHash = await bcrypt.hash(newPassword, 10);

            // Invalidate refresh tokens for security
            await RefreshToken.deleteMany({ userId });
        }

        const updatedUser = await User.findByIdAndUpdate(userId, updateData, { new: true });
        if (!updatedUser) return res.status(404).json({ error: 'User not found' });

        res.json({
            uid: updatedUser._id.toString(),
            email: updatedUser.email,
            username: updatedUser.username || '',
            name: updatedUser.name || '',
            avatar: updatedUser.avatar || 0,
            role: updatedUser.role
        });
    } catch (err) {
        res.status(500).json({ error: 'Internal server error' });
    }
});

/**
   * @swagger
   * /change-password:
   *   put:
   *     summary: Change user password
   *     tags: [Auth]
   *     security:
   *       - bearerAuth: []
   *     requestBody:
   *       required: true
   *       content:
   *         application/json:
   *           schema:
   *             type: object
   *             required:
   *               - currentPassword
   *               - newPassword
   *             properties:
   *               currentPassword:
   *                 type: string
   *               newPassword:
   *                 type: string
   *                 minLength: 6
   *     responses:
   *       200:
   *         description: Password changed successfully
   *       400:
   *         description: Bad request
   *       401:
   *         description: Unauthorized or incorrect current password
   *       500:
   *         description: Internal server error
   */
app.put('/api/auth/change-password', verifyToken, async (req, res) => {
    try {
        const { currentPassword, newPassword } = req.body;
        if (!currentPassword || !newPassword) {
            return res.status(400).json({ error: 'Current password and new password are required' });
        }
        if (newPassword.length < 6) {
            return res.status(400).json({ error: 'New password must be at least 6 characters' });
        }
        const userId = req.user.id;
        const user = await User.findById(userId);
        if (!user) return res.status(404).json({ error: 'User not found' });
        const isCurrentPasswordValid = await bcrypt.compare(currentPassword, user.passwordHash);
        if (!isCurrentPasswordValid) {
            return res.status(401).json({ error: 'Current password is incorrect' });
        }
        const newPasswordHash = await bcrypt.hash(newPassword, 10);
        user.passwordHash = newPasswordHash;
        await user.save();
        // Invalidate refresh tokens for security
        await RefreshToken.deleteMany({ userId });
        res.json({ message: 'Password changed successfully' });
    } catch (err) {
        res.status(500).json({ error: 'Internal server error' });
    }
});

// Swagger setup
const swaggerOptions = {
    definition: {
        openapi: '3.0.0',
        info: {
            title: 'Auth Service API',
            version: '1.0.0',
            description: 'Authentication service for CineStream',
        },
        servers: [
            {
                url: 'http://localhost:4001',
            },
        ],
        tags: [
            {
                name: 'Auth',
                description: 'Authentication endpoints'
            },
            {
                name: 'Settings',
                description: 'Site settings endpoints'
            },
            {
                name: 'Admin',
                description: 'Admin-only endpoints'
            }
        ],
        components: {
            schemas: {
                User: {
                    type: 'object',
                    properties: {
                        _id: { type: 'string' },
                        email: { type: 'string', format: 'email' },
                        passwordHash: { type: 'string' },
                        role: { type: 'string', enum: ['user', 'admin'] },
                        createdAt: { type: 'string', format: 'date-time' }
                    }
                },
                RefreshToken: {
                    type: 'object',
                    properties: {
                        _id: { type: 'string' },
                        token: { type: 'string' },
                        userId: { type: 'string' },
                        expiresAt: { type: 'string', format: 'date-time' }
                    }
                },
                AuthResponse: {
                    type: 'object',
                    properties: {
                        accessToken: { type: 'string' },
                        refreshToken: { type: 'string' }
                    }
                },
                VerifyResponse: {
                    type: 'object',
                    properties: {
                        user: {
                            $ref: '#/components/schemas/User'
                        }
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
    apis: ['./server.js'], // files containing annotations
};

const swaggerSpec = swaggerJSDoc(swaggerOptions);
app.use('/docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec));

// Admin Routes
app.get('/api/auth/admin/stats', verifyAdmin, async (req, res) => {
    console.log("Auth service: Admin stats request received");
    try {
        const totalUsers = await User.countDocuments();
        const roleBreakdown = await User.aggregate([
            { $group: { _id: '$role', count: { $sum: 1 } } }
        ]);

        // New registrations in last 30 days
        const thirtyDaysAgo = new Date();
        thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

        const registrationsTrend = await User.aggregate([
            { $match: { createdAt: { $gte: thirtyDaysAgo } } },
            {
                $group: {
                    _id: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt" } },
                    count: { $sum: 1 }
                }
            },
            { $sort: { _id: 1 } }
        ]);

        res.json({
            totalUsers,
            roleBreakdown,
            registrationsTrend
        });
    } catch (err) {
        console.error('Admin stats error:', err);
        res.status(500).json({ error: 'Internal server error' });
    }
});

app.get('/api/auth/admin/users', verifyAdmin, async (req, res) => {
    try {
        if (req.user.promotedAt) return res.status(403).json({ error: 'Only super admin can manage users' });

        const users = await User.find({}, '-passwordHash').sort({ createdAt: -1 });
        res.json(users);
    } catch (err) {
        console.error('Admin users error:', err);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// Promote user to admin
app.put('/api/auth/admin/users/:id/promote', verifyAdmin, async (req, res) => {
    try {
        if (req.user.promotedAt) return res.status(403).json({ error: 'Only super admin can manage users' });

        const { id } = req.params;
        const user = await User.findById(id);
        if (!user) return res.status(404).json({ error: 'User not found' });
        if (user.role === 'admin') return res.status(400).json({ error: 'User is already admin' });

        user.role = 'admin';
        user.promotedAt = new Date();
        await user.save();

        // Publish user promoted event
        publishEvent('user.promoted', {
            userId: user._id.toString(),
            email: user.email,
            username: user.username,
            name: user.name
        });

        res.json({ message: 'User promoted to admin' });
    } catch (err) {
        console.error('Promote user error:', err);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// Demote admin to user
app.put('/api/auth/admin/users/:id/demote', verifyAdmin, async (req, res) => {
    try {
        if (req.user.promotedAt) return res.status(403).json({ error: 'Only super admin can manage users' });

        const { id } = req.params;
        if (id === req.user.id) return res.status(400).json({ error: 'Cannot demote yourself' });

        const user = await User.findById(id);
        if (!user) return res.status(404).json({ error: 'User not found' });
        if (user.role !== 'admin') return res.status(400).json({ error: 'User is not admin' });
        if (!user.promotedAt) return res.status(400).json({ error: 'Cannot demote super admin' });

        user.role = 'user';
        user.promotedAt = undefined;
        await user.save();

        // Publish user demoted event
        publishEvent('user.demoted', {
            userId: user._id.toString(),
            email: user.email,
            username: user.username,
            name: user.name
        });

        res.json({ message: 'Admin demoted to user' });
    } catch (err) {
        console.error('Demote user error:', err);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// Delete user
app.delete('/api/auth/admin/users/:id', verifyAdmin, async (req, res) => {
    try {
        if (req.user.promotedAt) return res.status(403).json({ error: 'Only super admin can manage users' });

        const { id } = req.params;
        if (id === req.user.id) return res.status(400).json({ error: 'Cannot delete yourself' });

        const user = await User.findById(id);
        if (!user) return res.status(404).json({ error: 'User not found' });
        if (!user.promotedAt && user.role === 'admin') return res.status(400).json({ error: 'Cannot delete super admin' });

        await User.findByIdAndDelete(id);
        res.json({ message: 'User deleted' });
    } catch (err) {
        console.error('Delete user error:', err);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// Ban user
app.put('/api/auth/admin/users/:id/ban', verifyAdmin, async (req, res) => {
    try {
        if (req.user.promotedAt) return res.status(403).json({ error: 'Only super admin can manage users' });

        const { id } = req.params;
        const user = await User.findById(id);
        if (!user) return res.status(404).json({ error: 'User not found' });
        if (!user.promotedAt && user.role === 'admin') return res.status(400).json({ error: 'Cannot ban super admin' });
        if (user.banned) return res.status(400).json({ error: 'User is already banned' });

        user.banned = true;
        await user.save();

        // Publish user banned event
        publishEvent('user.banned', {
            userId: user._id.toString(),
            email: user.email,
            username: user.username,
            name: user.name
        });

        res.json({ message: 'User banned' });
    } catch (err) {
        console.error('Ban user error:', err);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// Unban user
app.put('/api/auth/admin/users/:id/unban', verifyAdmin, async (req, res) => {
    try {
        if (req.user.promotedAt) return res.status(403).json({ error: 'Only super admin can manage users' });

        const { id } = req.params;
        const user = await User.findById(id);
        if (!user) return res.status(404).json({ error: 'User not found' });
        if (!user.banned) return res.status(400).json({ error: 'User is not banned' });

        user.banned = false;
        await user.save();

        // Publish user unbanned event
        publishEvent('user.unbanned', {
            userId: user._id.toString(),
            email: user.email,
            username: user.username,
            name: user.name
        });

        res.json({ message: 'User unbanned' });
    } catch (err) {
        console.error('Unban user error:', err);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// Site Settings Routes

/**
 * @swagger
 * /settings:
 *   get:
 *     summary: Get public site settings
 *     tags: [Settings]
 *     responses:
 *       200:
 *         description: Site settings retrieved successfully
 *       500:
 *         description: Internal server error
 */
app.get('/api/settings', async (req, res) => {
    try {
        let settings = await SiteSettings.findOne();
        if (!settings) {
            // Create default settings if none exist
            settings = new SiteSettings();
            await settings.save();
        } else {
            // Ensure defaults are applied if missing
            let updated = false;
            if (!settings.featuredMode) {
                settings.featuredMode = 'auto';
                updated = true;
            }
            if (!settings.featuredContentType) {
                settings.featuredContentType = 'movies';
                updated = true;
            }
            if (updated) {
                await settings.save();
            }
        }
        res.json({
            siteTitle: settings.siteTitle,
            logoIcon: settings.logoIcon,
            footerContent: settings.footerContent,
            sampleVideoUrl: settings.sampleVideoUrl,
            featuredMode: settings.featuredMode,
            featuredContentType: settings.featuredContentType
        });
    } catch (err) {
        console.error('Get settings error:', err);
        res.status(500).json({ error: 'Internal server error' });
    }
});

/**
 * @swagger
 * /admin/settings:
 *   get:
 *     summary: Get site settings for admin
 *     tags: [Admin, Settings]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Site settings retrieved successfully
 *       403:
 *         description: Admin access required
 *       500:
 *         description: Internal server error
 */
app.get('/api/admin/settings', verifyAdmin, async (req, res) => {
    try {
        let settings = await SiteSettings.findOne();
        if (!settings) {
            settings = new SiteSettings();
            await settings.save();
        }
        res.json(settings);
    } catch (err) {
        console.error('Admin get settings error:', err);
        res.status(500).json({ error: 'Internal server error' });
    }
});

/**
 * @swagger
 * /admin/settings:
 *   put:
 *     summary: Update site settings
 *     tags: [Admin, Settings]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               siteTitle:
 *                 type: string
 *               logoIcon:
 *                 type: string
 *               footerContent:
 *                 type: string
 *               sampleVideoUrl:
 *                 type: string
 *     responses:
 *       200:
 *         description: Settings updated successfully
 *       403:
 *         description: Admin access required
 *       500:
 *         description: Internal server error
 */
app.put('/api/admin/settings', verifyAdmin, async (req, res) => {
    try {
        const updateData = { ...req.body };
        updateData.updatedAt = new Date();
        updateData.updatedBy = req.user.id;

        let settings = await SiteSettings.findOne();
        if (!settings) {
            settings = new SiteSettings(updateData);
        } else {
            Object.assign(settings, updateData);
        }
        await settings.save();

        res.json({ message: 'Settings updated successfully', settings });
    } catch (err) {
        console.error('Update settings error:', err);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// Internal endpoint for service-to-service communication (no auth required)
app.put('/internal/users/:id/profile', async (req, res) => {
    try {
        const { id } = req.params;
        const { username, name, avatar } = req.body;

        const updateData = {};
        if (username !== undefined) updateData.username = username;
        if (name !== undefined) updateData.name = name;
        if (avatar !== undefined) updateData.avatar = avatar;

        const updatedUser = await User.findByIdAndUpdate(id, updateData, { new: true });
        if (!updatedUser) return res.status(404).json({ error: 'User not found' });

        res.json({ message: 'Profile updated' });
    } catch (err) {
        res.status(500).json({ error: 'Internal server error' });
    }
});

// Get user data by ID (internal)
app.get('/internal/users/:id', async (req, res) => {
    try {
        const { id } = req.params;
        const user = await User.findById(id);
        if (!user) return res.status(404).json({ error: 'User not found' });

        res.json({
            id: user._id,
            email: user.email,
            username: user.username,
            name: user.name,
            avatar: user.avatar,
            role: user.role,
            banned: user.banned
        });
    } catch (err) {
        res.status(500).json({ error: 'Internal server error' });
    }
});

// Get all admin user IDs (internal)
app.get('/internal/admin-users', async (req, res) => {
    try {
        const admins = await User.find({ role: 'admin' }, '_id');
        const adminUserIds = admins.map(admin => admin._id.toString());
        res.json({ adminUserIds });
    } catch (err) {
        console.error('Error fetching admin users:', err);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// Health check
app.get('/health', (req, res) => {
    res.json({ status: 'Auth Service OK' });
});

// Connect to RabbitMQ on startup
connectRabbit();

app.listen(PORT, () => {
    startupLogger('Auth Service', PORT);
});
