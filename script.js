// ==========================================
// 🏢 1. GLOBAL STATE INITIALIZATION
// ==========================================

window.allFetchedRooms = {};
window.activeSelectedCategory = null;
window.activeSearchQuery = "";
window.activeSearchTags = [];
window.isNearMeActive = false;
window.userCurrentLocation = null;
window.activeManualLocation = null;
window.activeManualLocationType = null;
window.availableLocationChips = [];

window.handleRoomClick = ((e, targetCategory = null) => { window.loadRoomDetailPage(e, targetCategory); });

// ==========================================
// 📍 1.5 MANUAL LOCATION DATA EXTRACTOR & ENGINE
// ==========================================
// ==========================================
// 📍 1.5 MANUAL LOCATION DATA EXTRACTOR & ENGINE
// ==========================================

const KNOWN_AREAS_PATNA = [
  "Boring Road", "Boring Canal Road", "Kankarbagh", "Bailey Road", "Raja Bazar",
  "Danapur", "Rajendra Nagar", "Anisabad", "Saguna More", "Patliputra",
  "Fraser Road", "Exhibition Road", "Ashok Rajpath", "Gola Road", "Kurji",
  "Digha", "Gardanibagh", "Kumhrar", "Khagaul", "Phulwari Sharif", "Bihta",
  "Dak Bungalow", "Gandhi Maidan", "Kidwaipuri", "SK Puri", "Shastri Nagar",
  "Lodipur", "Mithapur", "Jakkanpur", "Chitragupta Nagar", "Hanuman Nagar",
  "Lohia Nagar", "Bhootnath Road", "Rukanpura", "Jagdeo Path", "Ashiana Nagar"
];

const KNOWN_CITIES = [
  "Patna", "Bihta", "Gaya", "Muzaffarpur", "Bhagalpur", "Darbhanga",
  "Purnia", "Arrah", "Begusarai", "Delhi", "Bengaluru", "Kolkata"
];

