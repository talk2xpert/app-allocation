# Incident Vehicle Allocation Portal

Professional white-themed portal for incident allocation:

- Set incident by clicking map or typing latitude/longitude.
- Add vehicles at runtime with status and coordinates.
- Call backend allocation API to assign nearest available vehicle.
- Auto fallback to local nearest-vehicle logic if API is unavailable.

## API integration

Update API URL in `app.js`:

```js
const apiConfig = {
  allocateUrl: "http://localhost:8080/api/assignment/allocate",
};
```

Expected payload:

```json
{
  "incident": { "lat": 28.6139, "lng": 77.2090 },
  "vehicles": [
    { "id": "V-101", "status": "AVAILABLE", "lat": 28.6139, "lng": 77.2090 }
  ]
}
```

## Run locally

Open `index.html` in browser, or serve this folder via a static server.

