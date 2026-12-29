// services/crawler.service.js
// Same-origin website crawler. Discovers internal pages via HTML links,
// sitemap.xml, and a headless Chrome pass (for SPA / JS-rendered nav).

const { AuditPage } = require("../models");
const { assertPublicTarget } = require("../utils/url");

const DEFAULT_MAX_PAGES = Number(process.env.DEFAULT_MAX_PAGES || 25);
const MAX_PAGES = Number(process.env.MAX_CRAWL_PAGES || 50);
const MAX_HTML_BYTES = Number(process.env.MAX_CRAWL_HTML_BYTES || 3 * 1024 * 1024);
const REQUEST_TIMEOUT_MS = Number(process.env.CRAWL_TIMEOUT_MS || 15000);
const BROWSER_DISCOVERY = String(process.env.CRAWL_BROWSER_DISCOVERY || "true").toLowerCase() !== "false";

const BLOCKED_EXTENSIONS = /\.(?:jpg|jpeg|png|gif|webp|svg|ico|bmp|tiff?|avif|mp4|webm|mov|avi|mkv|mp3|wav|ogg|flac|pdf|zip|rar|7z|gz|tar|css|js|map|woff2?|woff|ttf|eot|otf|xml|json|csv|xls|xlsx|doc|docx|ppt|pptx)(?:$|\?)/i;
const BLOCKED_PATHS = /\/(?:logout|sign[-_]?out|signout|delete|remove|unsubscribe|cart\/(?:add|remove)|api\/)(?:\/?$|[/?#])/i;

function canonicalizeUrl(value) {
  const u = new URL(value);
  u.hash = "";
  for (const key of [...u.searchParams.keys()]) {
    if (/^(utm_|fbclid$|gclid$|mc_cid$|mc_eid$|_ga$|_gl$)/i.test(key)) u.searchParams.delete(key);
  }
  if ((u.protocol === "https:" && u.port === "443") || (u.protocol === "http:" && u.port === "80")) u.port = "";
  if (u.pathname.length > 1) u.pathname = u.pathname.replace(/\/+$/, "");
  u.hostname = u.hostname.toLowerCase();
  return u.toString();
}

function hostAliases(hostname) {
  const h = hostname.toLowerCase();
  const bare = h.startsWith("www.") ? h.slice(4) : h;
  return new Set([h, bare, `www.${bare}`]);
}

function sameSite(target, rootUrl) {
  if (target.protocol !== rootUrl.protocol && !(target.protocol === "https:" || rootUrl.protocol === "https:")) {
    // allow http<->https only when hosts match
  }
  const allowed = hostAliases(rootUrl.hostname);
  return allowed.has(target.hostname.toLowerCase());
}

function shouldFollow(sourceUrl, rawHref, rootUrl) {
  if (!rawHref) return false;
  const href = String(rawHref).trim().replace(/^['"]|['"]$/g, "");
  if (!href || href.startsWith("#")) return false;
  if (/^(?:mailto:|tel:|javascript:|data:|blob:|sms:)/i.test(href)) return false;
  let target;
  try {
    target = new URL(href, sourceUrl);
  } catch {
    return false;
  }
  if (!/^https?:$/.test(target.protocol)) return false;
  if (!sameSite(target, rootUrl)) return false;
  // Prefer staying on https if seed is https
  if (rootUrl.protocol === "https:" && target.protocol === "http:") {
    target.protocol = "https:";
  }
  if (BLOCKED_EXTENSIONS.test(target.pathname + target.search)) return false;
  if (BLOCKED_PATHS.test(target.pathname + target.search)) return false;
  return true;
}

function extractTitle(html) {
  const m = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  return m ? decodeEntities(m[1]).replace(/\s+/g, " ").trim().slice(0, 500) : null;
}

function extractCanonical(html, baseUrl) {
  const m = html.match(/<link\b[^>]*rel=["'][^"']*canonical[^"']*["'][^>]*>/i);
  if (!m) return null;
  const href = m[0].match(/href=["']([^"']+)["']/i)?.[1];
  if (!href) return null;
  try { return canonicalizeUrl(new URL(href, baseUrl).toString()); } catch { return null; }
}

function extractLinks(html) {
  const links = new Set();
  const patterns = [
    /<a\b[^>]*\bhref\s*=\s*["']([^"']+)["'][^>]*>/gi,
    /<a\b[^>]*\bhref\s*=\s*([^\s>]+)/gi,
    /<area\b[^>]*\bhref\s*=\s*["']([^"']+)["'][^>]*>/gi,
    /<link\b[^>]*rel=["'][^"']*alternate[^"']*["'][^>]*href\s*=\s*["']([^"']+)["']/gi,
    /\b(?:to|href|url|path)\s*[:=]\s*["'](\/[A-Za-z0-9._~:/?#\[\]@!$&'()*+,;=%-]+)["']/gi,
  ];
  for (const re of patterns) {
    let match;
    while ((match = re.exec(html))) {
      if (match[1]) links.add(match[1]);
    }
  }
  return [...links];
}

function decodeEntities(value) {
  return String(value)
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">");
}

async function readResponseBody(response) {
  if (!response.body) return "";
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let size = 0;
  let output = "";
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > MAX_HTML_BYTES) {
      try { await reader.cancel(); } catch {}
      throw new Error(`HTML response exceeded ${Math.round(MAX_HTML_BYTES / 1024 / 1024)} MB limit`);
    }
    output += decoder.decode(value, { stream: true });
  }
  output += decoder.decode();
  return output;
}

async function fetchHtml(url) {
  let currentUrl = new URL(url);
  for (let redirectCount = 0; redirectCount < 6; redirectCount += 1) {
    await assertPublicTarget(currentUrl.hostname);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
    try {
      const response = await fetch(currentUrl, {
        redirect: "manual",
        headers: {
          "user-agent": process.env.CRAWLER_USER_AGENT || "AuditProBot/1.0 (+website audit)",
          accept: "text/html,application/xhtml+xml;q=0.9,*/*;q=0.5",
        },
        signal: controller.signal,
      });

      if ([301, 302, 303, 307, 308].includes(response.status)) {
        const location = response.headers.get("location");
        if (!location) break;
        const nextUrl = new URL(location, currentUrl);
        await assertPublicTarget(nextUrl.hostname);
        currentUrl = nextUrl;
        continue;
      }

      const contentType = response.headers.get("content-type") || "";
      const body = await readResponseBody(response);
      const looksHtml = /text\/html|application\/xhtml\+xml/i.test(contentType) || /^\s*</.test(body);
      return {
        status: response.status,
        contentType,
        finalUrl: currentUrl,
        body: looksHtml ? body : "",
      };
    } finally {
      clearTimeout(timer);
    }
  }
  throw new Error("Too many redirects");
}

function extractSitemapLocs(xml) {
  const locs = [];
  const re = /<loc>\s*([^<]+)\s*<\/loc>/gi;
  let m;
  while ((m = re.exec(xml))) locs.push(decodeEntities(m[1].trim()));
  return locs;
}

async function fetchText(url) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    const response = await fetch(url, {
      redirect: "follow",
      headers: {
        "user-agent": process.env.CRAWLER_USER_AGENT || "AuditProBot/1.0 (+website audit)",
        accept: "application/xml,text/xml,text/plain,*/*",
      },
      signal: controller.signal,
    });
    if (!response.ok) return "";
    return await response.text();
  } catch {
    return "";
  } finally {
    clearTimeout(timer);
  }
}

async function discoverSitemapUrls(rootUrl, maxPages) {
  const found = [];
  const origin = `${rootUrl.protocol}//${rootUrl.host}`;
  const candidates = [`${origin}/sitemap.xml`, `${origin}/sitemap_index.xml`, `${origin}/sitemap-index.xml`];

  const robots = await fetchText(`${origin}/robots.txt`);
  for (const line of robots.split(/\r?\n/)) {
    const m = line.match(/^\s*sitemap:\s*(\S+)/i);
    if (m?.[1]) candidates.unshift(m[1]);
  }

  const queue = [...new Set(candidates)];
  const seenMaps = new Set();

  while (queue.length && found.length < maxPages * 3) {
    const mapUrl = queue.shift();
    if (!mapUrl || seenMaps.has(mapUrl)) continue;
    seenMaps.add(mapUrl);
    const xml = await fetchText(mapUrl);
    if (!xml) continue;
    const locs = extractSitemapLocs(xml);
    for (const loc of locs) {
      if (/sitemap/i.test(loc) && /\.xml($|\?)/i.test(loc)) {
        queue.push(loc);
        continue;
      }
      found.push(loc);
      if (found.length >= maxPages * 3) break;
    }
  }
  return found;
}

async function discoverRenderedLinks(seedUrl, rootUrl, maxCollect = 80) {
  if (!BROWSER_DISCOVERY) return [];
  let chrome;
  try {
    const chromeLauncher = await import("chrome-launcher");
    const puppeteer = await import("puppeteer-core");
    chrome = await chromeLauncher.launch({
      chromeFlags: ["--headless=new", "--no-sandbox", "--disable-dev-shm-usage"],
    });
    const browser = await puppeteer.connect({
      browserURL: `http://127.0.0.1:${chrome.port}`,
      defaultViewport: { width: 1280, height: 800 },
    });
    try {
      const page = await browser.newPage();
      await page.setUserAgent(process.env.CRAWLER_USER_AGENT || "AuditProBot/1.0 (+website audit)");
      await page.goto(seedUrl, { waitUntil: "networkidle2", timeout: Math.max(REQUEST_TIMEOUT_MS, 25000) }).catch(() =>
        page.goto(seedUrl, { waitUntil: "domcontentloaded", timeout: REQUEST_TIMEOUT_MS })
      );
      // Give client routers a moment to hydrate nav
      await new Promise((r) => setTimeout(r, 1200));
      const hrefs = await page.evaluate(() => {
        const out = new Set();
        document.querySelectorAll("a[href]").forEach((a) => {
          try { out.add(a.href); } catch {}
        });
        document.querySelectorAll("[role='link'][href], area[href]").forEach((a) => {
          try { out.add(a.href); } catch {}
        });
        // Common SPA route strings embedded in scripts / JSON
        const html = document.documentElement.innerHTML;
        const re = /["'](\/[A-Za-z0-9][A-Za-z0-9._~/-]{0,120})["']/g;
        let m;
        while ((m = re.exec(html))) {
          if (!/\.[a-z0-9]{2,5}$/i.test(m[1])) out.add(new URL(m[1], location.origin).href);
        }
        return [...out];
      });
      await page.close();

      const filtered = [];
      for (const href of hrefs) {
        if (!shouldFollow(seedUrl, href, rootUrl)) continue;
        filtered.push(canonicalizeUrl(new URL(href, seedUrl).toString()));
        if (filtered.length >= maxCollect) break;
      }
      return filtered;
    } finally {
      await browser.disconnect().catch(() => {});
    }
  } catch (err) {
    console.warn("Browser link discovery skipped:", err.message);
    return [];
  } finally {
    if (chrome) {
      try { await chrome.kill(); } catch {}
    }
  }
}

function enqueue(queue, seen, url, depth, parent_page_id, maxQueue) {
  if (!url || seen.has(url) || queue.some((item) => item.url === url)) return;
  if (queue.length >= maxQueue) return;
  queue.push({ url, depth, parent_page_id });
}

async function crawlWebsite(auditRow, requestedMaxPages) {
  let rootUrl = new URL(auditRow.normalized_url);
  const maxPages = Math.max(1, Math.min(Number(requestedMaxPages) || DEFAULT_MAX_PAGES, MAX_PAGES));
  const maxQueue = maxPages * 4;

  const queue = [];
  const seen = new Set();
  const pages = [];
  let orderIndex = 0;

  // Seed: homepage
  enqueue(queue, seen, canonicalizeUrl(rootUrl.toString()), 0, null, maxQueue);

  // Seed: sitemap URLs (login, about, docs, etc. often listed there)
  try {
    const sitemapUrls = await discoverSitemapUrls(rootUrl, maxPages);
    for (const loc of sitemapUrls) {
      if (!shouldFollow(rootUrl, loc, rootUrl)) continue;
      enqueue(queue, seen, canonicalizeUrl(new URL(loc, rootUrl).toString()), 1, null, maxQueue);
    }
  } catch (err) {
    console.warn("Sitemap discovery failed:", err.message);
  }

  // Seed: rendered homepage links (SPA nav / login buttons)
  let browserSeedDone = false;
  try {
    const rendered = await discoverRenderedLinks(rootUrl.toString(), rootUrl, maxPages * 3);
    browserSeedDone = true;
    for (const loc of rendered) {
      enqueue(queue, seen, loc, 1, null, maxQueue);
    }
  } catch (err) {
    console.warn("Rendered discovery failed:", err.message);
  }

  while (queue.length && pages.length < maxPages) {
    const current = queue.shift();
    if (!current || seen.has(current.url)) continue;
    seen.add(current.url);

    const page = await AuditPage.create({
      audit_id: auditRow.id,
      parent_page_id: current.parent_page_id,
      url: current.url,
      normalized_url: current.url,
      path: new URL(current.url).pathname || "/",
      depth: current.depth,
      order_index: orderIndex++,
      crawl_status: "pending",
    });

    try {
      await assertPublicTarget(new URL(current.url).hostname);
      const result = await fetchHtml(current.url);

      // If the seed redirected to www (or similar), lock onto that host going forward.
      if (pages.length === 0 && result.finalUrl) {
        rootUrl = new URL(`${result.finalUrl.protocol}//${result.finalUrl.host}`);
      }

      page.http_status = result.status;
      page.content_type = result.contentType;

      if (result.body) {
        page.title = extractTitle(result.body);
        page.canonical_url = extractCanonical(result.body, result.finalUrl.toString());
        page.crawl_status = result.status >= 200 && result.status < 500 ? "crawled" : "failed";

        const links = extractLinks(result.body);
        for (const rawHref of links) {
          if (!shouldFollow(result.finalUrl, rawHref, rootUrl)) continue;
          const next = canonicalizeUrl(new URL(rawHref, result.finalUrl).toString());
          enqueue(queue, seen, next, current.depth + 1, page.id, maxQueue);
        }

        // Extra Chrome pass only when HTML was thin and we haven't already rendered this depth-0 seed.
        if (links.length < 2 && current.depth === 1 && BROWSER_DISCOVERY) {
          const extra = await discoverRenderedLinks(result.finalUrl.toString(), rootUrl, maxPages);
          for (const loc of extra) {
            enqueue(queue, seen, loc, current.depth + 1, page.id, maxQueue);
          }
        } else if (links.length < 2 && current.depth === 0 && !browserSeedDone && BROWSER_DISCOVERY) {
          const extra = await discoverRenderedLinks(result.finalUrl.toString(), rootUrl, maxPages);
          for (const loc of extra) {
            enqueue(queue, seen, loc, current.depth + 1, page.id, maxQueue);
          }
        }
      } else {
        page.crawl_status = "skipped";
        page.error_message = `Non-HTML response (${result.status}, ${result.contentType || "unknown content type"})`;
      }
      page.crawled_at = new Date();
      await page.save();
    } catch (error) {
      page.crawl_status = "failed";
      page.error_message = error.name === "AbortError" ? "Request timed out" : error.message;
      page.crawled_at = new Date();
      await page.save();
    }

    pages.push(page);
  }

  return pages;
}

module.exports = { crawlWebsite, canonicalizeUrl, DEFAULT_MAX_PAGES, MAX_PAGES };
