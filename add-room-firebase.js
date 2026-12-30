import { initializeApp } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-app.js";
import { getFirestore, collection, addDoc, doc, setDoc } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-firestore.js";
import { getAuth, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-auth.js";

const firebaseConfig = {
  apiKey: "AIzaSyCxP405IU4nljGIF9LzA4WeVLVk2kb8OEU",
  authDomain: "mypghub-68a0f.firebaseapp.com",
  projectId: "mypghub-68a0f",
  storageBucket: "mypghub-68a0f.firebasestorage.app",
  messagingSenderId: "128487472086",
  appId: "1:128487472086:web:6e4daabb527b0f2abb4277",
  measurementId: "G-EV19LWYTZ3"
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);
const auth = getAuth(app);

let currentStep = 1;
let currentUser = null;

// Firebase Auth State Monitor
onAuthStateChanged(auth, (user) => {
  if (user) {
    currentUser = user;
    if (!document.getElementById('ownerEmail').value && user.email) {
      document.getElementById('ownerEmail').value = user.email;
    }
    if (!document.getElementById('ownerPhone').value && user.phoneNumber) {
      document.getElementById('ownerPhone').value = user.phoneNumber.replace("+91", "");
    }
  } else {
    alert("Please log in from the Account Page before registering properties.");
    window.location.href = "account.html";
  }
});

// Back navigation workflows
document.getElementById('backBtn').addEventListener('click', () => {
  if (currentStep === 2) {
    document.getElementById('part2-form').classList.remove('active');
    document.getElementById('part1-form').classList.add('active');
    currentStep = 1;
    window.scrollTo(0, 0);
  } else {
    if (window.history.length > 1) {
      window.history.back();
    } else {
      window.location.href = "index.html";
    }
  }
});

// Structural UI panel toggles (Mutually Exclusive Flat / Room Selection)
const flatRadio = document.getElementById('chkFlat');
const roomRadio = document.getElementById('chkRoom');
const flatPanel = document.getElementById('flatPanel');
const roomPanel = document.getElementById('roomPanel');
const cardFlat = document.getElementById('cardFlat');
const cardRoom = document.getElementById('cardRoom');

// ==========================================
// DYNAMIC SUB-CATEGORY MANAGEMENT SYSTEM
// ==========================================
window.flatCategoriesState = {
  bhk1: { id: 'bhk1', name: '1BHK Flat', enabled: false, total: '', vacant: '', maxCapacity: 2, rent: '', defaultCap: 2, isCustom: false },
  bhk2: { id: 'bhk2', name: '2BHK Flat', enabled: false, total: '', vacant: '', maxCapacity: 4, rent: '', defaultCap: 4, isCustom: false },
  bhk3: { id: 'bhk3', name: '3BHK Flat', enabled: false, total: '', vacant: '', maxCapacity: 6, rent: '', defaultCap: 6, isCustom: false }
};

window.roomCategoriesState = {
  single: { id: 'single', name: 'Single Bed', enabled: false, total: '', vacant: '', maxCapacity: 1, rent: '', defaultCap: 1, isCustom: false },
  double: { id: 'double', name: 'Double Bed', enabled: false, total: '', vacant: '', maxCapacity: 2, rent: '', defaultCap: 2, isCustom: false },
  triple: { id: 'triple', name: 'Triple Bed', enabled: false, total: '', vacant: '', maxCapacity: 3, rent: '', defaultCap: 3, isCustom: false }
};

// Initial closed state: NO sub-category is pre-selected on page load
window.activeFlatCategory = null;
window.activeRoomCategory = null;

// ========================================================
// CLIENT-SIDE HTML5 CANVAS PHOTO COMPRESSION (< 500KB, Max 1280px)
// ========================================================
window.compressPhotoBlob = function(fileOrDataUrl) {
  return new Promise((resolve, reject) => {
    if (!fileOrDataUrl) return resolve(null);

    const loadImage = (src) => {
      return new Promise((res, rej) => {
        const img = new Image();
        img.onload = () => res(img);
        img.onerror = (e) => rej(e);
        img.src = src;
      });
    };

    const processImage = (img) => {
      try {
        const canvas = document.createElement('canvas');
        let width = img.width;
        let height = img.height;
        const maxWidth = 1280;
        const maxHeight = 1280;

        // Resize proportionally if width or height exceeds 1280px
        if (width > maxWidth || height > maxHeight) {
          if (width > height) {
            height = Math.round((height * maxWidth) / width);
            width = maxWidth;
          } else {
            width = Math.round((width * maxHeight) / height);
            height = maxHeight;
          }
        }

        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        // Clean white background fill to prevent black alpha in transparent conversions
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);

        // Iteratively compress to guarantee file size is strictly under 500KB (512,000 bytes)
        const targetMaxBytes = 500 * 1024;
        let quality = 0.7;
        let dataUrl = canvas.toDataURL('image/jpeg', quality);

        const getByteSize = (dUrl) => {
          const base64Str = dUrl.split(',')[1] || dUrl;
          return Math.round((base64Str.length * 3) / 4);
        };

        let currentSize = getByteSize(dataUrl);

        // Quality reduction loop
        while (currentSize > targetMaxBytes && quality > 0.25) {
          quality -= 0.1;
          dataUrl = canvas.toDataURL('image/jpeg', quality);
          currentSize = getByteSize(dataUrl);
        }

        // If still over 500KB, scale canvas down until under 500KB
        while (currentSize > targetMaxBytes && canvas.width > 400) {
          const scale = 0.8;
          const tempCanvas = document.createElement('canvas');
          tempCanvas.width = Math.round(canvas.width * scale);
          tempCanvas.height = Math.round(canvas.height * scale);
          const tempCtx = tempCanvas.getContext('2d');
          tempCtx.fillStyle = '#ffffff';
          tempCtx.fillRect(0, 0, tempCanvas.width, tempCanvas.height);
          tempCtx.drawImage(canvas, 0, 0, tempCanvas.width, tempCanvas.height);

          canvas.width = tempCanvas.width;
          canvas.height = tempCanvas.height;
          ctx.drawImage(tempCanvas, 0, 0);

          dataUrl = canvas.toDataURL('image/jpeg', 0.65);
          currentSize = getByteSize(dataUrl);
        }

        resolve(dataUrl);
      } catch (err) {
        console.error("Canvas compression error:", err);
        resolve(img.src);
      }
    };

    if (typeof fileOrDataUrl === 'string') {
      loadImage(fileOrDataUrl).then(processImage).catch(reject);
    } else if (fileOrDataUrl instanceof Blob || fileOrDataUrl instanceof File) {
      const reader = new FileReader();
      reader.onload = (e) => {
        loadImage(e.target.result).then(processImage).catch(reject);
      };
      reader.onerror = reject;
      reader.readAsDataURL(fileOrDataUrl);
    } else {
      resolve(null);
    }
  });
};

