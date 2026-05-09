const axios = require('axios');
const Trip = require('../models/Trip');

// ─── Itinerary Templates ────────────────────────────────────────────────────
const ITINERARY_TEMPLATES = {
  default: [
    { title: 'Arrival & Orientation', activities: ['Check in to hotel', 'Explore the city centre', 'Try local street food', 'Visit a local market'], tips: 'Keep your documents safe and exchange some currency on arrival.' },
    { title: 'Cultural Exploration', activities: ['Visit main historical monument', 'Explore a local museum', 'Attend a cultural show or tour', 'Dine at a traditional restaurant'], tips: 'Book museum tickets online to skip queues.' },
    { title: 'Nature & Adventure', activities: ['Morning nature walk or park visit', 'Adventure activity (hiking/boating)', 'Picnic lunch outdoors', 'Sunset viewpoint visit'], tips: 'Wear comfortable shoes and carry water.' },
    { title: 'Local Immersion', activities: ['Cooking class or food tour', 'Visit a local neighbourhood', 'Shop for souvenirs', 'Evening rooftop dinner'], tips: 'Bargain respectfully at local markets.' },
    { title: 'Day Trip', activities: ['Excursion to nearby town or attraction', 'Scenic drive or train ride', 'Explore ruins or natural wonder', 'Return by evening'], tips: 'Start early to beat crowds.' },
    { title: 'Leisure & Wellness', activities: ['Morning yoga or spa session', 'Café hopping & people watching', 'Art gallery visit', 'Sunset boat cruise'], tips: 'Pace yourself — rest is part of travel.' },
    { title: 'Final Day', activities: ['Revisit favourite spots', 'Last-minute shopping', 'Farewell dinner at top-rated restaurant', 'Head to airport/station'], tips: 'Check out on time and confirm your transport.' }
  ]
};

function buildItinerary(days, budget, weatherCondition = '') {
  const templates = ITINERARY_TEMPLATES.default;
  const isRainy = /rain|drizzle|thunder|storm/i.test(weatherCondition);
  const isCold = /snow|blizzard|sleet/i.test(weatherCondition);

  const itinerary = [];
  for (let i = 0; i < days; i++) {
    const tpl = templates[i % templates.length];
    let activities = [...tpl.activities];
    let tips = tpl.tips;

    if (isRainy) {
      activities = activities.map(a =>
        a.replace(/hik|outdoor|park|walk|picnic|boat|cruise|nature/i, match => match)
      );
      activities.push('☔ Rainy day tip: visit an indoor mall, museum or café');
      tips += ' Carry an umbrella — rain expected.';
    }
    if (isCold) {
      activities.push('🧤 Cold weather tip: dress in layers and visit hot springs or heated venues');
    }

    itinerary.push({ day: i + 1, title: tpl.title, activities, tips });
  }
  return itinerary;
}

function estimateCosts(days, budget) {
  // Proportional split of budget
  const hotel   = Math.round(budget * 0.40);
  const food    = Math.round(budget * 0.25);
  const travel  = Math.round(budget * 0.20);
  const activities = Math.round(budget * 0.15);
  const total   = hotel + food + travel + activities;

  return { hotel, food, travel, activities, total };
}

function buildRecommendations(weather, budget, days) {
  const recs = [];
  const { condition = '', temperature } = weather || {};

  if (/rain|drizzle|thunder/i.test(condition)) {
    recs.push('🌧️ Rain expected — pack a waterproof jacket and plan indoor activities.');
    recs.push('🏛️ Great time to explore museums, art galleries, and indoor markets.');
  } else if (/clear|sunny/i.test(condition)) {
    recs.push('☀️ Sunny weather! Perfect for outdoor sightseeing and parks.');
    recs.push('🕶️ Carry sunscreen and a hat — UV levels may be high.');
  } else if (/cloud/i.test(condition)) {
    recs.push('⛅ Mild cloudy weather — comfortable for walking tours.');
  } else if (/snow/i.test(condition)) {
    recs.push('❄️ Snow ahead — wear thermal layers and waterproof boots.');
    recs.push('🎿 Consider snow activities like skiing or ice skating!');
  }

  if (temperature < 10) recs.push('🧥 Cold destination — pack heavy winter clothing.');
  if (temperature > 35) recs.push('💧 Very hot — stay hydrated and avoid midday sun.');

  const perDay = budget / days;
  if (perDay < 50)  recs.push('💰 Tight budget — opt for hostels, street food, and free attractions.');
  else if (perDay < 150) recs.push('💵 Mid-range budget — comfortable hotels and local restaurants suit you well.');
  else recs.push('💎 Generous budget — consider luxury stays and premium experiences.');

  return recs;
}

// ─── Plan Trip Controller ──────────────────────────────────────────────────
exports.planTrip = async (req, res) => {
  try {
    const { destination, days, budget } = req.body;
    const userId = req.userId;

    if (!destination || !days || !budget)
      return res.status(400).json({ message: 'Destination, days, and budget are required.' });

    // Fetch weather
    let weatherData = { temperature: 25, condition: 'Clear', humidity: 60, windSpeed: 10, icon: '01d' };
    try {
      const wRes = await axios.get(
        `https://api.openweathermap.org/data/2.5/weather?q=${encodeURIComponent(destination)}&appid=${process.env.OPENWEATHER_API_KEY}&units=metric`
      );
      weatherData = {
        temperature: Math.round(wRes.data.main.temp),
        condition: wRes.data.weather[0].main,
        description: wRes.data.weather[0].description,
        humidity: wRes.data.main.humidity,
        windSpeed: wRes.data.wind.speed,
        icon: wRes.data.weather[0].icon
      };
    } catch (wErr) {
      console.warn('⚠️ Weather API failed, using defaults:', wErr.message);
    }

    const itinerary = buildItinerary(Number(days), Number(budget), weatherData.condition);
    const costBreakdown = estimateCosts(Number(days), Number(budget));
    const recommendations = buildRecommendations(weatherData, Number(budget), Number(days));

    const trip = await Trip.create({
      userId,
      destination,
      days: Number(days),
      budget: Number(budget),
      itinerary,
      costBreakdown,
      weather: weatherData,
      recommendations
    });

    res.status(201).json({ message: 'Trip planned!', trip });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error while planning trip.' });
  }
};

// ─── Get Weather Controller ────────────────────────────────────────────────
exports.getWeather = async (req, res) => {
  try {
    const { city } = req.params;
    const wRes = await axios.get(
      `https://api.openweathermap.org/data/2.5/weather?q=${encodeURIComponent(city)}&appid=${process.env.OPENWEATHER_API_KEY}&units=metric`
    );
    const d = wRes.data;
    res.json({
      city: d.name,
      country: d.sys.country,
      temperature: Math.round(d.main.temp),
      feelsLike: Math.round(d.main.feels_like),
      condition: d.weather[0].main,
      description: d.weather[0].description,
      humidity: d.main.humidity,
      windSpeed: d.wind.speed,
      icon: d.weather[0].icon
    });
  } catch (err) {
    res.status(500).json({ message: 'Could not fetch weather data. Check city name or API key.' });
  }
};

// ─── Get User Trips Controller ─────────────────────────────────────────────
exports.getMyTrips = async (req, res) => {
  try {
    const trips = await Trip.find({ userId: req.userId }).sort({ createdAt: -1 });
    res.json(trips);
  } catch (err) {
    res.status(500).json({ message: 'Could not retrieve trips.' });
  }
};
