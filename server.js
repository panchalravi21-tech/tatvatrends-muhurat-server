require('dotenv').config();
const express = require('express');
const cors = require('cors');
const path = require('path');
const { ApiClient } = require('@prokerala/api-client');

const app = express();
const port = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());
app.use(express.static(__dirname)); // Serve static files from current directory

// Initialize Prokerala Client
const client = new ApiClient(
  process.env.PROKERALA_CLIENT_ID,
  process.env.PROKERALA_CLIENT_SECRET
);

function formatTime(isoString) {
  if (!isoString) return '';
  return new Date(isoString).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true, timeZone: 'Asia/Kolkata' });
}

function convertTimingListToMap(timingArray) {
  const map = {};
  if (!timingArray || !Array.isArray(timingArray)) return map;
  timingArray.forEach(item => {
    if (item.name && item.period && item.period.length > 0) {
      const start = formatTime(item.period[0].start);
      const end = formatTime(item.period[0].end);
      map[item.name] = `${start} - ${end}`;
    }
  });
  return map;
}

app.get('/muhurat', async (req, res) => {
  // Now accepting lat and lng instead of just a city string
  const { date, lat, lng } = req.query;

  if (!date || !lat || !lng) {
    return res.status(400).json({ error: 'Date, latitude (lat), and longitude (lng) are required parameters' });
  }

  const coordinates = `${lat},${lng}`;
  console.log(`Fetching live Panchang data for Date: ${date}, Coordinates: ${coordinates}`);

  try {
    // Construct standard ISO time for checking Panchang (12:00 PM local is generally safe to get daily data)
    const datetimeStr = new Date(`${date}T12:00:00+05:30`).toISOString();

    // Call the Prokerala Advanced Panchang AND Choghadiya API endpoints concurrently
    const [panchangResponse, choghadiyaResponse] = await Promise.all([
      client.get('v2/astrology/panchang/advanced', {
        'ayanamsa': 1,
        'coordinates': coordinates,
        'datetime': datetimeStr
      }),
      client.get('v2/astrology/choghadiya', {
        'ayanamsa': 1,
        'coordinates': coordinates,
        'datetime': datetimeStr
      })
    ]);

    const apiData = panchangResponse.data;
    const choghadiyaData = choghadiyaResponse.data;

    // Auspicious
    const auspiciousMap = convertTimingListToMap(apiData.auspicious_period);

    // Inauspicious (Avoid)
    const avoidMap = convertTimingListToMap(apiData.inauspicious_period);

    // Map basic Panchang elements
    const panchangSnapshot = {
      "Tithi": apiData.tithi ? apiData.tithi[0]?.name : "N/A",
      "Nakshatra": apiData.nakshatra ? apiData.nakshatra[0]?.name : "N/A",
      "Yoga": apiData.yoga ? apiData.yoga[0]?.name : "N/A",
      "Karana": apiData.karana ? apiData.karana[0]?.name : "N/A",
      "Sunrise": formatTime(apiData.sunrise),
      "Sunset": formatTime(apiData.sunset)
    };

    // Map Choghadiya details
    const dayChoghadiya = [];
    const nightChoghadiya = [];

    if (choghadiyaData && choghadiyaData.muhurat) {
      choghadiyaData.muhurat.forEach(period => {
        const formattedPeriod = {
          name: period.name,
          type: period.type,
          start: period.start,
          end: period.end,
          vela: period.vela,
          formattedTime: formatTime(period.start) + ' - ' + formatTime(period.end)
        };
        if (period.is_day) {
          dayChoghadiya.push(formattedPeriod);
        } else {
          nightChoghadiya.push(formattedPeriod);
        }
      });
    }

    const finalData = {
      auspicious: auspiciousMap,
      avoid: avoidMap,
      panchang: panchangSnapshot,
      choghadiya: {
        day: dayChoghadiya,
        night: nightChoghadiya
      }
    };

    res.setHeader('Content-Type', 'application/json');
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.json(finalData);

  } catch (error) {
    console.error('Error fetching data from Prokerala:', error.response?.data || error.message);
    res.status(500).json({ error: 'Failed to fetch astrology data', details: error.response?.data || error.message });
  }
});

app.get('/demo', (req, res) => {
  res.sendFile(path.join(__dirname, 'demo.html'));
});

app.get('/', (req, res) => {
  res.send('Muhurat Proxy Server is running and connected to Prokerala API!');
});

app.listen(port, () => {
  console.log(`Server is listening on port ${port}`);
});
