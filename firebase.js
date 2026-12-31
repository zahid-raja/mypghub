// ==========================================================================
// 📥 1. FIREBASE SDK IMPORTS
// ==========================================================================
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-app.js";
import { 
  getAuth, 
  onAuthStateChanged, 
  GoogleAuthProvider, 
  signInWithPopup, 
  RecaptchaVerifier, 
  signInWithPhoneNumber,
  setPersistence,           // 🔒 Local memory me session save rakhne ke liye
  browserLocalPersistence   // 🔒 Refresh bug ko jad se khatam karne ke liye
} from "https://www.gstatic.com/firebasejs/10.8.0/firebase-auth.js";

// 🔥 FIRESTORE DATABASE MODULE IMPORTS
import { getFirestore, collection, getDocs, query, limit, startAfter } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-firestore.js";

// ==========================================================================
// ⚙️ 2. FIREBASE CONFIGURATION (🔒 APNI ASLI PRODUCTION KEYS)
// ==========================================================================
const firebaseConfig = {
  apiKey: "AIzaSyCxP405IU4nljGIF9LzA4WeVLVk2kb8OEU",
  authDomain: "mypghub-68a0f.firebaseapp.com",
  projectId: "mypghub-68a0f",
  storageBucket: "mypghub-68a0f.firebasestorage.app",
  messagingSenderId: "128487472086",
  appId: "1:128487472086:web:6e4daabb527b0f2abb4277",
  measurementId: "G-EV19LWYTZ3"
};

// Initialize Firebase & Services
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app); // Database instance register kiya

// 🛡️ SECURITY LOCK: Mobile aur Laptop me refresh karne par login yaad rakhne ke liye
setPersistence(auth, browserLocalPersistence)
  .then(() => {
    console.log("Firebase Persistence activated globally: LOCAL storage mode.");
  })
  .catch((error) => {
    console.error("Persistence Configuration Error:", error.message);
  });

let confirmationResultGlobal = null;

// ==========================================================================
// 🚀 3. AUTH STATE WATCHER (🔒 SMART SYNC: No Refresh & No Auto-Popup)
// ==========================================================================
onAuthStateChanged(auth, (user) => {
  const loginText = document.getElementById("loginText");
  const userNumberDisplay = document.getElementById("userNumberDisplay");
  const loginModal = document.getElementById("loginModal");
  
  const isAccountPage = window.location.pathname.includes("account.html");

  if (user) {
    console.log("Active Session Verified:", user.uid);
    window.currentUserInstance = user; // Script.js ke auth verification ke liye session data store kiya
    
    // User login hai toh login screens aur links ko smartly hide/show karo
    if (loginModal) loginModal.style.display = "none"; 
    if (loginText) loginText.style.display = "none";

    if (userNumberDisplay) {
      if (user.phoneNumber) {
        let rawNumber = user.phoneNumber.replace("+91", "");
        userNumberDisplay.innerText = rawNumber.substring(0, 4) + "...";
      } else if (user.displayName) {
        userNumberDisplay.innerText = user.displayName.split(" ")[0];
      } else {
        userNumberDisplay.innerText = "User";
      }
      userNumberDisplay.style.display = "inline-block";
    }
  } else {
    console.log("No Session Active.");
    window.currentUserInstance = null; // Session null kiya
    
    // Logged out state ya loading state me UI ko safe rakho (No Refresh logic)
    if (loginText) loginText.style.display = "inline-block";
    if (userNumberDisplay) userNumberDisplay.style.display = "none";
    if (loginModal) loginModal.style.display = "none"; // Refresh par automatic popup nahi khulega

    // Agar bina login ke koi account page me ghuse, toh home page par phenko
    if (isAccountPage) {
      console.log("Unauthorized access attempt. Redirecting to home...");
      window.location.href = "index.html"; 
    }
  }
});

// ==========================================================================
// 📥 4. DATABASE FETCH ENGINE (Dynamic Responsive Batching + Cursor Pagination)
// ==========================================================================
const propertiesPaginationState = {
  bookingsLoaded: false,
  sources: ["pghub_properties", "buildings"],
  sourceIndex: 0,
  lastDoc: null,
  hasMore: true,
  isFetching: false,
  isDrainingForFilter: false,
  loadedIds: new Set()
};

function computeResponsiveBatchSize() {
  if (typeof window.getDynamicBatchLimit === "function") {
    return window.getDynamicBatchLimit();
  }
  const screenHeight = window.innerHeight || document.documentElement.clientHeight || 800;
  const screenWidth = window.innerWidth || document.documentElement.clientWidth || 1024;
  if (screenWidth <= 768 || screenHeight < 650) {
    return 4;
  }
  return Math.min(12, Math.max(6, Math.round(screenHeight / 135)));
}

