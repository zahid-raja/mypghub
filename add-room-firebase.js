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

// Structural UI panel toggles (Independent Multi-Select Flat & Room Selection)
const flatCheck = document.getElementById('chkFlat');
const roomCheck = document.getElementById('chkRoom');
const flatPanel = document.getElementById('flatPanel');
const roomPanel = document.getElementById('roomPanel');
const cardFlat = document.getElementById('cardFlat');
const cardRoom = document.getElementById('cardRoom');

// ==========================================
// DYNAMIC SUB-CATEGORY MANAGEMENT SYSTEM
// ==========================================
const CATEGORY_AMENITIES_LIST = [
  { key: 'WiFi', icon: '📶', label: 'WiFi' },
  { key: 'AC', icon: '❄️', label: 'AC' },
  { key: 'Cooler', icon: '🌬️', label: 'Cooler' },
  { key: 'Bed', icon: '🛏️', label: 'Wooden Bed' },
  { key: 'mattress', icon: '💤', label: 'Mattress' },
  { key: 'Parking', icon: '🚗', label: 'Parking' },
  { key: 'Bathroom', icon: '🚽', label: 'Washroom' },
  { key: 'Balcony', icon: '🌅', label: 'Balcony' },
  { key: 'Furnished', icon: '🛋️', label: 'Furnished' },
  { key: 'Food', icon: '🍲', label: 'Food/Mess' },
  { key: 'Power', icon: '⚡', label: 'Power Backup' },
  { key: 'Washing Machine', icon: '🧼', label: 'Washer' },
  { key: 'Laundry', icon: '🧺', label: 'Laundry' },
  { key: 'No Smoking', icon: '🚭', label: 'No Smoking' },
  { key: 'No loud music', icon: '🎵', label: 'No Loud Music' },
  { key: 'Gym', icon: '🏋️', label: 'Gym' }
];

window.flatCategoriesState = {
  bhk1: { id: 'bhk1', name: '1BHK Flat', enabled: false, saved: false, total: '', vacant: '', maxCapacity: 2, rent: '', defaultCap: 2, amenities: [], isCustom: false },
  bhk2: { id: 'bhk2', name: '2BHK Flat', enabled: false, saved: false, total: '', vacant: '', maxCapacity: 4, rent: '', defaultCap: 4, amenities: [], isCustom: false },
  bhk3: { id: 'bhk3', name: '3BHK Flat', enabled: false, saved: false, total: '', vacant: '', maxCapacity: 6, rent: '', defaultCap: 6, amenities: [], isCustom: false }
};

