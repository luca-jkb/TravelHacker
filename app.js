const COUNTRY_MAJOR_CITIES = {
  Portugal: [
    { name: "Lissabon", lat: 38.7223, lon: -9.1393 },
    { name: "Porto", lat: 41.1579, lon: -8.6291 },
    { name: "Faro", lat: 37.0194, lon: -7.9304 }
  ],
  Spain: [
    { name: "Barcelona", lat: 41.3874, lon: 2.1686 },
    { name: "Madrid", lat: 40.4168, lon: -3.7038 },
    { name: "Valencia", lat: 39.4699, lon: -0.3763 },
    { name: "Sevilla", lat: 37.3891, lon: -5.9845 }
  ],
  Germany: [
    { name: "Berlin", lat: 52.52, lon: 13.405 },
    { name: "Muenchen", lat: 48.1351, lon: 11.582 },
    { name: "Hamburg", lat: 53.5511, lon: 9.9937 },
    { name: "Koeln", lat: 50.9375, lon: 6.9603 }
  ],
  France: [
    { name: "Paris", lat: 48.8566, lon: 2.3522 },
    { name: "Nizza", lat: 43.7102, lon: 7.262 },
    { name: "Lyon", lat: 45.764, lon: 4.8357 },
    { name: "Marseille", lat: 43.2965, lon: 5.3698 }
  ],
  Italy: [
    { name: "Rom", lat: 41.9028, lon: 12.4964 },
    { name: "Mailand", lat: 45.4642, lon: 9.19 },
    { name: "Florenz", lat: 43.7696, lon: 11.2558 },
    { name: "Neapel", lat: 40.8518, lon: 14.2681 }
  ],
  "United Kingdom": [
    { name: "London", lat: 51.5072, lon: -0.1276 },
    { name: "Edinburgh", lat: 55.9533, lon: -3.1883 },
    { name: "Manchester", lat: 53.4808, lon: -2.2426 }
  ],
  "Czech Republic": [
    { name: "Prag", lat: 50.0755, lon: 14.4378 },
    { name: "Brno", lat: 49.1951, lon: 16.6068 },
    { name: "Ostrava", lat: 49.8209, lon: 18.2625 }
  ],
  Japan: [
    { name: "Tokyo", lat: 35.6762, lon: 139.6503 },
    { name: "Kyoto", lat: 35.0116, lon: 135.7681 },
    { name: "Osaka", lat: 34.6937, lon: 135.5023 }
  ],
  "United States of America": [
    { name: "New York", lat: 40.7128, lon: -74.006 },
    { name: "Los Angeles", lat: 34.0522, lon: -118.2437 },
    { name: "Miami", lat: 25.7617, lon: -80.1918 }
  ]
};

const COUNTRY_ALIASES = {
  Czechia: "Czech Republic",
  "United States": "United States of America",
  UK: "United Kingdom"
};

const COUNTRY_ID_TO_NAME = {
  "40": "Austria",
  "203": "Czech Republic",
  "250": "France",
  "276": "Germany",
  "380": "Italy",
  "392": "Japan",
  "528": "Netherlands",
  "616": "Poland",
  "620": "Portugal",
  "724": "Spain",
  "756": "Switzerland",
  "792": "Turkey",
  "826": "United Kingdom",
  "840": "United States of America"
};

const flightProvider =
  window.FlightProvider?.create({ mode: "live" }) || {
    async getOffers() {
      return [];
    }
  };

const ui = {
  geoStatus: document.getElementById("geoStatus"),
  locateBtn: document.getElementById("locateBtn"),
  citySelect: document.getElementById("citySelect"),
  cityInput: document.getElementById("cityInput"),
  citySearchBtn: document.getElementById("citySearchBtn"),
  continentSelect: document.getElementById("continentSelect"),
  dealBoard: document.getElementById("dealBoard"),
  flightTableTitle: document.getElementById("flightTableTitle"),
  flightTableBody: document.getElementById("flightTableBody"),
  selectedCountry: document.getElementById("selectedCountry"),
  simulateBtn: document.getElementById("simulateBtn"),
  resetBtn: document.getElementById("resetBtn"),
  feedback: document.getElementById("feedback"),
  startLabel: document.getElementById("startLabel"),
  destLabel: document.getElementById("destLabel"),
  distanceLabel: document.getElementById("distanceLabel"),
  departureLabel: document.getElementById("departureLabel"),
  statusLabel: document.getElementById("statusLabel"),
  hostelList: document.getElementById("hostelList"),
  worldSvg: document.getElementById("worldSvg")
};

