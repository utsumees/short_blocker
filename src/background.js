"use strict";

importScripts("rules.js");

const {
  HOME_URL,
  DEFAULT_SETTINGS,
  shouldRedirect,
} = globalThis.ShortsBlockerRules;

const SHORTS_URL_FILTER = {
  url: [
    {
      hostSuffix: "youtube.com",
      pathPrefix: "/shorts",
      schemes: ["http", "https"],
    },
  ],
};

chrome.runtime.onInstalled.addListener(async () => {
  const settings = await chrome.storage.sync.get(DEFAULT_SETTINGS);
  await chrome.storage.sync.set(settings);
});

async function redirectShortsNavigation(details) {
  if (details.frameId !== 0) {
    return;
  }

  const settings = await chrome.storage.sync.get(DEFAULT_SETTINGS);

  if (!shouldRedirect(details.url, settings)) {
    return;
  }

  try {
    await chrome.tabs.update(details.tabId, { url: HOME_URL });
  } catch (_error) {
    // The tab may have closed between the navigation event and this update.
  }
}

chrome.webNavigation.onCommitted.addListener(
  redirectShortsNavigation,
  SHORTS_URL_FILTER,
);

chrome.webNavigation.onHistoryStateUpdated.addListener(
  redirectShortsNavigation,
  SHORTS_URL_FILTER,
);
