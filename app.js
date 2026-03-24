const apiConfig = {
  /**
   * Replace with your backend endpoint.
   * Example: "https://your-domain/api/assignment/allocate"
   */
  allocateUrl: "http://localhost:8080/api/assignment/allocate",
};

const state = {
  incident: null,
  vehicles: [
    { id: "V-101", status: "AVAILABLE", lat: 28.6139, lng: 77.209 },
    { id: "V-102", status: "BUSY", lat: 28.6229, lng: 77.2189 },
    { id: "V-103", status: "AVAILABLE", lat: 28.6312, lng: 77.2167 },
  ],
};

const map = L.map("map").setView([28.6139, 77.209], 12);
L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
  maxZoom: 19,
  attribution: "&copy; OpenStreetMap contributors",
}).addTo(map);

let incidentMarker = null;
const vehicleMarkers = new Map();

const incidentLatInput = document.getElementById("incident-lat");
const incidentLngInput = document.getElementById("incident-lng");
const vehicleIdInput = document.getElementById("vehicle-id");
const vehicleStatusInput = document.getElementById("vehicle-status");
const vehicleLatInput = document.getElementById("vehicle-lat");
const vehicleLngInput = document.getElementById("vehicle-lng");
const allocateBtn = document.getElementById("allocate-btn");
const addVehicleBtn = document.getElementById("add-vehicle-btn");
const vehicleTableBody = document.getElementById("vehicle-table-body");
const vehicleCount = document.getElementById("vehicle-count");
const resultEl = document.getElementById("result");

function normalizeStatus(status) {
  return status.toUpperCase();
}

function setIncident(lat, lng) {
  state.incident = { lat, lng };
  incidentLatInput.value = String(lat);
  incidentLngInput.value = String(lng);

  if (!incidentMarker) {
    incidentMarker = L.marker([lat, lng], { title: "Incident" }).addTo(map);
  } else {
    incidentMarker.setLatLng([lat, lng]);
  }

  incidentMarker.bindPopup("Incident Location").openPopup();
}

function renderVehicles() {
  vehicleTableBody.innerHTML = "";
  vehicleCount.textContent = `${state.vehicles.length} vehicles`;

  for (const vehicle of state.vehicles) {
    const tr = document.createElement("tr");
    const statusClass = vehicle.status.toLowerCase();

    tr.innerHTML = `
      <td>${vehicle.id}</td>
      <td><span class="status ${statusClass}">${vehicle.status}</span></td>
      <td>${vehicle.lat.toFixed(6)}</td>
      <td>${vehicle.lng.toFixed(6)}</td>
    `;
    vehicleTableBody.appendChild(tr);

    if (vehicleMarkers.has(vehicle.id)) {
      vehicleMarkers.get(vehicle.id).setLatLng([vehicle.lat, vehicle.lng]);
      continue;
    }

    const marker = L.circleMarker([vehicle.lat, vehicle.lng], {
      radius: 7,
      color: vehicle.status === "AVAILABLE" ? "#1d8f4e" : "#8b5e06",
      weight: 2,
      fillOpacity: 0.85,
    }).addTo(map);

    marker.bindPopup(`${vehicle.id} - ${vehicle.status}`);
    vehicleMarkers.set(vehicle.id, marker);
  }
}

function validateCoordinates(lat, lng) {
  return Number.isFinite(lat) && Number.isFinite(lng) && lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180;
}

function haversineDistanceKm(lat1, lon1, lat2, lon2) {
  const toRadians = (degree) => (degree * Math.PI) / 180;
  const earthRadiusKm = 6371;
  const dLat = toRadians(lat2 - lat1);
  const dLon = toRadians(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRadians(lat1)) * Math.cos(toRadians(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * earthRadiusKm * Math.asin(Math.sqrt(a));
}

function fallbackNearestVehicleAllocation() {
  const available = state.vehicles.filter((v) => v.status === "AVAILABLE");
  if (!available.length) {
    return { error: "No available vehicle found." };
  }

  let winner = null;
  let bestDistance = Number.POSITIVE_INFINITY;

  for (const v of available) {
    const distance = haversineDistanceKm(state.incident.lat, state.incident.lng, v.lat, v.lng);
    if (distance < bestDistance) {
      bestDistance = distance;
      winner = v;
    }
  }

  return {
    assignmentMode: "LOCAL_FALLBACK",
    incident: state.incident,
    allocatedVehicle: winner,
    distanceKm: Number(bestDistance.toFixed(3)),
    reason: "Backend API unavailable; used local nearest-vehicle strategy.",
  };
}

async function allocateVehicle() {
  if (!state.incident) {
    resultEl.textContent = "Set incident location from map click or coordinates first.";
    return;
  }

  const payload = {
    incident: state.incident,
    vehicles: state.vehicles,
  };

  resultEl.textContent = "Allocating...";

  try {
    const response = await fetch(apiConfig.allocateUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      throw new Error(`API request failed with status ${response.status}`);
    }

    const data = await response.json();
    resultEl.textContent = JSON.stringify(data, null, 2);
  } catch (err) {
    const fallback = fallbackNearestVehicleAllocation();
    resultEl.textContent = JSON.stringify(
      {
        apiError: err.message,
        fallback,
      },
      null,
      2
    );
  }
}

function addVehicle() {
  const id = vehicleIdInput.value.trim();
  const status = normalizeStatus(vehicleStatusInput.value);
  const lat = Number(vehicleLatInput.value);
  const lng = Number(vehicleLngInput.value);

  if (!id) {
    resultEl.textContent = "Vehicle ID is required.";
    return;
  }
  if (!validateCoordinates(lat, lng)) {
    resultEl.textContent = "Please enter valid vehicle latitude/longitude.";
    return;
  }
  if (state.vehicles.some((v) => v.id === id)) {
    resultEl.textContent = `Vehicle ID ${id} already exists.`;
    return;
  }

  state.vehicles.unshift({ id, status, lat, lng });
  renderVehicles();
  resultEl.textContent = `Vehicle ${id} added successfully.`;

  vehicleIdInput.value = "";
  vehicleLatInput.value = "";
  vehicleLngInput.value = "";
}

map.on("click", (event) => {
  const { lat, lng } = event.latlng;
  setIncident(Number(lat.toFixed(6)), Number(lng.toFixed(6)));
});

incidentLatInput.addEventListener("change", () => {
  const lat = Number(incidentLatInput.value);
  const lng = Number(incidentLngInput.value);
  if (!validateCoordinates(lat, lng)) {
    return;
  }
  setIncident(lat, lng);
});

incidentLngInput.addEventListener("change", () => {
  const lat = Number(incidentLatInput.value);
  const lng = Number(incidentLngInput.value);
  if (!validateCoordinates(lat, lng)) {
    return;
  }
  setIncident(lat, lng);
});

allocateBtn.addEventListener("click", allocateVehicle);
addVehicleBtn.addEventListener("click", addVehicle);

renderVehicles();
