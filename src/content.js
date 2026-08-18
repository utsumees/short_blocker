(function startShortsBlocker() {
  "use strict";

  const {
    HOME_URL,
    DEFAULT_SETTINGS,
    buildHideCss,
    isShortsUrl,
    normalizeSettings,
  } = globalThis.ShortsBlockerRules;

  const ROOT_CLASS = "shorts-blocker-hide";
  const STYLE_ID = "shorts-blocker-style";

  let settings = normalizeSettings();
  let settingsReady = false;
  let redirecting = false;
  let lastObservedUrl = window.location.href;
  let domRuntimeStarted = false;

  function installStyle() {
    const css = buildHideCss(ROOT_CLASS);
    let style = document.getElementById(STYLE_ID);

    if (!style) {
      style = document.createElement("style");
      style.id = STYLE_ID;
      (document.head || document.documentElement).append(style);
    }

    if (style.textContent !== css) {
      style.textContent = css;
    }
  }

  function applySettings(nextSettings) {
    settings = normalizeSettings(nextSettings);
    settingsReady = true;

    // URL blocking does not need the DOM and should run as early as possible.
    guardCurrentUrl();

    if (!document.documentElement) {
      return;
    }

    installStyle();
    document.documentElement.classList.toggle(
      ROOT_CLASS,
      settings.enabled && settings.hideShortsSurfaces,
    );
  }

  function guardCurrentUrl() {
    if (
      !settingsReady ||
      redirecting ||
      !settings.enabled ||
      !settings.redirectShorts ||
      !isShortsUrl(window.location.href)
    ) {
      return false;
    }

    redirecting = true;
    window.location.replace(HOME_URL);
    return true;
  }

  function findShortsAnchor(event) {
    const path = typeof event.composedPath === "function" ? event.composedPath() : [];

    for (const target of path) {
      if (
        target instanceof HTMLAnchorElement &&
        isShortsUrl(target.href, window.location.href)
      ) {
        return target;
      }
    }

    const target = event.target;
    const anchor = target instanceof Element ? target.closest("a[href]") : null;
    return anchor && isShortsUrl(anchor.href, window.location.href) ? anchor : null;
  }

  function redirectLinkActivation(event) {
    if (
      !settingsReady ||
      !settings.enabled ||
      !settings.redirectShorts ||
      event.defaultPrevented
    ) {
      return;
    }

    if (
      event.type === "click" &&
      (event.button !== 0 ||
        event.altKey ||
        event.ctrlKey ||
        event.metaKey ||
        event.shiftKey)
    ) {
      return;
    }

    if (event.type === "keydown" && event.key !== "Enter") {
      return;
    }

    if (!findShortsAnchor(event)) {
      return;
    }

    event.preventDefault();
    event.stopImmediatePropagation();
    redirecting = true;
    window.location.assign(HOME_URL);
  }

  function observeSpaNavigation() {
    const observer = new MutationObserver(() => {
      if (lastObservedUrl === window.location.href) {
        return;
      }

      lastObservedUrl = window.location.href;
      redirecting = false;
      guardCurrentUrl();
    });

    observer.observe(document.documentElement, {
      childList: true,
      subtree: true,
    });
  }

  function startDomRuntime() {
    if (domRuntimeStarted || !document.documentElement) {
      return;
    }

    domRuntimeStarted = true;
    observeSpaNavigation();

    if (settingsReady) {
      applySettings(settings);
    }
  }

  function startDomRuntimeWhenReady() {
    if (document.documentElement) {
      startDomRuntime();
      return;
    }

    const bootstrapObserver = new MutationObserver(() => {
      if (!document.documentElement) {
        return;
      }

      bootstrapObserver.disconnect();
      startDomRuntime();
    });

    bootstrapObserver.observe(document, { childList: true });
  }

  function refreshAfterNavigation() {
    lastObservedUrl = window.location.href;
    redirecting = false;
    guardCurrentUrl();
  }

  document.addEventListener("click", redirectLinkActivation, true);
  document.addEventListener("keydown", redirectLinkActivation, true);
  document.addEventListener("yt-navigate-start", refreshAfterNavigation, true);
  document.addEventListener("yt-navigate-finish", refreshAfterNavigation, true);
  window.addEventListener("popstate", refreshAfterNavigation, true);

  chrome.storage.onChanged.addListener((changes, areaName) => {
    if (areaName !== "sync") {
      return;
    }

    const changedSettings = { ...settings };

    for (const key of Object.keys(DEFAULT_SETTINGS)) {
      if (changes[key]) {
        changedSettings[key] = changes[key].newValue;
      }
    }

    applySettings(changedSettings);
  });

  startDomRuntimeWhenReady();

  chrome.storage.sync
    .get(DEFAULT_SETTINGS)
    .then(applySettings)
    .catch(() => applySettings(DEFAULT_SETTINGS));
})();
