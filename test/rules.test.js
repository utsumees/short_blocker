"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");

const {
  HOME_URL,
  DEFAULT_SETTINGS,
  SHORTS_SURFACE_SELECTORS,
  buildHideCss,
  isShortsUrl,
  isYouTubeHostname,
  normalizeSettings,
  shouldRedirect,
} = require("../src/rules.js");

test("detects YouTube Shorts URLs in relative and absolute forms", () => {
  const shortsUrls = [
    "/shorts/abc123",
    "/shorts/",
    "/shorts",
    "https://www.youtube.com/shorts/abc123?feature=share",
    "https://m.youtube.com/SHORTS/abc123",
  ];

  for (const url of shortsUrls) {
    assert.equal(isShortsUrl(url), true, url);
  }
});

test("does not classify ordinary or lookalike URLs as Shorts", () => {
  const ordinaryUrls = [
    "/",
    "/watch?v=abc123",
    "/shortstories/abc123",
    "https://example.com/shorts/abc123",
    "not a url",
  ];

  for (const url of ordinaryUrls) {
    assert.equal(isShortsUrl(url), false, url);
  }
});

test("recognizes only YouTube hostnames", () => {
  assert.equal(isYouTubeHostname("youtube.com"), true);
  assert.equal(isYouTubeHostname("www.youtube.com"), true);
  assert.equal(isYouTubeHostname("m.youtube.com"), true);
  assert.equal(isYouTubeHostname("youtube.com.example.org"), false);
  assert.equal(isYouTubeHostname("notyoutube.com"), false);
});

test("redirects only when the master and redirect settings are enabled", () => {
  const shortsUrl = "https://www.youtube.com/shorts/abc123";

  assert.equal(shouldRedirect(shortsUrl, DEFAULT_SETTINGS), true);
  assert.equal(shouldRedirect(shortsUrl, { enabled: false }), false);
  assert.equal(shouldRedirect(shortsUrl, { redirectShorts: false }), false);
  assert.equal(shouldRedirect(HOME_URL, DEFAULT_SETTINGS), false);
});

test("normalizes partial settings without mutating defaults", () => {
  assert.deepEqual(normalizeSettings({ enabled: false }), {
    enabled: false,
    redirectShorts: true,
    hideShortsSurfaces: true,
  });
  assert.deepEqual(normalizeSettings({ enabled: undefined }), DEFAULT_SETTINGS);
  assert.deepEqual(normalizeSettings({ enabled: "yes" }), DEFAULT_SETTINGS);
  assert.equal(DEFAULT_SETTINGS.enabled, true);
});

test("surface selectors cover navigation, shelves, cards, and fallbacks", () => {
  const selectors = SHORTS_SURFACE_SELECTORS.join("\n");

  assert.match(selectors, /ytd-reel-shelf-renderer/);
  assert.match(selectors, /ytd-mini-guide-entry-renderer/);
  assert.match(selectors, /ytm-shorts-lockup-view-model-v2/);
  assert.match(selectors, /ytd-compact-video-renderer/);
  assert.match(selectors, /a\[href\^='\/shorts\/'\]/);
});

test("surface selectors never hide generic containers that hold related videos", () => {
  const selectors = SHORTS_SURFACE_SELECTORS;
  const unsafeContainerPrefixes = [
    "ytd-item-section-renderer",
    "ytd-rich-section-renderer",
    "ytd-watch-next-secondary-results-renderer",
    "#related",
  ];

  for (const unsafePrefix of unsafeContainerPrefixes) {
    assert.equal(
      selectors.some((selector) => selector.startsWith(unsafePrefix)),
      false,
      unsafePrefix,
    );
  }
});

test("generic shelves and cards require Shorts and reject normal watch links", () => {
  const genericElementNames = [
    "ytd-reel-shelf-renderer",
    "ytd-reel-item-renderer",
    "ytd-rich-item-renderer",
    "ytd-video-renderer",
    "ytd-grid-video-renderer",
    "ytd-compact-video-renderer",
    "ytd-playlist-panel-video-renderer",
    "yt-lockup-view-model",
  ];
  const genericSelectors = genericElementNames.map((elementName) =>
    SHORTS_SURFACE_SELECTORS.find((selector) =>
      selector.startsWith(`${elementName}:`),
    ),
  );

  for (const selector of genericSelectors) {
    assert.ok(selector);
    assert.match(selector, /:has\(a\[href\^='\/shorts\/'\]\)/, selector);
    assert.match(selector, /:not\(:has\(a\[href\^='\/watch'\]\)\)/, selector);
  }

  assert.equal(
    SHORTS_SURFACE_SELECTORS.includes("ytd-reel-shelf-renderer"),
    false,
  );
});

test("buildHideCss scopes every rule behind the enabled root class", () => {
  const css = buildHideCss("test-hide");

  assert.match(css, /html\.test-hide ytd-reel-shelf-renderer/);
  assert.match(css, /display: none !important/);
  assert.equal(css.includes("ショート"), false);
  assert.equal(css.includes("Shorts"), false);
});
