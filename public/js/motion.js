// SasNotch site: the motion layer. The feature tour beside the pinned Mac, the glass and wallpaper
// switches, the hero headline, the pointer depth in the hero, the dock's magnification, the statement
// that lights up as you scroll, and the tool ticker. Everything rests under reduced motion.
(function () {
  "use strict";

  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var finePointer = window.matchMedia("(hover: hover) and (pointer: fine)").matches;

  /* ---------- The tour: a second island, cloned from the hero's, follows the chapters ---------- */

  var heroIsland = document.getElementById("island");
  var slot = document.querySelector("[data-tour-slot]");
  var steps = document.querySelectorAll("[data-tour-pane]");
  var tourIsland = null;
  if (heroIsland && slot && steps.length) {
    tourIsland = heroIsland.cloneNode(true);
    tourIsland.removeAttribute("id");
    tourIsland.querySelectorAll("[id]").forEach(function (el) { el.removeAttribute("id"); });
    tourIsland.querySelectorAll("[aria-controls]").forEach(function (el) { el.removeAttribute("aria-controls"); });
    tourIsland.inert = true;
    tourIsland.setAttribute("aria-hidden", "true");
    tourIsland.dataset.open = "true";
    tourIsland.dataset.pane = "controls";
    slot.appendChild(tourIsland);
    var tourMenu = tourIsland.querySelector(".isl-menu");
    var firstPreset = tourMenu && tourMenu.querySelector("button");

    var setStep = function (step) {
      steps.forEach(function (s) { s.classList.toggle("is-active", s === step); });
      var pane = step.dataset.tourPane;
      tourIsland.dataset.pane = pane;
      tourIsland.classList.toggle("no-orbits", pane === "notice");
      if (tourMenu) tourMenu.classList.toggle("is-open", pane === "timer");
      if (firstPreset) firstPreset.classList.toggle("is-hot", pane === "timer");
    };
    setStep(steps[0]);
    if ("IntersectionObserver" in window) {
      var watch = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) { if (entry.isIntersecting) setStep(entry.target); });
      }, { rootMargin: "-45% 0px -45% 0px" });
      steps.forEach(function (s) { watch.observe(s); });
    }
  }

  // Glass styles and wallpapers, as in Settings › General.
  var tourScreen = document.querySelector("[data-tour-screen]");
  var pressOne = function (buttons, chosen) {
    buttons.forEach(function (b) { b.setAttribute("aria-pressed", String(b === chosen)); });
  };
  var glassButtons = document.querySelectorAll("[data-glass]");
  glassButtons.forEach(function (b) {
    b.addEventListener("click", function () {
      pressOne(glassButtons, b);
      if (!tourIsland) return;
      tourIsland.classList.toggle("glass-regular", b.dataset.glass === "regular");
      tourIsland.classList.toggle("glass-clear", b.dataset.glass === "clear");
    });
  });
  var wallButtons = document.querySelectorAll("[data-wallpaper]");
  wallButtons.forEach(function (b) {
    b.addEventListener("click", function () {
      pressOne(wallButtons, b);
      if (!tourScreen) return;
      tourScreen.classList.remove("wp-forest", "wp-dusk", "wp-snow");
      tourScreen.classList.add("wp-" + b.dataset.wallpaper);
    });
  });

  /* ---------- Words: the hero headline rises in, the statement lights up as you scroll ---------- */

  // Wraps each word of an element's text in <span class="w"><span class="w-i">…</span></span>,
  // keeping inner elements (like the nowrap span) in place.
  function splitWords(root) {
    var words = [];
    var walk = function (node) {
      Array.prototype.slice.call(node.childNodes).forEach(function (child) {
        if (child.nodeType === 3) {
          var parts = child.textContent.split(/(\s+)/);
          var frag = document.createDocumentFragment();
          parts.forEach(function (part) {
            if (!part) return;
            if (/^\s+$/.test(part)) { frag.appendChild(document.createTextNode(part)); return; }
            var outer = document.createElement("span");
            outer.className = "w";
            var inner = document.createElement("span");
            inner.className = "w-i";
            inner.textContent = part;
            outer.appendChild(inner);
            frag.appendChild(outer);
            words.push(inner);
          });
          child.parentNode.replaceChild(frag, child);
        } else if (child.nodeType === 1) {
          walk(child);
        }
      });
    };
    walk(root);
    return words;
  }

  if (!reduce) {
    var h1 = document.querySelector(".hero h1");
    if (h1) {
      var label = h1.textContent;
      h1.setAttribute("aria-label", label.replace(/\s+/g, " ").trim());
      splitWords(h1).forEach(function (w, i) {
        w.setAttribute("aria-hidden", "true");
        w.style.setProperty("--i", String(i));
      });
      h1.classList.add("is-split");
    }

    var statement = document.querySelector(".statement");
    if (statement && window.CSS && CSS.supports("animation-timeline: view()")) {
      var label2 = statement.textContent.replace(/\s+/g, " ").trim();
      var words = splitWords(statement);
      statement.setAttribute("aria-label", label2);
      words.forEach(function (w) { w.setAttribute("aria-hidden", "true"); });
      // Only the first sentence lights up, from the grey of the rest to cream; the grey half stays grey.
      words = words.filter(function (w) { return w.parentNode.parentNode === statement; });
      var n = words.length;
      words.forEach(function (w, i) {
        var start = 10 + (i / n) * 30;
        w.style.setProperty("animation-range", "cover " + start.toFixed(1) + "% cover " + (start + 8).toFixed(1) + "%");
      });
      statement.classList.add("is-lit");
    }
  }

  /* ---------- Depth: the forest in the hero follows the pointer a little ---------- */

  var heroScreen = document.querySelector(".hero .screen");
  if (heroScreen && finePointer && !reduce) {
    var depthLayers = [
      [heroScreen.querySelector(".stars"), 3],
      [heroScreen.querySelector(".moon"), 6],
      [heroScreen.querySelector(".layer-far"), 8],
      [heroScreen.querySelector(".mist-a"), 10],
      [heroScreen.querySelector(".layer-mid"), 14],
      [heroScreen.querySelector(".layer-near"), 20],
      [heroScreen.querySelector(".peek"), 26]
    ].filter(function (pair) { return pair[0]; });
    var target = { x: 0, y: 0 }, now = { x: 0, y: 0 }, running = false;
    var frame = function () {
      now.x += (target.x - now.x) * .08;
      now.y += (target.y - now.y) * .08;
      depthLayers.forEach(function (pair) {
        pair[0].style.translate = (-now.x * pair[1]).toFixed(2) + "px " + (-now.y * pair[1] * .5).toFixed(2) + "px";
      });
      if (Math.abs(target.x - now.x) > .002 || Math.abs(target.y - now.y) > .002) requestAnimationFrame(frame);
      else running = false;
    };
    var kick = function () { if (!running) { running = true; requestAnimationFrame(frame); } };
    heroScreen.addEventListener("pointermove", function (event) {
      var r = heroScreen.getBoundingClientRect();
      target.x = (event.clientX - r.left) / r.width * 2 - 1;
      target.y = (event.clientY - r.top) / r.height * 2 - 1;
      kick();
    });
    heroScreen.addEventListener("pointerleave", function () { target.x = 0; target.y = 0; kick(); });
  }

  /* ---------- The dock magnifies under the pointer, like the Mac's ---------- */

  var dock = document.querySelector(".dock");
  if (dock && finePointer && !reduce && window.innerWidth > 760) {
    var icons = Array.prototype.slice.call(dock.querySelectorAll(".dock-btn"));
    var px = null, dockQueued = false;
    var paintDock = function () {
      dockQueued = false;
      icons.forEach(function (btn) {
        var ico = btn.querySelector(".dock-ico");
        if (px === null) { ico.style.transform = ""; return; }
        var r = btn.getBoundingClientRect();
        var d = Math.abs(px - (r.left + r.width / 2));
        var s = 1 + .55 * Math.max(0, 1 - d / 150);
        ico.style.transform = "translateY(" + (-(s - 1) * 14).toFixed(2) + "px) scale(" + s.toFixed(3) + ")";
      });
    };
    var queueDock = function () { if (!dockQueued) { dockQueued = true; requestAnimationFrame(paintDock); } };
    dock.addEventListener("pointermove", function (event) { px = event.clientX; queueDock(); });
    dock.addEventListener("pointerleave", function () { px = null; queueDock(); });
    dock.classList.add("is-magnifying");
  }

  /* ---------- The tool ticker: pauses on hover, on focus, and with its button ---------- */

  var ticker = document.querySelector("[data-ticker]");
  var tickerButton = document.querySelector("[data-ticker-toggle]");
  if (ticker && tickerButton) {
    var setPaused = function (paused) {
      ticker.classList.toggle("is-paused", paused);
      tickerButton.setAttribute("aria-pressed", String(paused));
      tickerButton.querySelector("[data-ticker-label]").textContent = paused ? "Play" : "Pause";
    };
    setPaused(reduce);
    tickerButton.addEventListener("click", function () { setPaused(!ticker.classList.contains("is-paused")); });
  }
})();
