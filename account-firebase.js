// ==========================================================================
// ACCOUNT PAGE FIREBASE LOGIC (account-firebase.js)
// ==========================================================================
import { initializeApp, getApps, getApp } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-app.js";
import {
  getAuth,
  onAuthStateChanged,
  signOut,
  setPersistence,
  browserLocalPersistence,
  updateProfile
} from "https://www.gstatic.com/firebasejs/10.8.0/firebase-auth.js";
import { getFirestore, doc, getDoc, setDoc } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyCxP405IU4nljGIF9LzA4WeVLVk2kb8OEU",
  authDomain: "mypghub-68a0f.firebaseapp.com",
  projectId: "mypghub-68a0f",
  storageBucket: "mypghub-68a0f.firebasestorage.app",
  messagingSenderId: "128487472086",
  appId: "1:128487472086:web:6e4daabb527b0f2abb4277",
  measurementId: "G-EV19LWYTZ3"
};

const app = getApps().length ? getApp() : initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

let isLoggingOut = false;
let currentAuthUser = null;
let cachedUserProfile = null;
let pendingModalPhotoDataUrl = undefined; // undefined = unchanged, "" = removed, "data:..." = new image

const STANDARD_OCCUPATIONS = [
  "Student",
  "Working Professional",
  "Business / Owner",
  "Freelancer",
  "Other"
];

function getDefaultAvatar() {
  return window.DEFAULT_PROFILE_AVATAR || "";
}

function showProfileToast(message) {
  const toast = document.getElementById("profileToast");
  if (!toast) return;
  toast.textContent = message;
  toast.classList.add("show");
  clearTimeout(showProfileToast._timer);
  showProfileToast._timer = setTimeout(() => {
    toast.classList.remove("show");
  }, 2600);
}

// Compress selected avatar photo via Canvas to strictly < 200KB base64/dataURL
function compressAvatarImage(file) {
  return new Promise((resolve, reject) => {
    if (!file) return resolve("");
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Could not read selected image."));
    reader.onload = (ev) => {
      const img = new Image();
      img.onerror = () => reject(new Error("Invalid image file."));
      img.onload = () => {
        try {
          const canvas = document.createElement("canvas");
          let w = img.width;
          let h = img.height;
          const maxDim = 512;

          if (w > maxDim || h > maxDim) {
            if (w > h) {
              h = Math.round((h * maxDim) / w);
              w = maxDim;
            } else {
              w = Math.round((w * maxDim) / h);
              h = maxDim;
            }
          }

          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext("2d");
          ctx.fillStyle = "#ffffff";
          ctx.fillRect(0, 0, w, h);
          ctx.drawImage(img, 0, 0, w, h);

          const maxBytes = 200 * 1024;
          const byteLength = (url) => {
            const b64 = url.split(",")[1] || "";
            return Math.round((b64.length * 3) / 4);
          };

          let quality = 0.8;
          let dataUrl = canvas.toDataURL("image/jpeg", quality);
          while (byteLength(dataUrl) > maxBytes && quality > 0.25) {
            quality -= 0.1;
            dataUrl = canvas.toDataURL("image/jpeg", quality);
          }

          while (byteLength(dataUrl) > maxBytes && canvas.width > 160) {
            const temp = document.createElement("canvas");
            temp.width = Math.round(canvas.width * 0.75);
            temp.height = Math.round(canvas.height * 0.75);
            const tCtx = temp.getContext("2d");
            tCtx.fillStyle = "#ffffff";
            tCtx.fillRect(0, 0, temp.width, temp.height);
            tCtx.drawImage(canvas, 0, 0, temp.width, temp.height);

            canvas.width = temp.width;
            canvas.height = temp.height;
            ctx.drawImage(temp, 0, 0);
            dataUrl = canvas.toDataURL("image/jpeg", 0.65);
          }

          resolve(dataUrl);
        } catch (err) {
          reject(err);
        }
      };
      img.src = ev.target.result;
    };
    reader.readAsDataURL(file);
  });
}

