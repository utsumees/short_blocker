(function setupPopup() {
  "use strict";

  const { DEFAULT_SETTINGS, normalizeSettings } = globalThis.ShortsBlockerRules;
  const controls = Array.from(document.querySelectorAll("[data-setting]"));
  const status = document.getElementById("status");
  const childSettings = Array.from(document.querySelectorAll(".child-setting"));

  function render(settings) {
    const normalizedSettings = normalizeSettings(settings);

    for (const control of controls) {
      control.checked = normalizedSettings[control.dataset.setting];
    }

    status.textContent = normalizedSettings.enabled ? "有効" : "停止中";
    status.classList.toggle("is-off", !normalizedSettings.enabled);

    for (const row of childSettings) {
      row.classList.toggle("is-disabled", !normalizedSettings.enabled);
      row.querySelector("input").disabled = !normalizedSettings.enabled;
    }
  }

  async function updateSetting(event) {
    const control = event.currentTarget;
    await chrome.storage.sync.set({
      [control.dataset.setting]: control.checked,
    });

    const settings = await chrome.storage.sync.get(DEFAULT_SETTINGS);
    render(settings);
  }

  for (const control of controls) {
    control.addEventListener("change", updateSetting);
  }

  chrome.storage.sync.get(DEFAULT_SETTINGS).then(render);
})();