// ========================================================
// SINGLE-SELECT ACCORDION & RADIO TAB NAVIGATION
// ========================================================

// Render Category Navigation Switcher Tabs (Single-select radio buttons)
window.renderCategoryNavTabs = function(system) {
  const tabsContainer = system === 'flat' ? document.getElementById('flatNavTabs') : document.getElementById('roomNavTabs');
  if (!tabsContainer) return;

  const state = system === 'flat' ? window.flatCategoriesState : window.roomCategoriesState;
  const activeId = system === 'flat' ? window.activeFlatCategory : window.activeRoomCategory;

  tabsContainer.innerHTML = '';

  Object.values(state).forEach(cat => {
    const isActive = (activeId !== null && cat.id === activeId);
    const tabBtn = document.createElement('label');
    tabBtn.className = `cat-tab-btn ${isActive ? 'active' : ''}`;
    tabBtn.style.cursor = 'pointer';

    // Single-select radio button
    const radio = document.createElement('input');
    radio.type = 'radio';
    radio.name = `${system}SubCategoryRadio`;
    radio.className = 'cat-tab-radio';
    radio.checked = isActive;
    radio.onclick = (e) => {
      e.stopPropagation();
      window.selectSingleSubCategory(system, cat.id);
    };

    const label = document.createElement('span');
    label.style.fontWeight = '600';
    label.innerText = cat.name;

    tabBtn.appendChild(radio);
    tabBtn.appendChild(label);

    // Display "Active 🟢" badge ONLY on the active option
    if (isActive) {
      const activeBadge = document.createElement('span');
      activeBadge.className = 'cat-tab-status active-badge';
      activeBadge.innerText = 'Active 🟢';
      tabBtn.appendChild(activeBadge);
    }

    tabBtn.onclick = (e) => {
      if (e.target !== radio) {
        window.selectSingleSubCategory(system, cat.id);
      }
    };

    tabsContainer.appendChild(tabBtn);
  });
};

// Select a single sub-category (Automatically deselects all other sub-categories)
window.selectSingleSubCategory = function(system, catId) {
  const state = system === 'flat' ? window.flatCategoriesState : window.roomCategoriesState;

  if (system === 'flat') {
    window.activeFlatCategory = catId;
  } else {
    window.activeRoomCategory = catId;
  }

  // Automatically deselect all other sub-categories in this system
  Object.values(state).forEach(cat => {
    cat.enabled = (cat.id === catId);
  });

  window.renderCategoryNavTabs(system);
  window.renderActiveConfigContainer(system);
};

