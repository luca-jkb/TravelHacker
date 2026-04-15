# Travel Dashboard Roadmap

## Phase 0 - Ohne API (fertig)
- UI mit Palantir-inspiriertem Dark-Look
- Weltkarte mit Marker + Route
- Geolocation im Browser
- Lokale Mock-Daten fuer Ziele, Wetter und Hostels
- Coolness-Scoring fuer Hostels

## Phase 1 - API Schrittweise erweitern
1. **Fluege (Skyscanner oder Alternative)**
   - Replace: Mock-Reisezielpreise
   - Add: Live-Flugpreise und Zeitfenster
2. **Wetter**
   - Replace: Mock-Wetter
   - Add: Live-Temperatur + Regenwahrscheinlichkeit
3. **Ortsdaten / Mapping**
   - Add: Places, Airport-Transfer-Zeit, Stadtteilinfos
4. **Hostel Connector**
   - Erst Adapter fertigstellen
   - Danach Hostelworld einhaengen, sobald Zugang verfuegbar ist

## Phase 2 - Produktiv machen
- Filter und Ranking verfeinern
- Caching und Rate-Limits
- Alerts (Telegram/Discord)
- Export (Notion/PDF)

## Nächster Schritt im Code
- `DESTINATIONS` in `app.js` in ein `data/` Modul auslagern
- API-Adapter pro Datenquelle erstellen:
  - `providers/flights.js`
  - `providers/weather.js`
  - `providers/hostels.js`