function resolveProfileState(user, firestoreData) {
  const data = firestoreData && typeof firestoreData === "object" ? firestoreData : {};
  const fullName = String(data.fullName || data.displayName || user.displayName || user.phoneNumber || user.email || "Verified User").trim();
  const occupation = String(data.occupation || "").trim();
  const phone = String(data.phone || data.phoneNumber || user.phoneNumber || "").trim();
  const email = String(user.email || data.email || "").trim();
  const hasExplicitRemovedPhoto = Object.prototype.hasOwnProperty.call(data, "photoUrl") && data.photoUrl === "";
  const photoUrl = hasExplicitRemovedPhoto
    ? ""
    : String(data.photoUrl || data.photoURL || user.photoURL || "").trim();

  return { fullName, occupation, phone, email, photoUrl };
}

function applyProfileToCard(user, profile) {
  const userPhoneDisplay = document.getElementById("userPhoneDisplay");
  const loginStatus = document.getElementById("loginStatus");
  const userMetaLine = document.getElementById("userMetaLine");
  const userPhoto = document.getElementById("userPhoto");
  const logoutBtn = document.getElementById("logoutBtn");

  if (userPhoneDisplay) {
    userPhoneDisplay.removeAttribute("data-i18n");
    userPhoneDisplay.innerText = profile.fullName || user.phoneNumber || user.email || "Verified User";
  }

  if (loginStatus) {
    loginStatus.removeAttribute("data-i18n");
    loginStatus.innerText = profile.email || user.phoneNumber || "Verified Mobile User";
  }

  if (userMetaLine) {
    const parts = [profile.occupation, profile.phone].filter(Boolean);
    if (parts.length > 0) {
      userMetaLine.innerText = parts.join(" • ");
      userMetaLine.style.display = "block";
    } else {
      userMetaLine.innerText = "";
      userMetaLine.style.display = "none";
    }
  }

  if (userPhoto) {
    userPhoto.src = profile.photoUrl || getDefaultAvatar();
  }

  if (logoutBtn) logoutBtn.style.display = "block";
}

async function fetchUserProfileDoc(uid) {
  try {
    const snap = await getDoc(doc(db, "users", uid));
    return snap.exists() ? snap.data() : null;
  } catch (err) {
    console.warn("Could not read users/{uid} profile:", err.message);
    return null;
  }
}

function toggleOtherOccupationInput(selectedVal) {
  const otherWrap = document.getElementById("editOccupationOtherWrap");
  const otherInput = document.getElementById("editOccupationOther");
  if (!otherWrap) return;
  if (selectedVal === "Other") {
    otherWrap.style.display = "block";
  } else {
    otherWrap.style.display = "none";
    if (otherInput) otherInput.value = "";
  }
}

window.onEditOccupationChange = (value) => {
  toggleOtherOccupationInput(value);
};

window.onEditProfilePhotoSelected = async (input) => {
  const file = input?.files?.[0];
  if (!file) return;
  try {
    const compressedUrl = await compressAvatarImage(file);
    if (compressedUrl) {
      pendingModalPhotoDataUrl = compressedUrl;
      const preview = document.getElementById("editProfilePreview");
      if (preview) preview.src = compressedUrl;
      const removeBtn = document.getElementById("removeProfilePhotoBtn");
      if (removeBtn) removeBtn.style.display = "inline-flex";
    }
  } catch (err) {
    console.error("Photo compression failed:", err);
    alert("Could not process image: " + err.message);
  } finally {
    input.value = "";
  }
};

window.removeEditProfilePhoto = () => {
  pendingModalPhotoDataUrl = "";
  const preview = document.getElementById("editProfilePreview");
  if (preview) preview.src = getDefaultAvatar();
  const removeBtn = document.getElementById("removeProfilePhotoBtn");
  if (removeBtn) removeBtn.style.display = "none";
};

