const http = require("http");
const fs = require("fs/promises");
const path = require("path");
const { URL } = require("url");

const BASE_PORT = Number(process.env.PORT || 8080);
const ROOT = __dirname;
const AMADEUS_BASE = "https://test.api.amadeus.com";
const CLIENT_ID = process.env.AMADEUS_CLIENT_ID || "";
const CLIENT_SECRET = process.env.AMADEUS_CLIENT_SECRET || "";

const DESTINATIONS = [
  { city: "Barcelona", country: "Spain", continent: "EUROPE", iata: "BCN", lat: 41.3874, lon: 2.1686 },
  { city: "Lisbon", country: "Portugal", continent: "EUROPE", iata: "LIS", lat: 38.7223, lon: -9.1393 },
  { city: "Rome", country: "Italy", continent: "EUROPE", iata: "FCO", lat: 41.9028, lon: 12.4964 },
  { city: "Athens", country: "Greece", continent: "EUROPE", iata: "ATH", lat: 37.9838, lon: 23.7275 },
  { city: "Tokyo", country: "Japan", continent: "ASIA", iata: "HND", lat: 35.6762, lon: 139.6503 },
  { city: "Bangkok", country: "Thailand", continent: "ASIA", iata: "BKK", lat: 13.7563, lon: 100.5018 },
  { city: "Seoul", country: "South Korea", continent: "ASIA", iata: "ICN", lat: 37.5665, lon: 126.978 },
  { city: "Dubai", country: "United Arab Emirates", continent: "ASIA", iata: "DXB", lat: 25.2048, lon: 55.2708 },
  { city: "New York", country: "United States of America", continent: "NORTH_AMERICA", iata: "JFK", lat: 40.7128, lon: -74.006 },
  { city: "Toronto", country: "Canada", continent: "NORTH_AMERICA", iata: "YYZ", lat: 43.6532, lon: -79.3832 },
  { city: "Los Angeles", country: "United States of America", continent: "NORTH_AMERICA", iata: "LAX", lat: 34.0522, lon: -118.2437 },
  { city: "Mexico City", country: "Mexico", continent: "NORTH_AMERICA", iata: "MEX", lat: 19.4326, lon: -99.1332 },
  { city: "Sao Paulo", country: "Brazil", continent: "SOUTH_AMERICA", iata: "GRU", lat: -23.5505, lon: -46.6333 },
  { city: "Lima", country: "Peru", continent: "SOUTH_AMERICA", iata: "LIM", lat: -12.0464, lon: -77.0428 },
  { city: "Bogota", country: "Colombia", continent: "SOUTH_AMERICA", iata: "BOG", lat: 4.711, lon: -74.0721 },
  { city: "Buenos Aires", country: "Argentina", continent: "SOUTH_AMERICA", iata: "EZE", lat: -34.6037, lon: -58.3816 },
  { city: "Cape Town", country: "South Africa", continent: "AFRICA", iata: "CPT", lat: -33.9249, lon: 18.4241 },
  { city: "Marrakech", country: "Morocco", continent: "AFRICA", iata: "RAK", lat: 31.6295, lon: -7.9811 },
  { city: "Nairobi", country: "Kenya", continent: "AFRICA", iata: "NBO", lat: -1.2921, lon: 36.8219 },
  { city: "Cairo", country: "Egypt", continent: "AFRICA", iata: "CAI", lat: 30.0444, lon: 31.2357 },
  { city: "Sydney", country: "Australia", continent: "OCEANIA", iata: "SYD", lat: -33.8688, lon: 151.2093 },
  { city: "Melbourne", country: "Australia", continent: "OCEANIA", iata: "MEL", lat: -37.8136, lon: 144.9631 },
  { city: "Auckland", country: "New Zealand", continent: "OCEANIA", iata: "AKL", lat: -36.8509, lon: 174.7645 },
  { city: "Brisbane", country: "Australia", continent: "OCEANIA", iata: "BNE", lat: -27.4698, lon: 153.0251 }
];

