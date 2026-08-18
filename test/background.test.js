"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const srcDirectory = path.resolve(__dirname, "../src");

function createEvent() {
  return {
    filter: null,
    listener: null,
    addListener(listener, filter) {
      this.listener = listener;
      this.filter = filter;
    },
  };
}

function loadBackground(initialSettings = {}) {
  const calls = [];
  const onCommitted = createEvent();
  const onHistoryStateUpdated = createEvent();
  const onInstalled = createEvent();

  const context = {
    URL,
    chrome: {
      runtime: { onInstalled },
      storage: {
        sync: {
          async get(defaults) {
            return { ...defaults, ...initialSettings };
          },
          async set(settings) {
            calls.push({ type: "storage.set", settings });
          },
        },
      },
      tabs: {
        async update(tabId, updateProperties) {
          calls.push({ type: "tabs.update", tabId, updateProperties });
        },
      },
      webNavigation: {
        onCommitted,
        onHistoryStateUpdated,
      },
    },
  };

  context.globalThis = context;
  context.importScripts = (filename) => {
    const source = fs.readFileSync(path.join(srcDirectory, filename), "utf8");
    vm.runInContext(source, context, { filename });
  };

  vm.createContext(context);
  vm.runInContext(
    fs.readFileSync(path.join(srcDirectory, "background.js"), "utf8"),
    context,
    { filename: "background.js" },
  );

  return {
    calls,
    onCommitted,
    onHistoryStateUpdated,
    onInstalled,
  };
}

test("registers both full-load and History API navigation guards", () => {
  const background = loadBackground();

  assert.equal(typeof background.onCommitted.listener, "function");
  assert.equal(typeof background.onHistoryStateUpdated.listener, "function");
  assert.equal(
    Array.from(background.onCommitted.filter.url[0].schemes).join(","),
    "http,https",
  );
});

test("redirects a top-level Shorts navigation to the YouTube home page", async () => {
  const background = loadBackground();

  await background.onCommitted.listener({
    frameId: 0,
    tabId: 42,
    url: "https://www.youtube.com/shorts/abc123",
  });

  assert.equal(background.calls.length, 1);
  assert.equal(background.calls[0].type, "tabs.update");
  assert.equal(background.calls[0].tabId, 42);
  assert.equal(
    background.calls[0].updateProperties.url,
    "https://www.youtube.com/",
  );
});

test("redirects a YouTube SPA history-state navigation", async () => {
  const background = loadBackground();

  await background.onHistoryStateUpdated.listener({
    frameId: 0,
    tabId: 7,
    url: "https://www.youtube.com/shorts/spa-route",
  });

  assert.equal(background.calls[0].type, "tabs.update");
});

test("respects disabled settings and ignores iframe navigations", async () => {
  const disabledBackground = loadBackground({ enabled: false });
  const enabledBackground = loadBackground();

  await disabledBackground.onCommitted.listener({
    frameId: 0,
    tabId: 1,
    url: "https://www.youtube.com/shorts/disabled",
  });
  await enabledBackground.onCommitted.listener({
    frameId: 2,
    tabId: 2,
    url: "https://www.youtube.com/shorts/iframe",
  });

  assert.deepEqual(disabledBackground.calls, []);
  assert.deepEqual(enabledBackground.calls, []);
});
