/**
 * profilePage.js
 * Protected account profile controller.
 * Redirects unauthenticated users to auth.html and unverified users to auth.html?view=verify.
 */

import { firebaseReady, getAuthErrorMessage } from "./firebase.js";
import {
  observeAuthState,
  isUserVerified,
  updateDisplayName,
  logoutUser,
} from "./authService.js";

function setFeedback(type, message) {
  const el = document.getElementById("profileFeedback");
  if (!el) return;
  if (!message) {
    el.hidden = true;
    return;
  }
  el.className = `auth-alert auth-alert--${type}`;
  el.textContent = message;
  el.hidden = false;
}

function formatMetaDate(value) {
  if (!value) return "—";
  const dt = new Date(value);
  if (Number.isNaN(dt.getTime())) return value;
  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(dt);
}

function renderProfile(user) {
  const loading = document.getElementById("profileLoadingState");
  const main = document.getElementById("profileMainContent");
  if (loading) loading.hidden = true;
  if (main) main.hidden = false;

  const displayName = user.displayName || "Company Story User";
  document.getElementById("profileDisplayName").textContent = displayName;
  document.getElementById("profileEmail").textContent = user.email || "—";
  document.getElementById("displayNameInput").value = user.displayName || "";

  const avatarEl = document.getElementById("profileAvatar");
  if (avatarEl) {
    if (user.photoURL) {
      avatarEl.innerHTML = `<img src="${user.photoURL.replaceAll('"', "")}" alt="${displayName.replaceAll('"', "")}" referrerpolicy="no-referrer" />`;
    } else {
      const initials = displayName
        .split(/\s+/)
        .slice(0, 2)
        .map((p) => p[0] || "")
        .join("")
        .toUpperCase();
      avatarEl.textContent = initials || "U";
    }
  }

  const verified = isUserVerified(user);
  const badge = document.getElementById("profileVerifyBadge");
  if (badge) {
    badge.className = `profile-badge ${verified ? "profile-badge--verified" : "profile-badge--unverified"}`;
    badge.textContent = verified ? "✓ Verified account" : "Verification pending";
  }

  const providers = (user.providerData || [])
    .map((p) => (p.providerId === "google.com" ? "Google" : p.providerId === "password" ? "Email & Password" : p.providerId))
    .join(", ");

  document.getElementById("metaVerified").textContent = verified ? "Verified" : "Pending";
  document.getElementById("metaProvider").textContent = providers || "—";
  document.getElementById("metaCreated").textContent = formatMetaDate(user.metadata?.creationTime);
  document.getElementById("metaLastSignIn").textContent = formatMetaDate(user.metadata?.lastSignInTime);
}

function init() {
  if (!firebaseReady) {
    window.location.replace("auth.html?redirect=profile.html");
    return;
  }

  observeAuthState(async (user) => {
    if (!user) {
      window.location.replace("auth.html?redirect=profile.html");
      return;
    }

    try {
      // Validate token is still live
      await user.getIdToken();
    } catch {
      await logoutUser().catch(() => {});
      window.location.replace("auth.html?reason=session_expired&redirect=profile.html");
      return;
    }

    if (!isUserVerified(user)) {
      window.location.replace("auth.html?view=verify&redirect=profile.html");
      return;
    }

    renderProfile(user);
  });

  // Update display name
  document.getElementById("updateNameForm")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    setFeedback(null, "");
    const errEl = document.getElementById("displayNameError");
    const input = document.getElementById("displayNameInput");
    const newName = input.value.trim();

    if (newName.length < 2) {
      errEl.textContent = "Display name must be at least 2 characters.";
      errEl.hidden = false;
      return;
    }
    errEl.hidden = true;

    const btn = document.getElementById("saveNameBtn");
    btn.disabled = true;
    btn.textContent = "Saving…";
    try {
      const updatedUser = await updateDisplayName(newName);
      renderProfile(updatedUser);
      setFeedback("success", "Display name updated successfully.");
    } catch (error) {
      setFeedback("error", getAuthErrorMessage(error));
    } finally {
      btn.disabled = false;
      btn.textContent = "Save Changes";
    }
  });

  // Logout
  document.getElementById("profileLogoutBtn")?.addEventListener("click", async () => {
    try {
      await logoutUser();
      window.location.replace("auth.html");
    } catch (error) {
      setFeedback("error", getAuthErrorMessage(error));
    }
  });
}

document.addEventListener("DOMContentLoaded", init);