function normalizeLocationString(str) {
  if (!str) return "";
  return String(str)
    .toLowerCase()
    .replace(/[,\.\-\/\\#()]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

// Standardizes manual address fields from Firestore documents (building.area, building.city, building.address, building.landmark)
function getPropertyLocationData(item) {
  if (!item) {
    return {
      area: "",
      city: "",
      address: "",
      landmark: "",
      pincode: "",
      displayLocation: "Location not specified",
      searchableText: ""
    };
  }

  // Support both direct building object and root-level fields
  const b = (item.building && typeof item.building === "object") ? item.building : {};
  const locObj = (item.location && typeof item.location === "object") ? item.location : {};
  const bLocObj = (b.location && typeof b.location === "object") ? b.location : {};

  // 1. Area / Locality (building.area, item.area, item.locality, item.exactArea, etc.)
  let area = (
    item.area ||
    b.area ||
    item.locality ||
    b.locality ||
    item.exactArea ||
    b.exactArea ||
    item.buildingArea ||
    b.buildingArea ||
    locObj.area ||
    locObj.locality ||
    bLocObj.area ||
    bLocObj.locality ||
    ""
  ).toString().trim();

  // 2. City (building.city, item.city, item.cityStateInfo, etc.)
  let city = (
    item.city ||
    b.city ||
    item.buildingCity ||
    b.buildingCity ||
    locObj.city ||
    bLocObj.city ||
    ""
  ).toString().trim();

  const csi = (item.cityStateInfo || b.cityStateInfo || "").toString().trim();
  if (!city && csi) {
    city = csi.split(",")[0].trim();
  }

  // 3. Address (building.address, building.exactAddress, item.exactAddress, item.manualAddress, etc.)
  let address = (
    item.address ||
    b.address ||
    item.exactAddress ||
    b.exactAddress ||
    item.manualAddress ||
    b.manualAddress ||
    item.buildingAddress ||
    b.buildingAddress ||
    locObj.exactAddress ||
    locObj.address ||
    bLocObj.exactAddress ||
    bLocObj.address ||
    ""
  ).toString().trim();

  // 4. Landmark / College (building.landmark, item.famousCollege, item.landmark, etc.)
  let landmark = (
    item.landmark ||
    b.landmark ||
    item.famousCollege ||
    b.famousCollege ||
    item.college ||
    b.college ||
    item.buildingLandmark ||
    b.buildingLandmark ||
    locObj.famousCollege ||
    locObj.landmark ||
    bLocObj.famousCollege ||
    bLocObj.landmark ||
    ""
  ).toString().trim();

  // 5. Pincode
  let pincode = (
    item.pincode ||
    b.pincode ||
    item.pin ||
    b.pin ||
    item.postalCode ||
    b.postalCode ||
    locObj.pincode ||
    bLocObj.pincode ||
    ""
  ).toString().trim();

  // Smart fallback: If area is empty, try to detect known locality from address or landmark
  if (!area && (address || landmark)) {
    const combined = `${address} ${landmark}`.toLowerCase();
    for (const ka of KNOWN_AREAS_PATNA) {
      if (combined.includes(ka.toLowerCase())) {
        area = ka;
        break;
      }
    }
  }

  // Smart fallback: If city is empty, check known cities in address, landmark or csi
  if (!city) {
    const combined = `${address} ${landmark} ${csi}`.toLowerCase();
    for (const kc of KNOWN_CITIES) {
      if (combined.includes(kc.toLowerCase())) {
        city = kc;
        break;
      }
    }
  }

  // 6. Best human-readable display location for cards & details
  let displayLocation = "";
  if (area && city && !area.toLowerCase().includes(city.toLowerCase())) {
    displayLocation = `${area}, ${city}`;
  } else if (area) {
    displayLocation = area;
  } else if (landmark && city && !landmark.toLowerCase().includes(city.toLowerCase())) {
    displayLocation = `${landmark}, ${city}`;
  } else if (landmark) {
    displayLocation = landmark;
  } else if (address && city && !address.toLowerCase().includes(city.toLowerCase())) {
    displayLocation = `${address}, ${city}`;
  } else if (address) {
    displayLocation = address;
  } else if (city) {
    displayLocation = city;
  } else if (csi) {
    displayLocation = csi;
  } else {
    displayLocation = "Location not specified";
  }

  // 7. Combined searchable text for fast multi-keyword matching
  const houseName = item.houseName || b.houseName || item.name || b.name || item.buildingName || b.buildingName || "";
  const pgType = item.pgType || b.pgType || item.type || b.type || "";
  const desc = item.buildingDescription || b.buildingDescription || item.description || b.description || "";
  const searchableText = `${area} ${city} ${address} ${landmark} ${pincode} ${csi} ${houseName} ${pgType} ${desc}`.toLowerCase();

  return {
    area,
    city,
    address,
    landmark,
    pincode,
    displayLocation,
    searchableText
  };
}

function parseValidLatLng(rawLat, rawLng) {
  if (rawLat === undefined || rawLat === null || rawLng === undefined || rawLng === null) {
    return null;
  }
  const strLat = String(rawLat).trim();
  const strLng = String(rawLng).trim();
  if (!strLat || !strLng) return null;

  const lat = Number(strLat);
  const lng = Number(strLng);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  if (Math.abs(lat) > 90 || Math.abs(lng) > 180) return null;
  if (lat === 0 || lng === 0) return null;
  return { lat, lng };
}

function getPropertyCoordinates(item) {
  if (!item) return null;
  const b = (item.building && typeof item.building === "object") ? item.building : {};
  const rawLat = item.lat ?? item.latitude ?? item.location?.lat ?? item.location?.latitude ?? item.location?._latitude ?? b.lat ?? b.latitude ?? b.location?.lat ?? b.location?.latitude ?? b.location?._latitude;
  const rawLng = item.lng ?? item.longitude ?? item.location?.lng ?? item.location?.longitude ?? item.location?._longitude ?? b.lng ?? b.longitude ?? b.location?.lng ?? b.location?.longitude ?? b.location?._longitude;
  return parseValidLatLng(rawLat, rawLng);
}

function calculateHaversineDistance(lat1, lon1, lat2, lon2) {
  const R = 6371; // Earth's mean radius in km
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
    Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

// 📍 Location Modal Controllers
window.openLocationPicker = function () {
  const modal = document.getElementById("locationPickerModal");
  if (!modal) return;

  const searchInput = document.getElementById("locationSearchInput");
  if (searchInput) searchInput.value = "";

  window.buildLocationChips();
  modal.style.display = "flex";
  if (searchInput) searchInput.focus();
};

window.closeLocationPicker = function () {
  const modal = document.getElementById("locationPickerModal");
  if (modal) modal.style.display = "none";
};

window.buildLocationChips = function () {
  const container = document.getElementById("locationChipsContainer");
  if (!container) return;

  const rooms = Object.values(window.allFetchedRooms || {});
  const cityCounts = {};
  const areaCounts = {};
  const landmarkCounts = {};

  rooms.forEach(r => {
    const loc = getPropertyLocationData(r);
    if (loc.city) {
      const c = loc.city.trim();
      cityCounts[c] = (cityCounts[c] || 0) + 1;
    }
    if (loc.area) {
      const a = loc.area.trim();
      areaCounts[a] = (areaCounts[a] || 0) + 1;
    }
    if (loc.landmark) {
      const lm = loc.landmark.trim();
      landmarkCounts[lm] = (landmarkCounts[lm] || 0) + 1;
    }
  });

  // Curated popular locations for quick discovery even if database is small
  KNOWN_CITIES.slice(0, 4).forEach(c => { if (cityCounts[c] === undefined) cityCounts[c] = 0; });
  KNOWN_AREAS_PATNA.slice(0, 8).forEach(a => { if (areaCounts[a] === undefined) areaCounts[a] = 0; });
  const popularLandmarks = ["IIT Patna", "Patna Science College", "AIIMS Patna", "NIT Patna"];
  popularLandmarks.forEach(lm => { if (landmarkCounts[lm] === undefined) landmarkCounts[lm] = 0; });

  const chips = [];

  Object.keys(cityCounts).forEach(name => {
    chips.push({ name, type: "City", icon: "🏙️", count: cityCounts[name] });
  });

  Object.keys(areaCounts).forEach(name => {
    chips.push({ name, type: "Area", icon: "📍", count: areaCounts[name] });
  });

  Object.keys(landmarkCounts).forEach(name => {
    chips.push({ name, type: "Landmark", icon: "🎓", count: landmarkCounts[name] });
  });

  // Sort by count descending (those with active properties appear first!), then alphabetically
  chips.sort((a, b) => {
    if (b.count !== a.count) return b.count - a.count;
    return a.name.localeCompare(b.name);
  });

  window.availableLocationChips = chips;
  window.renderLocationChips(chips);
};

window.renderLocationChips = function (chipsList, customQuery) {
  const container = document.getElementById("locationChipsContainer");
  if (!container) return;

  let html = "";

  if (window.activeManualLocation) {
    html += `
      <div style="display: flex; justify-content: space-between; align-items: center; width: 100%; margin-bottom: 10px; padding: 8px 12px; background: #eff6ff; border: 1px solid #bfdbfe; border-radius: 8px; box-sizing: border-box;">
        <span style="font-size: 12.5px; color: #1e40af; font-weight: 600;">Active Filter: 📍 ${window.activeManualLocation}</span>
        <button type="button" onclick="window.resetNearMeFilter(); window.closeLocationPicker();" style="border: none; background: #ef4444; color: #fff; padding: 4px 10px; border-radius: 6px; font-size: 11.5px; cursor: pointer; font-weight: 600;">Clear</button>
      </div>
    `;
  }

  if (customQuery && customQuery.trim().length > 0) {
    const safeQ = customQuery.trim().replace(/'/g, "\\'");
    html += `
      <div style="width: 100%; margin-bottom: 12px;">
        <button type="button" 
                onclick="window.selectManualLocation('${safeQ}', 'Manual Search')" 
                style="width: 100%; display: flex; align-items: center; justify-content: space-between; padding: 10px 14px; background: #2874f0; color: white; border: none; border-radius: 10px; font-weight: 600; font-size: 13px; cursor: pointer; box-shadow: 0 2px 6px rgba(40,116,240,0.25);">
          <span>🔎 Filter by: "${customQuery.trim()}"</span>
          <span style="font-size: 12px; opacity: 0.9;">Apply Filter ➔</span>
        </button>
      </div>
    `;
  }

  if (!chipsList || chipsList.length === 0) {
    if (!customQuery) {
      html += `<p style="width: 100%; color: #64748b; font-size: 13px; text-align: center; padding: 15px 0;">No matching locations found.</p>`;
    }
  } else {
    chipsList.forEach(chip => {
      const isActive = window.activeManualLocation && window.activeManualLocation.toLowerCase() === chip.name.toLowerCase();
      const badgeText = chip.count > 0 ? `${chip.count} PG${chip.count > 1 ? 's' : ''}` : chip.type;
      html += `
        <button type="button" 
                class="location-chip-btn ${isActive ? 'active' : ''}" 
                onclick="window.selectManualLocation('${chip.name.replace(/'/g, "\\'")}', '${chip.type}')">
          <span>${chip.icon} ${chip.name}</span>
          <small class="location-chip-tag">${badgeText}</small>
        </button>
      `;
    });
  }

  container.innerHTML = html;
};

window.filterLocationChips = function (query) {
  const q = (query || "").toLowerCase().trim();
  if (!q) {
    window.renderLocationChips(window.availableLocationChips);
    return;
  }
  const filtered = (window.availableLocationChips || []).filter(c => {
    return c.name.toLowerCase().includes(q) || c.type.toLowerCase().includes(q);
  });
  window.renderLocationChips(filtered, query);
};

window.submitLocationSearch = function (query) {
  const q = (query || "").trim();
  if (!q) return;
  window.selectManualLocation(q, "Manual Search");
};

window.selectManualLocation = function (locName, locType) {
  if (!locName || !locName.trim()) return;
  window.activeManualLocation = locName.trim();
  window.activeManualLocationType = locType || "Manual";
  window.isNearMeActive = true;
  window.userCurrentLocation = null;

  window.closeLocationPicker();
  updateNearMeButtonUI();
  executeGlobalFilter();
};

window.resetNearMeFilter = function () {
  window.activeManualLocation = null;
  window.activeManualLocationType = null;
  window.isNearMeActive = false;
  window.userCurrentLocation = null;

  Object.values(window.allFetchedRooms).forEach(r => {
    delete r._calculatedDistance;
    delete r._matchedLocationField;
  });

  updateNearMeButtonUI();
  updateNearMeStatusBanner(null);
  executeGlobalFilter();
};

window.toggleNearMeFilter = function () {
  if (window.isNearMeActive && window.userCurrentLocation) {
    window.resetNearMeFilter();
    return;
  }
  window.useDeviceGpsLocation();
};

window.useDeviceGpsLocation = function () {
  const btn = document.getElementById("nearMeBtn");
  window.closeLocationPicker();

  if (!navigator.geolocation) {
    alert("📍 Geolocation is not supported by your browser. Please select an area or city from the list.");
    window.openLocationPicker();
    return;
  }

  if (btn) {
    btn.classList.add("loading");
    btn.innerHTML = `⏳ Locating...`;
  }

  navigator.geolocation.getCurrentPosition(
    function (position) {
      const lat = position.coords.latitude;
      const lng = position.coords.longitude;

      window.userCurrentLocation = { latitude: lat, longitude: lng };
      window.isNearMeActive = true;
      window.activeManualLocation = null;
      window.activeManualLocationType = null;

      updateNearMeButtonUI();
      executeGlobalFilter();
    },
    function (error) {
      if (btn) {
        btn.classList.remove("loading");
        updateNearMeButtonUI();
      }
      let errorMsg = "Unable to retrieve device GPS.";
      if (error.code === error.PERMISSION_DENIED) {
        errorMsg = "📍 Location access was denied. Please allow GPS access or select an area manually.";
      } else if (error.code === error.POSITION_UNAVAILABLE) {
        errorMsg = "📍 GPS is unavailable. Please select an area manually.";
      } else if (error.code === error.TIMEOUT) {
        errorMsg = "📍 GPS request timed out. Please try again or select an area manually.";
      }
      alert(errorMsg);
      window.openLocationPicker();
    },
    {
      enableHighAccuracy: true,
      timeout: 10000,
      maximumAge: 0
    }
  );
};

function updateNearMeButtonUI() {
  const btn = document.getElementById("nearMeBtn");
  if (!btn) return;
  btn.classList.remove("loading");
  if (window.activeManualLocation) {
    btn.classList.add("active");
    btn.innerHTML = `<span>📍 ${window.activeManualLocation}</span> <span class="near-me-clear-x" onclick="event.stopPropagation(); window.resetNearMeFilter();" title="Clear location filter">✕</span>`;
    btn.title = `Filtered by: ${window.activeManualLocation} (Click to change, or click ✕ to clear)`;
  } else if (window.isNearMeActive && window.userCurrentLocation) {
    btn.classList.add("active");
    btn.innerHTML = `<span>📍 GPS Active ✓</span> <span class="near-me-clear-x" onclick="event.stopPropagation(); window.resetNearMeFilter();" title="Clear GPS filter">✕</span>`;
    btn.title = "GPS location active (Click to change or clear)";
  } else {
    btn.classList.remove("active");
    const nearMeLabel = typeof window.t === "function" ? window.t("near_me") : "Near Me";
    btn.innerHTML = `📍 <span data-i18n="near_me">${nearMeLabel}</span>`;
    btn.title = "Select location, area or city";
  }
}

function updateNearMeStatusBanner(text) {
  let banner = document.getElementById("nearMeStatusBanner");
  if (!banner) {
    const roomList = document.getElementById("roomList");
    if (roomList && roomList.parentNode) {
      banner = document.createElement("div");
      banner.id = "nearMeStatusBanner";
      banner.className = "near-me-status-banner";
      roomList.parentNode.insertBefore(banner, roomList);
    }
  }

  if (banner) {
    if ((window.isNearMeActive || window.activeManualLocation) && text) {
      banner.innerHTML = `
        <div class="near-me-banner-content">
          <span>${text}</span>
          <button type="button" class="near-me-banner-reset" onclick="window.resetNearMeFilter()">Reset</button>
        </div>
      `;
      banner.style.display = "block";
    } else {
      banner.style.display = "none";
    }
  }
}

// Filters properties using manually entered address fields saved in Firestore (building.area, building.city, building.address, building.landmark)
function applyManualLocationFilter(rooms, manualLoc) {
  if (!manualLoc || !rooms || rooms.length === 0) return rooms;

  const target = normalizeLocationString(manualLoc);
  const targetTokens = target.split(" ").filter(w => w.length > 0);

  const matched = [];

  rooms.forEach(room => {
    const loc = getPropertyLocationData(room);
    const normArea = normalizeLocationString(loc.area);
    const normCity = normalizeLocationString(loc.city);
    const normAddress = normalizeLocationString(loc.address);
    const normLandmark = normalizeLocationString(loc.landmark);
    const normPincode = (loc.pincode || "").trim();
    const houseName = normalizeLocationString(room.houseName || room.name || "");
    const normSearchable = `${houseName} ${normalizeLocationString(loc.searchableText)}`;

    let isMatch = false;
    let matchField = null;

    // 1. Check Area (building.area)
    if (normArea) {
      if (normArea.includes(target) || (target.length >= 3 && target.includes(normArea))) {
        isMatch = true;
        matchField = `Area: ${loc.area}`;
      } else if (targetTokens.length > 1 && targetTokens.every(t => normArea.includes(t))) {
        isMatch = true;
        matchField = `Area: ${loc.area}`;
      }
    }

    // 2. Check City (building.city)
    if (!isMatch && normCity) {
      if (normCity.includes(target) || target.includes(normCity)) {
        isMatch = true;
        matchField = `City: ${loc.city}`;
      } else if (targetTokens.length > 1 && targetTokens.every(t => normCity.includes(t))) {
        isMatch = true;
        matchField = `City: ${loc.city}`;
      }
    }

    // 3. Check Landmark (building.landmark)
    if (!isMatch && normLandmark) {
      if (normLandmark.includes(target) || (target.length >= 3 && target.includes(normLandmark))) {
        isMatch = true;
        matchField = `Near: ${loc.landmark}`;
      } else if (targetTokens.length > 1 && targetTokens.every(t => normLandmark.includes(t))) {
        isMatch = true;
        matchField = `Near: ${loc.landmark}`;
      }
    }

    // 4. Check Address (building.address)
    if (!isMatch && normAddress) {
      if (normAddress.includes(target)) {
        isMatch = true;
        matchField = `In: ${loc.area || loc.city || manualLoc}`;
      } else if (targetTokens.length > 1 && targetTokens.every(t => normAddress.includes(t))) {
        isMatch = true;
        matchField = `In: ${loc.area || loc.city || manualLoc}`;
      }
    }

    // 5. Check Pincode
    if (!isMatch && normPincode && (normPincode === target || target.includes(normPincode))) {
      isMatch = true;
      matchField = `Pin: ${loc.pincode}`;
    }

    // 6. Searchable text fallback
    if (!isMatch) {
      if (normSearchable.includes(target)) {
        isMatch = true;
        matchField = `Location: ${loc.displayLocation}`;
      } else if (targetTokens.length > 1 && targetTokens.every(t => normSearchable.includes(t))) {
        isMatch = true;
        matchField = `Location: ${loc.displayLocation}`;
      }
    }

    if (isMatch) {
      room._matchedLocationField = matchField;
      matched.push(room);
    } else {
      delete room._matchedLocationField;
    }
  });

  const bannerText = matched.length > 0
    ? `📍 Showing properties matching "${manualLoc}" (${matched.length} found)`
    : `📍 No properties found matching "${manualLoc}" in stored address records`;
  updateNearMeStatusBanner(bannerText);

  return matched;
}

// Computes Haversine distance for every building and sorts nearest to farthest (missing coords at the end)
function applyNearMeFilter(rooms, userLoc) {
  if (!userLoc || !rooms || rooms.length === 0) return rooms;

  rooms.forEach(room => {
    const coords = getPropertyCoordinates(room);
    if (coords) {
      room._calculatedDistance = calculateHaversineDistance(
        userLoc.latitude,
        userLoc.longitude,
        coords.lat,
        coords.lng
      );
    } else {
      room._calculatedDistance = Infinity;
    }
  });

  const sortedRooms = [...rooms].sort((a, b) => {
    const distA = Number.isFinite(a._calculatedDistance) ? a._calculatedDistance : Infinity;
    const distB = Number.isFinite(b._calculatedDistance) ? b._calculatedDistance : Infinity;
    return distA - distB;
  });

  const withCoordsCount = sortedRooms.filter(r => Number.isFinite(r._calculatedDistance)).length;
  const statusBannerText = withCoordsCount > 0
    ? `📍 Sorted nearest to farthest (${withCoordsCount} building${withCoordsCount === 1 ? '' : 's'} with GPS distance)`
    : `📍 GPS active — no saved building coordinates found yet`;
  updateNearMeStatusBanner(statusBannerText);

  return sortedRooms;
}

// ==========================================
// 🏷️ 2. CATEGORY BUTTON CLICK SYSTEM
// ==========================================
window.filterCategory = function (buttonElem) {
  if (window.isShowingFavoritesOnly) {
    window.isShowingFavoritesOnly = false;
    const favHeader = document.getElementById("favViewHeader");
    if (favHeader) favHeader.remove();
  }

  const selectedCategory = buttonElem.getAttribute("data-category");
  const allButtons = document.querySelectorAll(".cat-btn");

  if (buttonElem.classList.contains("active")) {
    buttonElem.classList.remove("active");
    window.activeSelectedCategory = null;
  } else {
    allButtons.forEach(btn => btn.classList.remove("active"));
    buttonElem.classList.add("active");
    window.activeSelectedCategory = selectedCategory;
  }

  executeGlobalFilter();
};

function getCategoryMatchKey(name) {
  if (!name) return "";
  const normalized = normalizeStandardCategoryName(name);
  return String(normalized)
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "")
    .trim();
}

function isGenericSystemCategory(rawName) {
  const key = String(rawName || "").toLowerCase().replace(/[^a-z0-9]/g, "");
  return !key || key === "flat" || key === "room" || key === "flatroom" || key === "unit" || key === "property" || key === "standard";
}

function extractBuildingCategories(room) {
  if (!room || typeof room !== "object") return [];
  const foundMap = new Map();

  const addCat = (raw) => {
    if (raw === undefined || raw === null) return;
    if (typeof raw === "object") {
      if (Array.isArray(raw)) {
        raw.forEach(addCat);
        return;
      }
      const total = raw.total ?? raw.totalCount ?? raw.units;
      if (total !== undefined && Number(total) <= 0) return;
      addCat(raw.name || raw.category || raw.type || raw.roomType || raw.title || raw.label);
      return;
    }
    const str = String(raw).trim();
    if (!str || isGenericSystemCategory(str)) return;
    const normalized = normalizeStandardCategoryName(str);
    if (!normalized || isGenericSystemCategory(normalized)) return;
    const key = getCategoryMatchKey(normalized);
    if (key && !foundMap.has(key)) {
      foundMap.set(key, normalized);
    }
  };

  if (room.pgType) addCat(formatPgTypeLabel(room.pgType));
  if (room.category) addCat(room.category);
  if (room.customCategory) addCat(room.customCategory);
  if (room.categories) addCat(room.categories);
  if (room.customCategories) addCat(room.customCategories);
  if (room.types) addCat(room.types);
  if (room.propertyTypes) addCat(room.propertyTypes);
  if (room.roomTypes) addCat(room.roomTypes);
  if (room.configuredRoomTypes) addCat(room.configuredRoomTypes);
  if (room.units) addCat(room.units);

  if (room.roomType && !/^(flat|room|flat\s*&\s*room)$/i.test(String(room.roomType).trim())) {
    addCat(room.roomType);
  }

  const inv = room.inventory;
  if (inv && typeof inv === "object") {
    if (inv.flats && typeof inv.flats === "object") {
      Object.keys(inv.flats).forEach((k) => {
        const entry = inv.flats[k];
        if (!entry || Number(entry.total ?? entry.totalCount ?? 0) <= 0) return;
        const fallbackName = k === "bhk1" ? "1BHK Flat" : k === "bhk2" ? "2BHK Flat" : k === "bhk3" ? "3BHK Flat" : k;
        addCat(entry.name || fallbackName);
      });
    }
    if (inv.rooms && typeof inv.rooms === "object") {
      Object.keys(inv.rooms).forEach((k) => {
        const entry = inv.rooms[k];
        if (!entry || Number(entry.total ?? entry.totalCount ?? 0) <= 0) return;
        const fallbackName = k === "single" ? "Single Bed" : k === "double" ? "Double Bed" : k === "triple" ? "Triple Bed" : k;
        addCat(entry.name || fallbackName);
      });
    }
  }

  return Array.from(foundMap.values());
}

const DEFAULT_FILTER_CATEGORY_KEYS = new Set();

window.syncDynamicCategoryChips = function (extraDocs = []) {
  const bar = document.getElementById("categoryFilterBar") || document.querySelector(".categories");
  if (!bar) return;

  if (DEFAULT_FILTER_CATEGORY_KEYS.size === 0) {
    bar.querySelectorAll(".cat-btn:not(.dynamic-cat-chip)").forEach((btn) => {
      const cat = btn.getAttribute("data-category");
      const key = getCategoryMatchKey(cat);
      if (key) DEFAULT_FILTER_CATEGORY_KEYS.add(key);
    });
  }

  const dynamicMap = new Map();
  const seenSources = [...Object.values(window.allFetchedRooms || {})];
  if (Array.isArray(extraDocs)) {
    extraDocs.forEach((doc) => {
      if (doc && typeof doc === "object") seenSources.push(doc);
    });
  }

  seenSources.forEach((building) => {
    const cats = extractBuildingCategories(building);
    cats.forEach((catName) => {
      const key = getCategoryMatchKey(catName);
      if (!key || DEFAULT_FILTER_CATEGORY_KEYS.has(key)) return;
      if (!dynamicMap.has(key)) {
        dynamicMap.set(key, catName);
      }
    });
  });

  bar.querySelectorAll(".cat-btn.dynamic-cat-chip").forEach((el) => el.remove());

  const sortedDynamic = Array.from(dynamicMap.values()).sort((a, b) => {
    const aBhk = a.match(/^(\d+)\s*BHK/i);
    const bBhk = b.match(/^(\d+)\s*BHK/i);
    if (aBhk && bBhk) return Number(aBhk[1]) - Number(bBhk[1]);
    if (aBhk) return -1;
    if (bBhk) return 1;
    return a.localeCompare(b, undefined, { numeric: true, sensitivity: "base" });
  });

  const activeKey = window.activeSelectedCategory ? getCategoryMatchKey(window.activeSelectedCategory) : "";
  const fragment = document.createDocumentFragment();

  sortedDynamic.forEach((catLabel) => {
    const chip = document.createElement("div");
    chip.className = "cat-btn dynamic-cat-chip";
    if (activeKey && getCategoryMatchKey(catLabel) === activeKey) {
      chip.classList.add("active");
    }
    chip.setAttribute("data-category", catLabel);
    chip.textContent = catLabel;
    chip.onclick = function () {
      window.filterCategory(this);
    };
    fragment.appendChild(chip);
  });

  bar.appendChild(fragment);
};

function applyCategoryFilter(roomsList, selectedCat) {
  if (!selectedCat) return roomsList;
  const target = selectedCat.toLowerCase().trim();
  const targetKey = getCategoryMatchKey(selectedCat);

  return roomsList.filter(room => {
    const pgType = (room.pgType || "").toLowerCase();
    const houseName = (room.houseName || "").toLowerCase();
    const inventory = room.inventory || {};
    const roomType = (room.roomType || "").toLowerCase();

    if (target.includes("boys") && pgType.includes("boy")) return true;
    if (target.includes("girls") && pgType.includes("girl")) return true;
    if (target.includes("living") && (pgType.includes("living") || pgType.includes("coliving"))) return true;

    const extractedKeys = extractBuildingCategories(room).map(getCategoryMatchKey);
    if (targetKey && extractedKeys.includes(targetKey)) return true;

    if (target.includes("single") && inventory.rooms?.single && Number(inventory.rooms.single.total || 0) > 0) return true;
    if (target.includes("double") && inventory.rooms?.double && Number(inventory.rooms.double.total || 0) > 0) return true;
    if (target.includes("triple") && inventory.rooms?.triple && Number(inventory.rooms.triple.total || 0) > 0) return true;

    if (/^1\s*bhk/.test(target) && inventory.flats?.bhk1 && Number(inventory.flats.bhk1.total || 0) > 0) return true;
    if (/^2\s*bhk/.test(target) && inventory.flats?.bhk2 && Number(inventory.flats.bhk2.total || 0) > 0) return true;
    if (/^3\s*bhk/.test(target) && inventory.flats?.bhk3 && Number(inventory.flats.bhk3.total || 0) > 0) return true;

    return pgType.includes(target) || roomType.includes(target) || houseName.includes(target);
  });
}

// ==========================================
// 🔍 3. ADVANCED SEARCH, CHIPS & SUGGESTION SYSTEM
// ==========================================
window.handleSearchInput = function (event) {
  const query = event.target.value.trim().toLowerCase();
  window.activeSearchQuery = query;

  // Handle Enter key to create a chip
  if (event.key === "Enter" && query !== "") {
    event.preventDefault();
    window.addSearchTag(query);
    return;
  }

  window.showSuggestions(query);
  window.updateClearButtonState();
  executeGlobalFilter();
};

// Render Live Suggestions Dropdown
window.showSuggestions = function (query) {
  const box = document.getElementById("suggestionsDropdown");
  if (!box) return;

  if (!query || query.length < 1) {
    box.style.display = "none";
    return;
  }

  const normQuery = normalizeLocationString(query);
  const suggestionsMap = new Map();
  const rooms = Object.values(window.allFetchedRooms);

  rooms.forEach(room => {
    const loc = getPropertyLocationData(room);
    const name = room.houseName || room.name || "";
    const pg = room.pgType || room.type || "";

    if (name && normalizeLocationString(name).includes(normQuery) && !suggestionsMap.has("name:" + name.toLowerCase())) {
      suggestionsMap.set("name:" + name.toLowerCase(), { label: name, type: "House Name" });
    }
    if (loc.area && (normalizeLocationString(loc.area).includes(normQuery) || normQuery.includes(normalizeLocationString(loc.area))) && !suggestionsMap.has("area:" + loc.area.toLowerCase())) {
      suggestionsMap.set("area:" + loc.area.toLowerCase(), { label: loc.area, type: "Area" });
    }
    if (loc.city && (normalizeLocationString(loc.city).includes(normQuery) || normQuery.includes(normalizeLocationString(loc.city))) && !suggestionsMap.has("city:" + loc.city.toLowerCase())) {
      suggestionsMap.set("city:" + loc.city.toLowerCase(), { label: loc.city, type: "City" });
    }
    if (loc.landmark && normalizeLocationString(loc.landmark).includes(normQuery) && !suggestionsMap.has("landmark:" + loc.landmark.toLowerCase())) {
      suggestionsMap.set("landmark:" + loc.landmark.toLowerCase(), { label: loc.landmark, type: "Landmark" });
    }
    if (loc.address && normalizeLocationString(loc.address).includes(normQuery) && !suggestionsMap.has("addr:" + loc.address.toLowerCase())) {
      suggestionsMap.set("addr:" + loc.address.toLowerCase(), { label: loc.address, type: "Address" });
    }
    if (loc.pincode && loc.pincode.includes(query.trim()) && !suggestionsMap.has("pin:" + loc.pincode)) {
      suggestionsMap.set("pin:" + loc.pincode, { label: loc.pincode, type: "Pincode" });
    }
    if (pg && pg.toLowerCase().includes(query.toLowerCase()) && !suggestionsMap.has("pg:" + pg.toLowerCase())) {
      suggestionsMap.set("pg:" + pg.toLowerCase(), { label: pg, type: "Property Type" });
    }
  });

  const uniqueList = Array.from(suggestionsMap.values()).slice(0, 8);

  if (uniqueList.length === 0) {
    box.style.display = "none";
    return;
  }

  let html = "";
  uniqueList.forEach(item => {
    let icon = "🔍";
    if (item.type === "City") icon = "🏙️";
    else if (item.type === "Area") icon = "📍";
    else if (item.type === "Landmark") icon = "🎓";
    else if (item.type === "Address") icon = "🏠";
    else if (item.type === "Property Type") icon = "🏷️";
    else if (item.type === "Pincode") icon = "📮";

    html += `
      <div class="suggestion-item" onclick="window.selectSuggestion('${item.label.replace(/'/g, "\\'")}', '${item.type}')">
        <span>${icon} ${item.label}</span>
        <small class="suggestion-tag-type">${item.type}</small>
      </div>
    `;
  });

  box.innerHTML = html;
  box.style.display = "block";
};

// Select suggestion item (activates manual location filter if Area/City/Landmark clicked)
window.selectSuggestion = function (text, type) {
  if (type === "Area" || type === "City" || type === "Landmark") {
    window.selectManualLocation(text, type);
    const input = document.getElementById("searchInput");
    if (input) input.value = "";
    window.activeSearchQuery = "";
  } else {
    window.addSearchTag(text);
  }
  const box = document.getElementById("suggestionsDropdown");
  if (box) box.style.display = "none";
};

// Add Tag Chip
window.addSearchTag = function (tagText) {
  const cleanTag = tagText.trim();
  if (!cleanTag) return;

  if (!window.activeSearchTags.includes(cleanTag)) {
    window.activeSearchTags.push(cleanTag);
    window.renderSearchChips();
  }

  const input = document.getElementById("searchInput");
  if (input) input.value = "";
  window.activeSearchQuery = "";

  const box = document.getElementById("suggestionsDropdown");
  if (box) box.style.display = "none";

  window.updateClearButtonState();
  executeGlobalFilter();
};

// Remove Tag Chip
window.removeSearchTag = function (index) {
  window.activeSearchTags.splice(index, 1);
  window.renderSearchChips();
  window.updateClearButtonState();
  executeGlobalFilter();
};

// Render Tag Chips
window.renderSearchChips = function () {
  const container = document.getElementById("searchChipsContainer");
  if (!container) return;

  container.innerHTML = "";
  window.activeSearchTags.forEach((tag, idx) => {
    const chip = document.createElement("div");
    chip.className = "search-chip";
    chip.innerHTML = `
      <span>${tag}</span>
      <span class="chip-remove" onclick="window.removeSearchTag(${idx})">✕</span>
    `;
    container.appendChild(chip);
  });
};

// Text + Multi-Tag Search Filter Logic (Matches building name, type, and manual address fields: building.area, building.city, building.address, building.landmark, building.pincode)
function applyTextSearchFilter(roomsList, query, tags) {
  let filtered = roomsList;

  const matchFilterTerm = (room, term) => {
    if (!term) return true;
    const cleanTerm = normalizeLocationString(term);
    if (!cleanTerm) return true;
    const tokens = cleanTerm.split(" ").filter(w => w.length > 0);

    const loc = getPropertyLocationData(room);
    const houseName = normalizeLocationString(room.houseName || room.name || "");
    const pgType = normalizeLocationString(room.pgType || room.type || "");
    const normArea = normalizeLocationString(loc.area);
    const normCity = normalizeLocationString(loc.city);
    const normAddress = normalizeLocationString(loc.address);
    const normLandmark = normalizeLocationString(loc.landmark);
    const normPincode = (loc.pincode || "").trim();
    const searchable = `${houseName} ${pgType} ${normalizeLocationString(loc.searchableText)}`;

    // 1. Direct whole-string match in searchable text or specific manual address fields
    if (searchable.includes(cleanTerm)) return true;
    if (normArea && (normArea.includes(cleanTerm) || cleanTerm.includes(normArea))) return true;
    if (normCity && (normCity.includes(cleanTerm) || cleanTerm.includes(normCity))) return true;
    if (normLandmark && (normLandmark.includes(cleanTerm) || cleanTerm.includes(normLandmark))) return true;
    if (normAddress && normAddress.includes(cleanTerm)) return true;
    if (normPincode && (normPincode === term.trim() || normPincode.includes(term.trim()))) return true;

    // 2. All tokens match in searchable text
    if (tokens.length > 1 && tokens.every(t => searchable.includes(t))) return true;

    return false;
  };

  if (tags && tags.length > 0) {
    filtered = filtered.filter(room => {
      return tags.every(tag => matchFilterTerm(room, tag));
    });
  }

  if (query) {
    filtered = filtered.filter(room => {
      return matchFilterTerm(room, query);
    });
  }

  return filtered;
}

// Clear Search Input & Chips
window.clearSearchInput = function () {
  const searchInput = document.getElementById("searchInput");
  if (searchInput) searchInput.value = "";
  window.activeSearchQuery = "";
  window.activeSearchTags = [];
  window.renderSearchChips();

  const box = document.getElementById("suggestionsDropdown");
  if (box) box.style.display = "none";

  window.updateClearButtonState();
  executeGlobalFilter();
};

// Clear Button Dynamic Visibility
window.updateClearButtonState = function () {
  const clearBtn = document.getElementById("clearSearchBtn");
  if (clearBtn) {
    if (window.activeSearchQuery.length > 0 || window.activeSearchTags.length > 0) {
      clearBtn.style.display = "block";
    } else {
      clearBtn.style.display = "none";
    }
  }
};

// Hide Suggestions when clicking outside
document.addEventListener("click", function (e) {
  const box = document.getElementById("suggestionsDropdown");
  const input = document.getElementById("searchInput");
  if (box && input && !box.contains(e.target) && !input.contains(e.target)) {
    box.style.display = "none";
  }
});

// ==========================================
// 🔀 4. UNIFIED GLOBAL FILTER ENGINE
// ==========================================
window.hasActivePropertyFilter = function () {
  return Boolean(
    window.activeSelectedCategory ||
    window.activeSearchQuery ||
    (window.activeSearchTags && window.activeSearchTags.length > 0) ||
    window.isShowingFavoritesOnly ||
    window.activeManualLocation ||
    window.isNearMeActive
  );
};

window.refreshActiveFilterResults = function () {
  if (window.hasActivePropertyFilter()) {
    executeGlobalFilter();
  }
};

function executeGlobalFilter() {
  if (
    window.hasActivePropertyFilter() &&
    typeof window.hasMoreFirestoreProperties === "function" &&
    window.hasMoreFirestoreProperties() &&
    typeof window.ensureAllPropertiesLoadedForFilter === "function"
  ) {
    window.ensureAllPropertiesLoadedForFilter();
  }
  let filteredRooms = Object.values(window.allFetchedRooms);

  if (window.activeSelectedCategory) {
    filteredRooms = applyCategoryFilter(filteredRooms, window.activeSelectedCategory);
  }

  if (window.activeSearchQuery || window.activeSearchTags.length > 0) {
    filteredRooms = applyTextSearchFilter(filteredRooms, window.activeSearchQuery, window.activeSearchTags);
  }

  if (window.isShowingFavoritesOnly) {
    filteredRooms = filteredRooms.filter(room => window.favoriteRoomIds.has(room.id));
  }

  // Location filtering & GPS distance sorting
  if (window.activeManualLocation) {
    filteredRooms = applyManualLocationFilter(filteredRooms, window.activeManualLocation);
  }
  if (window.isNearMeActive && window.userCurrentLocation) {
    filteredRooms = applyNearMeFilter(filteredRooms, window.userCurrentLocation);
  } else if (!window.activeManualLocation) {
    updateNearMeStatusBanner(null);
  }

  window.renderRoomsOnDOM(filteredRooms);
}

// ==========================================
// 💛 5. FAVORITE SYSTEM ENGINE & STORAGE
// ==========================================
window.isShowingFavoritesOnly = false;
const savedFavorites = JSON.parse(localStorage.getItem("userFavorites") || "[]");
window.favoriteRoomIds = new Set(savedFavorites);

window.updateFavBadgeCount = function () {
  const countBadge = document.getElementById("favCount");
  if (countBadge) {
    countBadge.innerText = `(${window.favoriteRoomIds.size})`;
  }
};

window.toggleFavIcon = function (btnElement, roomId, event) {
  if (event) event.stopPropagation();

  if (window.favoriteRoomIds.has(roomId)) {
    window.favoriteRoomIds.delete(roomId);
  } else {
    window.favoriteRoomIds.add(roomId);
  }

  localStorage.setItem("userFavorites", JSON.stringify(Array.from(window.favoriteRoomIds)));

  const matchingButtons = document.querySelectorAll(`.fav-btn-${roomId}`);
  matchingButtons.forEach(btn => {
    btn.innerText = window.favoriteRoomIds.has(roomId) ? "❤️" : "💛";
  });

  window.updateFavBadgeCount();

  if (window.isShowingFavoritesOnly) {
    window.showFavoriteRooms();
  }
};

window.showFavoriteRooms = function () {
  window.isShowingFavoritesOnly = true;
  executeGlobalFilter();

  const container = document.getElementById("roomList");
  if (container) {
    let existingHeader = document.getElementById("favViewHeader");
    if (!existingHeader) {
      existingHeader = document.createElement("div");
      existingHeader.id = "favViewHeader";
      existingHeader.style.cssText = "grid-column: 1/-1; display: flex; justify-content: space-between; align-items: center; background: #ffffff; padding: 12px 20px; border-radius: 12px; margin-bottom: 15px; box-shadow: 0 2px 8px rgba(0,0,0,0.06); border: 1px solid #e2e8f0;";
      container.parentNode.insertBefore(existingHeader, container);
    }

    const count = Object.values(window.allFetchedRooms).filter(room => window.favoriteRoomIds.has(room.id)).length;
    const backLbl = typeof window.t === "function" ? window.t("back") : "Back";
    existingHeader.innerHTML = `
      <button type="button" class="app-back-btn" onclick="window.resetFavoritesView()">
        <span class="app-back-icon">←</span> <span data-i18n="back">${backLbl}</span>
      </button>
      <div style="font-weight: 600; color: #2d3748; font-size: 16px; display: flex; align-items: center; gap: 8px;">
        ❤️ Your Favorite Properties (${count})
      </div>
    `;
  }
};

window.resetFavoritesView = function () {
  window.isShowingFavoritesOnly = false;
  const favHeader = document.getElementById("favViewHeader");
  if (favHeader) favHeader.remove();
  executeGlobalFilter();
};

// ==========================================
// 🏢 5.5 DYNAMIC ROOM CONFIGURATION & LIVE VACANCY ENGINE
// ==========================================
function normalizeStandardCategoryName(rawCategory) {
  if (!rawCategory) return "Unit";
  const s = String(rawCategory).trim().replace(/\s+/g, " ");
  const bhkMatch = s.match(/^([1-9]\d*)\s*B\s*H\s*K(?:\s*FLAT)?$/i);
  if (bhkMatch) return `${bhkMatch[1]}BHK Flat`;
  const rkMatch = s.match(/^([1-9]\d*)\s*R\s*K(?:\s*FLAT)?$/i);
  if (rkMatch) return `${rkMatch[1]}RK Flat`;
  if (/^single(?:\s*(?:room|bed))?$/i.test(s) || /^singleroom$/i.test(s)) return "Single Bed";
  if (/^double(?:\s*(?:room|bed))?$/i.test(s) || /^doubleroom$/i.test(s)) return "Double Bed";
  if (/^triple(?:\s*(?:room|bed))?$/i.test(s) || /^tripleroom$/i.test(s)) return "Triple Bed";
  if (/boys\s*pg/i.test(s)) return "Boys PG";
  if (/girls\s*pg/i.test(s)) return "Girls PG";
  if (/living\s*pg|coliving/i.test(s)) return "Living PG";
  return s.split(" ").map((w) => {
    if (/^\d+(?:BHK|RK)$/i.test(w)) return w.toUpperCase();
    if (/^(PG|AC)$/i.test(w)) return w.toUpperCase();
    return w.charAt(0).toUpperCase() + w.slice(1).toLowerCase();
  }).join(" ");
}

function formatPgTypeLabel(rawType) {
  const s = String(rawType || "").trim();
  if (!s) return "Standard PG";
  if (/boys/i.test(s)) return "Boys PG";
  if (/girls/i.test(s)) return "Girls PG";
  if (/living|coliving/i.test(s)) return "Living PG";
  return /\bPG$/i.test(s) ? s : `${s} PG`;
}

function getPgTypeI18nKey(label) {
  if (label === "Boys PG") return "cat_boys_pg";
  if (label === "Girls PG") return "cat_girls_pg";
  if (label === "Living PG") return "cat_living_pg";
  return "";
}

function resolveRoomPrefix(typeName, rawPrefix) {
  const upper = String(typeName || "").toUpperCase();
  if (upper.includes("DOUBLE")) return { prefix: "DR ", legacyPrefix: rawPrefix || "DR-" };
  if (upper.includes("TRIPLE")) return { prefix: "TR ", legacyPrefix: rawPrefix || "TR-" };
  if (upper.includes("SINGLE")) return { prefix: "SR ", legacyPrefix: rawPrefix || "SR-" };
  if (rawPrefix && /^RM/i.test(rawPrefix)) return { prefix: rawPrefix.replace(/-$/, "") + " ", legacyPrefix: rawPrefix };
  return { prefix: "SR ", legacyPrefix: rawPrefix || "SR-" };
}

function extractConfiguredConfigs(building) {
  if (!building) return [];
  const configuredConfigs = [];

  if (Array.isArray(building.configuredRoomTypes)) {
    building.configuredRoomTypes.forEach(c => {
      const count = Number(c.totalCount || c.total || c.units || 0);
      if (count > 0) {
        const typeName = normalizeStandardCategoryName(c.type || c.roomType || c.name || "Unit");
        const isFlat = typeName.toUpperCase().includes("FLAT") || typeName.toUpperCase().includes("BHK");
        const roomPfx = isFlat ? { prefix: "Flat ", legacyPrefix: c.prefix || "Flat-" } : resolveRoomPrefix(typeName, c.prefix);
        configuredConfigs.push({
          type: isFlat ? "Flat" : "Room",
          category: typeName,
          totalCount: count,
          rent: Number(c.rent || c.price || 0),
          prefix: roomPfx.prefix,
          legacyPrefix: roomPfx.legacyPrefix
        });
      }
    });
  } else if (building.configuredRoomTypes && typeof building.configuredRoomTypes === 'object') {
    Object.keys(building.configuredRoomTypes).forEach(key => {
      const c = building.configuredRoomTypes[key];
      const count = Number(c.totalCount || c.total || c.units || 0);
      if (count > 0) {
        const typeName = normalizeStandardCategoryName(c.type || c.roomType || key);
        const isFlat = typeName.toUpperCase().includes("FLAT") || typeName.toUpperCase().includes("BHK");
        const roomPfx = isFlat ? { prefix: "Flat ", legacyPrefix: c.prefix || "Flat-" } : resolveRoomPrefix(typeName, c.prefix);
        configuredConfigs.push({
          type: isFlat ? "Flat" : "Room",
          category: typeName,
          totalCount: count,
          rent: Number(c.rent || c.price || 0),
          prefix: roomPfx.prefix,
          legacyPrefix: roomPfx.legacyPrefix
        });
      }
    });
  }

  if (configuredConfigs.length === 0 && Array.isArray(building.roomTypes)) {
    building.roomTypes.forEach(c => {
      const count = Number(c.totalCount || c.total || c.units || 0);
      if (count > 0) {
        const typeName = normalizeStandardCategoryName(c.name || c.roomType || c.type || "Unit");
        const isFlat = typeName.toUpperCase().includes("FLAT") || typeName.toUpperCase().includes("BHK");
        const roomPfx = isFlat ? { prefix: "Flat ", legacyPrefix: c.prefix || "Flat-" } : resolveRoomPrefix(typeName, c.prefix);
        configuredConfigs.push({
          type: isFlat ? "Flat" : "Room",
          category: typeName,
          totalCount: count,
          rent: Number(c.rent || c.price || 0),
          prefix: roomPfx.prefix,
          legacyPrefix: roomPfx.legacyPrefix
        });
      }
    });
  }

  if (configuredConfigs.length === 0 && building.inventory) {
    const inv = building.inventory;
    if (inv.flats) {
      const flatOrder = ['bhk1', 'bhk2', 'bhk3'];
      const flatKeys = Object.keys(inv.flats).sort((a, b) => {
        const ia = flatOrder.indexOf(a);
        const ib = flatOrder.indexOf(b);
        if (ia !== -1 && ib !== -1) return ia - ib;
        if (ia !== -1) return -1;
        if (ib !== -1) return 1;
        return a.localeCompare(b, undefined, { numeric: true });
      });
      flatKeys.forEach(k => {
        const item = inv.flats[k];
        const tot = Number(item?.total || item?.totalCount || 0);
        if (tot > 0) {
          const catName = normalizeStandardCategoryName(item.name || (k === 'bhk1' ? '1BHK Flat' : k === 'bhk2' ? '2BHK Flat' : k === 'bhk3' ? '3BHK Flat' : k));
          const legacyPrefix = k === 'bhk1' ? 'Flat-' : k === 'bhk2' ? 'Flat-2-' : k === 'bhk3' ? 'Flat-3-' : `Flat-${k.replace(/[^a-zA-Z0-9]/g, '')}-`;
          configuredConfigs.push({
            type: "Flat",
            category: catName,
            totalCount: tot,
            rent: Number(item.rent || 0),
            prefix: "Flat ",
            legacyPrefix: legacyPrefix
          });
        }
      });
    }
    if (inv.rooms) {
      const roomOrder = ['single', 'double', 'triple'];
      const roomKeys = Object.keys(inv.rooms).sort((a, b) => {
        const ia = roomOrder.indexOf(a);
        const ib = roomOrder.indexOf(b);
        if (ia !== -1 && ib !== -1) return ia - ib;
        if (ia !== -1) return -1;
        if (ib !== -1) return 1;
        return a.localeCompare(b, undefined, { numeric: true });
      });
      roomKeys.forEach(k => {
        const item = inv.rooms[k];
        const tot = Number(item?.total || item?.totalCount || 0);
        if (tot > 0) {
          const catName = normalizeStandardCategoryName(item.name || (k === 'single' ? 'Single Bed' : k === 'double' ? 'Double Bed' : k === 'triple' ? 'Triple Bed' : k));
          const prefix = k === 'single' ? 'SR ' : k === 'double' ? 'DR ' : k === 'triple' ? 'TR ' : `RM-${k.replace(/[^a-zA-Z0-9]/g, '')} `;
          const legacyPrefix = k === 'single' ? 'SR-' : k === 'double' ? 'DR-' : k === 'triple' ? 'TR-' : `RM-${k.replace(/[^a-zA-Z0-9]/g, '')}-`;
          configuredConfigs.push({
            type: "Room",
            category: catName,
            totalCount: tot,
            rent: Number(item.rent || 0),
            prefix: prefix,
            legacyPrefix: legacyPrefix
          });
        }
      });
    }
  }

  if (configuredConfigs.length === 0) {
    const rootTotal = Number(building.totalCount || building.totalRooms || building.totalUnits || 0);
    if (rootTotal > 0) {
      const isFlat = String(building.pgType || building.type || '').toUpperCase().includes("FLAT");
      configuredConfigs.push({
        type: isFlat ? "Flat" : "Room",
        category: normalizeStandardCategoryName(building.pgType || (isFlat ? "1BHK Flat" : "Single Bed")),
        totalCount: rootTotal,
        rent: Number(building.roomPrice || building.rent || 0),
        prefix: isFlat ? "Flat " : "SR ",
        legacyPrefix: isFlat ? "Flat-" : "SR-"
      });
    }
  }

  return configuredConfigs;
}

function formatShortRoomType(category) {
  if (!category) return "Unit";
  return normalizeStandardCategoryName(category);
}

function doesBookingMatchUnit(booking, unit) {
  const bRoom = (booking.roomDesignation || booking.roomNumber || booking.roomNo || "").toLowerCase().replace(/[\s\-_]/g, "");
  if (!bRoom) return false;

  const normUnit = unit.number.toLowerCase().replace(/[\s\-_]/g, "");
  const normRaw = unit.rawNumber.toLowerCase();
  const rawIdx = String(unit.rawIndex);

  if (bRoom === normUnit) return true;

  if (unit.legacyNumber) {
    const normLegacy = unit.legacyNumber.toLowerCase().replace(/[\s\-_]/g, "");
    const normLegacyNoPad = unit.legacyNumber.replace(/\d*$/, "") + String(unit.categoryIndex);
    if (bRoom === normLegacy || bRoom === normLegacyNoPad.toLowerCase().replace(/[\s\-_]/g, "")) {
      return true;
    }
  }

  if (unit.type === "Flat") {
    if (bRoom === "flat" + rawIdx || bRoom === "flat" + normRaw) return true;
  } else {
    const uCat = (unit.category || "").toUpperCase();
    const uNum = unit.number.toUpperCase();
    if ((uCat.includes("SINGLE") || uNum.startsWith("SR")) && (bRoom === "sr" + rawIdx || bRoom === "sr" + normRaw)) return true;
    if ((uCat.includes("DOUBLE") || uNum.startsWith("DR")) && (bRoom === "dr" + rawIdx || bRoom === "dr" + normRaw)) return true;
    if ((uCat.includes("TRIPLE") || uNum.startsWith("TR")) && (bRoom === "tr" + rawIdx || bRoom === "tr" + normRaw)) return true;
  }

  if ((bRoom === normRaw || bRoom === rawIdx) && (booking.roomType || "").toLowerCase() === unit.type.toLowerCase()) {
    return true;
  }

  return false;
}

function computeBuildingVacancy(building, buildingBookings = []) {
  const configuredConfigs = extractConfiguredConfigs(building);
  const unitsList = [];
  let flatGlobalCounter = 0;

  configuredConfigs.forEach(cfg => {
    const isFlat = cfg.type === "Flat";
    for (let i = 1; i <= cfg.totalCount; i++) {
      const unitIndex = isFlat ? ++flatGlobalCounter : i;
      const padNum = String(unitIndex).padStart(2, '0');
      const unitNumber = `${cfg.prefix}${padNum}`;
      const legacyPad = String(i).padStart(2, '0');
      const legacyNumber = cfg.legacyPrefix ? `${cfg.legacyPrefix}${legacyPad}` : null;
      unitsList.push({
        number: unitNumber,
        rawNumber: padNum,
        rawIndex: unitIndex,
        categoryIndex: i,
        legacyNumber: legacyNumber,
        type: cfg.type,
        category: cfg.category,
        rent: cfg.rent,
        isOccupied: false
      });
    }
  });

  const matchedBookingIds = new Set();
  unitsList.forEach(unit => {
    const match = buildingBookings.find(b => {
      if (matchedBookingIds.has(b.id)) return false;
      const st = (b.status || "Active").toLowerCase();
      const rStatus = (b.roomStatus || "").toLowerCase();
      if (st === "deleted" || st === "vacated" || st === "cancelled" || st === "inactive" || rStatus === "vacant" || b.isActive === false) return false;
      return doesBookingMatchUnit(b, unit);
    });

    if (match) {
      matchedBookingIds.add(match.id);
      unit.isOccupied = true;
    }
  });

  const vacantByType = {};
  configuredConfigs.forEach(cfg => {
    const cat = cfg.category || cfg.type;
    vacantByType[cat] = 0;
  });

  unitsList.forEach(u => {
    if (!u.isOccupied) {
      const cat = u.category || u.type || "Unit";
      vacantByType[cat] = (vacantByType[cat] || 0) + 1;
    }
  });

  return { configuredConfigs, unitsList, vacantByType };
}

// ==========================================
// 📺 6. HOME PAGE GRID RENDERER (Dynamic Responsive Batching + Infinite Scroll)
// ==========================================
window.getDynamicBatchLimit = function () {
  const screenHeight = window.innerHeight || document.documentElement.clientHeight || 800;
  const screenWidth = window.innerWidth || document.documentElement.clientWidth || 1024;

  // Smaller screens (Mobile): fixed initial limit of 4
  if (screenWidth <= 768 || screenHeight < 650) {
    return 4;
  }

  // Larger screens (Tablets, Desktop): scale dynamically with window.innerHeight (e.g., 6 to 8+)
  return Math.min(12, Math.max(6, Math.round(screenHeight / 135)));
};

const roomPaginationState = {
  queue: [],
  cursor: 0,
  observer: null,
  isAppending: false,
  autoFillRafId: null
};

function getRoomSentinelEl() {
  return document.getElementById("roomListSentinel");
}

function disconnectRoomSentinelObserver() {
  if (roomPaginationState.observer) {
    roomPaginationState.observer.disconnect();
    roomPaginationState.observer = null;
  }
  if (roomPaginationState.autoFillRafId !== null) {
    cancelAnimationFrame(roomPaginationState.autoFillRafId);
    roomPaginationState.autoFillRafId = null;
  }
}

function updateRoomSentinelUI(isLoading, hasMore) {
  const sentinel = getRoomSentinelEl();
  if (!sentinel) return;

  if (isLoading) {
    sentinel.style.display = "flex";
    sentinel.innerHTML = `
      <div class="sentinel-loader">
        <span class="sentinel-spinner"></span>
        <span data-i18n="loading_properties">Loading properties...</span>
      </div>
    `;
  } else if (hasMore) {
    sentinel.style.display = "flex";
    sentinel.innerHTML = "";
  } else {
    sentinel.style.display = "none";
    sentinel.innerHTML = "";
  }
}

function hasMoreRoomsToLoad() {
  if (roomPaginationState.cursor < roomPaginationState.queue.length) {
    return true;
  }
  if (!window.hasActivePropertyFilter() && typeof window.hasMoreFirestoreProperties === "function") {
    return window.hasMoreFirestoreProperties();
  }
  return false;
}

function buildRoomCardElement(item) {
  let price = item.roomPrice || "N/A";
  if (!item.roomPrice && item.inventory) {
    const firstRoomWithRent = Object.values(item.inventory.rooms || {}).find(r => r && Number(r.total || 0) > 0 && r.rent);
    const firstFlatWithRent = Object.values(item.inventory.flats || {}).find(f => f && Number(f.total || 0) > 0 && f.rent);
    price = item.inventory.rooms?.single?.rent
      || item.inventory.rooms?.double?.rent
      || item.inventory.rooms?.triple?.rent
      || firstRoomWithRent?.rent
      || item.inventory.flats?.bhk1?.rent
      || item.inventory.flats?.bhk2?.rent
      || item.inventory.flats?.bhk3?.rent
      || firstFlatWithRent?.rent
      || "N/A";
  }

  const currentFavIcon = window.favoriteRoomIds.has(item.id) ? "❤️" : "💛";

  // 🟢 DYNAMIC VACANCY BREAKDOWN: Compare building configuration against active bookings
  const itemBookings = (window.allActiveBookings || []).filter(bk => {
    if (bk.propertyId === item.id || bk.buildingId === item.id) {
      const st = (bk.status || "Active").toLowerCase();
      const rStatus = (bk.roomStatus || "").toLowerCase();
      return st !== "vacated" && st !== "cancelled" && st !== "inactive" && st !== "deleted" && rStatus !== "vacant" && bk.isActive !== false;
    }
    return false;
  });

  const { unitsList, vacantByType } = computeBuildingVacancy(item, itemBookings);

  const vacantItems = Object.keys(vacantByType)
    .filter(cat => vacantByType[cat] > 0)
    .map(cat => ({
      rawCategory: cat,
      name: formatShortRoomType(cat),
      count: vacantByType[cat]
    }));

  // Sort descending by vacancy count (e.g. Single Room (20) | 2 BHK (2))
  vacantItems.sort((a, b) => b.count - a.count);

  let vacantTagHtml = '';
  if (vacantItems.length > 0) {
    const vacantWord = typeof window.t === "function" ? window.t("vacant") : "Vacant"; const summaryStr = vacantItems.map(it => `<button type="button" class="b-vacant-item-chip" data-category="${String(it.rawCategory || '').replace(/"/g, '&quot;')}">${it.name} (${it.count} <span data-i18n="vacant">${vacantWord}</span>)</button>`).join(' <span class="b-vacant-sep">|</span> ');
    vacantTagHtml = `
      <div class="b-vacant-summary-tag">
        <span class="b-vacant-dot">🟢</span>
        <span class="b-vacant-tag-text">${summaryStr}</span>
      </div>
    `;
  } else if (unitsList.length > 0) {
    const fullOccTxt = typeof window.t === "function" ? window.t("fully_occupied") : "Fully Occupied (0 Vacant)";
    vacantTagHtml = `
      <div class="b-vacant-summary-tag is-empty">
        <span class="b-vacant-dot">⚪</span>
        <span class="b-vacant-tag-text" data-i18n="fully_occupied">${fullOccTxt}</span>
      </div>
    `;
  } else {
    const noUnitsTxt = typeof window.t === "function" ? window.t("no_units_configured") : "No Units Configured";
    vacantTagHtml = `
      <div class="b-vacant-summary-tag is-empty">
        <span class="b-vacant-dot">⚪</span>
        <span class="b-vacant-tag-text" data-i18n="no_units_configured">${noUnitsTxt}</span>
      </div>
    `;
  }

  const locData = getPropertyLocationData(item);

  let nearMeBadgeHtml = '';
  if (window.activeManualLocation) {
    const matchBadge = item._matchedLocationField || `In ${locData.area || locData.city || window.activeManualLocation}`;
    nearMeBadgeHtml = `
      <div class="near-me-distance-badge" style="background: #eff6ff; color: #1d4ed8; border: 1px solid #bfdbfe;">
        📍 ${matchBadge}
      </div>
    `;
  } else if (window.isNearMeActive && Number.isFinite(item._calculatedDistance)) {
    const distStr = item._calculatedDistance < 1
      ? `${Math.round(item._calculatedDistance * 1000)} m away`
      : `${item._calculatedDistance.toFixed(1)} km away`;
    nearMeBadgeHtml = `
      <div class="near-me-distance-badge">
        📍 ${distStr}
      </div>
    `;
  } else if (window.activeSearchQuery) {
    const normQ = normalizeLocationString(window.activeSearchQuery);
    if (locData.area && normalizeLocationString(locData.area).includes(normQ)) {
      nearMeBadgeHtml = `
        <div class="near-me-distance-badge" style="background: #f0fdf4; color: #15803d; border: 1px solid #bbf7d0;">
          📍 Area: ${locData.area}
        </div>
      `;
    } else if (locData.city && normalizeLocationString(locData.city).includes(normQ)) {
      nearMeBadgeHtml = `
        <div class="near-me-distance-badge" style="background: #f0fdf4; color: #15803d; border: 1px solid #bbf7d0;">
          📍 City: ${locData.city}
        </div>
      `;
    } else if (locData.landmark && normalizeLocationString(locData.landmark).includes(normQ)) {
      nearMeBadgeHtml = `
        <div class="near-me-distance-badge" style="background: #f0fdf4; color: #15803d; border: 1px solid #bbf7d0;">
          📍 Near: ${locData.landmark}
        </div>
      `;
    }
  }

  const card = document.createElement("div");
  card.className = "card card-batch-enter";
  card.style.cssText = "cursor: pointer; position: relative;";
  card.addEventListener("click", () => window.handleRoomClick(item.id));

  card.innerHTML = `
    <button class="card-fav-btn fav-btn-${item.id}" 
            style="position: absolute; top: 10px; right: 10px; background: rgba(255, 255, 255, 0.9); border: none; border-radius: 50%; width: 36px; height: 36px; font-size: 18px; cursor: pointer; z-index: 5; display: flex; align-items: center; justify-content: center; box-shadow: 0 2px 6px rgba(0,0,0,0.15);">
      ${currentFavIcon}
    </button>
    <img src="${item.mainPhotoUrl || "https://via.placeholder.com/400x300?text=Property+Photo"}" alt="${item.houseName || 'Property'}" loading="lazy" decoding="async">
    <div class="card-content">
      <div class="price">₹${price}<span data-i18n="per_month">${typeof window.t === "function" ? window.t("per_month") : "/month"}</span></div>
      <div class="pg-type">${(() => { const lbl = formatPgTypeLabel(item.pgType); const key = getPgTypeI18nKey(lbl); const txt = (key && typeof window.t === "function") ? window.t(key) : lbl; return key ? `<span data-i18n="${key}">${txt}</span>` : txt; })()} • ${item.houseName || "Hub"}</div>
      <div class="card-location" title="${locData.displayLocation}${locData.landmark ? ' • Landmark: ' + locData.landmark : ''}${locData.address ? ' • ' + locData.address : ''}">📍 ${locData.displayLocation}</div>
      ${vacantTagHtml}
      ${nearMeBadgeHtml}
    </div>
  `;

  const favBtn = card.querySelector(".card-fav-btn");
  if (favBtn) {
    favBtn.addEventListener("click", (event) => {
      window.toggleFavIcon(favBtn, item.id, event);
    });
  }

  card.querySelectorAll(".b-vacant-item-chip").forEach((chipBtn) => {
    chipBtn.addEventListener("click", (event) => {
      event.stopPropagation();
      const targetCat = chipBtn.getAttribute("data-category");
      window.handleRoomClick(item.id, targetCat);
    });
  });

  return card;
}

function buildRoomSkeletonCard() {
  const card = document.createElement("div");
  card.className = "card skeleton-card";
  card.setAttribute("aria-hidden", "true");
  card.innerHTML = `
    <div class="skeleton-img-box skeleton-shimmer"></div>
    <div class="skeleton-content">
      <div class="skeleton-line skeleton-price-bar skeleton-shimmer"></div>
      <div class="skeleton-line skeleton-title-line-1 skeleton-shimmer"></div>
      <div class="skeleton-line skeleton-title-line-2 skeleton-shimmer"></div>
    </div>
  `;
  return card;
}

window.removeRoomSkeletons = function () {
  const gridEl = document.getElementById("roomList");
  if (!gridEl) return;
  const skeletons = gridEl.querySelectorAll(".skeleton-card");
  skeletons.forEach((node) => node.remove());
};

window.showRoomSkeletons = function (count, options = {}) {
  const gridEl = document.getElementById("roomList");
  if (!gridEl) return;
  const { replaceExisting = false } = options;

  window.removeRoomSkeletons();
  if (replaceExisting) {
    gridEl.replaceChildren();
  }

  const targetCount = Math.min(8, Math.max(4, Number(count) || window.getDynamicBatchLimit()));
  const fragment = document.createDocumentFragment();
  for (let i = 0; i < targetCount; i++) {
    fragment.appendChild(buildRoomSkeletonCard());
  }
  gridEl.appendChild(fragment);
};

function appendRoomCardsFragment(gridEl, items) {
  if (!gridEl || !items || items.length === 0) return;
  const fragment = document.createDocumentFragment();
  items.forEach((item) => {
    window.allFetchedRooms[item.id] = item;
    fragment.appendChild(buildRoomCardElement(item));
  });
  gridEl.appendChild(fragment);
}

async function loadNextRoomBatch() {
  if (roomPaginationState.isAppending) return;
  const gridEl = document.getElementById("roomList");
  if (!gridEl) return;

  const batchLimit = window.getDynamicBatchLimit();

  if (roomPaginationState.cursor < roomPaginationState.queue.length) {
    roomPaginationState.isAppending = true;
    try {
      const nextSlice = roomPaginationState.queue.slice(
        roomPaginationState.cursor,
        roomPaginationState.cursor + batchLimit
      );
      roomPaginationState.cursor += nextSlice.length;
      appendRoomCardsFragment(gridEl, nextSlice);
      window.updateFavBadgeCount();
    } finally {
      roomPaginationState.isAppending = false;
    }

    const more = hasMoreRoomsToLoad();
    updateRoomSentinelUI(false, more);
    if (more) {
      attachRoomSentinelObserver();
      scheduleViewportAutoFillCheck();
    } else {
      disconnectRoomSentinelObserver();
    }
    return;
  }

  if (
    !window.hasActivePropertyFilter() &&
    typeof window.loadMorePropertiesBatch === "function" &&
    typeof window.hasMoreFirestoreProperties === "function" &&
    window.hasMoreFirestoreProperties()
  ) {
    roomPaginationState.isAppending = true;
    updateRoomSentinelUI(false, true);
    window.showRoomSkeletons(Math.min(8, Math.max(4, batchLimit)), { replaceExisting: false });
    try {
      await window.loadMorePropertiesBatch(batchLimit);
    } finally {
      window.removeRoomSkeletons();
      roomPaginationState.isAppending = false;
    }
  } else {
    disconnectRoomSentinelObserver();
    updateRoomSentinelUI(false, false);
  }
}

function scheduleViewportAutoFillCheck() {
  if (roomPaginationState.autoFillRafId !== null) {
    cancelAnimationFrame(roomPaginationState.autoFillRafId);
  }
  roomPaginationState.autoFillRafId = requestAnimationFrame(() => {
    roomPaginationState.autoFillRafId = null;
    const homePage = document.getElementById("homePage");
    if (homePage && homePage.style.display === "none") return;
    if (roomPaginationState.isAppending || !hasMoreRoomsToLoad()) return;

    const screenHeight = window.innerHeight || document.documentElement.clientHeight;
    const contentHeight = document.documentElement.scrollHeight;
    const sentinel = getRoomSentinelEl();
    const sentinelTop = sentinel ? sentinel.getBoundingClientRect().top : Infinity;

    if (contentHeight <= screenHeight || sentinelTop <= screenHeight + 40) {
      loadNextRoomBatch();
    }
  });
}

function attachRoomSentinelObserver() {
  disconnectRoomSentinelObserver();
  const sentinel = getRoomSentinelEl();
  if (!sentinel || !hasMoreRoomsToLoad()) return;
  if (typeof IntersectionObserver !== "function") return;

  roomPaginationState.observer = new IntersectionObserver(
    (entries) => {
      const entry = entries[0];
      if (!entry || !entry.isIntersecting) return;
      const homePage = document.getElementById("homePage");
      if (homePage && homePage.style.display === "none") return;
      loadNextRoomBatch();
    },
    { root: null, rootMargin: "200px 0px", threshold: 0.01 }
  );

  roomPaginationState.observer.observe(sentinel);
}

window.appendRoomsBatchOnDOM = (items, options = {}) => {
  const gridEl = document.getElementById("roomList");
  if (!gridEl) return;

  window.removeRoomSkeletons();
  const { isInitial = false, hasMore = false } = options;

  if (window.hasActivePropertyFilter() && !isInitial) {
    return;
  }

  if (isInitial) {
    disconnectRoomSentinelObserver();
    gridEl.replaceChildren();
    roomPaginationState.queue = [];
    roomPaginationState.cursor = 0;

    if ((!items || items.length === 0) && !hasMore) {
      window.renderRoomsOnDOM([]);
      return;
    }
  }

  if (items && items.length > 0) {
    appendRoomCardsFragment(gridEl, items);
    window.updateFavBadgeCount();
  }

  if (typeof window.syncDynamicCategoryChips === "function") {
    window.syncDynamicCategoryChips();
  }

  const more = hasMore || hasMoreRoomsToLoad();
  updateRoomSentinelUI(false, more);

  if (more) {
    attachRoomSentinelObserver();
    scheduleViewportAutoFillCheck();
  } else {
    disconnectRoomSentinelObserver();
  }
};

window.renderRoomsOnDOM = (e => {
  let t = document.getElementById("roomList");
  if (!t) return;

  disconnectRoomSentinelObserver();
  window.removeRoomSkeletons();
  t.replaceChildren();
  roomPaginationState.queue = Array.isArray(e) ? e : [];
  roomPaginationState.cursor = 0;

  if (!e || e.length === 0) {
    if (window.isShowingFavoritesOnly) {
      t.innerHTML = `
        <div style="grid-column: 1/-1; text-align: center; padding: 40px 20px; background: white; border-radius: 16px; border: 1px dashed #cbd5e1; margin: 15px 0;">
          <div style="font-size: 36px; margin-bottom: 8px;">❤️</div>
          <h3 style="margin: 0 0 8px; color: #1e293b; font-size: 17px;">No Favorite Properties Yet</h3>
          <p style="margin: 0 0 16px; color: #64748b; font-size: 13.5px;">Click the heart icon on any property to save it to your favorites.</p>
          <button type="button" onclick="window.resetFavoritesView()" style="background: #2874f0; color: white; border: none; padding: 9px 18px; border-radius: 8px; font-weight: 600; font-size: 13px; cursor: pointer;">Browse All Properties</button>
        </div>
      `;
    } else if (window.activeManualLocation) {
      t.innerHTML = `
        <div style="grid-column: 1/-1; text-align: center; padding: 40px 20px; background: white; border-radius: 16px; border: 1px dashed #cbd5e1; margin: 15px 0;">
          <div style="font-size: 36px; margin-bottom: 8px;">📍</div>
          <h3 style="margin: 0 0 8px; color: #1e293b; font-size: 17px;">No Properties Found in "${window.activeManualLocation}"</h3>
          <p style="margin: 0 0 16px; color: #64748b; font-size: 13.5px;">No properties matched this area, city, or landmark in our stored manual address records.</p>
          <button type="button" onclick="window.resetNearMeFilter()" style="background: #2874f0; color: white; border: none; padding: 9px 18px; border-radius: 8px; font-weight: 600; font-size: 13px; cursor: pointer;">View All Available Properties</button>
        </div>
      `;
    } else {
      t.innerHTML = `
        <div style="grid-column: 1/-1; text-align: center; padding: 40px 20px; background: white; border-radius: 16px; border: 1px dashed #cbd5e1; margin: 15px 0;">
          <div style="font-size: 36px; margin-bottom: 8px;">🔍</div>
          <h3 style="margin: 0 0 8px; color: #1e293b; font-size: 17px;">No Matching Properties Found</h3>
          <p style="margin: 0 0 16px; color: #64748b; font-size: 13.5px;">Try searching by area (e.g. Boring Road), city (e.g. Patna), landmark, or resetting filters.</p>
          <button type="button" onclick="window.clearSearchInput(); window.resetNearMeFilter();" style="background: #2874f0; color: white; border: none; padding: 9px 18px; border-radius: 8px; font-weight: 600; font-size: 13px; cursor: pointer;">Reset All Filters</button>
        </div>
      `;
    }
    updateRoomSentinelUI(false, false);
    return;
  }

  const initialLimit = window.getDynamicBatchLimit();
  const initialSlice = roomPaginationState.queue.slice(0, initialLimit);
  roomPaginationState.cursor = initialSlice.length;

  appendRoomCardsFragment(t, initialSlice);
  window.updateFavBadgeCount();

  const more = hasMoreRoomsToLoad();
  updateRoomSentinelUI(false, more);
  if (more) {
    attachRoomSentinelObserver();
    scheduleViewportAutoFillCheck();
  }
});

let roomResizeDebounceTimer = null;
window.addEventListener("resize", () => {
  clearTimeout(roomResizeDebounceTimer);
  roomResizeDebounceTimer = setTimeout(() => {
    scheduleViewportAutoFillCheck();
  }, 150);
});

// ==========================================
// 🏢 7. ROOM DETAIL PAGE LOAD & SLIDER
// ==========================================
window.loadRoomDetailPage = ((e, targetCategory = null) => {
  const t = window.allFetchedRooms[e];
  if (!t) return;

  let imageList = [];
  let currentSlideIndex = 0;
  const sliderTrack = document.getElementById("sliderTrack");
  const dotsContainer = document.getElementById("sliderDotsContainer");
  const sliderContainer = document.getElementById("propertySlider");

  if (sliderContainer) {
    let existingDetailFavBtn = sliderContainer.querySelector(".detail-fav-btn");
    if (!existingDetailFavBtn) {
      existingDetailFavBtn = document.createElement("button");
      existingDetailFavBtn.style.cssText = "position: absolute; top: 15px; right: 15px; background: rgba(255, 255, 255, 0.9); border: none; border-radius: 50%; width: 40px; height: 40px; font-size: 20px; cursor: pointer; z-index: 10; display: flex; align-items: center; justify-content: center; box-shadow: 0 2px 8px rgba(0,0,0,0.2);";
      sliderContainer.appendChild(existingDetailFavBtn);
    }
    existingDetailFavBtn.className = `detail-fav-btn fav-btn-${t.id}`;
    existingDetailFavBtn.setAttribute("onclick", `window.toggleFavIcon(this, '${t.id}', event)`);
    existingDetailFavBtn.innerText = window.favoriteRoomIds.has(t.id) ? "❤️" : "💛";
  }

  function buildSlider() {
    if (!sliderTrack || !dotsContainer) return;
    sliderTrack.innerHTML = "";
    dotsContainer.innerHTML = "";

    imageList.forEach((imgUrl, idx) => {
      const img = document.createElement("img");
      img.src = imgUrl;
      img.className = `slide ${idx === 0 ? 'active' : ''}`;
      img.alt = `Room Image ${idx + 1}`;
      sliderTrack.appendChild(img);

      const dot = document.createElement("span");
      dot.className = `dot ${idx === 0 ? 'active' : ''}`;
      dot.addEventListener("click", () => goToSlide(idx));
      dotsContainer.appendChild(dot);
    });
  }

  function goToSlide(idx) {
    if (!sliderTrack || !dotsContainer) return;
    const slides = sliderTrack.getElementsByClassName("slide");
    const dots = dotsContainer.getElementsByClassName("dot");
    if (slides.length === 0) return;

    if (idx >= slides.length) currentSlideIndex = 0;
    else if (idx < 0) currentSlideIndex = slides.length - 1;
    else currentSlideIndex = idx;

    for (let i = 0; i < slides.length; i++) {
      slides[i].classList.remove("active");
      if (dots[i]) dots[i].classList.remove("active");
    }
    if (slides[currentSlideIndex]) slides[currentSlideIndex].classList.add("active");
    if (dots[currentSlideIndex]) dots[currentSlideIndex].classList.add("active");
  }

  function updateSliderPhotos(tabName, inventoryData) {
    let specificImages = [];

    if (inventoryData) {
      if (inventoryData.images && Array.isArray(inventoryData.images) && inventoryData.images.length > 0) {
        specificImages = inventoryData.images;
      } else if (inventoryData.single?.images && Array.isArray(inventoryData.single.images)) {
        specificImages = inventoryData.single.images;
      } else if (inventoryData.double?.images && Array.isArray(inventoryData.double.images)) {
        specificImages = inventoryData.double.images;
      } else if (inventoryData.triple?.images && Array.isArray(inventoryData.triple.images)) {
        specificImages = inventoryData.triple.images;
      } else if (inventoryData.roomPhotosUrl && Array.isArray(inventoryData.roomPhotosUrl)) {
        specificImages = inventoryData.roomPhotosUrl;
      }
    }

    if (specificImages.length === 0) {
      if (t.allPhotos && Array.isArray(t.allPhotos) && t.allPhotos.length > 0) {
        specificImages = t.allPhotos;
      } else {
        if (t.mainPhotoUrl) specificImages.push(t.mainPhotoUrl);
        if (t.roomPhotosUrl && Array.isArray(t.roomPhotosUrl)) specificImages = specificImages.concat(t.roomPhotosUrl);
        if (t.additionalPhotos && Array.isArray(t.additionalPhotos)) specificImages = specificImages.concat(t.additionalPhotos);
      }
    }

    if (specificImages.length === 0) {
      specificImages.push("https://via.placeholder.com/400x300?text=Property+Photo");
    }

    imageList = specificImages;
    currentSlideIndex = 0;
    buildSlider();
  }

  const prevBtn = document.getElementById("sliderPrevBtn");
  const nextBtn = document.getElementById("sliderNextBtn");
  if (prevBtn) prevBtn.onclick = (ev) => { ev.stopPropagation(); goToSlide(currentSlideIndex - 1); };
  if (nextBtn) nextBtn.onclick = (ev) => { ev.stopPropagation(); goToSlide(currentSlideIndex + 1); };

  let touchStartX = 0, touchEndX = 0;
  if (sliderContainer) {
    sliderContainer.ontouchstart = (ev) => { touchStartX = ev.changedTouches[0].screenX; };
    sliderContainer.ontouchend = (ev) => {
      touchEndX = ev.changedTouches[0].screenX;
      if (touchStartX - touchEndX > 50) goToSlide(currentSlideIndex + 1);
      else if (touchEndX - touchStartX > 50) goToSlide(currentSlideIndex - 1);
    };
  }

  const setSafeText = (id, text) => { const el = document.getElementById(id); if (el) el.innerText = text; };
  const setSafeHTML = (id, html) => { const el = document.getElementById(id); if (el) el.innerHTML = html; };

  const detLoc = getPropertyLocationData(t);
  setSafeText("detDescription", t.buildingDescription || t.description || "No description provided.");
  setSafeHTML("detAddress", `📍 Location: ${detLoc.displayLocation}${detLoc.address && !detLoc.displayLocation.includes(detLoc.address) ? ' • Address: ' + detLoc.address : ''}${detLoc.landmark ? ' • Landmark: ' + detLoc.landmark : ''}`);
  setSafeHTML("detOwnerName", `👤 Owner: ${t.ownerName || "Not Disclosed"}`);
  setSafeHTML("detOwnerPhone", `📞 Phone: ${t.ownerPhone || "N/A"}`);

  let foodText = "Not Provided";
  if (typeof t.foodDetails === "object" && t.foodDetails !== null) {
    foodText = t.foodDetails.isAvailable ? "Available" : "Not Available";
    if (t.foodDetails.type) foodText += ` (${t.foodDetails.type})`;
  } else if (t.foodDetails) {
    foodText = String(t.foodDetails);
  }
  setSafeHTML("detFoodFacility", `🍱 Food Facility: ${foodText}`);

  const gateTime = t.gateClosingTime || t.rules?.gateClosingTime || "11:00 PM";
  setSafeText("displayGateTime", gateTime);
  setSafeHTML("detGateTime", `⏰ Gate Closing Time: ${gateTime}`);

  let specsHTML = "", flatAmenities = t.facilitiesMatrix?.flatAmenities || [], roomAmenities = t.facilitiesMatrix?.roomAmenities || [], allAmenities = [...flatAmenities, ...roomAmenities];
  if (t.specifications?.attachedBathroom || allAmenities.includes("Bathroom") || allAmenities.includes("Attached Washroom") || allAmenities.includes("Attached Bathroom")) specsHTML += "<p>✔ Attached Bathroom</p>";
  if (t.specifications?.balconyAvailable || allAmenities.includes("Private Balcony") || allAmenities.includes("Balcony")) specsHTML += "<p>✔ Balcony Available</p>";
  if (t.specifications?.fullyFurnished || allAmenities.includes("Furnished") || allAmenities.includes("Fully Furnished")) specsHTML += "<p>✔ Fully Furnished</p>";
  setSafeHTML("detRoomSpecs", specsHTML || "<p>✔ Standard Property Layout Structure</p>");

  const desktopRow = document.getElementById("desktop-boxes-row");
  const mobileRow = document.getElementById("mobile-boxes-row");
  if (desktopRow) desktopRow.innerHTML = "";
  if (mobileRow) mobileRow.innerHTML = "";

  const inv = t.inventory || {};
  let defaultActiveTab = null;
  let matchedTargetTab = null;

  function isMatchingDetailCategory(tabTitle, targetCat) {
    if (!targetCat) return false;
    const norm = (v) => String(v || "").toUpperCase().replace(/\s+/g, " ").trim();
    const tNorm = norm(tabTitle);
    const cNorm = norm(targetCat);
    if (tNorm === cNorm) return true;
    return norm(formatShortRoomType(tNorm)) === norm(formatShortRoomType(cNorm));
  }

  function addTab(tabTitle, tabData, typeKey) {
    if (!tabData) return;
    const deskBox = document.createElement("div"); deskBox.className = "summary-box"; deskBox.innerText = tabTitle;
    const mobBox = document.createElement("div"); mobBox.className = "summary-box"; mobBox.innerText = tabTitle;

    const onClick = () => {
      document.querySelectorAll(".summary-box").forEach((el => el.classList.remove("active")));
      deskBox.classList.add("active");
      mobBox.classList.add("active");
      updatePricingUI(tabTitle, tabData);
      renderHighlights(typeKey);
      updateSliderPhotos(tabTitle, tabData);
    };

    deskBox.addEventListener("click", onClick);
    mobBox.addEventListener("click", onClick);

    if (desktopRow) desktopRow.appendChild(deskBox);
    if (mobileRow) mobileRow.appendChild(mobBox);

    const tabInfo = { deskEl: deskBox, mobEl: mobBox, data: tabData, name: tabTitle, typeKey: typeKey };
    if (!defaultActiveTab) defaultActiveTab = tabInfo;
    if (!matchedTargetTab && isMatchingDetailCategory(tabTitle, targetCategory)) {
      matchedTargetTab = tabInfo;
    }
  }

  function renderHighlights(typeKey) {
    let html = "";
    if (t.amenities && typeof t.amenities === "object") {
      const map = {
        wifi: "📶 WiFi", ac: "❄️ Air Conditioner (AC)", cooler: "🌀 Air Cooler",
        bed: "🛏️ Wooden Bed", mattress: "💤 Mattress", parking: "🚗 Parking Space",
        washroom: "🧼 Attached Washroom", balcony: "🌅 Private Balcony", water_cooler: "🚰 Water Cooler"
      };

      Object.keys(t.amenities).forEach((k) => {
        const val = t.amenities[k];
        if (val === true || val === "true" || (typeof val === "string" && val.trim() !== "" && !k.endsWith("_label"))) {
          const label = map[k] || t.amenities[k + "_label"] || k;
          html += `<div class="highlight-box">${label}</div>`;
        }
      });
    }

    let amenityList = "room" === typeKey ? t.facilitiesMatrix?.roomAmenities || [] : t.facilitiesMatrix?.flatAmenities || [];
    if (Array.isArray(amenityList)) {
      amenityList.forEach((e) => {
        if (typeof e === 'string' && e.trim() !== "" && !html.includes(e)) {
          html += `<div class="highlight-box">${e}</div>`;
        }
      });
    }

    if (gateTime) html += `<div class="highlight-box" style="border-color: #f39c12; color: #d35400;">⏰ Gate Closes: ${gateTime}</div>`;

    const rawDataStr = JSON.stringify(t.amenities || {}) + JSON.stringify(amenityList);
    if (t.rules?.noSmoking || rawDataStr.toLowerCase().includes("smoke")) {
      html += '<div class="highlight-box" style="border-color: #e74c3c; color: #c0392b;">🚭 No Smoking</div>';
    }
    if (rawDataStr.toLowerCase().includes("music")) {
      html += '<div class="highlight-box" style="border-color: #95a5a6; color: #7f8c8d;">🎵 No Loud Music</div>';
    }

    let isFood = false;
    if (typeof t.foodDetails === 'object' && t.foodDetails !== null) {
      isFood = t.foodDetails.isAvailable === true || t.foodDetails.isAvailable === "true" || t.foodDetails.isAvailable === "Yes";
    } else if (typeof t.foodDetails === 'string') {
      isFood = t.foodDetails.toLowerCase() !== "no" && t.foodDetails.trim() !== "";
    }

    if (isFood || rawDataStr.toLowerCase().includes("mess") || rawDataStr.toLowerCase().includes("food")) {
      html += '<div class="highlight-box" style="background: #e8f8f5; border-color: #2ecc71;">🍲 Mess Facility</div>';
    }

    setSafeHTML("detHighlights", html || "<p style='color:#7f8c8d; font-size:14px;'>Standard basic facilities included.</p>");
    setSafeHTML("detDynamicAmenities", html || "<span style='color:#888;font-size:13px;'>No amenities listed.</span>");
  }

  function updatePricingUI(tabTitle, tabData) {
    const pEl = document.getElementById("detPrice");
    const topEl = document.getElementById("detTopInfo");
    const shEl = document.getElementById("detSharing");
    if (!pEl || !topEl || !shEl) return;

    const nearMeDistanceText = (window.isNearMeActive && !window.activeManualLocation && t._calculatedDistance !== undefined && t._calculatedDistance !== Infinity)
      ? ` • 📍 ${t._calculatedDistance < 1 ? (t._calculatedDistance * 1000).toFixed(0) + ' m' : t._calculatedDistance.toFixed(1) + ' km'} away`
      : "";

    if (tabData.single || tabData.double || tabData.triple) {
      let priceTxt = "", topTxtArr = [], shareArr = [];
      if (tabData.single && tabData.single.total > 0) { priceTxt += `₹${tabData.single.rent}`; topTxtArr.push(`Single Bed: ${tabData.single.vacant} Left (Total: ${tabData.single.total})`); shareArr.push("Single"); }
      if (tabData.double && tabData.double.total > 0) { if (priceTxt) priceTxt += " / "; priceTxt += `₹${tabData.double.rent}`; topTxtArr.push(`Double Bed: ${tabData.double.vacant} Left (Total: ${tabData.double.total})`); shareArr.push("Double"); }
      if (tabData.triple && tabData.triple.total > 0) { if (priceTxt) priceTxt += " / "; priceTxt += `₹${tabData.triple.rent}`; topTxtArr.push(`Triple Bed: ${tabData.triple.vacant} Left (Total: ${tabData.triple.total})`); shareArr.push("Triple"); }

      pEl.innerText = priceTxt ? `${priceTxt}/month` : "N/A";
      topEl.innerText = `${topTxtArr.join(" • ") || "Room Details Available"}${nearMeDistanceText}`;
      shEl.innerHTML = `👥 Sharing Type: ${shareArr.join(" & ") || "Standard"} Sharing`;
    } else {
      pEl.innerText = `₹${tabData.rent || "N/A"}/month`;
      topEl.innerText = `${tabTitle} • ${tabData.vacant || 0} Vacant (Total: ${tabData.total || 0})${nearMeDistanceText}`;
      shEl.innerHTML = `👥 Type: Full Private ${tabTitle}`;
    }
  }

  if (inv.rooms) {
    if (inv.rooms.single && inv.rooms.single.total > 0) addTab("Single Bed", { single: inv.rooms.single }, "room");
    if (inv.rooms.double && inv.rooms.double.total > 0) addTab("Double Bed", { double: inv.rooms.double }, "room");
    if (inv.rooms.triple && inv.rooms.triple.total > 0) addTab("Triple Bed", { triple: inv.rooms.triple }, "room");
    Object.keys(inv.rooms).forEach((k) => {
      if (k === "single" || k === "double" || k === "triple") return;
      const rObj = inv.rooms[k];
      if (rObj && Number(rObj.total || 0) > 0) {
        addTab(normalizeStandardCategoryName(rObj.name || k), rObj, "room");
      }
    });
  }
  if (!inv.rooms && t.roomPrice) addTab("ROOM/PG", { rent: t.roomPrice, vacant: 1, total: 1 }, "room");
  if (inv.flats) {
    if (inv.flats.bhk1 && Number(inv.flats.bhk1.total || 0) > 0) addTab("1BHK Flat", inv.flats.bhk1, "flat");
    if (inv.flats.bhk2 && Number(inv.flats.bhk2.total || 0) > 0) addTab("2BHK Flat", inv.flats.bhk2, "flat");
    if (inv.flats.bhk3 && Number(inv.flats.bhk3.total || 0) > 0) addTab("3BHK Flat", inv.flats.bhk3, "flat");
    Object.keys(inv.flats).forEach((k) => {
      if (k === "bhk1" || k === "bhk2" || k === "bhk3") return;
      const fObj = inv.flats[k];
      if (fObj && Number(fObj.total || 0) > 0) {
        addTab(normalizeStandardCategoryName(fObj.name || k), fObj, "flat");
      }
    });
  }

  const activeTab = matchedTargetTab || defaultActiveTab;
  if (activeTab) {
    activeTab.deskEl.classList.add("active");
    activeTab.mobEl.classList.add("active");
    updatePricingUI(activeTab.name, activeTab.data);
    renderHighlights(activeTab.typeKey);
    updateSliderPhotos(activeTab.name, activeTab.data);
  } else {
    updateSliderPhotos("DEFAULT", t);
  }

  const dynContainer = document.getElementById("detDynamicDetailsContainer");
  if (dynContainer) {
    dynContainer.innerHTML = "";
    if (t.customDetailsList && Array.isArray(t.customDetailsList)) {
      t.customDetailsList.forEach((e => {
        let safeValue = (e && e.value !== undefined && e.value !== null) ? String(e.value).trim() : "";
        if (safeValue !== "") {
          dynContainer.innerHTML += `<p class="dynamic-row-item"><strong>${e.label || "Detail"}:</strong> ${safeValue}</p>`;
        }
      }));
    } else {
      const loc = getPropertyLocationData(t);
      dynContainer.innerHTML = `
        <p class="dynamic-row-item"><strong>📍 Address:</strong> ${loc.address || 'N/A'}</p>
        <p class="dynamic-row-item"><strong>🏙️ City / Area:</strong> ${loc.area ? (loc.area + (loc.city ? ', ' + loc.city : '')) : (loc.city || 'N/A')}</p>
        <p class="dynamic-row-item"><strong>🎓 Landmark:</strong> ${loc.landmark || 'N/A'}</p>
      `;
    }
  }

  const callBtn = document.getElementById("detCallBtn");
  if (callBtn) callBtn.onclick = (() => { if (t.ownerPhone) window.location.href = `tel:${t.ownerPhone}`; });

  const mapBtn = document.getElementById("detMapBtn");
  if (mapBtn) mapBtn.onclick = (() => {
    const lat = Number(t.lat ?? t.latitude ?? t.location?.lat ?? t.location?.latitude);
    const lng = Number(t.lng ?? t.longitude ?? t.location?.lng ?? t.location?.longitude);
    if (Number.isFinite(lat) && Number.isFinite(lng) && lat !== 0 && lng !== 0 && Math.abs(lat) <= 90 && Math.abs(lng) <= 180) {
      window.open(`https://www.google.com/maps/search/?api=1&query=${lat},${lng}`, "_blank", "noopener,noreferrer");
      return;
    }
    const coords = getPropertyCoordinates(t);
    if (coords) {
      window.open(`https://www.google.com/maps/search/?api=1&query=${Number(coords.lat)},${Number(coords.lng)}`, "_blank", "noopener,noreferrer");
      return;
    }
    const loc = getPropertyLocationData(t);
    const fallbackText = [loc.displayLocation, t.houseName || ""].filter(Boolean).join(", ");
    const query = encodeURIComponent(fallbackText);
    window.open(`https://www.google.com/maps/search/?api=1&query=${query}`, "_blank", "noopener,noreferrer");
  });

  const home = document.getElementById("homePage");
  const detail = document.getElementById("detailPage");
  if (home) home.style.display = "none";
  if (detail) detail.style.display = "block";
  if (targetCategory && activeTab) {
    requestAnimationFrame(() => {
      const targetEl = (activeTab.mobEl && activeTab.mobEl.offsetParent !== null)
        ? activeTab.mobEl
        : (activeTab.deskEl && activeTab.deskEl.offsetParent !== null ? activeTab.deskEl : document.getElementById("detPrice"));
      if (targetEl) {
        targetEl.scrollIntoView({ behavior: "smooth", block: "center" });
      } else {
        window.scrollTo(0, 0);
      }
    });
  } else {
    window.scrollTo(0, 0);
  }
});

// Navigation Controls
window.goBack = function () {
  const home = document.getElementById("homePage");
  const detail = document.getElementById("detailPage");
  if (detail) detail.style.display = "none";
  if (home) home.style.display = "block";
  scheduleViewportAutoFillCheck();
};

window.toggleDetails = function () {
  let e = document.getElementById("moreDetails");
  if (e) e.style.display = "block" === e.style.display ? "none" : "block";
};

// Global DOM Ready Initialization
document.addEventListener("DOMContentLoaded", () => {
  window.updateFavBadgeCount();
});