async function ensureManualBookingsLoaded() {
  if (propertiesPaginationState.bookingsLoaded) return;
  let allManualBookings = [];
  try {
    const snapBookings = await getDocs(collection(db, "pghub_manual_bookings"));
    snapBookings.forEach((bDoc) => {
      allManualBookings.push({ id: bDoc.id, ...bDoc.data() });
    });
    console.log("✅ Successfully Fetched Live Bookings for Vacancy Tracking:", allManualBookings.length);
  } catch (e) {
    console.warn("⚠️ Could not fetch manual bookings:", e.message);
  }
  window.allActiveBookings = allManualBookings;
  propertiesPaginationState.bookingsLoaded = true;
}

async function fetchNextPropertiesBatch(requestedLimit) {
  if (propertiesPaginationState.isFetching || !propertiesPaginationState.hasMore) {
    return { items: [], hasMore: propertiesPaginationState.hasMore };
  }

  propertiesPaginationState.isFetching = true;
  const batchSize = Math.max(1, Number(requestedLimit) || computeResponsiveBatchSize());
  const batchItems = [];

  try {
    await ensureManualBookingsLoaded();
    if (!window.allFetchedRooms) window.allFetchedRooms = {};

    while (
      batchItems.length < batchSize &&
      propertiesPaginationState.sourceIndex < propertiesPaginationState.sources.length
    ) {
      const colName = propertiesPaginationState.sources[propertiesPaginationState.sourceIndex];
      const remainingNeeded = batchSize - batchItems.length;

      let snap;
      try {
        const colRef = collection(db, colName);
        const q = propertiesPaginationState.lastDoc
          ? query(colRef, startAfter(propertiesPaginationState.lastDoc), limit(remainingNeeded))
          : query(colRef, limit(remainingNeeded));
        snap = await getDocs(q);
      } catch (colError) {
        if (colName === "buildings") {
          propertiesPaginationState.sourceIndex++;
          propertiesPaginationState.lastDoc = null;
          continue;
        }
        throw colError;
      }

      snap.forEach((docSnap) => {
        propertiesPaginationState.lastDoc = docSnap;
        if (!propertiesPaginationState.loadedIds.has(docSnap.id)) {
          propertiesPaginationState.loadedIds.add(docSnap.id);
          const item = { id: docSnap.id, ...docSnap.data() };
          window.allFetchedRooms[item.id] = item;
          batchItems.push(item);
        }
      });

      if (snap.size < remainingNeeded) {
        propertiesPaginationState.sourceIndex++;
        propertiesPaginationState.lastDoc = null;
      }
    }

    if (propertiesPaginationState.sourceIndex >= propertiesPaginationState.sources.length) {
      propertiesPaginationState.hasMore = false;
    }

    return { items: batchItems, hasMore: propertiesPaginationState.hasMore };
  } catch (error) {
    console.error("❌ Database se data load karne me error: ", error);
    return { items: batchItems, hasMore: propertiesPaginationState.hasMore, error };
  } finally {
    propertiesPaginationState.isFetching = false;
  }
}

window.hasMoreFirestoreProperties = () => propertiesPaginationState.hasMore;
window.isFetchingFirestoreProperties = () => propertiesPaginationState.isFetching;

window.loadMorePropertiesBatch = async (customLimit) => {
  if (!propertiesPaginationState.hasMore || propertiesPaginationState.isFetching) return [];
  const batchLimit = customLimit || computeResponsiveBatchSize();
  const { items, hasMore } = await fetchNextPropertiesBatch(batchLimit);

  if (typeof window.appendRoomsBatchOnDOM === "function") {
    window.appendRoomsBatchOnDOM(items, { isInitial: false, hasMore });
  } else if (typeof window.renderRoomsOnDOM === "function") {
    window.renderRoomsOnDOM(Object.values(window.allFetchedRooms || {}));
  }
  return items;
};

window.ensureAllPropertiesLoadedForFilter = async () => {
  if (!propertiesPaginationState.hasMore || propertiesPaginationState.isDrainingForFilter) return false;
  propertiesPaginationState.isDrainingForFilter = true;
  let loadedAnyNew = false;

  try {
    while (propertiesPaginationState.hasMore) {
      if (propertiesPaginationState.isFetching) {
        await new Promise((resolve) => setTimeout(resolve, 60));
        continue;
      }
      const { items } = await fetchNextPropertiesBatch(20);
      if (items.length > 0) loadedAnyNew = true;
    }
    if (loadedAnyNew && typeof window.refreshActiveFilterResults === "function") {
      window.refreshActiveFilterResults();
    }
    return loadedAnyNew;
  } finally {
    propertiesPaginationState.isDrainingForFilter = false;
  }
};

async function fetchPropertiesFromDatabase() {
  console.log("⏳ Connecting to Firestore (Dynamic Responsive Batching)...");
  const initialLimit = computeResponsiveBatchSize();
  const skeletonCount = Math.min(8, Math.max(4, initialLimit));
  if (typeof window.showRoomSkeletons === "function") {
    window.showRoomSkeletons(skeletonCount, { replaceExisting: true });
  }
  const { items, hasMore } = await fetchNextPropertiesBatch(initialLimit);

  console.log(`✅ Initial Batch Fetched (${items.length} rooms, limit=${initialLimit}, hasMore=${hasMore})`);

  if (typeof window.appendRoomsBatchOnDOM === "function") {
    window.appendRoomsBatchOnDOM(items, { isInitial: true, hasMore });
  } else if (typeof window.renderRoomsOnDOM === "function") {
    window.renderRoomsOnDOM(items);
  }

  if (hasMore) {
    discoverAllCategoriesInBackground();
  }
}

