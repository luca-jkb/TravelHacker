# Live API Setup (Amadeus)

## 1) Credentials
Create an Amadeus developer app and copy:
- `AMADEUS_CLIENT_ID`
- `AMADEUS_CLIENT_SECRET`

Use `.env.example` as template.

## 2) Start server
From project root:

```bash
npm start
```

The server auto-picks a free port (starting at `8080`).

## 3) Open dashboard
Open the URL shown in terminal, e.g.:
- `http://localhost:8080`
- or fallback `http://localhost:8081`, `8082`, ...

## 4) Live vs mock behavior
- Frontend is configured for `live`.
- If backend has no credentials or API fails, it automatically falls back to mock offers.
