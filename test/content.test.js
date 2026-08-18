"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const srcDirectory = path.resolve(__dirname, "../src");

function loadContent({
  href = "https://www.youtube.com/",
  hasDocumentElement = true,
  existingStyle = null,
  storedSettings = {},
} = {}) {
  const observations = [];
  const classToggles = [];
  const appendedNodes = [];
  const redirects = [];

  const documentElement = hasDocumentElement
    ? {
        append(node) {
          appendedNodes.push(node);
        },
        classList: {
          toggle(className, enabled) {
            classToggles.push({ className, enabled });
          },
        },
      }
    : null;

  const document = {
    documentElement,
    head: null,
    addEventListener() {},
    createElement() {
      return {};
    },
    getElementById() {
      return existingStyle;
    },
  };

  const location = {
    href,
    assign(url) {
      redirects.push({ method: "assign", url });
    },
    replace(url) {
      redirects.push({ method: "replace", url });
    },
  };

  const context = {
    URL,
    document,
    window: {
      location,
      addEventListener() {},
    },
    chrome: {
      storage: {
        onChanged: { addListener() {} },
        sync: {
          async get(defaults) {
            return { ...defaults, ...storedSettings };
          },
        },
      },
    },
    Element: class Element {},
    HTMLAnchorElement: class HTMLAnchorElement {},
    MutationObserver: class MutationObserver {
      constructor(callback) {
        this.callback = callback;
      }

      disconnect() {}

      observe(target, options) {
        observations.push({ target, options });
      }
    },
  };

  context.globalThis = context;
  vm.createContext(context);

  for (const filename of ["rules.js", "content.js"]) {
    vm.runInContext(
      fs.readFileSync(path.join(srcDirectory, filename), "utf8"),
      context,
      { filename },
    );
  }

  return {
    appendedNodes,
    classToggles,
    document,
    observations,
    redirects,
  };
}

test("waits safely when document_start runs before documentElement exists", async () => {
  const runtime = loadContent({ hasDocumentElement: false });

  await new Promise((resolve) => setImmediate(resolve));

  assert.equal(runtime.observations.length, 1);
  assert.equal(runtime.observations[0].target, runtime.document);
  assert.deepEqual(runtime.classToggles, []);
  assert.deepEqual(runtime.redirects, []);
});

test("installs scoped hiding styles once the DOM is available", async () => {
  const runtime = loadContent();

  await new Promise((resolve) => setImmediate(resolve));

  assert.equal(runtime.appendedNodes.length, 1);
  assert.equal(runtime.appendedNodes[0].id, "shorts-blocker-style");
  assert.match(runtime.appendedNodes[0].textContent, /ytd-reel-shelf-renderer/);
  assert.equal(runtime.classToggles[0].className, "shorts-blocker-hide");
  assert.equal(runtime.classToggles[0].enabled, true);
});

test("redirects a direct Shorts page at document_start", async () => {
  const runtime = loadContent({
    href: "https://www.youtube.com/shorts/abc123",
  });

  await new Promise((resolve) => setImmediate(resolve));

  assert.deepEqual(runtime.redirects, [
    { method: "replace", url: "https://www.youtube.com/" },
  ]);
});

test("replaces a stale injected stylesheet with the current rules", async () => {
  const existingStyle = {
    id: "shorts-blocker-style",
    textContent: "unsafe old rules",
  };
  const runtime = loadContent({ existingStyle });

  await new Promise((resolve) => setImmediate(resolve));

  assert.equal(runtime.appendedNodes.length, 0);
  assert.match(existingStyle.textContent, /a\[href\^='\/shorts\/'\]/);
  assert.doesNotMatch(existingStyle.textContent, /unsafe old rules/);
});
