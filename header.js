document.writeln("<link rel='stylesheet' href='style.css'/>");
document.writeln(
  "<link rel='apple-touch-icon' sizes='180x180' href='data/favicon/apple-touch-icon.png'/>",
);
document.writeln(
  "<link rel='icon' type='image/png' sizes='32x32' href='data/favicon/favicon-32x32.png'/>",
);
document.writeln(
  "<link rel='icon' type='image/png' sizes='16x16' href='data/favicon/favicon-16x16.png'/>",
);
document.writeln("<link rel='manifest' href='data/favicon/site.webmanifest'/>");

// Light/dark theme: sets data-theme before first draw and
// wires up the .theme-toggle button that each page carries
// in its markup (created here if a page lacks one).
(function () {
  var STORAGE_KEY = "theme";
  var HLJS_LIGHT =
    "https://cdnjs.cloudflare.com/ajax/libs/highlight.js/11.11.1/styles/github.min.css";
  var HLJS_DARK =
    "https://cdnjs.cloudflare.com/ajax/libs/highlight.js/11.11.1/styles/github-dark.min.css";
  var THEME_COLORS = { light: "#eceff4", dark: "#2e3440" };

  var button = null;

  function storedTheme() {
    try {
      var value = window.localStorage.getItem(STORAGE_KEY);
      return value === "dark" || value === "light" ? value : null;
    } catch (error) {
      return null;
    }
  }

  function systemTheme() {
    return window.matchMedia("(prefers-color-scheme: dark)").matches
      ? "dark"
      : "light";
  }

  function currentTheme() {
    return document.documentElement.dataset.theme === "dark" ? "dark" : "light";
  }

  function syncThemeColorMeta(theme) {
    var meta = document.querySelector('meta[name="theme-color"]');
    if (!meta) {
      meta = document.createElement("meta");
      meta.setAttribute("name", "theme-color");
      document.head.appendChild(meta);
    }
    meta.setAttribute("content", THEME_COLORS[theme]);
  }

  function applyTheme(theme, persist) {
    document.documentElement.dataset.theme = theme;
    syncThemeColorMeta(theme);

    var hljsLink = document.getElementById("hljs-theme");
    if (hljsLink) {
      hljsLink.href = theme === "dark" ? HLJS_DARK : HLJS_LIGHT;
    }

    if (button) {
      var goingDark = theme !== "dark";
      button.textContent = goingDark ? "[-]" : "[+]";
      button.setAttribute("aria-pressed", String(!goingDark));
      button.setAttribute(
        "aria-label",
        goingDark ? "Switch to dark mode" : "Switch to light mode",
      );
      button.title = goingDark ? "Dark mode" : "Light mode";
    }

    if (persist) {
      try {
        window.localStorage.setItem(STORAGE_KEY, theme);
      } catch (error) {
        // Storage unavailable (e.g. private browsing); theme still applies
        // for this page load.
      }
    }
  }

  // Run immediately, before the body is parsed or rendered
  applyTheme(storedTheme() || systemTheme(), false);

  function initButton() {
    if (button || !document.body) return;
    button = document.querySelector(".theme-toggle");
    if (!button) {
      button = document.createElement("button");
      button.type = "button";
      button.className = "theme-toggle";
      document.body.appendChild(button);
    }
    button.addEventListener("click", function () {
      applyTheme(currentTheme() === "dark" ? "light" : "dark", true);
    });
    applyTheme(currentTheme(), false);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initButton);
  } else {
    initButton();
  }
})();