async function discoverAllCategoriesInBackground() {
  try {
    const discoveredDocs = [];
    for (const colName of propertiesPaginationState.sources) {
      try {
        const snap = await getDocs(collection(db, colName));
        snap.forEach((docSnap) => {
          discoveredDocs.push({ id: docSnap.id, ...docSnap.data() });
        });
      } catch (colErr) {
        if (colName !== "buildings") throw colErr;
      }
    }
    if (discoveredDocs.length > 0 && typeof window.syncDynamicCategoryChips === "function") {
      window.syncDynamicCategoryChips(discoveredDocs);
    }
  } catch (err) {
    console.warn("Background category discovery skipped:", err.message);
  }
}

// Page initialize hote hi automatic data pipeline call karo
fetchPropertiesFromDatabase();

// ==========================================================================
// 🕹️ 5. ROOM CARD CLICK LOGIC (Dynamic Details Router System)
// ==========================================================================
window.handleRoomClick = (roomId, targetCategory = null) => {
  if (auth.currentUser) {
    // ✅ User logged in hai -> Script.js ke dynamic engine ko bolkar data display karo
    console.log("Access Granted! Loading Dynamic Room Data for ID:", roomId, "Category:", targetCategory);
    if (typeof window.loadRoomDetailPage === "function") {
      window.loadRoomDetailPage(roomId, targetCategory);
    }
  } else {
    // 🔒 User login nahi hai -> Instant login modal throw karo
    console.log("Access Denied! Login Required for Room ID:", roomId);
    window.handleLoginClick(); 
  }
};

// ==========================================================================
// 🌐 6. GOOGLE SIGN IN LOGIC
// ==========================================================================
window.loginWithGoogle = () => {
  const provider = new GoogleAuthProvider();
  signInWithPopup(auth, provider)
    .then((result) => {
      console.log("Google Auth Success:", result.user);
    })
    .catch((error) => {
      console.error("Google Auth Error:", error.message);
      alert("Google Login Failed: " + error.message);
    });
};

// ==========================================================================
// 📱 7. PHONE OTP SIGN IN LOGIC
// ==========================================================================
window.sendOTPCode = () => {
  const numField = document.getElementById("phoneNumber");
  if (!numField || !numField.value) {
    alert("Please enter a 10 digit mobile number!");
    return;
  }

  const fullNumber = "+91" + numField.value.trim();

  // Invisible reCAPTCHA - Best for Mobile Phones
  if (!window.recaptchaVerifier) {
    window.recaptchaVerifier = new RecaptchaVerifier(auth, 'recaptcha-container', {
      'size': 'invisible'
    });
  }

  signInWithPhoneNumber(auth, fullNumber, window.recaptchaVerifier)
    .then((confirmationResult) => {
      confirmationResultGlobal = confirmationResult;
      
      // UI toggle: Phone interface chhupao, OTP stage dikhao
      document.getElementById("phoneStage").style.display = "none";
      document.getElementById("otpStage").style.display = "block";
      console.log("OTP code dispatched successfully.");
    })
    .catch((error) => {
      console.error("SMS Dispatch Error:", error.message);
      alert("Error sending OTP: " + error.message);
      if (window.recaptchaVerifier) {
        window.recaptchaVerifier.clear();
        window.recaptchaVerifier = null;
      }
    });
};

window.verifyOTP = () => {
  const otpField = document.getElementById("otpCode");
  if (!otpField || !otpField.value || !confirmationResultGlobal) {
    alert("Please enter the 6-digit OTP code!");
    return;
  }

  const code = otpField.value.trim();
  confirmationResultGlobal.confirm(code)
    .then((result) => {
      console.log("Phone Auth Success:", result.user);
    })
    .catch((error) => {
      console.error("OTP Validation Error:", error.message);
      alert("Invalid OTP code! Please double check.");
    });
};

// ==========================================================================
// 🎛️ 8. UI MODAL CONTROLS (MANUAL TOGGLES)
// ==========================================================================
window.handleLoginClick = () => {
  const loginModal = document.getElementById("loginModal");
  if (loginModal) {
    // Reset modal state to phone phase on every fresh open
    document.getElementById("phoneStage").style.display = "block";
    document.getElementById("otpStage").style.display = "none";
    loginModal.style.display = "flex"; 
  }
};

window.handleAccountClick = () => {
  if (auth.currentUser) {
    window.location.href = "account.html";
  } else {
    window.handleLoginClick();
  }
};

window.closeLoginModal = () => {
  console.log("Closing Login Modal Screen...");
  const loginModal = document.getElementById("loginModal");
  if (loginModal) {
    loginModal.style.display = "none";
  }
};