window.openEditProfileModal = async () => {
  if (!currentAuthUser) {
    alert("Please login first to edit your profile.");
    return;
  }

  const modal = document.getElementById("editProfileModal");
  if (!modal) return;

  pendingModalPhotoDataUrl = undefined;

  // Populate immediately from cached/auth state, then sync fresh Firestore doc
  const fillForm = (profile) => {
    const nameEl = document.getElementById("editFullName");
    const occSelect = document.getElementById("editOccupation");
    const occOtherEl = document.getElementById("editOccupationOther");
    const phoneEl = document.getElementById("editPhone");
    const emailEl = document.getElementById("editEmail");
    const previewEl = document.getElementById("editProfilePreview");
    const removeBtn = document.getElementById("removeProfilePhotoBtn");

    if (nameEl) {
      nameEl.classList.remove("edit-input-error");
      nameEl.value = profile.fullName === "Verified User" ? "" : (profile.fullName || "");
    }
    if (phoneEl) phoneEl.value = profile.phone || "";
    if (emailEl) emailEl.value = profile.email || currentAuthUser.phoneNumber || "";

    if (occSelect) {
      const occ = profile.occupation || "";
      if (!occ) {
        occSelect.value = "";
        toggleOtherOccupationInput("");
      } else if (STANDARD_OCCUPATIONS.includes(occ)) {
        occSelect.value = occ;
        toggleOtherOccupationInput(occ);
      } else {
        occSelect.value = "Other";
        toggleOtherOccupationInput("Other");
        if (occOtherEl) occOtherEl.value = occ;
      }
    }

    if (previewEl) {
      previewEl.src = profile.photoUrl || getDefaultAvatar();
    }
    if (removeBtn) {
      removeBtn.style.display = profile.photoUrl ? "inline-flex" : "none";
    }
  };

  const initialState = cachedUserProfile || resolveProfileState(currentAuthUser, null);
  fillForm(initialState);
  modal.style.display = "flex";

  const freshDoc = await fetchUserProfileDoc(currentAuthUser.uid);
  if (freshDoc) {
    cachedUserProfile = resolveProfileState(currentAuthUser, freshDoc);
    fillForm(cachedUserProfile);
  }
};

window.closeEditProfileModal = () => {
  const modal = document.getElementById("editProfileModal");
  if (modal) modal.style.display = "none";
  pendingModalPhotoDataUrl = undefined;
};

window.saveProfileChanges = async (event) => {
  if (event) event.preventDefault();
  if (!currentAuthUser) return;

  const nameEl = document.getElementById("editFullName");
  const occSelect = document.getElementById("editOccupation");
  const occOtherEl = document.getElementById("editOccupationOther");
  const phoneEl = document.getElementById("editPhone");
  const saveBtn = document.getElementById("saveProfileBtn");

  const cleanName = String(nameEl?.value || "").trim();
  if (!cleanName) {
    if (nameEl) {
      nameEl.classList.add("edit-input-error");
      nameEl.focus();
    }
    alert("Please enter your Full Name.");
    return;
  }

  let cleanOccupation = String(occSelect?.value || "").trim();
  if (cleanOccupation === "Other") {
    const customOcc = String(occOtherEl?.value || "").trim();
    cleanOccupation = customOcc || "Other";
  }
  const cleanPhone = String(phoneEl?.value || "").trim();

  const existingPhoto = cachedUserProfile ? cachedUserProfile.photoUrl : (currentAuthUser.photoURL || "");
  const finalPhotoUrl = pendingModalPhotoDataUrl !== undefined ? pendingModalPhotoDataUrl : (existingPhoto || "");

  const payload = {
    uid: String(currentAuthUser.uid || ""),
    fullName: cleanName,
    displayName: cleanName,
    occupation: cleanOccupation || "",
    phone: cleanPhone || "",
    email: String(currentAuthUser.email || ""),
    photoUrl: finalPhotoUrl || "",
    updatedAt: new Date().toISOString()
  };

  const originalBtnText = saveBtn ? saveBtn.innerText : "Save Changes";
  if (saveBtn) {
    saveBtn.disabled = true;
    saveBtn.innerText = "Saving...";
  }

  try {
    await setDoc(doc(db, "users", currentAuthUser.uid), payload, { merge: true });

    if (cleanName !== (currentAuthUser.displayName || "")) {
      try {
        await updateProfile(currentAuthUser, { displayName: cleanName });
      } catch (authErr) {
        console.warn("Auth displayName sync warning:", authErr.message);
      }
    }

    cachedUserProfile = {
      fullName: payload.fullName,
      occupation: payload.occupation,
      phone: payload.phone,
      email: payload.email || currentAuthUser.phoneNumber || "",
      photoUrl: payload.photoUrl
    };

    applyProfileToCard(currentAuthUser, cachedUserProfile);
    window.closeEditProfileModal();
    showProfileToast("Profile updated!");
  } catch (err) {
    console.error("Failed to save profile:", err);
    alert("Could not save profile: " + err.message);
  } finally {
    if (saveBtn) {
      saveBtn.disabled = false;
      saveBtn.innerText = originalBtnText;
    }
  }
};

