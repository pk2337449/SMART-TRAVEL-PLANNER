const express = require('express');
const router = express.Router();
const jwt = require('jsonwebtoken');
const { planTrip, getWeather, getMyTrips } = require('../controllers/plannerController');

// JWT Auth Middleware
function authMiddleware(req, res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer '))
    return res.status(401).json({ message: 'No token provided.' });

  const token = authHeader.split(' ')[1];
  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.userId = decoded.userId;
    req.userName = decoded.name;
    next();
  } catch {
    res.status(401).json({ message: 'Invalid or expired token.' });
  }
}

router.post('/plan-trip', authMiddleware, planTrip);
router.get('/my-trips', authMiddleware, getMyTrips);
router.get('/weather/:city', authMiddleware, getWeather);

module.exports = router;
