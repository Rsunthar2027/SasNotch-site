// SasNotch site: device check, copy/email link, menu, videos, the island demo, gentle parallax.
// No cookies, no storage. Page views are counted by Vercel Web Analytics (see index.html).
(function () {
  "use strict";

  var SITE = "https://sasnotch.vercel.app/";
  var root = document.documentElement;
  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

  /* ---------- Mac or not? ---------- */

  // Returns a friendly device name for non-Mac visitors, or null on a Mac.
  // ?device=windows (or iphone, android...) forces it, for testing.
  function otherDevice() {
    var forced = new URLSearchParams(location.search).get("device");
    if (forced) {
      var names = { iphone: "an iPhone", ipad: "an iPad", android: "an Android device", windows: "a Windows PC", linux: "a Linux computer", chromebook: "a Chromebook" };
      return forced === "mac" ? null : names[forced.toLowerCase()] || "another device";
    }
    var ua = navigator.userAgent || "";
    var platform = (navigator.userAgentData && navigator.userAgentData.platform) || navigator.platform || "";
    if (/iPhone|iPod/.test(ua)) return "an iPhone";
    if (/iPad/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) return "an iPad";
    if (/Android/i.test(ua)) return "an Android device";
    if (/CrOS/.test(ua)) return "a Chromebook";
    if (/Windows/i.test(ua) || /^Win/i.test(platform)) return "a Windows PC";
    if (/Linux/i.test(ua) || /Linux/i.test(platform)) return "a Linux computer";
    return null;
  }

  var device = otherDevice();
  if (device) {
    root.classList.add("is-other");
    document.querySelectorAll("[data-device]").forEach(function (el) { el.textContent = device; });
  }

  /* ---------- Copy and email the link ---------- */

  var pageUrl = /^https?:$/.test(location.protocol) ? location.origin + "/" : SITE;
  var toast = document.querySelector("[data-toast]");
  var toastText = document.querySelector("[data-toast-text]");
  var toastLink = document.querySelector("[data-toast-link]");
  var toastTimer;

  // withLink shows the "Watch the 45s guide" link and keeps the toast up longer.
  function showToast(message, withLink) {
    if (!toast) return;
    toastText.textContent = message;
    toastLink.hidden = !withLink;
    toast.classList.add("is-shown");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(hideToast, withLink ? 9000 : 2600);
  }
  function hideToast() { toast.classList.remove("is-shown"); }
  if (toast) {
    // Hovering or focusing the link keeps the toast from vanishing under the pointer.
    toast.addEventListener("pointerenter", function () { clearTimeout(toastTimer); });
    toast.addEventListener("pointerleave", function () { toastTimer = setTimeout(hideToast, 2500); });
    toastLink.addEventListener("focus", function () { clearTimeout(toastTimer); });
  }

  // After a Mac download starts, offer the install video.
  document.querySelectorAll("[data-download]").forEach(function (link) {
    link.addEventListener("click", function () {
      showToast("Downloading… Need help installing?", true);
    });
  });

  function copyFallback(text) {
    var field = document.createElement("textarea");
    field.value = text;
    field.setAttribute("readonly", "");
    field.style.position = "fixed";
    field.style.opacity = "0";
    document.body.appendChild(field);
    field.select();
    var ok = false;
    try { ok = document.execCommand("copy"); } catch (e) { ok = false; }
    field.remove();
    return ok;
  }

  document.querySelectorAll("[data-copy]").forEach(function (button) {
    button.addEventListener("click", function () {
      var done = function () { showToast("Link copied. Open it on your Mac."); };
      var failed = function () { showToast(copyFallback(pageUrl) ? "Link copied. Open it on your Mac." : pageUrl); };
      if (navigator.clipboard && window.isSecureContext) {
        navigator.clipboard.writeText(pageUrl).then(done, failed);
      } else {
        failed();
      }
    });
  });

  document.querySelectorAll("[data-email]").forEach(function (link) {
    link.href = "mailto:?subject=" + encodeURIComponent("SasNotch for my Mac") +
      "&body=" + encodeURIComponent("Download SasNotch on my Mac: " + pageUrl);
  });

  /* ---------- Menu on small screens ---------- */

  var nav = document.querySelector(".nav");
  var menuButton = document.querySelector("[data-menu]");
  if (nav && menuButton) {
    var setMenu = function (open) {
      nav.classList.toggle("is-open", open);
      menuButton.setAttribute("aria-expanded", String(open));
    };
    menuButton.addEventListener("click", function () { setMenu(!nav.classList.contains("is-open")); });
    nav.querySelectorAll(".nav-links a").forEach(function (link) {
      link.addEventListener("click", function () { setMenu(false); });
    });
    document.addEventListener("keydown", function (event) {
      if (event.key === "Escape" && nav.classList.contains("is-open")) { setMenu(false); menuButton.focus(); }
    });
    document.addEventListener("click", function (event) {
      if (nav.classList.contains("is-open") && !nav.contains(event.target)) setMenu(false);
    });
  }

  /* ---------- Videos ---------- */

  var videos = {
    promo: document.getElementById("promo-video"),
    install: document.getElementById("install-video"),
    learn: document.getElementById("learn-video"),
    new: document.getElementById("new-video"),
    tour: document.getElementById("tour-video")
  };
  var allVideos = Object.keys(videos).map(function (key) { return videos[key]; }).filter(Boolean);

  // Posters load only when a video gets near the screen.
  var setPoster = function (video) {
    if (video.dataset.poster && !video.getAttribute("poster")) video.setAttribute("poster", video.dataset.poster);
  };
  if ("IntersectionObserver" in window) {
    var posterWatch = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) { setPoster(entry.target); posterWatch.unobserve(entry.target); }
      });
    }, { rootMargin: "200px 0px" });
    allVideos.forEach(function (video) { if (video !== videos.tour) posterWatch.observe(video); });
  } else {
    allVideos.forEach(setPoster);
  }

  // Only one video plays at a time.
  allVideos.forEach(function (video) {
    video.addEventListener("play", function () {
      allVideos.forEach(function (other) { if (other !== video && !other.paused) other.pause(); });
    });
  });

  // The shared helper: optionally scroll a video into view, jump to a time and play.
  // play() runs straight away, inside the click, so browsers allow sound; the seek
  // happens as soon as the video knows its length.
  function seekAndPlay(video, seconds, options) {
    if (!video) return;
    options = options || {};
    setPoster(video);
    if (options.scroll !== false) {
      var frame = video.closest(".video-frame") || video;
      frame.scrollIntoView({ behavior: reduceMotion.matches ? "auto" : "smooth", block: "center" });
    }
    var seek = function () {
      if (Math.abs(video.currentTime - seconds) > 0.25) video.currentTime = seconds;
    };
    if (video.readyState >= 1) seek(); else video.addEventListener("loadedmetadata", seek, { once: true });
    if (options.play === false) {
      if (video.readyState < 1) { video.preload = "metadata"; video.load(); }
      return;
    }
    var playing = video.play();
    if (playing && playing.catch) playing.catch(function () {});
  }

  // Links like #install-0:17 or #learn-0:20.
  var parseJump = function (hash) {
    var match = /^#(promo|install|learn|new)-(\d+):(\d{2})$/.exec(hash || "");
    return match ? { video: videos[match[1]], seconds: Number(match[2]) * 60 + Number(match[3]) } : null;
  };
  document.addEventListener("click", function (event) {
    var link = event.target.closest && event.target.closest('a[href^="#"]');
    if (!link) return;
    var jump = parseJump(link.getAttribute("href"));
    if (!jump || !jump.video) return;
    event.preventDefault();
    if (link.hasAttribute("data-toast-link")) hideToast();
    history.replaceState(null, "", link.getAttribute("href"));
    seekAndPlay(jump.video, jump.seconds);
  });
  // Arriving with such a link scrolls and cues the video, without starting sound unasked.
  var arrival = parseJump(location.hash);
  if (arrival && arrival.video) {
    window.addEventListener("load", function () { seekAndPlay(arrival.video, arrival.seconds, { play: false }); });
  }

  // Chapter buttons, and the active chapter following playback.
  var chapterGroups = {};
  document.querySelectorAll(".chapter[data-video]").forEach(function (button) {
    var key = button.dataset.video;
    (chapterGroups[key] = chapterGroups[key] || []).push(button);
    button.addEventListener("click", function () {
      seekAndPlay(videos[key], Number(button.dataset.t), { scroll: false });
    });
  });
  Object.keys(chapterGroups).forEach(function (key) {
    var video = videos[key];
    var buttons = chapterGroups[key];
    if (!video) return;
    var mark = function () {
      var active = null;
      buttons.forEach(function (button) { if (video.currentTime + 0.3 >= Number(button.dataset.t)) active = button; });
      buttons.forEach(function (button) {
        if (button === active) button.setAttribute("aria-current", "true"); else button.removeAttribute("aria-current");
      });
    };
    video.addEventListener("timeupdate", mark);
    video.addEventListener("seeked", mark);
  });

  // The tour modal: native <dialog> keeps the page behind it inert; Tab stays inside.
  var modal = document.getElementById("tour-modal");
  var opener = null;
  if (modal && modal.showModal) {
    var closeModal = function () { if (modal.open) modal.close(); };
    document.querySelectorAll("[data-tour]").forEach(function (button) {
      button.addEventListener("click", function () {
        opener = button;
        modal.showModal();
        modal.querySelector("[data-close]").focus();
        seekAndPlay(videos.tour, 0, { scroll: false });
      });
    });
    modal.querySelector("[data-close]").addEventListener("click", closeModal);
    modal.addEventListener("click", function (event) { if (event.target === modal) closeModal(); });
    modal.addEventListener("cancel", function () { videos.tour.pause(); });
    modal.addEventListener("close", function () {
      videos.tour.pause();
      if (opener) opener.focus();
    });
    modal.addEventListener("keydown", function (event) {
      if (event.key !== "Tab") return;
      var focusables = [modal.querySelector("[data-close]"), videos.tour];
      var first = focusables[0];
      var last = focusables[focusables.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    });
  } else if (modal) {
    // Very old browsers: send the tour button to the inline video instead.
    document.querySelectorAll("[data-tour]").forEach(function (button) {
      button.addEventListener("click", function () { seekAndPlay(videos.promo, 0); });
    });
  }

  /* ---------- The menu bar clock shows the visitor's own time ---------- */

  var clocks = document.querySelectorAll("[data-clock]");
  if (clocks.length) {
    var tickClock = function () {
      var now = new Date();
      var day = now.toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" });
      var time = now.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
      clocks.forEach(function (el) { el.textContent = day.replace(/,/g, "") + "  " + time; });
    };
    tickClock();
    setInterval(tickClock, 30000);
  }

  /* ---------- The island demo ---------- */
  // Mirrors SasNotch 1.2.0: hover opens it, a click keeps it open, Esc closes it.
  // The grid button and the tiles switch pages; the timer's Presets menu works.

  var island = document.getElementById("island");
  if (island) {
    var screenEl = island.closest(".screen");
    var toggle = island.querySelector("[data-isl-toggle]");
    var toggleLabel = island.querySelector("[data-isl-toggle-label]");
    var panes = island.querySelector(".isl-panes");
    var orbits = island.querySelectorAll(".isl-orbit");
    var menu = island.querySelector("[data-isl-menu]");
    var presetsButton = island.querySelector("[data-isl-presets]");
    var clock = island.querySelector("[data-isl-clock]");
    var startButton = island.querySelector("[data-isl-start]");
    var mark = island.querySelector("[data-isl-mark]");
    var ticks = island.querySelectorAll("[data-isl-ticks] i");
    var TALL = { grid: true, calendar: true, system: true };
    var pinned = false;
    var hovering = false;
    var closeTimer = null;
    var tourTimers = [];
    var minutes = 5;
    var remaining = 300;
    var countdown = null;

    var isOpen = function () { return island.dataset.open === "true"; };
    var setInert = function (value) {
      panes.inert = value;
      orbits.forEach(function (orbit) { orbit.inert = value; });
    };
    var showPane = function (name) {
      closeMenu();
      island.dataset.pane = name;
      if (screenEl) screenEl.classList.toggle("is-tall", isOpen() && !!TALL[name]);
    };
    var open = function (name) {
      clearTimeout(closeTimer);
      island.dataset.open = "true";
      toggle.setAttribute("aria-expanded", "true");
      toggleLabel.textContent = "Close the island demo";
      setInert(false);
      showPane(name || island.dataset.pane);
    };
    var close = function () {
      stopTour();
      closeMenu();
      pinned = false;
      island.dataset.open = "false";
      toggle.setAttribute("aria-expanded", "false");
      toggleLabel.textContent = "Open the island demo";
      setInert(true);
      if (screenEl) screenEl.classList.remove("is-tall");
    };
    var closeSoon = function (delay) {
      clearTimeout(closeTimer);
      closeTimer = setTimeout(function () {
        if (!hovering && !pinned && !island.contains(document.activeElement)) close();
      }, delay);
    };
    var stopTour = function () {
      tourTimers.forEach(clearTimeout);
      tourTimers = [];
    };

    // Timer: the ruler shows 1 to 20 minutes, the clock any preset.
    var paintTimer = function () {
      var m = Math.floor(remaining / 60);
      clock.textContent = String(m).padStart(2, "0") + ":" + String(remaining % 60).padStart(2, "0");
      var shown = Math.min(Math.max(minutes, 1), 20);
      ticks.forEach(function (tick, i) { tick.classList.toggle("on", i < shown); });
      mark.style.left = ((shown - 1) / 19 * 100).toFixed(1) + "%";
    };
    var setMinutes = function (value) {
      minutes = value;
      remaining = value * 60;
      stopCountdown();
      paintTimer();
    };
    var stopCountdown = function () {
      clearInterval(countdown);
      countdown = null;
      startButton.textContent = "Start";
    };
    startButton.addEventListener("click", function () {
      if (countdown) { stopCountdown(); return; }
      startButton.textContent = "Pause";
      countdown = setInterval(function () {
        remaining = remaining > 0 ? remaining - 1 : minutes * 60;
        paintTimer();
      }, 1000);
    });

    var openMenu = function () {
      menu.classList.add("is-open");
      presetsButton.setAttribute("aria-expanded", "true");
      var first = menu.querySelector("button");
      if (first) first.focus();
    };
    function closeMenu() {
      if (!menu.classList.contains("is-open")) return;
      menu.classList.remove("is-open");
      presetsButton.setAttribute("aria-expanded", "false");
    }
    presetsButton.addEventListener("click", function (event) {
      event.stopPropagation();
      if (menu.classList.contains("is-open")) closeMenu(); else openMenu();
    });
    menu.querySelectorAll("[data-isl-preset]").forEach(function (item) {
      item.addEventListener("click", function () {
        setMinutes(Number(item.dataset.islPreset));
        closeMenu();
        presetsButton.focus();
      });
    });
    menu.addEventListener("keydown", function (event) {
      var items = Array.prototype.slice.call(menu.querySelectorAll("button"));
      var i = items.indexOf(document.activeElement);
      if (event.key === "ArrowDown") { event.preventDefault(); items[(i + 1) % items.length].focus(); }
      if (event.key === "ArrowUp") { event.preventDefault(); items[(i - 1 + items.length) % items.length].focus(); }
    });

    island.querySelectorAll("[data-isl-go]").forEach(function (button) {
      button.addEventListener("click", function () {
        stopTour();
        pinned = true;
        showPane(button.dataset.islGo);
      });
    });
    island.querySelectorAll("[data-isl-tick]").forEach(function (button) {
      button.addEventListener("click", function () {
        var done = button.getAttribute("aria-pressed") !== "true";
        button.setAttribute("aria-pressed", String(done));
        button.parentElement.classList.toggle("is-done", done);
      });
    });

    var pinnedAtDown = false;
    toggle.addEventListener("click", function (event) {
      // A pointer click pins it first; a second click on the notch closes it.
      var wasPinned = event.detail ? pinnedAtDown : pinned;
      if (isOpen() && wasPinned) { close(); return; }
      stopTour();
      pinned = true;
      open();
    });
    island.addEventListener("pointerenter", function (event) {
      if (event.pointerType === "touch") return;
      hovering = true;
      if (!isOpen()) open();
    });
    island.addEventListener("pointerleave", function (event) {
      if (event.pointerType === "touch") return;
      hovering = false;
      closeSoon(700);
    });
    island.addEventListener("pointerdown", function () { pinnedAtDown = pinned && isOpen(); stopTour(); pinned = true; });
    island.addEventListener("keydown", function (event) {
      if (event.key !== "Escape") return;
      if (menu.classList.contains("is-open")) { closeMenu(); presetsButton.focus(); return; }
      close();
      toggle.focus();
    });
    document.addEventListener("pointerdown", function (event) {
      if (isOpen() && pinned && !island.contains(event.target)) close();
    });

    setInert(true);
    paintTimer();

    // The dock under the Mac picks the island's page, and follows it when a tile or button changes it.
    var CAPTIONS = {
      controls: ["Everything, one hover away.", "Music, volume, brightness, Keep Awake and Focus in one glass panel."],
      grid: ["Twelve tiles to start.", "Each one opens with its own ⌥⌘ shortcut, or from the round buttons around the island."],
      calendar: ["Your day at a glance.", "The month, the next seven days, and reminders you can tick off right there."],
      timer: ["Timers with presets.", "Focus, Break and Deep Work are one click away. Add up to 12 of your own."],
      music: ["What's playing, right there.", "Skip, pause and see how long is left without leaving what you're doing."],
      system: ["Your Mac, at a glance.", "CPU, memory, battery, network and power, live in the notch."],
      files: ["Files, parked in the notch.", "Drag one here from your desktop. It stays on your computer: this page never uploads it."]
    };
    var dockButtons = document.querySelectorAll("[data-dock]");
    var caption = document.querySelector("[data-dock-caption]");
    var syncDock = function (name) {
      dockButtons.forEach(function (b) { b.setAttribute("aria-pressed", String(b.dataset.dock === name)); });
      var text = CAPTIONS[name];
      if (text && caption) caption.innerHTML = "<b>" + text[0] + "</b> " + text[1];
    };
    var baseShow = showPane;
    showPane = function (name) { baseShow(name); syncDock(name); };
    // Arrow keys move along the dock, like a toolbar.
    var dockList = Array.prototype.slice.call(dockButtons);
    dockList.forEach(function (b, i) {
      b.addEventListener("keydown", function (event) {
        var step = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
        if (!step) return;
        event.preventDefault();
        var next = dockList[(i + step + dockList.length) % dockList.length];
        next.focus();
        next.click();
      });
    });
    dockButtons.forEach(function (b) {
      b.addEventListener("click", function () {
        stopTour();
        pinned = true;
        if (!isOpen()) open(b.dataset.dock); else showPane(b.dataset.dock);
      });
    });

    // Drop a file on the notch: it lands on the shelf, like the app's. Nothing is uploaded or kept.
    var shelf = island.querySelector("[data-isl-shelf]");
    var shelfEmpty = island.querySelector("[data-isl-shelf-empty]");
    var screenArea = island.closest(".screen");
    var dragDepth = 0;
    var hasFiles = function (event) {
      return event.dataTransfer && Array.prototype.indexOf.call(event.dataTransfer.types || [], "Files") >= 0;
    };
    var sizeText = function (bytes) {
      if (bytes < 1024) return bytes + " B";
      if (bytes < 1048576) return Math.round(bytes / 1024) + " KB";
      return (bytes / 1048576).toFixed(bytes < 10485760 ? 1 : 0) + " MB";
    };
    var addFile = function (file) {
      var item = document.createElement("div");
      item.className = "isl-file";
      var ext = document.createElement("span");
      ext.className = "isl-file-ext";
      var dot = file.name.lastIndexOf(".");
      ext.textContent = dot > 0 ? file.name.slice(dot + 1, dot + 5) : "file";
      var name = document.createElement("b");
      name.textContent = file.name;
      var size = document.createElement("small");
      size.textContent = sizeText(file.size);
      item.appendChild(ext); item.appendChild(name); item.appendChild(size);
      if (shelfEmpty && shelfEmpty.parentNode) shelfEmpty.remove();
      shelf.insertBefore(item, shelf.firstChild);
      while (shelf.children.length > 4) shelf.removeChild(shelf.lastChild);
    };
    window.addEventListener("dragenter", function (event) {
      if (!hasFiles(event)) return;
      dragDepth += 1;
      if (dragDepth === 1) { stopTour(); pinned = true; island.classList.add("is-dragging"); if (!isOpen()) open("files"); else showPane("files"); }
    });
    window.addEventListener("dragleave", function (event) {
      if (!hasFiles(event)) return;
      dragDepth = Math.max(0, dragDepth - 1);
      if (!dragDepth) island.classList.remove("is-dragging");
    });
    window.addEventListener("dragover", function (event) { if (hasFiles(event)) event.preventDefault(); });
    window.addEventListener("drop", function (event) {
      if (!hasFiles(event)) return;
      event.preventDefault();
      dragDepth = 0;
      island.classList.remove("is-dragging");
      if (!screenArea || !screenArea.contains(event.target)) return;
      Array.prototype.slice.call(event.dataTransfer.files, 0, 4).forEach(addFile);
    });

    // The island is the product shot: it opens as the page arrives and stays open.
    var later = function (fn, ms) { tourTimers.push(setTimeout(fn, ms)); };
    later(function () { pinned = true; open("controls"); }, reduceMotion.matches ? 0 : 650);
  }

})();
