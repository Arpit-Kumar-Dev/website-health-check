import axios from "axios";

const API_BASE = import.meta.env.VITE_API_URL || "";

export const api = axios.create({
  baseURL: API_BASE,
  headers: { "Content-Type": "application/json" },
  timeout: 30000
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem("auditpro_auth_token");
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

export function getErrorMessage(error, fallback = "Something went wrong") {
  return error?.response?.data?.error || error?.message || fallback;
}

export function reportTokenFor(auditId) {
  return localStorage.getItem(`auditpro_report_token_${auditId}`) || "";
}

export function saveReportToken(auditId, token) {
  if (auditId && token) localStorage.setItem(`auditpro_report_token_${auditId}`, token);
}

export function auditUrl(path, auditId) {
  const token = reportTokenFor(auditId);
  const separator = path.includes("?") ? "&" : "?";
  return token ? `${path}${separator}token=${encodeURIComponent(token)}` : path;
}
