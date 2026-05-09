const mongoose = require('mongoose');

const tripSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  destination: {
    type: String,
    required: true,
    trim: true
  },
  days: {
    type: Number,
    required: true,
    min: 1,
    max: 30
  },
  budget: {
    type: Number,
    required: true,
    min: 0
  },
  itinerary: [{
    day: Number,
    title: String,
    activities: [String],
    tips: String
  }],
  costBreakdown: {
    hotel: Number,
    food: Number,
    travel: Number,
    activities: Number,
    total: Number
  },
  weather: {
    temperature: Number,
    condition: String,
    humidity: Number,
    windSpeed: Number,
    icon: String
  },
  recommendations: [String]
}, { timestamps: true });

module.exports = mongoose.model('Trip', tripSchema);