const ORIGIN_AIRPORTS = [
  { iata: "CGN", lat: 50.8659, lon: 7.1427 },
  { iata: "FRA", lat: 50.0379, lon: 8.5622 },
  { iata: "AMS", lat: 52.3105, lon: 4.7683 },
  { iata: "CDG", lat: 49.0097, lon: 2.5479 },
  { iata: "LHR", lat: 51.47, lon: -0.4543 },
  { iata: "MAD", lat: 40.4983, lon: -3.5676 },
  { iata: "BCN", lat: 41.2974, lon: 2.0833 },
  { iata: "FCO", lat: 41.8003, lon: 12.2389 },
  { iata: "ATH", lat: 37.9364, lon: 23.9445 },
  { iata: "IST", lat: 41.2753, lon: 28.7519 },
  { iata: "DXB", lat: 25.2532, lon: 55.3657 },
  { iata: "SIN", lat: 1.3644, lon: 103.9915 },
  { iata: "HND", lat: 35.5494, lon: 139.7798 },
  { iata: "JFK", lat: 40.6413, lon: -73.7781 },
  { iata: "LAX", lat: 33.9416, lon: -118.4085 },
  { iata: "YYZ", lat: 43.6777, lon: -79.6248 },
  { iata: "GRU", lat: -23.4356, lon: -46.4731 },
  { iata: "CPT", lat: -33.9696, lon: 18.5972 },
  { iata: "SYD", lat: -33.9399, lon: 151.1753 }
];

const FILE_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".svg": "image/svg+xml"
};

let tokenCache = { value: "", expiresAt: 0 };
const offersCache = new Map();

