"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const projectRoot = path.resolve(__dirname, "..");
const manifest = JSON.parse(
  fs.readFileSync(path.join(projectRoot, "manifest.json"), "utf8"),
);

test("manifest is a loadable MV3 extension with the required capabilities", () => {
  assert.equal(manifest.manifest_version, 3);
  assert.equal(manifest.background.service_worker, "src/background.js");
  assert.deepEqual(manifest.permissions.sort(), ["storage", "webNavigation"]);
  assert.ok(manifest.host_permissions.includes("*://*.youtube.com/*"));
});

test("content scripts load shared rules before the runtime guard", () => {
  const contentScript = manifest.content_scripts[0];

  assert.deepEqual(contentScript.js, ["src/rules.js", "src/content.js"]);
  assert.equal(contentScript.run_at, "document_start");
});

test("every manifest entrypoint exists", () => {
  const entrypoints = [
    manifest.background.service_worker,
    manifest.action.default_popup,
    ...manifest.content_scripts.flatMap((contentScript) => contentScript.js),
  ];

  for (const entrypoint of entrypoints) {
    assert.equal(
      fs.existsSync(path.join(projectRoot, entrypoint)),
      true,
      entrypoint,
    );
  }
});
