// shared/middleware/verifyAdmin.js
const verifyToken = require('./verifyToken');

/**
 * Middleware to verify if the user has an admin role.
 * Relies on verifyToken to populate req.user first.
 */
const verifyAdmin = (req, res, next) => {
    verifyToken(req, res, () => {
        if (req.user?.role !== 'admin') {
            return res.status(403).json({ error: 'Access denied: Admin only' });
        }
        next();
    });
};

module.exports = verifyAdmin;