function sendJson(res, statusCode, payload) {
  res.writeHead(statusCode, { "Content-Type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(payload));
}

function toRad(deg) {
  return (deg * Math.PI) / 180;
}

function kmDistance(a, b) {
  const R = 6371;
  const dLat = toRad(b.lat - a.lat);
  const dLon = toRad(b.lon - a.lon);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

function getOriginAirport(lat, lon) {
  const source = { lat, lon };
  return ORIGIN_AIRPORTS.reduce((best, airport) => {
    const dist = kmDistance(source, airport);
    if (!best || dist < best.dist) {
      return { iata: airport.iata, dist };
    }
    return best;
  }, null)?.iata || "CGN";
}

function getDestinationPool(continent) {
  if (!continent || continent === "ALL") {
    return DESTINATIONS;
  }
  return DESTINATIONS.filter((item) => item.continent === continent);
}

function getSampleDates(days) {
  const limit = Math.max(3, Math.min(8, Number(days) || 30));
  const today = new Date();
  const result = [];
  for (let i = 1; i <= limit; i += 1) {
    const date = new Date(today);
    date.setDate(today.getDate() + i * 2);
    result.push(date.toISOString().slice(0, 10));
  }
  return result;
}

async function getAccessToken() {
  const now = Date.now();
  if (tokenCache.value && now < tokenCache.expiresAt) {
    return tokenCache.value;
  }

  const body = new URLSearchParams({
    grant_type: "client_credentials",
    client_id: CLIENT_ID,
    client_secret: CLIENT_SECRET
  });

  const response = await fetch(`${AMADEUS_BASE}/v1/security/oauth2/token`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body
  });

  if (!response.ok) {
    throw new Error("Failed to authorize Amadeus.");
  }
  const data = await response.json();
  const expiresIn = Number(data.expires_in || 1200);
  tokenCache = {
    value: data.access_token,
    expiresAt: now + Math.max(60, expiresIn - 30) * 1000
  };
  return tokenCache.value;
}

async function fetchBestOffer(token, originAirport, destination, departureDate) {
  const params = new URLSearchParams({
    originLocationCode: originAirport,
    destinationLocationCode: destination.iata,
    departureDate,
    adults: "1",
    max: "3",
    currencyCode: "EUR"
  });
  const response = await fetch(`${AMADEUS_BASE}/v2/shopping/flight-offers?${params.toString()}`, {
    headers: { Authorization: `Bearer ${token}` }
  });
  if (!response.ok) {
    return null;
  }
  const payload = await response.json();
  if (!Array.isArray(payload.data) || payload.data.length === 0) {
    return null;
  }

  let best = null;
  payload.data.forEach((offer) => {
    const price = Number(offer?.price?.grandTotal || 0);
    const departureAt =
      offer?.itineraries?.[0]?.segments?.[0]?.departure?.at || `${departureDate}T08:00:00`;
    if (!price) {
      return;
    }
    if (!best || price < best.price) {
      const dt = new Date(departureAt);
      best = {
        date: departureDate,
        price,
        city: destination.city,
        airport: destination.iata,
        country: destination.country,
        continent: destination.continent,
        lat: destination.lat,
        lon: destination.lon,
        departureHour: Number.isNaN(dt.getHours()) ? 8 : dt.getHours(),
        departureMinute: Number.isNaN(dt.getMinutes()) ? 0 : dt.getMinutes()
      };
    }
  });
  return best;
}

async function runWithConcurrency(items, limit, worker) {
  const results = [];
  let index = 0;

  async function consume() {
    while (index < items.length) {
      const current = index;
      index += 1;
      try {
        const value = await worker(items[current], current);
        if (value) {
          results.push(value);
        }
      } catch (_error) {
        // Skip failed request and continue.
      }
    }
  }

  const workers = Array.from({ length: Math.max(1, limit) }, () => consume());
  await Promise.all(workers);
  return results;
}

function enrichTrends(offers) {
  const byAirport = new Map();
  offers
    .sort((a, b) => {
      if (a.airport === b.airport) {
        return a.date.localeCompare(b.date);
      }
      return a.airport.localeCompare(b.airport);
    })
    .forEach((offer) => {
      const previous = byAirport.get(offer.airport);
      offer.trend = previous == null ? 0 : offer.price - previous;
      byAirport.set(offer.airport, offer.price);
    });
  return offers;
}

async function getLiveOffers({ lat, lon, continent, days }) {
  const originAirport = getOriginAirport(lat, lon);
  const destinations = getDestinationPool(continent);
  const dates = getSampleDates(days);
  const cacheKey = `${originAirport}|${continent}|${days}|${new Date().toISOString().slice(0, 10)}`;
  const cached = offersCache.get(cacheKey);
  if (cached && Date.now() - cached.createdAt < 5 * 60 * 1000) {
    return cached.offers;
  }

  const token = await getAccessToken();
  const tasks = [];
  destinations.forEach((destination) => {
    dates.forEach((departureDate) => {
      tasks.push({ destination, departureDate });
    });
  });

  const offers = await runWithConcurrency(tasks, 6, async ({ destination, departureDate }) =>
    fetchBestOffer(token, originAirport, destination, departureDate)
  );

  const withTrends = enrichTrends(offers);
  offersCache.set(cacheKey, { offers: withTrends, createdAt: Date.now() });
  return withTrends;
}

async function handleFlightApi(reqUrl, res) {
  const lat = Number(reqUrl.searchParams.get("lat"));
  const lon = Number(reqUrl.searchParams.get("lon"));
  const continent = reqUrl.searchParams.get("continent") || "ALL";
  const days = Number(reqUrl.searchParams.get("days") || "30");

  if (Number.isNaN(lat) || Number.isNaN(lon)) {
    sendJson(res, 400, { error: "Invalid lat/lon." });
    return;
  }

  if (!CLIENT_ID || !CLIENT_SECRET) {
    sendJson(res, 503, {
      error: "Amadeus credentials missing.",
      hint: "Set AMADEUS_CLIENT_ID and AMADEUS_CLIENT_SECRET."
    });
    return;
  }

  try {
    const offers = await getLiveOffers({ lat, lon, continent, days });
    sendJson(res, 200, { offers });
  } catch (error) {
    sendJson(res, 502, { error: error.message || "Flight provider failed." });
  }
}

async function serveStatic(reqUrl, res) {
  const pathname = reqUrl.pathname === "/" ? "/index.html" : reqUrl.pathname;
  const safePath = path.normalize(path.join(ROOT, pathname));
  if (!safePath.startsWith(ROOT)) {
    sendJson(res, 403, { error: "Forbidden" });
    return;
  }

  try {
    const stat = await fs.stat(safePath);
    const filePath = stat.isDirectory() ? path.join(safePath, "index.html") : safePath;
    const ext = path.extname(filePath).toLowerCase();
    const contentType = FILE_TYPES[ext] || "application/octet-stream";
    const content = await fs.readFile(filePath);
    res.writeHead(200, { "Content-Type": contentType });
    res.end(content);
  } catch (_error) {
    sendJson(res, 404, { error: "Not found" });
  }
}

const server = http.createServer(async (req, res) => {
  const reqUrl = new URL(req.url, `http://${req.headers.host}`);
  if (reqUrl.pathname === "/api/flights/offers") {
    await handleFlightApi(reqUrl, res);
    return;
  }
  await serveStatic(reqUrl, res);
});

function listenWithFallback(port) {
  const onError = (error) => {
    server.off("listening", onListening);
    if (error.code === "EADDRINUSE" && port < BASE_PORT + 20) {
      listenWithFallback(port + 1);
      return;
    }
    throw error;
  };
  const onListening = () => {
    server.off("error", onError);
    console.log(`Server running at http://localhost:${port}`);
  };
  server.once("error", onError);
  server.once("listening", onListening);
  server.listen(port);
}

listenWithFallback(BASE_PORT);