// Render Configuration Input Fields inside SINGLE Shared Dynamic Container Directly Below
window.renderActiveConfigContainer = function(system) {
  const container = system === 'flat' ? document.getElementById('flatConfigContainer') : document.getElementById('roomConfigContainer');
  if (!container) return;

  const state = system === 'flat' ? window.flatCategoriesState : window.roomCategoriesState;
  const activeId = system === 'flat' ? window.activeFlatCategory : window.activeRoomCategory;

  // Initial closed state: no category is selected
  if (!activeId || !state[activeId]) {
    container.innerHTML = `
      <div class="empty-cat-prompt">
        <div class="empty-cat-icon">👆</div>
        <div class="empty-cat-title">Select a ${system === 'flat' ? 'Flat' : 'Room'} Category Above</div>
        <div class="empty-cat-desc">Click any category tab (e.g. ${system === 'flat' ? '1BHK Flat, 2BHK Flat' : 'Single Bed, Double Bed'}) to open its setup form and configure units, rent & photos.</div>
      </div>
    `;
    return;
  }

  const cat = state[activeId];

  container.innerHTML = `
    <div class="cat-config-header">
      <div class="cat-config-title">
        <span>${system === 'flat' ? '🏢' : '🛏️'} ${cat.name}</span>
        <span class="cat-tab-status active-badge" style="margin-left: 6px;">Active 🟢</span>
        ${cat.isCustom ? '<span style="font-size:11px; font-weight:600; background:#fef3c7; color:#b45309; padding:2px 8px; border-radius:10px; margin-left: 6px;">Custom</span>' : ''}
      </div>
      <div class="cat-config-actions">
        ${cat.isCustom ? `<button type="button" class="btn-remove-custom" onclick="window.removeCustomCategory('${system}', '${cat.id}')">🗑️ Remove Category</button>` : ''}
      </div>
    </div>

    <!-- Clean compact row with placeholders only (no redundant top labels) -->
    <div class="compact-row">
      <input type="number" min="1" class="num-box" id="tot_${cat.id}" value="${cat.total || ''}" placeholder="Total Units" oninput="window.updateCategoryField('${system}', '${cat.id}', 'total', this.value)">
      <input type="number" min="0" class="num-box" id="vac_${cat.id}" value="${cat.vacant || ''}" placeholder="Vacant Units" oninput="window.updateCategoryField('${system}', '${cat.id}', 'vacant', this.value)">
      <input type="number" min="1" class="cap-box" id="cap_${cat.id}" value="${cat.maxCapacity || cat.defaultCap || 1}" placeholder="Max Persons" oninput="window.updateCategoryField('${system}', '${cat.id}', 'maxCapacity', this.value)">
      <input type="number" min="0" class="rent-box" id="rent_${cat.id}" value="${cat.rent || ''}" placeholder="Rent (₹/Mo)" oninput="window.updateCategoryField('${system}', '${cat.id}', 'rent', this.value)">
    </div>

    <!-- Category Photo Uploader (Camera + Gallery Support, Auto Canvas Compression) -->
    <div class="file-row" style="margin-top: 14px;">
      <label style="font-size: 12px; font-weight: 600; color: #475569; display: block; margin-bottom: 4px;">📸 Upload Photos for ${cat.name}</label>
      <input type="file" id="img_${cat.id}" multiple accept="image/*" onchange="window.previewCategoryPhotos(this, '${system}', '${cat.id}')">
      <div style="font-size: 11px; color: #64748b; margin-top: 5px; display: flex; align-items: center; gap: 8px; flex-wrap: wrap;">
        <span>📱 Camera & Gallery supported</span>
        <span>• Auto-compressed (Max 1280px, strictly &lt; 500KB)</span>
      </div>
      <div class="preview-gallery" id="gallery_${cat.id}" style="margin-top: 8px;"></div>
    </div>
  `;

  // Render existing photos if any
  window.renderCategoryGalleryUI(cat.id, `gallery_${cat.id}`);
};

// Update field values on input
window.updateCategoryField = function(system, catId, field, value) {
  const state = system === 'flat' ? window.flatCategoriesState : window.roomCategoriesState;
  if (state[catId]) {
    state[catId][field] = value;
  }
};

// ========================================================
// SMART CUSTOM CATEGORY FORMATTING & DUPLICATE VALIDATION
// ========================================================

// Standardize capitalization and spacing into titles like "4 BHK Flat" or "4 Sharing Room"
window.formatCategoryName = function(rawName, system) {
  if (!rawName) return '';
  let str = rawName.trim();

  if (system === 'flat') {
    // 1. Check for BHK pattern: e.g. "4bhk", "5 BHK", "6b H k", "3bhk flat", "4 bhk"
    const bhkMatch = str.match(/^(\d+)\s*b\s*h\s*k(?:\s*flat)?$/i);
    if (bhkMatch) {
      return `${bhkMatch[1]}BHK Flat`;
    }
    // 2. Check for RK pattern: e.g. "1rk", "1 r k", "1 RK Flat"
    const rkMatch = str.match(/^(\d+)\s*r\s*k(?:\s*flat)?$/i);
    if (rkMatch) {
      return `${rkMatch[1]} RK Flat`;
    }
    // 3. Other flat titles: e.g. "penthouse", "studio apartment", "duplex"
    str = str.replace(/\s+/g, ' ').replace(/\s*flat$/i, '');
    const titleCased = str.split(' ').map(w => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()).join(' ');
    return `${titleCased} Flat`;
  } else {
    // system === 'room'
    // 1. Check for sharing / seater / bed pattern: e.g. "4 sharing", "4sharing", "4-sharing", "4 bed", "4 seater"
    const shareMatch = str.match(/^(\d+)\s*(?:sharing|seater|bed|shared|person|occupancy)?(?:\s*room)?$/i);
    if (shareMatch && shareMatch[1]) {
      return `${shareMatch[1]} Sharing Room`;
    }
    // 2. Common room word patterns
    if (/^single(?:\s*(?:room|bed))?$/i.test(str)) return 'Single Bed';
    if (/^double(?:\s*(?:room|bed))?$/i.test(str)) return 'Double Bed';
    if (/^triple(?:\s*(?:room|bed))?$/i.test(str)) return 'Triple Bed';
    if (/^quad(?:ruple)?(?:\s*room)?$/i.test(str)) return '4 Sharing Room';

    // 3. Other room titles: e.g. "dormitory", "hall", "deluxe"
    str = str.replace(/\s+/g, ' ').replace(/\s*room$/i, '');
    const titleCased = str.split(' ').map(w => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()).join(' ');
    return `${titleCased} Room`;
  }
};

