// SasNotch video studio. window.render(t) draws the frame at t seconds; render.mjs captures it.
// Everything is a function of t, so a render is the same every time.
(function () {
  "use strict";

  var VIDEO = new URLSearchParams(location.search).get("video") || "promo";
  var stage = document.getElementById("stage");
  var layer = document.getElementById("layer");
  var cursor = document.getElementById("cursor");
  var ring = document.getElementById("ring");
  var fade = document.getElementById("fade");
  var slot = document.getElementById("island-slot");
  var isl, panel, rest, panes = {}, orbits;

  /* ---------- Small helpers ---------- */

  var clamp = function (v, a, b) { return Math.min(b, Math.max(a, v)); };
  var lerp = function (a, b, p) { return a + (b - a) * p; };
  var prog = function (t, start, dur) { return clamp((t - start) / dur, 0, 1); };
  var easeOut = function (p) { return 1 - Math.pow(1 - p, 3); };
  var easeInOut = function (p) { return p < .5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2; };
  var $ = function (sel, root) { return (root || stage).querySelector(sel); };
  var html = function (markup) { var d = document.createElement("div"); d.innerHTML = markup.trim(); return d.firstElementChild; };
  var add = function (markup) { var el = html(markup); layer.appendChild(el); return el; };

  // Fade an element in at tIn and out at tOut, rising a little as it arrives.
  function show(el, t, tIn, tOut, rise) {
    rise = rise == null ? 14 : rise;
    var a = easeOut(prog(t, tIn, .45));
    var b = tOut == null ? 0 : prog(t, tOut, .3);
    el.style.opacity = String(a * (1 - b));
    el.style.translate = "0 " + ((1 - a) * rise).toFixed(2) + "px";
    el.style.visibility = a * (1 - b) > .001 ? "visible" : "hidden";
  }
  function typed(text, t, start, cps) {
    return text.slice(0, clamp(Math.floor((t - start) * (cps || 12)), 0, text.length));
  }
  function center(sel) {
    var el = typeof sel === "string" ? stage.querySelector(sel) : sel;
    var r = el.getBoundingClientRect();
    return [r.left + r.width / 2, r.top + r.height / 2];
  }

  /* ---------- The island, cloned from the site ---------- */

  var SIZES = {
    closed: [228, 32, 16], grid: [406, 241, 26], controls: [406, 163, 26], calendar: [406, 262, 26],
    timer: [406, 104, 24], music: [406, 124, 24], system: [406, 228, 26], mirror: [406, 262, 26],
    terminal: [406, 186, 26], notice: [330, 74, 22]
  };

  function mountIsland(doc) {
    stage.appendChild(doc.querySelector(".sprite").cloneNode(true));
    isl = doc.getElementById("island").cloneNode(true);
    isl.removeAttribute("id");
    slot.appendChild(isl);
    panel = $(".isl-panel", isl);
    rest = $(".isl-rest", isl);
    isl.querySelectorAll(".isl-pane").forEach(function (p) { panes[p.dataset.name] = p; });
    orbits = isl.querySelectorAll(".isl-orbit");
    var menu = $(".isl-menu", isl);
    menu.classList.add("studio-menu");
  }

  // keys: [{t, open, pane, orbits}] in time order.
  function drawIsland(keys, t) {
    var k = 0;
    for (var i = 0; i < keys.length; i++) if (keys[i].t <= t) k = i;
    var cur = keys[k], prev = keys[k - 1] || cur;
    var since = t - cur.t;
    var p = easeOut(prog(t, cur.t, .5));
    var a = SIZES[prev.open ? prev.pane : "closed"], b = SIZES[cur.open ? cur.pane : "closed"];
    isl.style.setProperty("--isl-w", lerp(a[0], b[0], p).toFixed(2) + "px");
    isl.style.setProperty("--isl-h", lerp(a[1], b[1], p).toFixed(2) + "px");
    isl.style.setProperty("--isl-r", lerp(a[2], b[2], p).toFixed(2) + "px");
    var glass = cur.open || (prev.open && p < .55);
    isl.dataset.open = glass ? "true" : "false";
    isl.dataset.pane = cur.open ? cur.pane : prev.pane;
    rest.style.opacity = glass ? "0" : String(prog(t, cur.t + .25, .2));
    Object.keys(panes).forEach(function (name) {
      var o = 0;
      if (cur.open && name === cur.pane) o = prev.open && prev.pane === name ? 1 : easeOut(prog(since, .12, .25));
      else if (prev.open && name === prev.pane) o = 1 - prog(since, 0, .18);
      panes[name].style.opacity = String(o);
    });
    var curOrb = cur.open && cur.orbits !== false, prevOrb = prev.open && prev.orbits !== false;
    var orb = curOrb ? (prevOrb ? 1 : easeOut(prog(since, .15, .25))) : (prevOrb ? 1 - prog(since, 0, .2) : 0);
    orbits.forEach(function (o) { o.style.opacity = String(orb); o.style.transform = "scale(" + lerp(.9, 1, orb) + ")"; });
  }

  /* ---------- Pointer ---------- */

  // path: [{t, at: [x, y] | selector}], clicks: [t]
  function drawCursor(path, clicks, t) {
    if (!path.length || t < path[0].t - .01) { cursor.style.opacity = "0"; ring.style.opacity = "0"; return; }
    var k = 0;
    for (var i = 0; i < path.length; i++) if (path[i].t <= t) k = i;
    var pos = function (kf) { return typeof kf.at === "string" ? center(kf.at) : kf.at; };
    var x, y, here = pos(path[k]);
    if (k + 1 < path.length) {
      var next = path[k + 1], there = pos(next);
      var start = next.from != null ? next.from : Math.max(path[k].t, next.t - (next.move || .9));
      var q = easeInOut(prog(t, start, next.t - start));
      x = lerp(here[0], there[0], q); y = lerp(here[1], there[1], q);
    } else { x = here[0]; y = here[1]; }
    var hidden = path[k].hide;
    cursor.style.opacity = hidden ? "0" : "1";
    var press = 1;
    var ringO = 0, ringS = 1;
    clicks.forEach(function (c) {
      var d = t - c;
      if (d >= 0 && d < .14) press = .86;
      if (d >= 0 && d < .4) { ringO = 1 - d / .4; ringS = .6 + d * 2; }
    });
    cursor.style.transform = "translate(" + (x - 2).toFixed(1) + "px," + (y - 2).toFixed(1) + "px) scale(" + press + ")";
    ring.style.left = x + "px"; ring.style.top = y + "px";
    ring.style.opacity = String(ringO * .9);
    ring.style.transform = "scale(" + ringS + ")";
  }

  function drawFade(t, total) {
    var o = 1 - prog(t, 0, .5);
    o = Math.max(o, prog(t, total - .6, .6));
    fade.style.opacity = String(o);
  }

  /* ---------- Shared pieces ---------- */

  function cap(title, sub, cls) {
    return add('<div class="cap ' + (cls || "") + '"><h1>' + title + "</h1>" + (sub ? "<p>" + sub + "</p>" : "") + "</div>");
  }
  var SIDEBAR = [
    ["Essentials", ["General", "Menu bar", "Features", "Dynamic Island", "Monitor"]],
    ["Utilities", ["Camera preview"]],
    ["Sound", ["Volume mixer"]],
    ["Energy and display", ["Keep awake", "Displays"]],
    ["Windows and Dock", ["Window switcher", "Window layout"]],
    ["Files", ["Clipboard history", "Shelf"]],
    ["App", ["Keyboard shortcuts", "Advanced", "About", "What's New"]]
  ];
  function settingsWin(selected, body, cls) {
    var side = SIDEBAR.map(function (g) {
      return "<h6>" + g[0] + "</h6>" + g[1].map(function (n) {
        return '<a data-side="' + n + '" class="' + (n === selected ? "is-sel" : "") + '"><i></i>' + n.replace("'", "&#39;") + "</a>";
      }).join("");
    }).join("");
    return add('<div class="win ' + (cls || "") + '"><div class="win-bar"><i></i><i></i><i></i><b>SasNotch Settings</b></div>' +
      '<div class="side"><div class="search"><svg viewBox="0 0 24 24"><circle cx="10.5" cy="10.5" r="6"/><path d="M15 15l5 5"/></svg><span data-q>Search settings</span></div>' + side + "</div>" +
      '<div class="pane-body">' + body + "</div></div>");
  }
  var row = function (name, desc, end) { return '<div class="row"><div><b>' + name + "</b><small>" + desc + "</small></div>" + end + "</div>"; };
  var lock = '<span class="lock"></span>';
  var tog = function (on, attr) { return '<span class="tog' + (on ? " on" : "") + '" ' + (attr || "") + "></span>"; };
  function featuresBody() {
    return "<h2>Features</h2><p class=\"sub\">Install only what you use. Whatever you uninstall disappears from the whole app and stops loading.</p>" +
      '<div class="card"><div class="card-h"><div><b>Island</b><small>The island\'s 12 tiles. They stay installed; each tile\'s own settings can still hide it.</small></div><span class="count">16/16<i style="--v:100%"></i></span></div>' +
      row("Calendar", "Browse the month and your upcoming appointments in the Dynamic Island.", lock) +
      row("Timer", "Timers, a stopwatch and focused work sessions in the Dynamic Island.", lock) + "</div>" +
      '<div class="card"><div class="card-h"><div><b>More tools</b><small>Turn on the ones you want. Each keeps its settings when turned off.</small></div><span class="count" data-more-count>4/12<i style="--v:33%" data-more-bar></i></span></div>' +
      row("Window switcher", "Switch apps and windows with previews", tog(true)) +
      row("Window layout", "Arrange windows with shortcuts or edge snapping", tog(true)) +
      row("Keep awake", "Keep the Mac awake on demand", tog(true)) +
      row("Displays", "Brightness and power controls for every display", tog(true)) +
      row("Screenshot", "Captures an area, window or screen and annotates it", tog(false)) +
      row("Color picker", "Pick any color on screen", tog(false, "data-picker")) + "</div>" +
      '<div class="card"><div class="card-h"><div><b>Advanced features</b><small>Everything else, installed only when you choose it.</small></div><span class="count">›</span></div></div>';
  }
  function generalBody() {
    return '<h2>General</h2><div class="card" style="margin-top:12px"><div class="card-h"><div><b>Liquid Glass</b><small>See-through, glass-like panels.</small></div></div>' +
      row("Other windows and panels", "", tog(true)) + row("Dynamic Island", "", tog(true)) +
      '<div class="row"><div><b>Glass style</b></div><span class="seg" data-seg><span class="on">Light</span><span>Regular</span><span>Extra clear</span></span></div>' +
      '<p class="sub" style="margin:6px 0 0">Light keeps what\'s behind the island in view. Regular is the most readable. Extra clear shows the most, but text can be hard to read over bright windows.</p></div>';
  }
  function chargeBody() {
    return '<h2>Dynamic Island</h2><p class="sub">Layout · Content · <b style="color:#fff">Activity</b> · Behavior</p>' +
      '<div class="card"><div class="card-h"><div><b>Charge limit</b></div></div>' +
      '<div class="row"><div><b>Remind me to unplug</b><small>When the Mac is plugged in at or above this level, you get a notification and a battery notice, once per charge.</small></div>' + tog(false, "data-charge-tog") + "</div>" +
      '<div data-charge-more><div class="row"><div><b>Limit</b></div><b data-charge-pct>80%</b></div><div class="slider"><i style="width:60%"></i><b style="left:60%"></b></div>' +
      '<p class="sub" style="margin:8px 0 0">SasNotch can\'t stop your Mac from charging. It tells you when to unplug.</p><span class="btnlike">Open Battery Settings</span></div></div>';
  }
  function endCard(fine) {
    return add('<div class="end"><div class="logo"><svg viewBox="100 180 824 790"><path fill-rule="evenodd" d="M110 960C115 810 160 720 250 676C290 656 318 632 338 604C332 590 328 578 322 560C340 570 352 576 362 580C316 470 346 306 492 292L506 258L530 292C678 306 708 470 662 580C672 576 684 570 702 560C696 578 692 590 686 604C706 632 734 656 774 676C864 720 909 810 914 960ZM398 474C440 462 486 470 512 494C538 470 584 462 626 474C644 560 604 654 512 660C420 654 380 560 398 474Z"/><circle cx="460" cy="534" r="30"/><circle cx="564" cy="534" r="30"/><ellipse cx="512" cy="600" rx="50" ry="26"/></svg></div>' +
      "<h1>SasNotch</h1><p>" + fine[0] + '</p><div class="dl">Download free for Mac</div><div class="url">sasnotch.vercel.app</div><div class="fine">Free · Open source · macOS 14+ · Apple Silicon</div></div>');
  }

  // Island state that isn't size: timer, reminders, menus, terminal.
  function timerState(t, presetAt, minutes, startAt) {
    var clock = $("[data-isl-clock]", isl), btn = $("[data-isl-start]", isl);
    var m = presetAt != null && t >= presetAt ? minutes : 5;
    var secs = m * 60;
    if (startAt != null && t >= startAt) secs = Math.max(0, secs - Math.floor(t - startAt));
    clock.textContent = String(Math.floor(secs / 60)).padStart(2, "0") + ":" + String(secs % 60).padStart(2, "0");
    btn.textContent = startAt != null && t >= startAt ? "Pause" : "Start";
    var shown = Math.min(m, 20);
    isl.querySelectorAll("[data-isl-ticks] i").forEach(function (tick, i) { tick.classList.toggle("on", i < shown); });
    $("[data-isl-mark]", isl).style.left = ((shown - 1) / 19 * 100).toFixed(1) + "%";
  }
  function menuState(t, openAt, closeAt, hotIndex, hotAt) {
    var menu = $(".isl-menu", isl);
    var o = t >= openAt && t < closeAt ? 1 : 0;
    menu.style.opacity = String(o);
    menu.querySelectorAll("button").forEach(function (b, i) { b.classList.toggle("is-hot", i === hotIndex && t >= hotAt && o); });
  }
  function tick(t, at) {
    var r = isl.querySelector(".isl-rem");
    r.classList.toggle("is-done", t >= at);
  }

  /* ---------- The three videos ---------- */

  var VIDEOS = {};

  // Promo, 35 s
  VIDEOS.promo = { duration: 35, build: function () {
    var c = [
      cap("Stranded in the woods.", "Your Mac has room for one more app."),
      cap("Meet SasNotch.", "Point at the notch and a glass island opens."),
      cap("Every tile, one click away.", "Twelve of them, each with its own ⌥⌘ shortcut."),
      cap("Your day at a glance.", "Tick off reminders right there."),
      cap("Timers, with presets.", "Focus, Break, Deep Work, or your own."),
      cap("Heads-ups when it matters.", "Charging, headphones, Focus, and a nudge to unplug.")
    ];
    var feat = cap("Simple to start.", "12 tiles and four tools. Over 70 more when you want them.", "left");
    var win = settingsWin("Features", featuresBody());
    var end = endCard(["The one app worth packing."]);
    var keys = [
      { t: 0, open: false, pane: "controls" },
      { t: 4.4, open: true, pane: "controls" },
      { t: 8.3, open: true, pane: "grid" },
      { t: 12.9, open: true, pane: "calendar" },
      { t: 17.4, open: true, pane: "timer" },
      { t: 21.6, open: false, pane: "timer" },
      { t: 22.7, open: true, pane: "notice", orbits: false },
      { t: 25.3, open: false, pane: "notice" }
    ];
    var clicks = [8.1, 12.7, 14.6, 17.2, 18.6, 19.6, 20.3];
    var path = [
      { t: 2.2, at: [900, 430] },
      { t: 4.3, at: [700, 18], move: 1.6 },
      { t: 8.1, at: ".isl-orbit-left [data-isl-go=grid]", move: 1.1 },
      { t: 9.6, at: [560, 120], move: .9 },
      { t: 10.8, at: [800, 190], move: 1 },
      { t: 12.7, at: ".isl-tile[data-isl-go=calendar]", move: 1.1 },
      { t: 14.6, at: ".isl-rem button", move: .9 },
      { t: 17.2, at: ".isl-orbit-left [data-isl-go=timer]", move: 1.4 },
      { t: 18.6, at: "[data-isl-presets]", move: 1 },
      { t: 19.6, at: "[data-isl-preset='25']", move: .7 },
      { t: 20.3, at: "[data-isl-start]", move: .6 },
      { t: 21.4, at: [980, 420], move: 1 },
      { t: 25.6, at: [980, 420], hide: true }
    ];
    return function (t) {
      drawIsland(keys, t);
      show(c[0], t, .6, 3.9); show(c[1], t, 4.7, 7.9); show(c[2], t, 8.6, 12.4); show(c[3], t, 13.2, 16.9);
      show(c[4], t, 17.7, 21.3); show(c[5], t, 22.4, 25.1);
      show(win, t, 25.5, 30.2, 24); show(feat, t, 25.8, 30.2);
      show(end, t, 30.4, null, 10);
      tick(t, 14.65);
      timerState(t, 19.6, 25, 20.3);
      menuState(t, 18.65, 19.75, 0, 19.3);
      drawCursor(path, clicks, t);
      drawFade(t, 35);
    };
  } };

  // What's new in 1.2, 32 s
  VIDEOS["whats-new"] = { duration: 32, build: function () {
    var title = add('<div class="cap title" style="top:300px"><span class="eyebrow">SasNotch 1.2</span><h1>What\'s new</h1></div>');
    var c = [
      cap("Liquid Glass", "On macOS 26 the island is glass. Light, Regular or Extra clear.", "left"),
      cap("Timer presets", "Focus, Break and Deep Work, plus up to 12 of your own."),
      cap("Selfies in Mirror", "The camera button copies the picture. Paste it anywhere."),
      cap("A reminder to unplug", "Pick a limit, and SasNotch tells you when you reach it.", "left"),
      cap("A Terminal tab", "Quick commands from the island. Off by default, under Advanced."),
      cap("A simpler start", "New installs get 12 tiles and four tools. The rest wait on the Features page.", "left")
    ];
    var gen = settingsWin("General", generalBody(), "low");
    var chg = settingsWin("Dynamic Island", chargeBody());
    var feats = settingsWin("Features", featuresBody());
    var keys = [
      { t: 0, open: false, pane: "controls" },
      { t: 3.1, open: true, pane: "controls" },
      { t: 8.2, open: true, pane: "timer" },
      { t: 13.1, open: true, pane: "mirror" },
      { t: 18.1, open: false, pane: "mirror" },
      { t: 20.6, open: true, pane: "notice", orbits: false },
      { t: 22.9, open: true, pane: "terminal" },
      { t: 27.1, open: false, pane: "terminal" }
    ];
    var clicks = [9.6, 11.1, 15.4, 19.3];
    var path = [
      { t: 3.2, at: [980, 520] },
      { t: 4.9, at: "[data-seg] span:nth-child(2)", move: 1.1 },
      { t: 6.2, at: "[data-seg] span:nth-child(3)", move: .8 },
      { t: 9.6, at: "[data-isl-presets]", move: 1.6 },
      { t: 11.1, at: "[data-isl-preset='45']", move: .9 },
      { t: 15.4, at: ".isl-shutter", move: 1.6 },
      { t: 16.8, at: [900, 420], move: 1 },
      { t: 19.3, at: "[data-charge-tog]", move: 1.4 },
      { t: 20.3, at: [1100, 600], move: .8 },
      { t: 22.8, at: [1100, 600], hide: true }
    ];
    var clickTimes = clicks.concat([4.9, 6.2]);
    var term = isl.querySelector("[data-isl-term]");
    var input = isl.querySelector("[data-isl-term-input]");
    var seg = gen.querySelectorAll("[data-seg] span");
    return function (t) {
      drawIsland(keys, t);
      show(title, t, .3, 2.8);
      show(gen, t, 3.3, 7.9, 20); show(c[0], t, 3.5, 7.9);
      show(c[1], t, 8.5, 12.8); show(c[2], t, 13.4, 17.8);
      show(chg, t, 18.0, 22.6, 20); show(c[3], t, 18.2, 22.6);
      show(c[4], t, 23.2, 26.8);
      show(feats, t, 27.2, null, 20); show(c[5], t, 27.4, null);
      // Glass style: Light, then Regular at 4.9, then Extra clear at 6.2, back to Light at 7.4
      var style = t >= 7.4 ? 0 : t >= 6.2 ? 2 : t >= 4.9 ? 1 : 0;
      seg.forEach(function (s, i) { s.classList.toggle("on", i === style); });
      panel.style.background = style === 1 ? "rgba(28, 30, 32, .62)" : style === 2 ? "rgba(255, 255, 255, .03)" : "";
      panel.style.backdropFilter = style === 2 ? "blur(4px) saturate(1.4)" : "";
      timerState(t, 11.1, 45, null);
      menuState(t, 9.65, 11.25, 2, 10.7);
      // Mirror: flash and "Copied"
      var f = t - 15.4;
      $(".isl-flash", isl).style.opacity = f >= 0 && f < .35 ? String(.85 * (1 - f / .35)) : "0";
      $(".isl-copied", isl).style.opacity = f >= .2 && f < 2.2 ? "1" : "0";
      // Charge limit switch
      var on = t >= 19.3;
      chg.querySelector("[data-charge-tog]").classList.toggle("on", on);
      chg.querySelector("[data-charge-more]").style.opacity = on ? "1" : ".4";
      // Terminal typing
      var cmd = "df -h /";
      var typedCmd = typed(cmd, t, 23.8, 9);
      input.textContent = typedCmd || "Command";
      input.style.color = typedCmd ? "#fff" : "";
      var out = t >= 25.0 ? '<p class="cmd">df -h /</p><p>Filesystem      Size   Used  Avail Capacity</p><p>/dev/disk3s1   460Gi  210Gi  238Gi    47%</p>' : "";
      term.innerHTML = '<p class="cmd">uptime</p><p>9:41  up 3 days,  2:14, 2 users, load averages: 1.62 1.48 1.40</p>' + out;
      if (t >= 25.0) input.textContent = "Command", input.style.color = "";
      drawCursor(path, clickTimes, t);
      drawFade(t, 32);
    };
  } };

  // Getting around, 56 s
  VIDEOS.learn = { duration: 56, build: function () {
    var title = add('<div class="cap title" style="top:300px"><h1>Getting around SasNotch</h1></div>');
    var c = [
      cap("Point at the notch", "The island opens. Move away and it tucks back in."),
      cap("Click to keep it open", "Click outside it, or press Esc, to close it."),
      cap("Press the grid button", "Every tile is there, ready to open."),
      cap("Or use the shortcut", "Every tile has one. ⌥⌘A opens Calendar."),
      cap("The round buttons are shortcuts too", "Change them in Settings › Dynamic Island › Layout."),
      cap("Right-click the sasquatch", "Settings, Keep Awake, Pause Island, updates and Quit."),
      cap("Find any setting", "Type in Search at the top of Settings.", "left"),
      cap("Pick your tools", "Turn tools on or off. Anything you switch off stops loading.", "left")
    ];
    var esc = add('<div class="keys"><span>esc</span></div>');
    var keysA = add('<div class="keys"><span>⌥</span><span>⌘</span><span>A</span></div>');
    var menu = add('<div class="nsmenu"><div>About SasNotch</div><hr><div>Settings…<span>⌘,</span></div><div>Pause Island</div><hr><div>Enable keep awake</div><div>Keep Awake For<span>›</span></div><hr><div class="check">Launch at login</div><div>Check for updates…</div><hr><div>Quit SasNotch<span>⌘Q</span></div></div>');
    var gen = settingsWin("General", generalBody());
    var feats = settingsWin("Features", featuresBody());
    var end = add('<div class="cap title" style="top:300px"><h1>You\'ve got it.</h1><p>Start small. Turn on more as you go.</p></div>');
    var keys = [
      { t: 0, open: false, pane: "controls" },
      { t: 4.4, open: true, pane: "controls" },
      { t: 7.6, open: false, pane: "controls" },
      { t: 10.3, open: true, pane: "controls" },
      { t: 14.2, open: false, pane: "controls" },
      { t: 16.0, open: true, pane: "controls" },
      { t: 17.6, open: true, pane: "grid" },
      { t: 22.6, open: true, pane: "calendar" },
      { t: 26.6, open: false, pane: "calendar" }
    ];
    var path = [
      { t: 3.0, at: [920, 430] },
      { t: 4.3, at: [700, 18], move: 1.2 },
      { t: 7.4, at: [960, 470], move: 1 },
      { t: 10.2, at: [690, 20], move: 1.6 },
      { t: 10.8, at: [690, 90], move: .5 },
      { t: 12.2, at: [1000, 470], move: 1 },
      { t: 15.9, at: [700, 20], move: 1.4 },
      { t: 17.4, at: ".isl-orbit-left [data-isl-go=grid]", move: 1.2 },
      { t: 18.6, at: [600, 130], move: .9 },
      { t: 19.8, at: [830, 200], move: 1 },
      { t: 21.0, at: [1060, 520], move: 1 },
      { t: 24.4, at: [1060, 520] },
      { t: 25.4, at: ".isl-orbit-right .isl-round:first-child", move: 1 },
      { t: 26.2, at: ".isl-orbit-left .isl-round:nth-child(2)", move: .8 },
      { t: 28.4, at: "#mb-squatch", move: 1.6 },
      { t: 31.8, at: [1180, 120], move: .8 },
      { t: 35.6, at: "[data-q]", move: 1.6 },
      { t: 38.6, at: "[data-q]" },
      { t: 41.4, at: "[data-side='Features']", move: 1.2 },
      { t: 45.0, at: "[data-picker]", move: 1.5 },
      { t: 47.0, at: [1240, 700], move: 1 },
      { t: 49.0, at: [1240, 700], hide: true }
    ];
    var clicks = [10.8, 17.4, 29.0, 35.6, 41.4, 45.0];
    return function (t) {
      drawIsland(keys, t);
      show(title, t, .3, 2.8);
      show(c[0], t, 3.2, 8.9); show(c[1], t, 9.4, 14.6); show(esc, t, 13.4, 14.3, 6);
      show(c[2], t, 15.2, 21.4); show(c[3], t, 21.6, 24.6); show(keysA, t, 21.9, 22.9, 6);
      show(c[4], t, 24.8, 27.2);
      show(c[5], t, 27.6, 33.7);
      $("#mb-squatch").classList.toggle("is-on", t >= 29.0 && t < 33.6);
      menu.style.opacity = t >= 29.05 && t < 33.6 ? "1" : "0";
      menu.querySelectorAll("div").forEach(function (d, i) { d.classList.toggle("hot", t >= 31.8 && t < 33.6 && i === 1); });
      show(gen, t, 34.2, 41.2, 20); show(c[6], t, 34.4, 41.0);
      var q = typed("glass", t, 36.3, 7);
      var qEl = gen.querySelector("[data-q]");
      qEl.textContent = q || "Search settings";
      gen.querySelector(".search").classList.toggle("is-active", t >= 35.6);
      show(feats, t, 41.3, 48.6, 0); show(c[7], t, 41.5, 48.4);
      var picker = feats.querySelector("[data-picker]");
      picker.classList.toggle("on", t >= 45.0);
      feats.querySelector("[data-more-count]").firstChild.textContent = t >= 45.0 ? "5/12" : "4/12";
      feats.querySelector("[data-more-bar]").style.setProperty("--v", t >= 45.0 ? "42%" : "33%");
      show(end, t, 49.0, null);
      // Highlight the round buttons while they're named
      isl.querySelectorAll(".isl-orbit .isl-round").forEach(function (b) {
        var on = t >= 24.9 && t < 26.6;
        b.style.boxShadow = on ? "inset 0 0 0 2px #E9A23B, 0 4px 10px -4px rgba(0,0,0,.35)" : "";
      });
      drawCursor(path, clicks, t);
      drawFade(t, 56);
    };
  } };

  /* ---------- Boot ---------- */

  window.ready = fetch("/public/index.html").then(function (r) { return r.text(); }).then(function (text) {
    mountIsland(new DOMParser().parseFromString(text, "text/html"));
    var video = VIDEOS[VIDEO];
    var frame = video.build();
    window.duration = video.duration;
    window.render = function (t) { frame(t); };
    return document.fonts.ready;
  }).then(function () {
    var t0 = Number(new URLSearchParams(location.search).get("t") || 0);
    window.render(t0);
    return true;
  });
})();
