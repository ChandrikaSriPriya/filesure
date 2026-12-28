/**
 * authPage.js
 * Interactive controller for auth.html:
 * Login, Signup, Forgot Password, Email Verification Pending, and Google Sign-In.
 */

import {
  firebaseReady,
  getAuthErrorMessage,
  evaluatePasswordStrength,
} from "./firebase.js";
import {
  loginWithEmail,
  signupWithEmail,
  resendVerificationEmail,
  refreshVerificationStatus,
  resetPassword,
  signInWithGoogle,
  logoutUser,
  observeAuthState,
  isUserVerified,
} from "./authService.js";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
let resendCooldownTimer = null;

function setFeedback(type, message) {
  const el = document.getElementById("authFeedback");
  if (!el) return;
  if (!message) {
    el.hidden = true;
    return;
  }
  el.className = `auth-alert auth-alert--${type}`;
  el.textContent = message;
  el.hidden = false;
}

function setFieldError(id, msg) {
  const el = document.getElementById(id);
  if (!el) return;
  if (!msg) {
    el.hidden = true;
    el.textContent = "";
    return;
  }
  el.textContent = msg;
  el.hidden = false;
}

function clearAllFieldErrors() {
  document.querySelectorAll(".field-error").forEach((el) => {
    el.hidden = true;
    el.textContent = "";
  });
}

function setButtonLoading(btn, isLoading, loadingLabel, idleLabel) {
  if (!btn) return;
  btn.disabled = isLoading;
  btn.innerHTML = isLoading
    ? `<span class="btn-spinner" aria-hidden="true"></span><span>${loadingLabel}</span>`
    : idleLabel;
}

