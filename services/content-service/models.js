const mongoose = require('mongoose');

// MongoDB schema and model
const contentSchema = new mongoose.Schema({
    tmdbId: { type: Number, required: true },
    mediaType: { type: String, required: true, enum: ['movie', 'tv', 'person'] },
    data: { type: Object, required: true },
    enriched: { type: Object, default: {} },
    createdAt: { type: Date, default: Date.now },
    updatedAt: { type: Date, default: Date.now }
});

contentSchema.index({ tmdbId: 1, mediaType: 1 }, { unique: true });

const Content = mongoose.model('Content', contentSchema);

// Featured Content Schema
const featuredContentSchema = new mongoose.Schema({
    contentId: { type: Number, required: true },
    mediaType: { type: String, required: true, enum: ['movie', 'tv'] },
    addedBy: { type: String, required: true }, // admin user ID
    addedAt: { type: Date, default: Date.now }
});

// Ensure unique content per type
featuredContentSchema.index({ contentId: 1, mediaType: 1 }, { unique: true });

const FeaturedContent = mongoose.model('FeaturedContent', featuredContentSchema);

module.exports = { Content, FeaturedContent };