// Normalize category string for duplicate checking (strips spaces, casing, and generic suffix)
window.normalizeCategoryKey = function(name) {
  if (!name) return '';
  return name.toLowerCase()
    .replace(/[^a-z0-9]/g, '')
    .replace(/flat|room|bed/g, '');
};

// Dynamic Custom Category Addition with Formatting & Duplicate Check
window.promptAddCustomCategory = function(system) {
  const defaultPlaceholder = system === 'flat' ? 'e.g., 4bhk, 5 BHK, 6b H k, penthouse' : 'e.g., 4 sharing, dormitory';
  const rawInput = prompt(`Enter custom ${system === 'flat' ? 'Flat' : 'Room'} category name:\n(${defaultPlaceholder})`);
  if (!rawInput || !rawInput.trim()) return;

  // 1. Smart Formatting into standardized title
  const formattedName = window.formatCategoryName(rawInput, system);
  const normalizedNewKey = window.normalizeCategoryKey(rawInput);
  const normalizedFormattedKey = window.normalizeCategoryKey(formattedName);

  const state = system === 'flat' ? window.flatCategoriesState : window.roomCategoriesState;

  // 2. Duplicate Validation against existing categories
  const isDuplicate = Object.values(state).some(existing => {
    const existingNorm = window.normalizeCategoryKey(existing.name);
    return existing.name.toLowerCase() === formattedName.toLowerCase() ||
           existingNorm === normalizedNewKey ||
           existingNorm === normalizedFormattedKey;
  });

  if (isDuplicate) {
    alert("This category already exists!");
    return;
  }

  // Generate unique slug
  const slug = 'custom_' + Date.now();

  // Smart default capacity deduction from name
  let defaultCap = system === 'flat' ? 4 : 2;
  const numMatch = formattedName.match(/\d+/);
  if (numMatch) {
    const num = parseInt(numMatch[0], 10);
    defaultCap = system === 'flat' ? num * 2 : num;
  }

  state[slug] = {
    id: slug,
    name: formattedName,
    enabled: true,
    total: '',
    vacant: '',
    maxCapacity: defaultCap,
    rent: '',
    defaultCap: defaultCap,
    isCustom: true
  };

  // Automatically select this new category as the ONLY active one
  window.selectSingleSubCategory(system, slug);
};

// Remove custom category
window.removeCustomCategory = function(system, catId) {
  const state = system === 'flat' ? window.flatCategoriesState : window.roomCategoriesState;
  if (!state[catId]) return;

  if (!confirm(`Are you sure you want to remove "${state[catId].name}"?`)) return;

  delete state[catId];
  if (window.propertyImagesStorage && window.propertyImagesStorage['img_' + catId]) {
    delete window.propertyImagesStorage['img_' + catId];
  }

  const activeId = system === 'flat' ? window.activeFlatCategory : window.activeRoomCategory;
  if (activeId === catId) {
    if (system === 'flat') window.activeFlatCategory = null;
    else window.activeRoomCategory = null;
  }

  window.renderCategoryNavTabs(system);
  window.renderActiveConfigContainer(system);
};

// ========================================================
// PHOTO PREVIEW & COMPRESSED STORAGE PIPELINE
// ========================================================

// Preview category photos with automatic Canvas compression
window.previewCategoryPhotos = async function(input, system, catId) {
  const inputId = 'img_' + catId;
  const galleryId = 'gallery_' + catId;

  if (!window.propertyImagesStorage) window.propertyImagesStorage = {};
  if (!window.propertyImagesStorage[inputId]) window.propertyImagesStorage[inputId] = [];

  if (input.files && input.files.length > 0) {
    const files = Array.from(input.files);

    const gallery = document.getElementById(galleryId);
    let loadingEl = null;
    if (gallery) {
      loadingEl = document.createElement('div');
      loadingEl.style.fontSize = '12px';
      loadingEl.style.color = '#2563eb';
      loadingEl.style.padding = '4px 0';
      loadingEl.innerText = 'Compressing photo(s)... ⏳';
      gallery.appendChild(loadingEl);
    }

    for (const file of files) {
      try {
        // Compress using Canvas: max width 1280px, quality 0.7, strictly < 500KB
        const compressedDataUrl = await window.compressPhotoBlob(file);
        if (compressedDataUrl) {
          const isDuplicate = window.propertyImagesStorage[inputId].some(item => {
            const existingUrl = (typeof item === 'string') ? item : item.dataUrl;
            return existingUrl === compressedDataUrl;
          });

          if (!isDuplicate) {
            window.propertyImagesStorage[inputId].push({
              dataUrl: compressedDataUrl,
              name: file.name,
              size: file.size
            });
          }
        }
      } catch (err) {
        console.error("Photo compression error for file:", file.name, err);
      }
    }

    if (loadingEl && loadingEl.parentNode) {
      loadingEl.parentNode.removeChild(loadingEl);
    }
  }

  window.renderCategoryGalleryUI(catId, galleryId);
  input.value = "";
};

