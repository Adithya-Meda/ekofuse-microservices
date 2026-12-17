(function () {
  "use strict";

  var STORAGE_KEY = "ekofuse-recent-lookups";
  var MAX_HISTORY = 5;
  var activeMode = "photo";
  var form = document.getElementById("scan-form");
  var cityInput = document.getElementById("city");
  var itemInput = document.getElementById("item-name-input");
  var dropZone = document.getElementById("drop-zone");
  var submitButton = document.getElementById("submit");
  var formError = document.getElementById("form-error");
  var loading = document.getElementById("loading");
  var results = document.getElementById("results");

  function createElement(tag, className, text) {
    var element = document.createElement(tag);
    if (className) element.className = className;
    if (text !== undefined) element.textContent = text;
    return element;
  }

  function loadHistory() {
    try {
      var parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
      return Array.isArray(parsed) ? parsed.slice(0, MAX_HISTORY) : [];
    } catch {
      return [];
    }
  }

  function saveHistory(entry) {
    var history = loadHistory();
    history.unshift(entry);
    var unique = [];
    history.forEach(function (item) {
      var duplicate = unique.some(function (saved) {
        return saved.city === item.city && saved.itemName === item.itemName;
      });
      if (!duplicate) unique.push(item);
    });
    localStorage.setItem(STORAGE_KEY, JSON.stringify(unique.slice(0, MAX_HISTORY)));
    renderHistory();
  }

  function clearHistory() {
    localStorage.removeItem(STORAGE_KEY);
    renderHistory();
  }

  function recommendedBinClass(bin) {
    if (bin === "blue bin / recycling") return "bin-blue";
    if (bin === "green bin / compost") return "bin-green";
    if (bin === "black bin / general waste") return "bin-black";
    if (bin === "e-waste / hazardous collection") return "bin-red";
    return "bin-local";
  }

  function renderBin(data) {
    var pill = document.getElementById("recommended-bin");
    if (!pill) return;
    pill.textContent = data.recommendedBin || "check local rules";
    pill.className = "recommended-bin " + recommendedBinClass(pill.textContent);
  }

  function renderResult(data) {
    var itemName = document.getElementById("item-name");
    var advice = document.getElementById("advice");
    var badge = document.getElementById("recyclability-badge");
    if (itemName) itemName.textContent = data.itemName || "Unknown item";
    if (advice) advice.textContent = data.advice || "";
    if (badge) {
      badge.textContent =
        data.recyclability === "recyclable"
          ? "✓ Recyclable"
          : data.recyclability === "not_recyclable"
            ? "✗ Not recyclable"
            : "⚠ Check local rules";
    }
    renderBin(data);

    if (cityInput && data.location && data.location.city) {
      cityInput.value = data.location.city;
    }
    if (itemInput) itemInput.value = data.itemName || "";
    if (results) results.classList.remove("hidden");
  }

  function renderHistory() {
    var list = document.getElementById("history-list");
    if (!list) return;
    list.replaceChildren();
    var history = loadHistory();

    if (!history.length) {
      list.appendChild(createElement("p", "history-empty", "No recent lookups or scans."));
      return;
    }

    history.forEach(function (entry) {
      var button = createElement("button", "history-entry");
      button.type = "button";

      var top = createElement("span", "history-entry-top");
      top.appendChild(createElement("strong", "", entry.itemName));
      top.appendChild(createElement("span", "history-bin " + recommendedBinClass(entry.recommendedBin), entry.recommendedBin));
      button.appendChild(top);

      var city = createElement("span", "history-meta", entry.city);
      button.appendChild(city);

      if (entry.timestamp) {
        button.appendChild(createElement("time", "history-time", new Date(entry.timestamp).toLocaleString()));
      }

      button.addEventListener("click", function () {
        renderResult(entry);
        results.scrollIntoView({ behavior: "smooth", block: "nearest" });
      });
      list.appendChild(button);
    });
  }

  function showError(message) {
    if (!formError) return;
    formError.textContent = message;
    formError.classList.remove("hidden");
  }

  function clearError() {
    if (!formError) return;
    formError.textContent = "";
    formError.classList.add("hidden");
  }

  function setBusy(busy) {
    if (loading) loading.classList.toggle("hidden", !busy);
    if (submitButton) submitButton.disabled = busy;
  }

  function setMode(mode) {
    activeMode = mode;
    var photoTab = document.getElementById("photo-mode");
    var textTab = document.getElementById("text-mode");
    var photoPanel = document.getElementById("drop-zone");
    var actions = document.getElementById("lookup-actions");

    [photoTab, textTab].forEach(function (tab) {
      if (!tab) return;
      tab.setAttribute("aria-selected", String(tab.id === mode + "-mode"));
      tab.classList.toggle("active", tab.id === mode + "-mode");
    });

    if (photoPanel) photoPanel.classList.toggle("lookup-hidden", mode !== "photo");
    if (actions) actions.classList.toggle("lookup-hidden", mode !== "photo");
    if (itemInput) itemInput.required = mode === "text";
    if (submitButton) {
      submitButton.textContent = mode === "text" ? "Look up item" : "Analyze item";
      submitButton.disabled = mode === "text" ? false : submitButton.disabled;
    }
  }

  function addModeControls() {
    var form = document.getElementById("scan-form");
    var fieldRow = form && form.querySelector(".field-row");
    if (!form || !fieldRow) return;

    var tabs = createElement("div", "mode-tabs");
    tabs.setAttribute("role", "tablist");
    tabs.setAttribute("aria-label", "Lookup mode");

    var photoTab = createElement("button", "mode-tab active", "Scan with Photo");
    photoTab.id = "photo-mode";
    photoTab.type = "button";
    photoTab.setAttribute("role", "tab");
    photoTab.setAttribute("aria-selected", "true");

    var textTab = createElement("button", "mode-tab", "Quick Text Lookup");
    textTab.id = "text-mode";
    textTab.type = "button";
    textTab.setAttribute("role", "tab");
    textTab.setAttribute("aria-selected", "false");

    photoTab.addEventListener("click", function () { setMode("photo"); });
    textTab.addEventListener("click", function () { setMode("text"); });
    tabs.appendChild(photoTab);
    tabs.appendChild(textTab);
    form.insertBefore(tabs, fieldRow);
  }

  function addRecommendedBinPill() {
    var badge = document.getElementById("recyclability-badge");
    if (!badge || document.getElementById("recommended-bin")) return;
    var pill = createElement("span", "recommended-bin bin-local", "check local rules");
    pill.id = "recommended-bin";
    badge.insertAdjacentElement("afterend", pill);
  }

  function addHistoryPanel() {
    var results = document.getElementById("results");
    if (!results || document.getElementById("recent-history")) return;
    var panel = createElement("section", "recent-history");
    panel.id = "recent-history";
    panel.setAttribute("aria-labelledby", "history-title");

    var header = createElement("div", "history-header");
    header.appendChild(createElement("h2", "", "Recent Lookups & Scans"));
    var clear = createElement("button", "clear-history", "Clear history");
    clear.type = "button";
    clear.addEventListener("click", clearHistory);
    header.appendChild(clear);
    panel.appendChild(header);

    var list = createElement("div", "history-list");
    list.id = "history-list";
    panel.appendChild(list);
    results.after(panel);
  }

  function normalizeHistoryEntry(data) {
    return {
      city: data.location && data.location.city ? data.location.city : cityInput.value.trim(),
      itemName: data.itemName || itemInput.value.trim(),
      recyclability: data.recyclability || "conditionally_recyclable",
      recommendedBin: data.recommendedBin || "check local rules",
      advice: data.advice || "",
      labels: Array.isArray(data.labels) ? data.labels.map(function (label) {
        return typeof label === "string" ? { name: label, confidence: 100 } : label;
      }) : [],
      timestamp: new Date().toISOString(),
    };
  }

  async function submitTextLookup() {
    clearError();
    var city = cityInput.value.trim();
    var itemName = itemInput.value.trim();

    if (!/^[A-Za-z][A-Za-z\s.'-]{0,79}$/.test(city)) {
      showError("Enter a valid city name.");
      return;
    }
    if (!itemName || itemName.length > 80 || /[\x00-\x1F\x7F]/.test(itemName)) {
      showError("Enter an item name with 1–80 characters and no control characters.");
      return;
    }

    setBusy(true);
    try {
      var response = await fetch("/api/lookup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ city: city, itemName: itemName }),
      });
      var text = await response.text();
      var data = text ? JSON.parse(text) : {};
      if (!response.ok) throw new Error(data.error || "Lookup failed.");
      renderResult(data);
      saveHistory(normalizeHistoryEntry(data));
    } catch (err) {
      showError(err.message || "Lookup failed.");
    } finally {
      setBusy(false);
    }
  }

  addModeControls();
  addRecommendedBinPill();
  addHistoryPanel();
  setMode("photo");
  renderHistory();

  form.addEventListener("submit", function (event) {
    if (activeMode !== "text") return;
    event.preventEvent || event.preventDefault();
    event.stopImmediatePropagation();
    submitTextLookup();
  }, true);

  var nativeFetch = window.fetch;
  window.fetch = async function (url, options) {
    var response = await nativeFetch.apply(window, arguments);
    if (typeof url === "string" && url.indexOf("/api/analyze") !== -1 && response.ok) {
      var clone = response.clone();
      clone.json().then(function (data) {
        renderBin(data);
        saveHistory(normalizeHistoryEntry(data));
      }).catch(function () {});
    }
    return response;
  };
})();