async function initAccountAuth() {
  try {
    await setPersistence(auth, browserLocalPersistence);
  } catch (persistErr) {
    console.warn("Persistence warning:", persistErr);
  }

  onAuthStateChanged(auth, async (user) => {
    if (isLoggingOut) return;

    const userPhoneDisplay = document.getElementById("userPhoneDisplay");
    const loginStatus = document.getElementById("loginStatus");
    const userMetaLine = document.getElementById("userMetaLine");
    const logoutBtn = document.getElementById("logoutBtn");
    const userPhoto = document.getElementById("userPhoto");
    const ownerPanelContent = document.getElementById("ownerPanelContent");

    if (user) {
      currentAuthUser = user;
      const initialProfile = resolveProfileState(user, null);
      cachedUserProfile = initialProfile;
      applyProfileToCard(user, initialProfile);

      // Load saved profile fields from Firestore (users/{uid})
      const savedProfileDoc = await fetchUserProfileDoc(user.uid);
      if (savedProfileDoc) {
        cachedUserProfile = resolveProfileState(user, savedProfileDoc);
        applyProfileToCard(user, cachedUserProfile);
      }

      // Firestore Check for Owner Panel
      if (ownerPanelContent) {
        try {
          const ownerDocRef = doc(db, "owners", user.uid);
          const ownerDocSnap = await getDoc(ownerDocRef);

          if (ownerDocSnap.exists() && ownerDocSnap.data().isOwner === true) {
            ownerPanelContent.innerHTML = `
              <div class="item" onclick="window.location.href='my-bookings.html'" style="display: flex; align-items: center; gap: 10px;">
                📁 <strong data-i18n="owner_book_rooms">1. Book Rooms (My Booking)</strong>
              </div>
              <div class="item" onclick="window.location.href='buildings-list.html'" style="display: flex; align-items: center; gap: 10px;">
                🏢 <strong data-i18n="owner_manage_rooms">2. Manage Rooms (Your Buildings)</strong>
              </div>
              <div class="item" onclick="window.location.href='add-room.html'" style="color: #2874f0; font-weight: bold; display: flex; align-items: center; gap: 10px;">
                ➕ <span data-i18n="owner_register_next">Register new Property & Add Your next building</span>
              </div>
            `;
          } else {
            ownerPanelContent.innerHTML = `
              <div class="item" onclick="window.location.href='add-room.html'" style="color: #2874f0; font-weight: bold; display: flex; align-items: center; gap: 10px;">
                ➕ <span data-i18n="owner_add_another">Add another building</span>
              </div>
            `;
          }
          if (typeof window.applyAppTranslations === "function") {
            window.applyAppTranslations();
          }
        } catch (err) {
          console.error("Error reading cloud data:", err);
          ownerPanelContent.innerHTML = `<p style="color:red; font-size:14px;">Error reading cloud sync status.</p>`;
        }
      }
    } else {
      currentAuthUser = null;
      cachedUserProfile = null;
      if (userPhoneDisplay) userPhoneDisplay.setAttribute("data-i18n", "guest_user");
      if (loginStatus) loginStatus.setAttribute("data-i18n", "not_logged_in");
      if (userMetaLine) userMetaLine.style.display = "none";
      if (userPhoto) userPhoto.src = getDefaultAvatar();
      if (logoutBtn) logoutBtn.style.display = "none";
      if (typeof window.applyAppTranslations === "function") {
        window.applyAppTranslations();
      }
      alert("Access Denied! Please login first.");
      window.location.href = "index.html";
    }
  });
}

initAccountAuth();

window.handleLogout = () => {
  isLoggingOut = true;
  localStorage.removeItem("isOwner");
  signOut(auth)
    .then(() => {
      alert("Logged out successfully!");
      window.location.href = "index.html";
    })
    .catch((error) => {
      isLoggingOut = false;
      console.error("Logout Error:", error);
      alert("Error while logging out: " + error.message);
    });
};