// Render category gallery UI
window.renderCategoryGalleryUI = function(catId, galleryId) {
  const gallery = document.getElementById(galleryId);
  if (!gallery) return;

  const inputId = 'img_' + catId;
  gallery.innerHTML = "";

  const files = (window.propertyImagesStorage && window.propertyImagesStorage[inputId]) ? window.propertyImagesStorage[inputId] : [];
  files.forEach((item, index) => {
    const dataUrl = (typeof item === 'string') ? item : item.dataUrl;
    if (!dataUrl) return;

    const container = document.createElement("div");
    container.style.position = "relative";
    container.style.display = "inline-block";
    container.style.margin = "4px";

    const img = document.createElement("img");
    img.src = dataUrl;
    img.className = "preview-thumb";
    img.alt = "Category photo";

    const removeBtn = document.createElement("span");
    removeBtn.innerText = "×";
    removeBtn.title = "Delete photo";
    removeBtn.style.cssText = "position:absolute; top:-6px; right:-6px; background:#ef4444; color:white; border-radius:50%; width:18px; height:18px; font-size:12px; display:flex; align-items:center; justify-content:center; cursor:pointer; font-weight:bold; box-shadow:0 1px 3px rgba(0,0,0,0.3);";

    removeBtn.onclick = function() {
      window.propertyImagesStorage[inputId].splice(index, 1);
      window.renderCategoryGalleryUI(catId, galleryId);
    };

    container.appendChild(img);
    container.appendChild(removeBtn);
    gallery.appendChild(container);
  });
};

function updateCategoryPanels() {
  if (flatRadio.checked) {
    flatPanel.style.display = 'block';
    roomPanel.style.display = 'none';
    if (cardFlat) cardFlat.classList.add('active');
    if (cardRoom) cardRoom.classList.remove('active');
    // On switch, ensure opposite system active selection is reset
    window.activeRoomCategory = null;
    Object.values(window.roomCategoriesState).forEach(c => c.enabled = false);
    window.renderCategoryNavTabs('flat');
    window.renderActiveConfigContainer('flat');
  } else if (roomRadio.checked) {
    roomPanel.style.display = 'block';
    flatPanel.style.display = 'none';
    if (cardRoom) cardRoom.classList.add('active');
    if (cardFlat) cardFlat.classList.remove('active');
    // On switch, ensure opposite system active selection is reset
    window.activeFlatCategory = null;
    Object.values(window.flatCategoriesState).forEach(c => c.enabled = false);
    window.renderCategoryNavTabs('room');
    window.renderActiveConfigContainer('room');
  } else {
    flatPanel.style.display = 'none';
    roomPanel.style.display = 'none';
    if (cardFlat) cardFlat.classList.remove('active');
    if (cardRoom) cardRoom.classList.remove('active');
  }
}

flatRadio.addEventListener('change', updateCategoryPanels);
roomRadio.addEventListener('change', updateCategoryPanels); 

// AUTOMATIC MIRRORING MECHANISM
document.getElementById('applyBothMaster').addEventListener('change', (e) => {
  const isChecked = e.target.checked;
  const rowElements = document.querySelectorAll('.amenities-group-body tr');
  rowElements.forEach(row => {
    const flatBox = row.querySelector('.flat-amenity');
    const roomBox = row.querySelector('.room-amenity');
    if (isChecked) roomBox.checked = flatBox.checked;
  });
});

document.querySelectorAll('.amenities-group-body').forEach(body => {
  body.addEventListener('change', (e) => {
    const isMasterChecked = document.getElementById('applyBothMaster').checked;
    if (!isMasterChecked) return;
    if (e.target.classList.contains('flat-amenity')) {
      e.target.closest('tr').querySelector('.room-amenity').checked = e.target.checked;
    } else if (e.target.classList.contains('room-amenity')) {
      e.target.closest('tr').querySelector('.flat-amenity').checked = e.target.checked;
    }
  });
});

// TASK 1: Live GPS Coordinates & OpenStreetMap Nominatim Reverse Geocoding (Meesho-style Auto-Address)
let liveDetectedLocation = null;

