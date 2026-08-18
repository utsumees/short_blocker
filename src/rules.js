(function exposeShortsBlockerRules(root, factory) {
  const rules = factory();

  root.ShortsBlockerRules = rules;

  if (typeof module !== "undefined" && module.exports) {
    module.exports = rules;
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function createRules() {
  "use strict";

  const HOME_URL = "https://www.youtube.com/";

  const DEFAULT_SETTINGS = Object.freeze({
    enabled: true,
    redirectShorts: true,
    hideShortsSurfaces: true,
  });

  // Keep all YouTube DOM knowledge in one place so future selector maintenance is small.
  const SHORTS_SURFACE_SELECTORS = Object.freeze([
    // A reel shelf is hidden only after it has rendered Shorts links. YouTube may
    // create an empty generic shelf before deciding what content to place in it.
    "ytd-reel-shelf-renderer:has(a[href^='/shorts/']):not(:has(a[href^='/watch']))",
    "ytd-rich-shelf-renderer[is-shorts]",

    // Individual Shorts cards across grid, list, search, and watch surfaces.
    // Generic cards are never hidden when they also contain a normal watch link.
    "ytd-reel-item-renderer:has(a[href^='/shorts/']):not(:has(a[href^='/watch']))",
    "ytm-shorts-lockup-view-model",
    "ytm-shorts-lockup-view-model-v2",
    "ytd-rich-item-renderer:has(a[href^='/shorts/']):not(:has(a[href^='/watch']))",
    "ytd-video-renderer:has(a[href^='/shorts/']):not(:has(a[href^='/watch']))",
    "ytd-grid-video-renderer:has(a[href^='/shorts/']):not(:has(a[href^='/watch']))",
    "ytd-compact-video-renderer:has(a[href^='/shorts/']):not(:has(a[href^='/watch']))",
    "ytd-playlist-panel-video-renderer:has(a[href^='/shorts/']):not(:has(a[href^='/watch']))",
    "yt-lockup-view-model:has(a[href^='/shorts/']):not(:has(a[href^='/watch']))",

    // Full and collapsed sidebar variants, plus the mobile navigation bar.
    "ytd-guide-entry-renderer:has(a[href='/shorts'])",
    "ytd-guide-entry-renderer:has(a[href='/shorts/'])",
    "ytd-mini-guide-entry-renderer:has(a[href='/shorts'])",
    "ytd-mini-guide-entry-renderer:has(a[href='/shorts/'])",
    "ytm-pivot-bar-item-renderer:has(a[href='/shorts'])",
    "ytm-pivot-bar-item-renderer:has(a[href='/shorts/'])",

    // Safe fallback for a newly introduced surface not covered above.
    "a[href='/shorts']",
    "a[href='/shorts/']",
    "a[href^='/shorts/']",
    "a[href*='youtube.com/shorts/']",
  ]);

  function isYouTubeHostname(hostname) {
    const normalizedHostname = String(hostname || "").toLowerCase();
    return (
      normalizedHostname === "youtube.com" ||
      normalizedHostname.endsWith(".youtube.com")
    );
  }

  function parseUrl(value, baseUrl = HOME_URL) {
    try {
      return new URL(value, baseUrl);
    } catch (_error) {
      return null;
    }
  }

  function isShortsUrl(value, baseUrl = HOME_URL) {
    const url = parseUrl(value, baseUrl);

    if (!url || !isYouTubeHostname(url.hostname)) {
      return false;
    }

    return /^\/shorts(?:\/|$)/i.test(url.pathname);
  }

  function normalizeSettings(settings = {}) {
    const normalizedSettings = { ...DEFAULT_SETTINGS };

    for (const key of Object.keys(DEFAULT_SETTINGS)) {
      if (typeof settings[key] === "boolean") {
        normalizedSettings[key] = settings[key];
      }
    }

    return normalizedSettings;
  }

  function shouldRedirect(value, settings = {}) {
    const normalizedSettings = normalizeSettings(settings);
    return (
      normalizedSettings.enabled &&
      normalizedSettings.redirectShorts &&
      isShortsUrl(value)
    );
  }

  function buildHideCss(rootClass = "shorts-blocker-hide") {
    const selectorList = SHORTS_SURFACE_SELECTORS.map(
      (selector) => `html.${rootClass} ${selector}`,
    ).join(",\n");

    return `${selectorList} {\n  display: none !important;\n}\n`;
  }

  return Object.freeze({
    HOME_URL,
    DEFAULT_SETTINGS,
    SHORTS_SURFACE_SELECTORS,
    buildHideCss,
    isShortsUrl,
    isYouTubeHostname,
    normalizeSettings,
    parseUrl,
    shouldRedirect,
  });
});
