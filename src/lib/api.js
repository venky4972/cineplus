const TOKEN_KEY = "cineplus_auth_token";
const ADMIN_TOKEN_KEY = "cineplus_admin_token";
const ADMIN_KEY_STORAGE = "cineplus_admin_master_key";

export function getToken() {
  return localStorage.getItem(TOKEN_KEY) || "";
}

export function setToken(token) {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
}

export function getAdminCredentials() {
  return {
    token: localStorage.getItem(ADMIN_TOKEN_KEY) || "",
    masterKey: localStorage.getItem(ADMIN_KEY_STORAGE) || "",
  };
}

export function setAdminCredentials(token, masterKey) {
  if (token) localStorage.setItem(ADMIN_TOKEN_KEY, token);
  else localStorage.removeItem(ADMIN_TOKEN_KEY);
  if (masterKey) localStorage.setItem(ADMIN_KEY_STORAGE, masterKey);
  else localStorage.removeItem(ADMIN_KEY_STORAGE);
}

export async function apiFetch(url, options = {}) {
  const token = options.adminToken ?? getToken();
  const headers = {
    "Content-Type": "application/json",
    ...(options.headers || {}),
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  const res = await fetch(url, {
    ...options,
    headers,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.error || `Request failed (${res.status})`);
    err.status = res.status;
    err.data = data;
    throw err;
  }
  return data;
}

export function formatInr(amount) {
  const n = Math.round(Number(amount || 0));
  return `₹${n.toLocaleString("en-IN")}`;
}

export function formatShowTime(iso) {
  if (!iso) return "";
  const d = new Date(iso);
  return d.toLocaleTimeString("en-IN", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  });
}

export function formatMinutesLabel(iso, nowMs = Date.now()) {
  if (!iso) return "";
  const diffMins = Math.ceil((new Date(iso).getTime() - nowMs) / 60000);
  if (diffMins <= 0) return "Started";
  if (diffMins < 60) return `In ${diffMins}m`;
  const h = Math.floor(diffMins / 60);
  const m = diffMins % 60;
  return m > 0 ? `In ${h}h ${m}m` : `In ${h}h`;
}

export function formatCountdownSec(totalSec) {
  const s = Math.max(0, Math.floor(totalSec));
  const mm = String(Math.floor(s / 60)).padStart(2, "0");
  const ss = String(s % 60).padStart(2, "0");
  return `${mm}:${ss}`;
}

export function formatDateShort(iso) {
  if (!iso) return "";
  return new Date(iso).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export function formatShowDateLabel(iso) {
  if (!iso) return "";
  const d = new Date(iso);
  const today = new Date();
  const isToday =
    d.getFullYear() === today.getFullYear() &&
    d.getMonth() === today.getMonth() &&
    d.getDate() === today.getDate();
  if (isToday) return "Today";
  return d.toLocaleDateString("en-IN", { day: "numeric", month: "short" });
}
