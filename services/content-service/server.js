const express = require('express');
const dotenv = require('dotenv');
const helmet = require('helmet');
const mongoose = require('mongoose');
const { requestLogger, startupLogger } = require('../../shared/logging');

// Import extracted modules
const { swaggerSpec } = require('./swagger');
const swaggerUi = require('swagger-ui-express');

// Import route modules
const trendingRoutes = require('./routes/trending');
const popularRoutes = require('./routes/popular');
const contentRoutes = require('./routes/content');
const seriesRoutes = require('./routes/series');
const searchRoutes = require('./routes/search');
const featuredRoutes = require('./routes/featured');
const adminRoutes = require('./routes/admin');

dotenv.config();

// MongoDB connection
mongoose.connect(process.env.MONGO_URI, {
    useNewUrlParser: true,
    useUnifiedTopology: true
}).then(() => console.log('MongoDB connected')).catch(err => console.error('MongoDB connection error:', err));

const app = express();
const PORT = process.env.PORT || 4003;

// Middleware
app.use(helmet());
app.use(express.json());
app.use(requestLogger);

// Swagger setup
app.use('/docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec));

// Use route modules
app.use(trendingRoutes);
app.use(popularRoutes);
app.use(contentRoutes);
app.use(seriesRoutes);
app.use(searchRoutes);
app.use(featuredRoutes);
app.use(adminRoutes);

// Health endpoint
app.get('/health', (req, res) => {
    res.json({ status: 'Content Service OK' });
});

app.listen(PORT, () => {
    startupLogger('Content Service', PORT);
});