window.roomCategoriesState = {
  single: { id: 'single', name: 'Single Bed', enabled: false, saved: false, total: '', vacant: '', maxCapacity: 1, rent: '', defaultCap: 1, amenities: [], isCustom: false },
  double: { id: 'double', name: 'Double Bed', enabled: false, saved: false, total: '', vacant: '', maxCapacity: 2, rent: '', defaultCap: 2, amenities: [], isCustom: false },
  triple: { id: 'triple', name: 'Triple Bed', enabled: false, saved: false, total: '', vacant: '', maxCapacity: 3, rent: '', defaultCap: 3, amenities: [], isCustom: false }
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

// Render Category Navigation Switcher Tabs (Supports multiple saved categories + active editing card)
window.renderCategoryNavTabs = function(system) {
  const tabsContainer = system === 'flat' ? document.getElementById('flatNavTabs') : document.getElementById('roomNavTabs');
  if (!tabsContainer) return;

  const state = system === 'flat' ? window.flatCategoriesState : window.roomCategoriesState;
  const activeId = system === 'flat' ? window.activeFlatCategory : window.activeRoomCategory;

  tabsContainer.innerHTML = '';

  Object.values(state).forEach(cat => {
    const isActive = (activeId !== null && cat.id === activeId);
    const isSaved = Boolean(cat.saved);
    const tabBtn = document.createElement('button');
    tabBtn.type = 'button';
    tabBtn.className = `cat-tab-btn${isActive ? ' active' : ''}${isSaved ? ' is-saved' : ''}`;
    tabBtn.style.cursor = 'pointer';

    const label = document.createElement('span');
    label.style.fontWeight = '600';
    label.innerText = isSaved && cat.rent !== '' && cat.rent !== undefined
      ? `${cat.name} • ₹${Number(cat.rent)}`
      : cat.name;

    tabBtn.appendChild(label);

    if (isSaved) {
      const savedBadge = document.createElement('span');
      savedBadge.className = 'cat-tab-status saved-badge';
      savedBadge.innerText = 'Saved ✓';
      tabBtn.appendChild(savedBadge);
    } else if (isActive) {
      const activeBadge = document.createElement('span');
      activeBadge.className = 'cat-tab-status active-badge';
      activeBadge.innerText = 'Active 🟢';
      tabBtn.appendChild(activeBadge);
    }

    tabBtn.onclick = () => {
      if (isActive && isSaved) {
        if (system === 'flat') window.activeFlatCategory = null;
        else window.activeRoomCategory = null;
        window.renderCategoryNavTabs(system);
        window.renderActiveConfigContainer(system);
        return;
      }
      window.selectSingleSubCategory(system, cat.id);
    };

    tabsContainer.appendChild(tabBtn);
  });
};

// Open a category card for editing without wiping previously saved categories
window.selectSingleSubCategory = function(system, catId) {
  const state = system === 'flat' ? window.flatCategoriesState : window.roomCategoriesState;

  if (system === 'flat') {
    window.activeFlatCategory = catId;
  } else {
    window.activeRoomCategory = catId;
  }

  Object.values(state).forEach(cat => {
    cat.enabled = Boolean(cat.saved || cat.id === catId);
  });

  window.renderCategoryNavTabs(system);
  window.renderActiveConfigContainer(system);
};

window.syncCategorySelectAllState = function(system, catId) {
  const state = system === 'flat' ? window.flatCategoriesState : window.roomCategoriesState;
  const cat = state && state[catId];
  const selectAllEl = document.getElementById(`selectAll_${catId}`);
  if (!cat || !selectAllEl) return;

  const selectedCount = Array.isArray(cat.amenities) ? cat.amenities.length : 0;
  const totalCount = CATEGORY_AMENITIES_LIST.length;
  selectAllEl.checked = selectedCount === totalCount && totalCount > 0;
  selectAllEl.indeterminate = selectedCount > 0 && selectedCount < totalCount;
};

window.toggleCategoryAmenity = function(system, catId, amenityKey, isChecked) {
  const state = system === 'flat' ? window.flatCategoriesState : window.roomCategoriesState;
  const cat = state && state[catId];
  if (!cat) return;
  if (!Array.isArray(cat.amenities)) cat.amenities = [];

  if (isChecked) {
    if (!cat.amenities.includes(amenityKey)) cat.amenities.push(amenityKey);
  } else {
    cat.amenities = cat.amenities.filter((k) => k !== amenityKey);
  }

  const cardEl = document.getElementById(`amenity_card_${catId}_${amenityKey.replace(/[^a-zA-Z0-9]/g, '_')}`);
  if (cardEl) {
    if (isChecked) cardEl.classList.add('is-checked');
    else cardEl.classList.remove('is-checked');
  }

  window.syncCategorySelectAllState(system, catId);
};

window.toggleSelectAllAmenities = function(system, catId, selectAll) {
  const state = system === 'flat' ? window.flatCategoriesState : window.roomCategoriesState;
  const cat = state && state[catId];
  if (!cat) return;

  cat.amenities = selectAll ? CATEGORY_AMENITIES_LIST.map((a) => a.key) : [];

  const rowEl = document.getElementById(`amenitiesRow_${catId}`);
  if (rowEl) {
    rowEl.querySelectorAll('.amenity-scroll-checkbox').forEach((cb) => {
      cb.checked = Boolean(selectAll);
    });
    rowEl.querySelectorAll('.amenity-scroll-card').forEach((card) => {
      if (selectAll) card.classList.add('is-checked');
      else card.classList.remove('is-checked');
    });
  }

  window.syncCategorySelectAllState(system, catId);
};

window.saveCategoryCard = function(system, catId) {
  const state = system === 'flat' ? window.flatCategoriesState : window.roomCategoriesState;
  const cat = state && state[catId];
  if (!cat) return;

  const totEl = document.getElementById(`tot_${cat.id}`);
  const vacEl = document.getElementById(`vac_${cat.id}`);
  const capEl = document.getElementById(`cap_${cat.id}`);
  const rentEl = document.getElementById(`rent_${cat.id}`);

  if (totEl) cat.total = totEl.value;
  if (vacEl) cat.vacant = vacEl.value;
  if (capEl) cat.maxCapacity = capEl.value;
  if (rentEl) cat.rent = rentEl.value;

  const rawTot = String(cat.total ?? '').trim();
  const totNum = Number(rawTot);
  if (!rawTot || !Number.isFinite(totNum) || totNum <= 0) {
    reportValidationError(totEl, `Please fill: ${cat.name} - Total Units`);
    return;
  }

  const rawVac = String(cat.vacant ?? '').trim();
  const vacNum = Number(rawVac);
  if (rawVac === '' || !Number.isFinite(vacNum) || vacNum < 0) {
    reportValidationError(vacEl, `Please fill: ${cat.name} - Vacant Units`);
    return;
  }
  if (vacNum > totNum) {
    reportValidationError(vacEl, `Invalid value in ${cat.name} - Vacant Units cannot exceed Total Units (${totNum}).`);
    return;
  }

  const rawCap = String(cat.maxCapacity ?? '').trim();
  const capNum = Number(rawCap);
  if (!rawCap || !Number.isFinite(capNum) || capNum <= 0) {
    reportValidationError(capEl, `Please fill: ${cat.name} - Max Person`);
    return;
  }

  const rawRent = String(cat.rent ?? '').trim();
  const rentNum = Number(rawRent);
  if (rawRent === '' || !Number.isFinite(rentNum) || rentNum <= 0) {
    reportValidationError(rentEl, `Please fill: ${cat.name} - Rent (₹/Mo)`);
    return;
  }

  cat.enabled = true;
  cat.saved = true;
  cat.amenities = Array.isArray(cat.amenities) ? [...cat.amenities] : [];

  // Collapse card cleanly so the page stays compact
  if (system === 'flat') window.activeFlatCategory = null;
  else window.activeRoomCategory = null;

  window.renderCategoryNavTabs(system);
  window.renderActiveConfigContainer(system);
};

// Render Configuration Input Fields inside SINGLE Shared Dynamic Container Directly Below
window.renderActiveConfigContainer = function(system) {
  const container = system === 'flat' ? document.getElementById('flatConfigContainer') : document.getElementById('roomConfigContainer');
  if (!container) return;

  const state = system === 'flat' ? window.flatCategoriesState : window.roomCategoriesState;
  const activeId = system === 'flat' ? window.activeFlatCategory : window.activeRoomCategory;

  if (!activeId || !state[activeId]) {
    const savedCount = Object.values(state || {}).filter((c) => c.saved).length;
    container.innerHTML = `
      <div class="empty-cat-prompt">
        <div class="empty-cat-icon">${savedCount > 0 ? '✅' : '👆'}</div>
        <div class="empty-cat-title">${savedCount > 0 ? `${savedCount} ${system === 'flat' ? 'Flat' : 'Room'} ${savedCount === 1 ? 'Category' : 'Categories'} Saved` : `Select a ${system === 'flat' ? 'Flat' : 'Room'} Category Above`}</div>
        <div class="empty-cat-desc">${savedCount > 0 ? 'Click any category chip above to edit a saved configuration or add another category.' : `Click any category tab (e.g. ${system === 'flat' ? '1BHK Flat, 2BHK Flat' : 'Single Bed, Double Bed'}) to open its setup form and configure units, rent, photos & amenities.`}</div>
      </div>
    `;
    return;
  }

  const cat = state[activeId];
  if (!Array.isArray(cat.amenities)) cat.amenities = [];

  const amenitiesCardsHtml = CATEGORY_AMENITIES_LIST.map((am) => {
    const isChecked = cat.amenities.includes(am.key);
    const safeDomKey = am.key.replace(/[^a-zA-Z0-9]/g, '_');
    return `
      <label class="amenity-scroll-card${isChecked ? ' is-checked' : ''}" id="amenity_card_${cat.id}_${safeDomKey}">
        <span class="amenity-scroll-top">
          <span class="amenity-scroll-icon">${am.icon}</span>
          <span class="amenity-scroll-name">${am.label}</span>
        </span>
        <input type="checkbox" class="amenity-scroll-checkbox" ${isChecked ? 'checked' : ''} onchange="window.toggleCategoryAmenity('${system}', '${cat.id}', '${am.key}', this.checked)">
      </label>
    `;
  }).join('');

  container.innerHTML = `
    <div class="cat-config-header">
      <div class="cat-config-title">
        <span>${system === 'flat' ? '🏢' : '🛏️'} ${cat.name}</span>
        <span class="cat-tab-status ${cat.saved ? 'saved-badge' : 'active-badge'}" style="margin-left: 6px;">${cat.saved ? 'Saved ✓' : 'Active 🟢'}</span>
        ${cat.isCustom ? '<span style="font-size:11px; font-weight:600; background:#fef3c7; color:#b45309; padding:2px 8px; border-radius:10px; margin-left: 6px;">Custom</span>' : ''}
      </div>
      <div class="cat-config-actions">
        ${cat.isCustom ? `<button type="button" class="btn-remove-custom" onclick="window.removeCustomCategory('${system}', '${cat.id}')">🗑️ Remove Category</button>` : ''}
      </div>
    </div>

    <!-- Compact row with clear visible top labels & helpful placeholders -->
    <div class="compact-row">
      <div class="compact-field">
        <label class="compact-field-label" for="tot_${cat.id}">Total Units <span class="req">*</span></label>
        <input type="number" min="1" class="num-box" id="tot_${cat.id}" value="${cat.total ?? ''}" placeholder="e.g. 5" oninput="window.updateCategoryField('${system}', '${cat.id}', 'total', this.value)">
      </div>
      <div class="compact-field">
        <label class="compact-field-label" for="vac_${cat.id}">Vacant Units <span class="req">*</span></label>
        <input type="number" min="0" class="num-box" id="vac_${cat.id}" value="${cat.vacant ?? ''}" placeholder="e.g. 2" oninput="window.updateCategoryField('${system}', '${cat.id}', 'vacant', this.value)">
      </div>
      <div class="compact-field">
        <label class="compact-field-label" for="cap_${cat.id}">Max Person <span class="req">*</span></label>
        <input type="number" min="1" class="cap-box" id="cap_${cat.id}" value="${cat.maxCapacity ?? cat.defaultCap ?? ''}" placeholder="Max Person (e.g. ${cat.defaultCap || 3})" oninput="window.updateCategoryField('${system}', '${cat.id}', 'maxCapacity', this.value)">
      </div>
      <div class="compact-field">
        <label class="compact-field-label" for="rent_${cat.id}">Rent (₹/Mo) <span class="req">*</span></label>
        <input type="number" min="1" class="rent-box" id="rent_${cat.id}" value="${cat.rent ?? ''}" placeholder="e.g. 6500" oninput="window.updateCategoryField('${system}', '${cat.id}', 'rent', this.value)">
      </div>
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

    <!-- Per-Category Horizontal Scroll Amenities with Select All -->
    <div class="cat-amenities-section">
      <div class="cat-amenities-header">
        <span class="cat-amenities-title">🛠️ Amenities (${cat.name})</span>
        <label class="cat-select-all-label" for="selectAll_${cat.id}">
          <input type="checkbox" id="selectAll_${cat.id}" onchange="window.toggleSelectAllAmenities('${system}', '${cat.id}', this.checked)">
          <span>Select All</span>
        </label>
      </div>
      <div class="cat-amenities-scroll" id="amenitiesRow_${cat.id}">
        ${amenitiesCardsHtml}
      </div>
    </div>

    <!-- Save Category Button to Validate & Collapse Card -->
    <div class="cat-save-footer">
      <button type="button" class="btn-save-category" onclick="window.saveCategoryCard('${system}', '${cat.id}')">Save ${cat.name}</button>
    </div>
  `;

  window.renderCategoryGalleryUI(cat.id, `gallery_${cat.id}`);
  window.syncCategorySelectAllState(system, cat.id);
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
    saved: false,
    total: '',
    vacant: '',
    maxCapacity: defaultCap,
    rent: '',
    defaultCap: defaultCap,
    amenities: [],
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
  const isFlatChecked = Boolean(flatCheck && flatCheck.checked);
  const isRoomChecked = Boolean(roomCheck && roomCheck.checked);

  if (isFlatChecked) {
    if (flatPanel) flatPanel.style.display = 'block';
    if (cardFlat) cardFlat.classList.add('active');
    window.renderCategoryNavTabs('flat');
    window.renderActiveConfigContainer('flat');
  } else {
    if (flatPanel) flatPanel.style.display = 'none';
    if (cardFlat) cardFlat.classList.remove('active');
  }

  if (isRoomChecked) {
    if (roomPanel) roomPanel.style.display = 'block';
    if (cardRoom) cardRoom.classList.add('active');
    window.renderCategoryNavTabs('room');
    window.renderActiveConfigContainer('room');
  } else {
    if (roomPanel) roomPanel.style.display = 'none';
    if (cardRoom) cardRoom.classList.remove('active');
  }
}

if (flatCheck) flatCheck.addEventListener('change', updateCategoryPanels);
if (roomCheck) roomCheck.addEventListener('change', updateCategoryPanels);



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

// Clear red validation highlight as soon as user edits an input
document.addEventListener('input', (e) => {
  if (e.target && e.target.classList) {
    e.target.classList.remove('input-validation-error');
  }
});
document.addEventListener('change', (e) => {
  if (e.target && e.target.classList) {
    e.target.classList.remove('input-validation-error');
  }
});

function reportValidationError(targetEl, message) {
  document.querySelectorAll('.input-validation-error').forEach((el) => {
    el.classList.remove('input-validation-error');
  });

  if (targetEl) {
    targetEl.classList.add('input-validation-error');
    targetEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
    setTimeout(() => {
      try {
        targetEl.focus({ preventScroll: true });
      } catch (e) {}
    }, 150);
    setTimeout(() => {
      targetEl.classList.remove('input-validation-error');
    }, 5000);
  }

  alert(message);
}

// STEP 2: PROPERTY REGISTRATION SUBMIT SYSTEM
document.getElementById('submitBtn').addEventListener('click', async () => {
  if (!currentUser) return;

  const houseNameEl = document.getElementById('houseName');
  const pgTypeEl = document.getElementById('pgType');
  const hName = (houseNameEl?.value || '').trim();
  const pgType = (pgTypeEl?.value || '').trim();

  if (!hName) {
    reportValidationError(houseNameEl, "Please fill: Property / PG Name");
    return;
  }
  if (!pgType) {
    reportValidationError(pgTypeEl, "Please fill: House Type");
    return;
  }

  const isFlat = Boolean(document.getElementById('chkFlat')?.checked);
  const isRoom = Boolean(document.getElementById('chkRoom')?.checked);
  const selectedTypes = [];
  if (isFlat) selectedTypes.push("Flat");
  if (isRoom) selectedTypes.push("Room");

  if (selectedTypes.length === 0) {
    reportValidationError(document.querySelector('.toggle-buttons-row'), "Please select at least one category system (Flat System, Room System, or both).");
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

  const validateSystemCategories = (system, stateObj, containerId, emptyLabel) => {
    const enabledCats = Object.values(stateObj || {}).filter(c => c.enabled);
    if (enabledCats.length === 0) {
      reportValidationError(document.getElementById(containerId), emptyLabel);
      return false;
    }

    for (const cat of enabledCats) {
      const ensureRendered = () => {
        if (!document.getElementById(`tot_${cat.id}`)) {
          window.selectSingleSubCategory(system, cat.id);
        }
      };

      const rawTot = String(cat.total ?? '').trim();
      const totNum = Number(rawTot);
      if (!rawTot || !Number.isFinite(totNum) || totNum <= 0) {
        ensureRendered();
        reportValidationError(document.getElementById(`tot_${cat.id}`), `Please fill: ${cat.name} - Total Units`);
        return false;
      }

      const rawVac = String(cat.vacant ?? '').trim();
      const vacNum = Number(rawVac);
      if (rawVac === '' || !Number.isFinite(vacNum) || vacNum < 0) {
        ensureRendered();
        reportValidationError(document.getElementById(`vac_${cat.id}`), `Please fill: ${cat.name} - Vacant Units`);
        return false;
      }
      if (vacNum > totNum) {
        ensureRendered();
        reportValidationError(document.getElementById(`vac_${cat.id}`), `Invalid value in ${cat.name} - Vacant Units cannot exceed Total Units (${totNum}).`);
        return false;
      }

      const rawCap = String(cat.maxCapacity ?? '').trim();
      const capNum = Number(rawCap);
      if (!rawCap || !Number.isFinite(capNum) || capNum <= 0) {
        ensureRendered();
        reportValidationError(document.getElementById(`cap_${cat.id}`), `Please fill: ${cat.name} - Max Person`);
        return false;
      }

      const rawRent = String(cat.rent ?? '').trim();
      const rentNum = Number(rawRent);
      if (rawRent === '' || !Number.isFinite(rentNum) || rentNum <= 0) {
        ensureRendered();
        reportValidationError(document.getElementById(`rent_${cat.id}`), `Please fill: ${cat.name} - Rent (₹/Mo)`);
        return false;
      }
    }
    return true;
  };

  if (isFlat && !validateSystemCategories('flat', window.flatCategoriesState, 'flatPanel', "Please select and configure at least one Flat category (e.g., 1BHK Flat, 2BHK Flat, 3BHK Flat, or Custom).")) {
    return;
  }
  if (isRoom && !validateSystemCategories('room', window.roomCategoriesState, 'roomPanel', "Please select and configure at least one Room category (e.g., Single Bed, Double Bed, Triple Bed, or Custom).")) {
    return;
  }

  const pincodeEl = document.getElementById('pincode');
  const cityStateEl = document.getElementById('cityState');
  const areaEl = document.getElementById('areaLocality');
  const manualLandmarkEl = document.getElementById('manualLandmark');
  const mainPhotoEl = document.getElementById('mainBuildingImg');

  const pin = (pincodeEl?.value || '').trim();
  const cState = (cityStateEl?.value || '').trim();
  const areaLocalityVal = (areaEl?.value || '').trim();
  const manualLandmarkVal = (manualLandmarkEl?.value || '').trim();
  const combinedAddress = [manualLandmarkVal, areaLocalityVal].filter(Boolean).join(", ");
  const exactAddressEl = document.getElementById('exactAddress');
  if (exactAddressEl) exactAddressEl.value = combinedAddress;

  if (!pin || pin.length < 6) {
    reportValidationError(pincodeEl, "Please fill: Pincode (6 digits)");
    return;
  }
  if (!cState || cState.includes("Fetching")) {
    reportValidationError(cityStateEl, "Please fill: City & State Info");
    return;
  }
  if (!areaLocalityVal) {
    reportValidationError(areaEl, "Please fill: Area / Locality / Suburb");
    return;
  }
  if (!manualLandmarkVal) {
    reportValidationError(manualLandmarkEl, "Please fill: House No. / Gali No. / Landmark");
    return;
  }

  const address = combinedAddress;
  const mainPhotoFile = mainPhotoEl?.files?.[0];
  if (!mainPhotoFile) {
    reportValidationError(mainPhotoEl, "Please fill: Main Building Front Image");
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

    const flatFacilitiesSet = new Set();
    const roomFacilitiesSet = new Set();

    if (isFlat) {
      flatsCollectionData = {};
      for (const cat of Object.values(window.flatCategoriesState || {})) {
        if (cat.enabled || cat.saved) {
          const imgKey = 'img_' + cat.id;
          const imagesArray = await getCompressedImagesArray(imgKey);
          const rawCap = Number(cat.maxCapacity);
          const maxCap = (rawCap && rawCap > 0) ? rawCap : (cat.defaultCap || 4);
          const catAmenities = Array.isArray(cat.amenities) ? cat.amenities.filter(Boolean) : [];
          catAmenities.forEach((a) => flatFacilitiesSet.add(a));
          flatsCollectionData[cat.id] = { 
            name: String(cat.name || cat.id || ""),
            total: Number(cat.total) || 0, 
            vacant: Number(cat.vacant) || 0, 
            rent: Number(cat.rent) || 0, 
            maxCapacity: Number(maxCap) || 4,
            amenities: catAmenities,
            images: Array.isArray(imagesArray) ? imagesArray : [],
            active: true,
            isCustom: Boolean(cat.isCustom)
          };
        }
      }
    }

    if (isRoom) {
      roomsCollectionData = {};
      for (const cat of Object.values(window.roomCategoriesState || {})) {
        if (cat.enabled || cat.saved) {
          const imgKey = 'img_' + cat.id;
          const imagesArray = await getCompressedImagesArray(imgKey);
          const rawCap = Number(cat.maxCapacity);
          const maxCap = (rawCap && rawCap > 0) ? rawCap : (cat.defaultCap || 1);
          const catAmenities = Array.isArray(cat.amenities) ? cat.amenities.filter(Boolean) : [];
          catAmenities.forEach((a) => roomFacilitiesSet.add(a));
          roomsCollectionData[cat.id] = { 
            name: String(cat.name || cat.id || ""),
            total: Number(cat.total) || 0, 
            vacant: Number(cat.vacant) || 0, 
            rent: Number(cat.rent) || 0, 
            maxCapacity: Number(maxCap) || 1,
            amenities: catAmenities,
            images: Array.isArray(imagesArray) ? imagesArray : [],
            active: true,
            isCustom: Boolean(cat.isCustom)
          };
        }
      }
    }

    const flatFacilitiesList = Array.from(flatFacilitiesSet);
    const roomFacilitiesList = Array.from(roomFacilitiesSet);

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
      gateClosingTime: String(document.getElementById('gateClosingTime')?.value || "11:00 PM"),
      noSmoking: Boolean(document.getElementById('chkNoSmoking')?.checked) || flatFacilitiesList.includes("No Smoking") || roomFacilitiesList.includes("No Smoking")
    };

    let foodMealsArr = [];
    if (document.getElementById('foodAvailable').checked) {
      if (document.getElementById('chkBreakfast').checked) foodMealsArr.push("Breakfast");
      if (document.getElementById('chkLunch').checked) foodMealsArr.push("Lunch");
      if (document.getElementById('chkDinner').checked) foodMealsArr.push("Dinner");
    }

    const finalDocumentData = {
      ownerUid: String(currentUser.uid || ""), 
      ownerName: document.getElementById('ownerName').value.trim(), 
      ownerPhone: document.getElementById('ownerPhone').value.trim(), 
      ownerEmail: document.getElementById('ownerEmail').value.trim(),
      houseName: hName, 
      pgType: pgType,
      types: selectedTypes,
      propertyTypes: selectedTypes,
      roomType: selectedTypes.join(" & "),
      pincode: pin, 
      cityStateInfo: cState, 
      exactAddress: address, 
      areaLocality: areaLocalityVal,
      manualLandmark: manualLandmarkVal,
      landmark: "",
      status: "Active",
      inventory: { flats: flatsCollectionData || null, rooms: roomsCollectionData || null },
      facilitiesMatrix: { flatAmenities: flatFacilitiesList, roomAmenities: roomFacilitiesList },
      foodFacility: {
        available: Boolean(document.getElementById('foodAvailable')?.checked),
        meals: foodMealsArr
      },
      lat: Number(savedLat),
      lng: Number(savedLng),
      location: locationObj,
      rules: rulesObj,
      buildingDescription: (document.getElementById('buildingDescription')?.value || "").trim(),
      mainPhotoUrl: compressedMainPhoto || "", 
      allPhotos: masterPhotosListArray.filter(Boolean), 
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