const detectLocBtn = document.getElementById('detectLocationBtn');
if (detectLocBtn) {
  detectLocBtn.addEventListener('click', () => {
    if (!navigator.geolocation) {
      alert("Geolocation is not supported by your browser.");
      return;
    }

    const originalHtml = detectLocBtn.innerHTML;
    detectLocBtn.disabled = true;
    detectLocBtn.innerHTML = `<span>⏳</span> Detecting GPS...`;

    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          const lat = Number(pos.coords.latitude);
          const lng = Number(pos.coords.longitude);
          if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
            throw new Error("Invalid GPS coordinates received.");
          }

          // Persist exact numeric lat/lng in both state and hidden form inputs
          liveDetectedLocation = { latitude: lat, longitude: lng };
          const latInput = document.getElementById('detectedLat');
          const lngInput = document.getElementById('detectedLng');
          if (latInput) latInput.value = String(lat);
          if (lngInput) lngInput.value = String(lng);

          detectLocBtn.innerHTML = `<span>⏳</span> Fetching Address...`;

          const resp = await fetch(
            `https://nominatim.openstreetmap.org/reverse?format=json&lat=${encodeURIComponent(lat)}&lon=${encodeURIComponent(lng)}&addressdetails=1`,
            { headers: { 'Accept-Language': 'en' } }
          );
          if (!resp.ok) throw new Error("Could not fetch address details from OpenStreetMap.");

          const data = await resp.json();
          const addr = data.address || {};

          // 1. Auto-fill Pincode (address.postcode)
          if (addr.postcode) {
            const cleanPin = String(addr.postcode).replace(/[^0-9]/g, '').slice(0, 6);
            if (cleanPin) document.getElementById('pincode').value = cleanPin;
          }

          // 2. Auto-fill City & State (address.city || address.town, address.state)
          const city = addr.city || addr.town || addr.village || addr.city_district || addr.state_district || addr.county || '';
          const state = addr.state || '';
          const cityStateStr = [city, state].filter(Boolean).join(", ");
          if (cityStateStr) {
            document.getElementById('cityState').value = cityStateStr;
          }

          // 3. Auto-fill Road / Area / Colony (suburb, neighbourhood, road, district combined)
          const districtVal = addr.district || addr.city_district || addr.state_district || addr.county || '';
          const rawAreaParts = [addr.road, addr.neighbourhood, addr.suburb, districtVal];
          const seenArea = new Set();
          const combinedAreaParts = [];
          rawAreaParts.forEach((part) => {
            const trimmed = String(part || '').trim();
            if (!trimmed) return;
            const key = trimmed.toLowerCase();
            if (!seenArea.has(key)) {
              seenArea.add(key);
              combinedAreaParts.push(trimmed);
            }
          });
          const combinedAreaStr = combinedAreaParts.length > 0
            ? combinedAreaParts.join(", ")
            : (addr.residential || addr.quarter || (data.display_name ? data.display_name.split(',').slice(0, 2).map(s => s.trim()).filter(Boolean).join(', ') : ''));
          if (combinedAreaStr) {
            document.getElementById('areaLocality').value = combinedAreaStr;
          }

          // 4. Suggest House No. into editable manual landmark field if currently empty
          const manualField = document.getElementById('manualLandmark');
          if (manualField && !manualField.value.trim() && addr.house_number) {
            manualField.value = `House No. ${addr.house_number}`;
          }

          detectLocBtn.innerHTML = `<span>✅</span> Location Auto-Filled!`;
          setTimeout(() => {
            detectLocBtn.innerHTML = originalHtml;
            detectLocBtn.disabled = false;
          }, 3000);

        } catch (err) {
          console.error("OSM Nominatim error:", err);
          alert("Could not fetch address from GPS coordinates: " + err.message);
          detectLocBtn.innerHTML = originalHtml;
          detectLocBtn.disabled = false;
        }
      },
      (geoErr) => {
        console.warn("GPS error:", geoErr);
        let msg = "Could not detect GPS location.";
        if (geoErr.code === 1) msg = "Location permission denied. Please allow location permissions in your browser or enter address details manually.";
        else if (geoErr.code === 2) msg = "Location unavailable. Please enter details manually.";
        else if (geoErr.code === 3) msg = "Location request timed out. Please try again.";
        alert(msg);
        detectLocBtn.innerHTML = originalHtml;
        detectLocBtn.disabled = false;
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
    );
  });
}

// Live server pincode mapping detection fallback
document.getElementById('pincode').addEventListener('input', async (e) => {
  const pinInput = e.target.value.trim();
  const cityStateField = document.getElementById('cityState');
  if (pinInput.length === 6) {
    cityStateField.value = "Fetching details... ⏳";
    try {
      const response = await fetch(`https://api.postalpincode.in/pincode/${pinInput}`);
      const data = await response.json();
      if (data && data[0] && data[0].Status === "Success" && data[0].PostOffice && data[0].PostOffice.length > 0) {
        cityStateField.value = `${data[0].PostOffice[0].District}, ${data[0].PostOffice[0].State}`;
        const areaField = document.getElementById('areaLocality');
        if (areaField && !areaField.value.trim() && data[0].PostOffice[0].Name) {
          areaField.value = data[0].PostOffice[0].Name;
        }
      } else {
        cityStateField.value = "";
        alert("Invalid Pincode! Please input an authenticated 6-digit postal code.");
      }
    } catch (error) {
      console.error(error);
      cityStateField.value = "";
    }
  } else {
    cityStateField.value = "";
  }
});


// STEP 1: ONBOARDING JUMP & BACKGROUND OWNER SYNC
document.getElementById('nextBtn').addEventListener('click', async () => {
  if (!currentUser) {
    alert("Authentication state missing. Please refresh or login again.");
    return;
  }

  const name = document.getElementById('ownerName').value.trim();
  const phone = document.getElementById('ownerPhone').value.trim();
  const email = document.getElementById('ownerEmail').value.trim();
  const tcCheck = document.getElementById('tcCheckbox').checked;

  if (!name || phone.length !== 10 || !email) { 
    alert("Please complete all owner profile attributes accurately."); 
    return; 
  }
  if (!tcCheck) { 
    alert("Acceptance of Terms & Conditions is required to advance to the next step."); 
    return; 
  }

  document.getElementById('nextBtn').innerText = "Processing Profile... ⏳";
  document.getElementById('nextBtn').disabled = true;

  try {
    await setDoc(doc(db, "owners", currentUser.uid), {
      name: name,
      phone: phone,
      email: email,
      isOwner: true,
      registeredAt: new Date()
    }, { merge: true });

    localStorage.setItem("isOwner", "true");

    document.getElementById('part1-form').classList.remove('active'); 
    document.getElementById('part2-form').classList.add('active'); 
    currentStep = 2; 
    window.scrollTo(0, 0);

  } catch (error) {
    console.error("Owner Registration Error:", error);
    alert("Profile setup failed: " + error.message);
  } finally {
    document.getElementById('nextBtn').innerText = "Next Step ➡️";
    document.getElementById('nextBtn').disabled = false;
  }
});