let source = null;
let destination = null;
let selectedCountryName = "";
let selectedCountryCode = "";
let projection = null;
let pathGenerator = null;
let mapReady = false;
let countriesGeo = null;
let graticuleGeo = d3.geoGraticule10();
let currentRotation = [-8, -18, 0];
let zoomFactor = 1;
let svgRoot = null;
let oceanPath = null;
let graticulePath = null;
let countryPaths = null;
let overlayGroup = null;
const countryMetaByNumericId = new Map();
const cityCache = new Map();
const fallbackCitiesByCountry = new Map();
let countryMetadataPromise = null;
let globalCitiesByCountryCode = {};
let selectedContinent = "ALL";
let selectedDeparture = null;
let currentFlightOffers = [];
let selectedBoardAirport = "";

function setFeedback(message, isError = false) {
  ui.feedback.textContent = message;
  ui.feedback.classList.toggle("error", isError);
}

function kmDistance(a, b) {
  const toRad = (deg) => (deg * Math.PI) / 180;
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

function getPricingOrigin() {
  if (source) {
    return source;
  }
  return { lat: 50.9375, lon: 6.9603 };
}

function formatDateShort(date) {
  return date.toLocaleDateString("de-DE", { day: "2-digit", month: "2-digit" });
}

function formatDeparture(date, hour, minute) {
  const hh = String(hour).padStart(2, "0");
  const mm = String(minute).padStart(2, "0");
  return `${formatDateShort(date)} ${hh}:${mm}`;
}

function coolnessScore(hostel, weather) {
  const ratingWeight = hostel.rating * 5.6;
  const socialWeight = hostel.social * 3.5;
  const locationWeight = Math.max(0, 16 - hostel.centerKm * 5.5);
  const valueWeight = Math.max(0, 20 - hostel.pricePerNight * 0.45);
  const weatherBoost = Math.max(0, 16 - weather.rainChance * 0.28);
  return Math.round(ratingWeight + socialWeight + locationWeight + valueWeight + weatherBoost);
}

function getMapSize() {
  const rect = ui.worldSvg.getBoundingClientRect();
  return {
    width: Math.max(240, Math.floor(rect.width)),
    height: Math.max(180, Math.floor(rect.height))
  };
}

function getCitiesForCountry(countryName) {
  const localCities = COUNTRY_MAJOR_CITIES[countryName] || [];
  const fallbackCity = fallbackCitiesByCountry.get(countryName);
  const merged = [];
  const seen = new Set();

  localCities.forEach((city) => {
    const key = city.name.toLowerCase();
    if (seen.has(key)) {
      return;
    }
    merged.push(city);
    seen.add(key);
  });

  if (fallbackCity && !seen.has(fallbackCity.name.toLowerCase())) {
    merged.push(fallbackCity);
    seen.add(fallbackCity.name.toLowerCase());
  }

  const alias = COUNTRY_ALIASES[countryName];
  if (alias) {
    const aliasCities = COUNTRY_MAJOR_CITIES[alias] || [];
    const aliasFallbackCity = fallbackCitiesByCountry.get(alias);
    aliasCities.forEach((city) => {
      const key = city.name.toLowerCase();
      if (seen.has(key)) {
        return;
      }
      merged.push(city);
      seen.add(key);
    });
    if (aliasFallbackCity && !seen.has(aliasFallbackCity.name.toLowerCase())) {
      merged.push(aliasFallbackCity);
      seen.add(aliasFallbackCity.name.toLowerCase());
    }
  }
  return merged;
}

function numericCountryKey(value) {
  const parsed = Number.parseInt(String(value), 10);
  return Number.isNaN(parsed) ? String(value) : String(parsed);
}

function getCountryMetaByName(countryName) {
  for (const meta of countryMetaByNumericId.values()) {
    if (meta.name === countryName) {
      return meta;
    }
  }
  return null;
}

function mergeCities(lists) {
  const result = [];
  const seen = new Set();
  lists.flat().forEach((city) => {
    if (!city || !city.name || city.lat == null || city.lon == null) {
      return;
    }
    const key = city.name.toLowerCase();
    if (seen.has(key)) {
      return;
    }
    result.push({
      name: city.name,
      lat: Number(city.lat),
      lon: Number(city.lon),
      population: Number(city.population || 0)
    });
    seen.add(key);
  });
  return result;
}

function getCountryMetaByFeature(feature) {
  const id = numericCountryKey(feature.id);
  return countryMetaByNumericId.get(id) || null;
}

async function loadCountryMetadata() {
  try {
    const response = await fetch("https://restcountries.com/v3.1/all?fields=name,ccn3,cca2,capital,capitalInfo");
    if (!response.ok) {
      return;
    }
    const countries = await response.json();
    countries.forEach((item) => {
      if (!item.ccn3 || !item.name?.common) {
        return;
      }
      const capitalName = Array.isArray(item.capital) ? item.capital[0] : "";
      const capitalLat = Array.isArray(item.capitalInfo?.latlng) ? Number(item.capitalInfo.latlng[0]) : null;
      const capitalLon = Array.isArray(item.capitalInfo?.latlng) ? Number(item.capitalInfo.latlng[1]) : null;
      if (capitalName && capitalLat != null && capitalLon != null) {
        fallbackCitiesByCountry.set(item.name.common, {
          name: capitalName,
          lat: capitalLat,
          lon: capitalLon
        });
      }
      countryMetaByNumericId.set(numericCountryKey(item.ccn3), {
        name: item.name.common,
        countryCode: item.cca2 || "",
        capitalName,
        capitalLat,
        capitalLon
      });
    });

    if (countriesGeo) {
      countriesGeo.features.forEach((feature) => {
        const id = numericCountryKey(feature.id);
        const meta = countryMetaByNumericId.get(id);
        if (meta) {
          feature.properties = {
            ...(feature.properties || {}),
            name: meta.name,
            countryCode: meta.countryCode
          };
        }
      });
      renderMapFrame();
    }
  } catch (_error) {
    // Keep fallback names if metadata request fails.
  }
}

async function fetchPopularCitiesByCountry(countryName) {
  const meta = getCountryMetaByName(countryName);
  const countryCode = selectedCountryCode || meta?.countryCode || "";
  if (!countryCode) {
    return [];
  }

  const localGlobal = globalCitiesByCountryCode[countryCode];
  if (Array.isArray(localGlobal) && localGlobal.length > 0) {
    return localGlobal.map((city) => ({
      name: city.name,
      lat: Number(city.lat),
      lon: Number(city.lon),
      population: Number(city.population || 0)
    }));
  }

  try {
    const sparql = `
      SELECT ?cityLabel ?coord ?population WHERE {
        ?country wdt:P297 "${countryCode}".
        ?city wdt:P31/wdt:P279* wd:Q515;
              wdt:P17 ?country;
              wdt:P1082 ?population;
              wdt:P625 ?coord.
        FILTER(?population >= 500000)
        SERVICE wikibase:label { bd:serviceParam wikibase:language "en". }
      }
      ORDER BY DESC(?population)
      LIMIT 120
    `;
    const url =
      "https://query.wikidata.org/sparql?format=json&query=" + encodeURIComponent(sparql);
    const response = await fetch(url);
    if (!response.ok) {
      return [];
    }
    const data = await response.json();
    const rows = data?.results?.bindings;
    if (!Array.isArray(rows)) {
      return [];
    }

    const parsePoint = (pointText) => {
      const match = /Point\(([-\d.]+)\s+([-\d.]+)\)/.exec(pointText || "");
      if (!match) {
        return null;
      }
      return {
        lon: Number(match[1]),
        lat: Number(match[2])
      };
    };

    const unique = new Map();
    rows.forEach((row) => {
      const cityName = row.cityLabel?.value;
      const point = parsePoint(row.coord?.value);
      const population = Number(row.population?.value || 0);
      if (!cityName || !point || unique.has(cityName)) {
        return;
      }
      if (population < 500000) {
        return;
      }
      unique.set(cityName, {
        name: cityName,
        lat: point.lat,
        lon: point.lon,
        population
      });
    });
    return Array.from(unique.values()).sort((a, b) => b.population - a.population);
  } catch (_error) {
    return [];
  }
}

async function loadGlobalCityDataset() {
  try {
    const response = await fetch("./data/cities500k_by_country.json");
    if (!response.ok) {
      return;
    }
    const data = await response.json();
    if (!data || typeof data !== "object") {
      return;
    }
    globalCitiesByCountryCode = data;
  } catch (_error) {
    // Keep dynamic API fallback if local dataset is unavailable.
  }
}

async function resolveCountryIdentity(feature) {
  const meta = getCountryMetaByFeature(feature);
  if (meta) {
    return {
      name: meta.name,
      countryCode: meta.countryCode
    };
  }

  const existingName = feature.properties?.name || "";
  const existingCode = feature.properties?.countryCode || "";
  if (existingName && !existingName.startsWith("Land ")) {
    return { name: existingName, countryCode: existingCode };
  }

  try {
    const [lon, lat] = d3.geoCentroid(feature);
    const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lon}`;
    const response = await fetch(url, { headers: { Accept: "application/json" } });
    if (!response.ok) {
      return { name: existingName || "Unbekannt", countryCode: existingCode };
    }
    const data = await response.json();
    const resolvedName = data.address?.country || existingName || "Unbekannt";
    const resolvedCode = (data.address?.country_code || existingCode || "").toUpperCase();
    feature.properties = {
      ...(feature.properties || {}),
      name: resolvedName,
      countryCode: resolvedCode
    };
    return { name: resolvedName, countryCode: resolvedCode };
  } catch (_error) {
    return { name: existingName || "Unbekannt", countryCode: existingCode };
  }
}

function createMockHostelsForCity(cityName, lat, lon) {
  const basePrice = 24 + (Math.abs(Math.round(lat + lon)) % 12);
  const rainChance = 14 + (Math.abs(Math.round(lon)) % 18);
  return {
    weatherMock: {
      temp: Math.max(10, Math.round(29 - Math.abs(lat) * 0.3)),
      rainChance
    },
    hostels: [
      { name: `${cityName} Social Hub`, rating: 8.9, pricePerNight: basePrice, social: 9.0, centerKm: 1.1 },
      { name: `${cityName} Central House`, rating: 8.6, pricePerNight: basePrice - 2, social: 8.4, centerKm: 1.6 },
      { name: `${cityName} Basecamp`, rating: 8.4, pricePerNight: basePrice - 4, social: 8.0, centerKm: 2.0 }
    ]
  };
}

function setDestination(cityName, countryName, lat, lon, departure = null) {
  const mock = createMockHostelsForCity(cityName, lat, lon);
  destination = {
    id: `${countryName}-${cityName}`.toLowerCase().replace(/\s+/g, "-"),
    name: cityName,
    country: countryName,
    lat,
    lon,
    weatherMock: mock.weatherMock,
    hostels: mock.hostels
  };
  selectedDeparture = departure;
  renderHostels();
  refreshIntel();
  renderMapFrame();
}

async function geocodeCityInput(cityQuery) {
  const query = selectedCountryName ? `${cityQuery}, ${selectedCountryName}` : cityQuery;
  const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&q=${encodeURIComponent(query)}`;
  const response = await fetch(url, {
    headers: { Accept: "application/json" }
  });
  if (!response.ok) {
    throw new Error("Stadtsuche fehlgeschlagen.");
  }
  const results = await response.json();
  if (!Array.isArray(results) || results.length === 0) {
    throw new Error("Stadt nicht gefunden.");
  }
  const result = results[0];
  const cityName =
    result.address?.city ||
    result.address?.town ||
    result.address?.village ||
    result.name ||
    cityQuery;
  const countryName = result.address?.country || selectedCountryName || "Unbekannt";
  const countryCode = (result.address?.country_code || selectedCountryCode || "").toUpperCase();
  return {
    name: cityName,
    country: countryName,
    countryCode,
    lat: Number(result.lat),
    lon: Number(result.lon)
  };
}

function linePathBetween(a, b, steps = 40) {
  const interpolate = d3.geoInterpolate([a.lon, a.lat], [b.lon, b.lat]);
  const points = [];
  for (let i = 0; i <= steps; i += 1) {
    const t = i / steps;
    const [lon, lat] = interpolate(t);
    points.push([lon, lat]);
  }
  return pathGenerator({ type: "LineString", coordinates: points });
}

function isVisibleOnGlobe(point) {
  if (!projection) {
    return false;
  }
  const [lambda, phi] = projection.rotate();
  const center = [-lambda, -phi];
  return d3.geoDistance([point.lon, point.lat], center) <= Math.PI / 2;
}

function buildProjection() {
  const { width, height } = getMapSize();
  const baseScale = Math.min(width, height) * 0.46;
  projection = d3
    .geoOrthographic()
    .translate([width / 2, height / 2])
    .scale(baseScale * zoomFactor)
    .rotate(currentRotation)
    .clipAngle(90)
    .precision(0.2);
  pathGenerator = d3.geoPath(projection);
  return { width, height };
}

function renderMapFrame() {
  if (!mapReady || !projection || !pathGenerator || !svgRoot) {
    return;
  }

  oceanPath.attr("d", pathGenerator);
  graticulePath.attr("d", pathGenerator);
  countryPaths.attr("d", pathGenerator);
  countryPaths.classed("is-selected", (feature) => feature.properties?.name === selectedCountryName);
  overlayGroup.selectAll("*").remove();

  if (source && isVisibleOnGlobe(source)) {
    const sourcePoint = projection([source.lon, source.lat]);
    overlayGroup
      .append("circle")
      .attr("class", "route-marker-source")
      .attr("cx", sourcePoint[0])
      .attr("cy", sourcePoint[1])
      .attr("r", 5.3);
  }

  if (destination && isVisibleOnGlobe(destination)) {
    const destPoint = projection([destination.lon, destination.lat]);
    overlayGroup
      .append("circle")
      .attr("class", "route-marker-destination")
      .attr("cx", destPoint[0])
      .attr("cy", destPoint[1])
      .attr("r", 5.3);
  }

  if (source && destination) {
    overlayGroup
      .append("path")
      .attr("class", "route-line")
      .attr("d", linePathBetween(source, destination));
  }
}

function renderDealBoard(series) {
  const byAirport = new Map();
  series.forEach((offer) => {
    const existing = byAirport.get(offer.airport);
    if (!existing || offer.price < existing.price) {
      byAirport.set(offer.airport, offer);
    }
  });

  const rows = [...byAirport.values()].sort((a, b) => a.price - b.price).slice(0, 18);
  const root = d3.select(ui.dealBoard);
  root.selectAll("*").remove();

  rows.forEach((row) => {
    const trendClass = row.trend < -6 ? "trend-down" : row.trend > 6 ? "trend-up" : "trend-flat";
    const trendSymbol = row.trend < -6 ? "DOWN" : row.trend > 6 ? "UP" : "FLAT";
    const item = root
      .append("div")
      .attr("class", "board-row")
      .on("click", () => {
        if (row.lat == null || row.lon == null) {
          return;
        }
        selectedBoardAirport = row.airport;
        selectedCountryName = row.country;
        selectedCountryCode = "";
        ui.selectedCountry.textContent = selectedCountryName;
        setDestination(row.city, row.country, Number(row.lat), Number(row.lon), {
          date: row.date,
          hour: row.departureHour,
          minute: row.departureMinute
        });
        currentRotation = [-Number(row.lon), -Number(row.lat), 0];
        zoomFactor = 1.25;
        setupMapLayers();
        renderMapFrame();
        document.getElementById("map")?.scrollIntoView({ behavior: "smooth", block: "start" });
        setFeedback(
          `Deal gewaehlt: ${row.city}. Abflug ${formatDeparture(
            row.date,
            row.departureHour,
            row.departureMinute
          )}.`
        );
        renderFlightTableForAirport(row.airport, currentFlightOffers);
      });
    item.append("span").text(`${row.city}, ${row.country}`);
    item.append("span").text(row.airport);
    item.append("span").text(row.continent.replaceAll("_", " "));
    item.append("span").text(`${row.price} EUR`);
    item.append("span").text(formatDeparture(row.date, row.departureHour, row.departureMinute));
    item.append("span").attr("class", trendClass).text(trendSymbol);
  });

  if (rows.length > 0) {
    const defaultAirport = selectedBoardAirport || rows[0].airport;
    renderFlightTableForAirport(defaultAirport, currentFlightOffers);
  } else {
    renderFlightTableForAirport("", []);
  }
}

async function refreshFlightRadar() {
  currentFlightOffers = await flightProvider.getOffers({
    origin: getPricingOrigin(),
    continent: selectedContinent,
    days: 32
  });
  renderDealBoard(currentFlightOffers);
}

function renderFlightTableForAirport(airportCode, offers) {
  const root = d3.select(ui.flightTableBody);
  root.selectAll("*").remove();

  if (!airportCode) {
    ui.flightTableTitle.textContent = "Flight Table";
    return;
  }

  const rows = offers
    .filter((offer) => offer.airport === airportCode)
    .sort((a, b) => a.price - b.price)
    .slice(0, 12);

  ui.flightTableTitle.textContent = `Cheapest departures for ${airportCode}`;

  rows.forEach((row) => {
    const trendClass = row.trend < -6 ? "trend-down" : row.trend > 6 ? "trend-up" : "trend-flat";
    const trendText = row.trend < -6 ? "DOWN" : row.trend > 6 ? "UP" : "FLAT";
    const line = root.append("div").attr("class", "detail-row");
    line.append("span").text(formatDateShort(row.date));
    line
      .append("span")
      .text(`${String(row.departureHour).padStart(2, "0")}:${String(row.departureMinute).padStart(2, "0")}`);
    line.append("span").text(`${row.price} EUR`);
    line.append("span").attr("class", trendClass).text(trendText);
  });
}

function setupMapLayers() {
  if (!countriesGeo) {
    return;
  }

  const { width, height } = buildProjection();
  svgRoot = d3.select(ui.worldSvg).attr("viewBox", `0 0 ${width} ${height}`);
  svgRoot.selectAll("*").remove();

  oceanPath = svgRoot.append("path").datum({ type: "Sphere" }).attr("class", "ocean");
  graticulePath = svgRoot.append("path").datum(graticuleGeo).attr("class", "graticule");

  countryPaths = svgRoot
    .append("g")
    .attr("class", "countries")
    .selectAll("path")
    .data(countriesGeo.features)
    .join("path")
    .attr("class", "country")
    .attr("d", pathGenerator)
    .on("click", (event, feature) => {
      event.stopPropagation();
      onCountryClick(feature);
    });

  overlayGroup = svgRoot.append("g").attr("class", "overlay");
}

function refreshIntel() {
  ui.startLabel.textContent = source ? "Dein Standort" : "Nicht gesetzt";
  ui.destLabel.textContent = destination
    ? `${destination.name}, ${destination.country}`
    : "Nicht gesetzt";
  ui.departureLabel.textContent =
    selectedDeparture && selectedDeparture.date
      ? formatDeparture(
          selectedDeparture.date,
          selectedDeparture.hour ?? 8,
          selectedDeparture.minute ?? 0
        )
      : "-";

  if (source && destination) {
    const km = Math.round(kmDistance(source, destination));
    ui.distanceLabel.textContent = `${km.toLocaleString("de-DE")} km`;
    ui.statusLabel.textContent = "Mission ready";
  } else if (destination) {
    ui.distanceLabel.textContent = "Quelle fehlt";
    ui.statusLabel.textContent = "Ziel gesetzt";
  } else {
    ui.distanceLabel.textContent = "-";
    ui.statusLabel.textContent = "Awaiting input";
  }
}

function renderHostels() {
  ui.hostelList.innerHTML = "";
  if (!destination) {
    return;
  }

  const ranked = destination.hostels
    .map((hostel) => ({
      ...hostel,
      score: coolnessScore(hostel, destination.weatherMock)
    }))
    .sort((a, b) => b.score - a.score);

  ranked.forEach((hostel) => {
    const item = document.createElement("li");
    item.className = "hostel-item";
    item.innerHTML = `
      <div class="hostel-head">
        <strong>${hostel.name}</strong>
        <span class="badge">${hostel.score} coolness</span>
      </div>
      <div class="hostel-meta">
        Rating ${hostel.rating} | ${hostel.pricePerNight} EUR/Nacht | ${hostel.centerKm} km Zentrum
      </div>
    `;
    ui.hostelList.appendChild(item);
  });
}

async function populateCitySelect(countryName) {
  const cacheKey = countryName.toLowerCase();
  const baseCities = getCitiesForCountry(countryName);
  let cities = mergeCities([baseCities, cityCache.get(cacheKey) || []]);

  const needEnrichment = cities.length < 5;
  if (needEnrichment) {
    const fetchedCities = await fetchPopularCitiesByCountry(countryName);
    cities = mergeCities([baseCities, fetchedCities, cityCache.get(cacheKey) || []]);
    cityCache.set(cacheKey, cities);
  }

  ui.citySelect.innerHTML = "";
  ui.citySelect.disabled = true;

  if (cities.length === 0) {
    const meta = getCountryMetaByName(countryName);
    if (meta?.capitalName && meta.capitalLat != null && meta.capitalLon != null) {
      cities = [
        {
          name: meta.capitalName,
          lat: meta.capitalLat,
          lon: meta.capitalLon
        }
      ];
    }
  }

  if (cities.length === 0) {
    const option = document.createElement("option");
    option.value = "";
    option.textContent = "Keine Staedte gefunden (bitte Zieleingabe nutzen)";
    ui.citySelect.appendChild(option);
    return;
  }

  const placeholder = document.createElement("option");
  placeholder.value = "";
  placeholder.textContent = "Stadt auswaehlen ...";
  ui.citySelect.appendChild(placeholder);

  cities.forEach((city, index) => {
    const option = document.createElement("option");
    option.value = city.name;
    const pop = Number(city.population || 0);
    const popLabel = pop >= 500000 ? ` (${Math.round(pop / 1000)}k)` : "";
    option.textContent = `${index + 1}. ${city.name}${popLabel}`;
    option.dataset.lat = String(city.lat);
    option.dataset.lon = String(city.lon);
    option.dataset.population = String(pop);
    ui.citySelect.appendChild(option);
  });

  ui.citySelect.disabled = false;
}

async function onCountryClick(feature) {
  if (countryMetadataPromise) {
    try {
      await countryMetadataPromise;
    } catch (_error) {
      // Continue with available local fallback.
    }
  }
  const identity = await resolveCountryIdentity(feature);
  selectedCountryName = identity.name || "Unbekannt";
  selectedCountryCode = identity.countryCode || "";
  ui.selectedCountry.textContent = selectedCountryName;
  destination = null;
  renderHostels();
  refreshIntel();

  const [lon, lat] = d3.geoCentroid(feature);
  currentRotation = [-lon, -lat, 0];
  zoomFactor = 1.58;
  setupMapLayers();
  renderMapFrame();
  setFeedback(`${selectedCountryName} gewaehlt. Staedte werden geladen ...`);
  populateCitySelect(selectedCountryName).then(() => {
    const hasCities = ui.citySelect.options.length > 1 || ui.citySelect.options[0]?.value !== "";
    if (hasCities && !ui.citySelect.disabled) {
      setFeedback(`${selectedCountryName} bereit. Waehle jetzt eine Stadt aus der Liste.`);
    } else {
      setFeedback(`${selectedCountryName} geladen, aber ohne verfuegbare Staedte. Nutze die Zieleingabe.`, true);
    }
  });
}

function initializeDragRotation() {
  const svg = d3.select(ui.worldSvg);
  svg.call(
    d3.drag().on("drag", (event) => {
      if (!projection) {
        return;
      }
      const rotateSpeed = 0.32;
      currentRotation[0] += event.dx * rotateSpeed;
      currentRotation[1] -= event.dy * rotateSpeed;
      currentRotation[1] = Math.max(-88, Math.min(88, currentRotation[1]));
      projection.rotate(currentRotation);
      renderMapFrame();
    })
  );
}

async function initializeMap() {
  try {
    const worldResponse = await fetch("https://cdn.jsdelivr.net/npm/world-atlas@2/countries-110m.json");
    if (!worldResponse.ok) {
      throw new Error("Kartenquelle nicht erreichbar.");
    }

    const world = await worldResponse.json();
    countriesGeo = topojson.feature(world, world.objects.countries);
    countriesGeo.features.forEach((feature) => {
      const id = numericCountryKey(feature.id);
      const meta = countryMetaByNumericId.get(id);
      feature.properties = {
        ...(feature.properties || {}),
        name: meta?.name || COUNTRY_ID_TO_NAME[id] || `Land ${id}`
      };
    });

    mapReady = true;
    setupMapLayers();
    renderMapFrame();
    initializeDragRotation();
    countryMetadataPromise = loadCountryMetadata();
  } catch (_error) {
    setFeedback("Weltkarte konnte nicht geladen werden. Bitte Seite neu laden.", true);
  }
}

ui.locateBtn.addEventListener("click", () => {
  if (!navigator.geolocation) {
    setFeedback("Geolocation wird im Browser nicht unterstuetzt.", true);
    return;
  }

  setFeedback("Standort wird abgefragt...");
  navigator.geolocation.getCurrentPosition(
    (position) => {
      source = {
        lat: position.coords.latitude,
        lon: position.coords.longitude
      };
      ui.geoStatus.textContent = "Geo: aktiv";
      setFeedback("Standort erfolgreich gesetzt.");
      refreshIntel();
      renderMapFrame();
      refreshFlightRadar();
    },
    () => {
      ui.geoStatus.textContent = "Geo: blockiert";
      setFeedback("Standortzugriff verweigert. Du kannst trotzdem mit Karten-Zielen testen.", true);
      refreshIntel();
      renderMapFrame();
      refreshFlightRadar();
    },
    {
      enableHighAccuracy: false,
      timeout: 8000,
      maximumAge: 120000
    }
  );
});

ui.continentSelect.addEventListener("change", (event) => {
  selectedContinent = event.target.value || "ALL";
  refreshFlightRadar();
});

ui.citySelect.addEventListener("change", (event) => {
  const option = event.target.selectedOptions[0];
  if (!option || !option.value) {
    return;
  }

  const lat = Number(option.dataset.lat);
  const lon = Number(option.dataset.lon);
  setDestination(option.value, selectedCountryName, lat, lon);
  setFeedback(`Ziel gesetzt: ${destination.name}, ${destination.country}. Pin wurde angezeigt.`);
});

ui.citySearchBtn.addEventListener("click", async () => {
  const query = ui.cityInput.value.trim();
  if (!query) {
    setFeedback("Bitte eine Stadt in die Zieleingabe schreiben.", true);
    return;
  }

  setFeedback(`Suche nach ${query} ...`);
  try {
    const result = await geocodeCityInput(query);
    selectedCountryName = result.country;
    selectedCountryCode = result.countryCode || selectedCountryCode;
    ui.selectedCountry.textContent = selectedCountryName;
    setDestination(result.name, result.country, result.lat, result.lon);
    setFeedback(`Ziel gesetzt: ${result.name}, ${result.country}. Pin wurde angezeigt.`);
  } catch (_error) {
    setFeedback("Stadt konnte nicht gefunden werden. Bitte anders schreiben.", true);
  }
});

ui.cityInput.addEventListener("keydown", (event) => {
  if (event.key !== "Enter") {
    return;
  }
  event.preventDefault();
  ui.citySearchBtn.click();
});

ui.simulateBtn.addEventListener("click", () => {
  if (!destination) {
    setFeedback("Bitte erst Land klicken und dann Stadt auswaehlen.", true);
    return;
  }
  const weather = destination.weatherMock;
  setFeedback(
    `Simulation: ${destination.name} mit ${weather.temp} C und ${weather.rainChance}% Regenrisiko.`
  );
});

ui.resetBtn.addEventListener("click", () => {
  source = null;
  destination = null;
  selectedDeparture = null;
  selectedBoardAirport = "";
  selectedCountryName = "";
  selectedCountryCode = "";
  selectedContinent = "ALL";
  ui.continentSelect.value = "ALL";
  ui.cityInput.value = "";
  ui.selectedCountry.textContent = "Noch kein Land ausgewaehlt";
  ui.citySelect.innerHTML = '<option value="">Erst ein Land auf der Weltkugel waehlen ...</option>';
  ui.citySelect.disabled = true;
  ui.geoStatus.textContent = "Geo: unklar";
  zoomFactor = 1;
  currentRotation = [-8, -18, 0];
  setupMapLayers();
  refreshIntel();
  renderHostels();
  renderMapFrame();
  refreshFlightRadar();
  setFeedback("Dashboard zurueckgesetzt.");
});

refreshIntel();
setFeedback("Bereit: Land klicken + Stadt waehlen, oder Stadt direkt eingeben.");
loadGlobalCityDataset();
initializeMap();
refreshFlightRadar();
window.addEventListener("resize", () => {
  if (!mapReady) {
    return;
  }
  setupMapLayers();
  renderMapFrame();
  refreshFlightRadar();
});