function getSafeRedirectTarget() {
  const params = new URLSearchParams(window.location.search);
  const raw = params.get("redirect") || "";
  // Prevent open redirects — allow only simple local HTML pages
  if (/^[a-zA-Z0-9_-]+\.html(#[\w-]+)?$/.test(raw)) return raw;
  return "profile.html";
}

function showView(viewKey) {
  clearAllFieldErrors();
  setFeedback(null, "");
  const map = {
    login: "loginView",
    signup: "signupView",
    forgot: "forgotView",
    verify: "verifyView",
  };
  const targetId = map[viewKey] || "loginView";
  document.querySelectorAll(".auth-view").forEach((el) => {
    el.hidden = el.id !== targetId;
  });
  const titles = {
    login: "Sign In — Company Story",
    signup: "Create Account — Company Story",
    forgot: "Reset Password — Company Story",
    verify: "Verify Email — Company Story",
  };
  document.title = titles[viewKey] || titles.login;
}

function startResendCooldown(seconds = 60) {
  const btn = document.getElementById("resendVerifyBtn");
  if (!btn) return;
  let remaining = seconds;
  btn.disabled = true;
  btn.textContent = `Resend available in ${remaining}s`;
  clearInterval(resendCooldownTimer);
  resendCooldownTimer = setInterval(() => {
    remaining -= 1;
    if (remaining <= 0) {
      clearInterval(resendCooldownTimer);
      btn.disabled = false;
      btn.textContent = "Resend Verification Email";
    } else {
      btn.textContent = `Resend available in ${remaining}s`;
    }
  }, 1000);
}

function updateStrengthUI(password) {
  const result = evaluatePasswordStrength(password);
  const fill = document.getElementById("pwStrengthFill");
  const label = document.getElementById("pwStrengthLabel");
  if (!fill || !label) return;
  const pct = password ? Math.max(18, (result.score / 5) * 100) : 0;
  fill.style.width = `${pct}%`;
  fill.className = `pw-strength__fill pw-strength__fill--${result.level}`;
  label.textContent = password ? `Strength: ${result.label}` : "Enter a strong password";
}

function bindEvents() {
  // View switchers
  document.addEventListener("click", (event) => {
    const viewBtn = event.target.closest("[data-show-view]");
    if (viewBtn) {
      showView(viewBtn.dataset.showView);
      return;
    }

    const pwToggle = event.target.closest("[data-toggle-pw]");
    if (pwToggle) {
      const input = document.getElementById(pwToggle.dataset.togglePw);
      if (!input) return;
      const isHidden = input.type === "password";
      input.type = isHidden ? "text" : "password";
      pwToggle.textContent = isHidden ? "Hide" : "Show";
      pwToggle.setAttribute("aria-label", isHidden ? "Hide password" : "Show password");
    }
  });

  // Password strength meter
  document.getElementById("signupPassword")?.addEventListener("input", (e) => {
    updateStrengthUI(e.target.value);
  });

  // 1. LOGIN
  document.getElementById("loginForm")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    clearAllFieldErrors();
    setFeedback(null, "");

    const email = document.getElementById("loginEmail").value.trim();
    const password = document.getElementById("loginPassword").value;
    const rememberMe = document.getElementById("rememberMe").checked;

    let valid = true;
    if (!EMAIL_PATTERN.test(email)) {
      setFieldError("loginEmailError", "Please enter a valid email address.");
      valid = false;
    }
    if (!password) {
      setFieldError("loginPasswordError", "Please enter your password.");
      valid = false;
    }
    if (!valid) return;

    const btn = document.getElementById("loginSubmitBtn");
    setButtonLoading(btn, true, "Signing in…", "Sign In");
    try {
      const user = await loginWithEmail(email, password, rememberMe);
      if (!isUserVerified(user)) {
        document.getElementById("verifyEmailTarget").textContent = user.email || email;
        showView("verify");
        setFeedback("warning", "Your email is not verified yet. Check your inbox or click resend below.");
        return;
      }
      window.location.href = getSafeRedirectTarget();
    } catch (error) {
      setFeedback("error", getAuthErrorMessage(error));
    } finally {
      setButtonLoading(btn, false, "", "Sign In");
    }
  });

  // 2. SIGNUP
  document.getElementById("signupForm")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    clearAllFieldErrors();
    setFeedback(null, "");

    const fullName = document.getElementById("signupName").value.trim();
    const email = document.getElementById("signupEmail").value.trim();
    const password = document.getElementById("signupPassword").value;
    const confirm = document.getElementById("signupConfirm").value;

    let valid = true;
    if (fullName.length < 2) {
      setFieldError("signupNameError", "Please enter your full name (at least 2 characters).");
      valid = false;
    }
    if (!EMAIL_PATTERN.test(email)) {
      setFieldError("signupEmailError", "Please enter a valid email address.");
      valid = false;
    }
    const strength = evaluatePasswordStrength(password);
    if (!strength.acceptable) {
      setFieldError(
        "signupPasswordError",
        "Use at least 8 characters and combine uppercase, lowercase, numbers, or symbols."
      );
      valid = false;
    }
    if (confirm !== password) {
      setFieldError("signupConfirmError", "Passwords do not match.");
      valid = false;
    }
    if (!valid) return;

    const btn = document.getElementById("signupSubmitBtn");
    setButtonLoading(btn, true, "Creating account…", "Create Account");
    try {
      const user = await signupWithEmail(fullName, email, password);
      document.getElementById("verifyEmailTarget").textContent = user.email || email;
      showView("verify");
      setFeedback("success", "Account created! A verification email has been sent via Firebase.");
      startResendCooldown(60);
    } catch (error) {
      setFeedback("error", getAuthErrorMessage(error));
    } finally {
      setButtonLoading(btn, false, "", "Create Account");
    }
  });

  // 3. FORGOT PASSWORD
  document.getElementById("forgotForm")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    clearAllFieldErrors();
    setFeedback(null, "");

    const email = document.getElementById("forgotEmail").value.trim();
    if (!EMAIL_PATTERN.test(email)) {
      setFieldError("forgotEmailError", "Please enter a valid registered email address.");
      return;
    }

    const btn = document.getElementById("forgotSubmitBtn");
    setButtonLoading(btn, true, "Sending reset link…", "Send Reset Email");
    try {
      await resetPassword(email);
      setFeedback(
        "success",
        "Password reset email sent! Check your inbox (and spam folder) for instructions."
      );
    } catch (error) {
      setFeedback("error", getAuthErrorMessage(error));
    } finally {
      setButtonLoading(btn, false, "", "Send Reset Email");
    }
  });

  // 4. GOOGLE SIGN-IN (both Login & Signup buttons)
  const handleGoogle = async (btn) => {
    setFeedback(null, "");
    const original = btn.innerHTML;
    btn.disabled = true;
    try {
      await signInWithGoogle();
      window.location.href = getSafeRedirectTarget();
    } catch (error) {
      setFeedback("error", getAuthErrorMessage(error));
    } finally {
      btn.disabled = false;
      btn.innerHTML = original;
    }
  };
  document.getElementById("googleLoginBtn")?.addEventListener("click", (e) => handleGoogle(e.currentTarget));
  document.getElementById("googleSignupBtn")?.addEventListener("click", (e) => handleGoogle(e.currentTarget));

  // 5. VERIFICATION ACTIONS
  document.getElementById("checkVerifiedBtn")?.addEventListener("click", async (e) => {
    const btn = e.currentTarget;
    setFeedback(null, "");
    setButtonLoading(btn, true, "Checking status…", "I’ve Verified — Check Status");
    try {
      const user = await refreshVerificationStatus();
      if (!user) {
        showView("login");
        setFeedback("warning", "Your session expired. Please sign in again.");
        return;
      }
      if (isUserVerified(user)) {
        setFeedback("success", "Email verified! Redirecting to your profile…");
        window.location.href = getSafeRedirectTarget();
      } else {
        setFeedback("warning", "Still not verified yet. Please click the link in your email inbox, then check again.");
      }
    } catch (error) {
      setFeedback("error", getAuthErrorMessage(error));
    } finally {
      setButtonLoading(btn, false, "", "I’ve Verified — Check Status");
    }
  });

  document.getElementById("resendVerifyBtn")?.addEventListener("click", async () => {
    setFeedback(null, "");
    try {
      await resendVerificationEmail();
      setFeedback("success", "Verification email sent again! Please check your inbox and spam folder.");
      startResendCooldown(60);
    } catch (error) {
      setFeedback("error", getAuthErrorMessage(error));
    }
  });

  document.getElementById("verifySignOutBtn")?.addEventListener("click", async () => {
    try {
      await logoutUser();
      showView("login");
      setFeedback("info", "Signed out cleanly. You can sign in with another account.");
    } catch (error) {
      setFeedback("error", getAuthErrorMessage(error));
    }
  });
}

function init() {
  bindEvents();

  if (!firebaseReady) {
    const notice = document.getElementById("configNotice");
    if (notice) notice.hidden = false;
  }

  const params = new URLSearchParams(window.location.search);
  const requestedView = params.get("view");
  if (requestedView && ["login", "signup", "forgot", "verify"].includes(requestedView)) {
    showView(requestedView);
  }

  if (params.get("reason") === "session_expired") {
    setFeedback("warning", "Your session expired or became invalid. Please sign in again.");
  }
  if (params.get("verified") === "1") {
    setFeedback("success", "Email verification link opened! Click below or sign in to continue.");
  }

  // Keep auth state synchronized across refreshes
  observeAuthState((user) => {
    if (!user) return;
    if (isUserVerified(user)) {
      if (params.get("view") !== "forgot") {
        window.location.replace(getSafeRedirectTarget());
      }
    } else {
      document.getElementById("verifyEmailTarget").textContent = user.email || "your email address";
      showView("verify");
    }
  });
}

document.addEventListener("DOMContentLoaded", init);