// STEP 2: PROPERTY REGISTRATION SUBMIT SYSTEM
document.getElementById('submitBtn').addEventListener('click', async () => {
  if (!currentUser) return;

  const isFlat = document.getElementById('chkFlat').checked;
  const isRoom = document.getElementById('chkRoom').checked;
  if (!isFlat && !isRoom) {
    alert("Please select either Flat System or Room System for your property.");
    return;
  }

  // Ensure any currently active field values are cleanly synced into state
  const syncCurrentActiveInputs = () => {
    ['flat', 'room'].forEach(system => {
      const state = system === 'flat' ? window.flatCategoriesState : window.roomCategoriesState;
      const activeId = system === 'flat' ? window.activeFlatCategory : window.activeRoomCategory;
      if (state && state[activeId]) {
        const totEl = document.getElementById(`tot_${activeId}`);
        const vacEl = document.getElementById(`vac_${activeId}`);
        const capEl = document.getElementById(`cap_${activeId}`);
        const rentEl = document.getElementById(`rent_${activeId}`);
        if (totEl) state[activeId].total = totEl.value;
        if (vacEl) state[activeId].vacant = vacEl.value;
        if (capEl) state[activeId].maxCapacity = capEl.value;
        if (rentEl) state[activeId].rent = rentEl.value;
      }
    });
  };
  syncCurrentActiveInputs();

  if (isFlat) {
    const enabledFlats = Object.values(window.flatCategoriesState || {}).filter(c => c.enabled);
    if (enabledFlats.length === 0) {
      alert("Please select and configure at least one Flat category (e.g., 1BHK Flat, 2BHK Flat, 3BHK Flat, or Custom).");
      return;
    }
    for (const cat of enabledFlats) {
      const tot = Number(cat.total) || 0;
      const vac = Number(cat.vacant) || 0;
      if (tot <= 0) {
        alert(`Please specify the total unit count for ${cat.name}.`);
        return;
      }
      if (vac > tot) {
        alert(`Error validation match: Vacant space count in ${cat.name} cannot exceed total units.`);
        return;
      }
    }
  }

  if (isRoom) {
    const enabledRooms = Object.values(window.roomCategoriesState || {}).filter(c => c.enabled);
    if (enabledRooms.length === 0) {
      alert("Please select and configure at least one Room category (e.g., Single, Double, Triple, or Custom).");
      return;
    }
    for (const cat of enabledRooms) {
      const tot = Number(cat.total) || 0;
      const vac = Number(cat.vacant) || 0;
      if (tot <= 0) {
        alert(`Please specify the total unit count for ${cat.name}.`);
        return;
      }
      if (vac > tot) {
        alert(`Error validation match: Vacant space count in ${cat.name} cannot exceed total units.`);
        return;
      }
    }
  }

  const manualLandmarkVal = document.getElementById('manualLandmark') ? document.getElementById('manualLandmark').value.trim() : "";
  const areaLocalityVal = document.getElementById('areaLocality') ? document.getElementById('areaLocality').value.trim() : "";
  const combinedAddress = [manualLandmarkVal, areaLocalityVal].filter(Boolean).join(", ");
  const exactAddressEl = document.getElementById('exactAddress');
  if (exactAddressEl) exactAddressEl.value = combinedAddress;

  const hName = document.getElementById('houseName').value.trim(),
        pgType = document.getElementById('pgType').value,
        pin = document.getElementById('pincode').value.trim(),
        cState = document.getElementById('cityState').value.trim(),
        address = combinedAddress,
        mainPhotoFile = document.getElementById('mainBuildingImg').files[0];

  if (!hName || !pgType || !pin || !cState || cState.includes("Fetching") || !address || !mainPhotoFile) {
    alert("Please fill all required mandatory inputs including Address details (Area & House/Gali/Landmark) and verify your location database records.");
    return;
  }

  try {
    document.getElementById('submitBtn').innerText = "Uploading Assets... ⏳";
    document.getElementById('submitBtn').disabled = true;

    const compressedMainPhoto = await compressPhotoBlob(mainPhotoFile);
    let masterPhotosListArray = [compressedMainPhoto];
    let flatsCollectionData = null, roomsCollectionData = null;

    // Upgraded Helper to process compressed arrays from window.propertyImagesStorage
    const getCompressedImagesArray = async (imgId) => {
      const compressedList = [];
      const filesArray = (window.propertyImagesStorage && window.propertyImagesStorage[imgId]) ? window.propertyImagesStorage[imgId] : [];
      for (let item of filesArray) {
        if (typeof item === 'string' && item.startsWith('data:image/')) {
          compressedList.push(item);
          masterPhotosListArray.push(item);
        } else if (item && item.dataUrl) {
          compressedList.push(item.dataUrl);
          masterPhotosListArray.push(item.dataUrl);
        } else {
          const comp = await window.compressPhotoBlob(item);
          if (comp) {
            compressedList.push(comp);
            masterPhotosListArray.push(comp);
          }
        }
      }
      return compressedList;
    };

    if (isFlat) {
      flatsCollectionData = {};
      for (const cat of Object.values(window.flatCategoriesState || {})) {
        if (cat.enabled) {
          const imgKey = 'img_' + cat.id;
          const imagesArray = await getCompressedImagesArray(imgKey);
          const rawCap = Number(cat.maxCapacity);
          const maxCap = (rawCap && rawCap > 0) ? rawCap : (cat.defaultCap || 4);
          flatsCollectionData[cat.id] = { 
            name: cat.name,
            total: Number(cat.total) || 0, 
            vacant: Number(cat.vacant) || 0, 
            rent: Number(cat.rent) || 0, 
            maxCapacity: maxCap,
            images: imagesArray,
            active: true,
            isCustom: !!cat.isCustom
          };
        }
      }
    }

    if (isRoom) {
      roomsCollectionData = {};
      for (const cat of Object.values(window.roomCategoriesState || {})) {
        if (cat.enabled) {
          const imgKey = 'img_' + cat.id;
          const imagesArray = await getCompressedImagesArray(imgKey);
          const rawCap = Number(cat.maxCapacity);
          const maxCap = (rawCap && rawCap > 0) ? rawCap : (cat.defaultCap || 1);
          roomsCollectionData[cat.id] = { 
            name: cat.name,
            total: Number(cat.total) || 0, 
            vacant: Number(cat.vacant) || 0, 
            rent: Number(cat.rent) || 0, 
            maxCapacity: maxCap,
            images: imagesArray,
            active: true,
            isCustom: !!cat.isCustom
          };
        }
      }
    }

    let flatFacilitiesList = [];
    let roomFacilitiesList = [];
    const allRows = document.querySelectorAll('.amenities-group-body tr');
    allRows.forEach(row => {
      const amenityKey = row.getAttribute('data-amenity');
      if (row.querySelector('.flat-amenity').checked) flatFacilitiesList.push(amenityKey);
      if (row.querySelector('.room-amenity').checked) roomFacilitiesList.push(amenityKey);
    });

    const hiddenLat = Number(document.getElementById('detectedLat')?.value);
    const hiddenLng = Number(document.getElementById('detectedLng')?.value);
    const hasHiddenCoords = Number.isFinite(hiddenLat) && hiddenLat !== 0 && Number.isFinite(hiddenLng) && hiddenLng !== 0;
    const rawLat = (liveDetectedLocation && Number.isFinite(Number(liveDetectedLocation.latitude)) && Number(liveDetectedLocation.latitude) !== 0)
      ? Number(liveDetectedLocation.latitude)
      : (hasHiddenCoords ? hiddenLat : 25.5941);
    const rawLng = (liveDetectedLocation && Number.isFinite(Number(liveDetectedLocation.longitude)) && Number(liveDetectedLocation.longitude) !== 0)
      ? Number(liveDetectedLocation.longitude)
      : (hasHiddenCoords ? hiddenLng : 85.1376);
    const savedLat = Number(rawLat);
    const savedLng = Number(rawLng);
    const locationObj = {
      lat: savedLat,
      lng: savedLng,
      latitude: savedLat,
      longitude: savedLng
    };
    const rulesObj = {
      gateClosingTime: document.getElementById('gateClosingTime').value,
      noSmoking: flatFacilitiesList.includes("No Smoking") || roomFacilitiesList.includes("No Smoking")
    };

    let foodMealsArr = [];
    if (document.getElementById('foodAvailable').checked) {
      if (document.getElementById('chkBreakfast').checked) foodMealsArr.push("Breakfast");
      if (document.getElementById('chkLunch').checked) foodMealsArr.push("Lunch");
      if (document.getElementById('chkDinner').checked) foodMealsArr.push("Dinner");
    }

    const finalDocumentData = {
      ownerUid: currentUser.uid, 
      ownerName: document.getElementById('ownerName').value.trim(), 
      ownerPhone: document.getElementById('ownerPhone').value.trim(), 
      ownerEmail: document.getElementById('ownerEmail').value.trim(),
      houseName: hName, 
      pgType: pgType, 
      pincode: pin, 
      cityStateInfo: cState, 
      exactAddress: address, 
      areaLocality: areaLocalityVal,
      manualLandmark: manualLandmarkVal,
      landmark: "",
      status: "Active",
      inventory: { flats: flatsCollectionData, rooms: roomsCollectionData },
      facilitiesMatrix: { flatAmenities: flatFacilitiesList, roomAmenities: roomFacilitiesList },
      foodFacility: {
        available: document.getElementById('foodAvailable').checked,
        meals: foodMealsArr
      },
      lat: Number(savedLat),
      lng: Number(savedLng),
      location: locationObj,
      rules: rulesObj,
      buildingDescription: document.getElementById('buildingDescription').value.trim(),
      mainPhotoUrl: compressedMainPhoto, 
      allPhotos: masterPhotosListArray, 
      timestamp: new Date()
    };
    
    await addDoc(collection(db, "pghub_properties"), finalDocumentData);
    alert("Property listing successfully registered and launched live!"); 
    window.location.href = "buildings-list.html";
  } catch (error) { 
    console.error(error); 
    alert("Database insertion failed: " + error.message); 
  } finally {
    document.getElementById('submitBtn').innerText = "🎉 Save & Complete Verification";
    document.getElementById('submitBtn').disabled = false;
  }
});

// Food availability toggle logic
const handleFoodChange = (isAvailable) => {
  document.getElementById('mealsSelectionBox').style.display = isAvailable ? 'block' : 'none';
  if (!isAvailable) {
    document.getElementById('chkBreakfast').checked = false;
    document.getElementById('chkLunch').checked = false;
    document.getElementById('chkDinner').checked = false;
  }
};

document.getElementById('foodAvailable').addEventListener('change', () => handleFoodChange(true));
document.getElementById('foodNotAvailable').addEventListener('change', () => handleFoodChange(false));