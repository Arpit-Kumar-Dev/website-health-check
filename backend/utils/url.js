// utils/url.js
const dns = require("dns").promises;
const net = require("net");

function normalizeUrl(rawUrl) {
  let url;
  try {
    url = new URL(rawUrl.trim());
  } catch {
    try {
      url = new URL(`https://${rawUrl.trim()}`);
    } catch {
      throw new Error("Invalid URL");
    }
  }

  if (!["http:", "https:"].includes(url.protocol)) {
    throw new Error("Only http/https URLs are allowed");
  }

  url.hash = "";
  url.hostname = url.hostname.toLowerCase();
  if (!url.pathname) url.pathname = "/";

  return {
    normalizedUrl: url.toString(),
    hostname: url.hostname,
  };
}

const BLOCKED_HOSTNAMES = new Set(["localhost", "0.0.0.0"]);

function isPrivateIp(ip) {
  if (net.isIPv4(ip)) {
    const [a, b] = ip.split(".").map(Number);
    if (a === 10) return true;
    if (a === 127) return true;
    if (a === 169 && b === 254) return true; // link-local / metadata (169.254.169.254)
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    return false;
  }
  if (net.isIPv6(ip)) {
    return ip === "::1" || ip.startsWith("fc") || ip.startsWith("fd") || ip.startsWith("fe80");
  }
  return false;
}

// Rejects private, loopback, link-local and metadata-service targets before any worker fetch.
async function assertPublicTarget(hostname) {
  if (BLOCKED_HOSTNAMES.has(hostname)) {
    throw new Error("Target host is not allowed");
  }
  let records;
  try {
    records = await dns.lookup(hostname, { all: true });
  } catch {
    throw new Error("Could not resolve target host — this does not look like a real website");
  }
  for (const { address } of records) {
    if (isPrivateIp(address)) {
      throw new Error("Target resolves to a private/internal address");
    }
  }
}

// Confirms the URL responds over HTTP(S) so bogus domains that still resolve (parking pages, NXDOMAIN survivors) fail early.
async function assertReachableUrl(normalizedUrl) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), Number(process.env.URL_PROBE_TIMEOUT_MS) || 10000);
  const headers = {
    "User-Agent": process.env.CRAWLER_USER_AGENT || "AuditProBot/1.0 (+website audit)",
    Accept: "text/html,application/xhtml+xml,*/*",
  };

  try {
    let response = await fetch(normalizedUrl, {
      method: "HEAD",
      redirect: "follow",
      signal: controller.signal,
      headers,
    });

    // Some hosts reject HEAD; fall back to a cheap GET.
    if (response.status === 405 || response.status === 403 || response.status === 501) {
      response = await fetch(normalizedUrl, {
        method: "GET",
        redirect: "follow",
        signal: controller.signal,
        headers,
      });
    }

    if (response.status >= 400) {
      throw new Error(`Website returned HTTP ${response.status} — check the URL is correct and publicly accessible`);
    }
  } catch (err) {
    if (err.name === "AbortError") {
      throw new Error("Website did not respond in time — check the URL is correct");
    }
    if (String(err.message || "").startsWith("Website returned HTTP")) throw err;
    throw new Error("Could not reach this website — it may be offline, blocked, or not a valid public URL");
  } finally {
    clearTimeout(timeout);
  }
}

module.exports = { normalizeUrl, assertPublicTarget, assertReachableUrl };
