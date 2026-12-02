/* Figures for "Agent Harnesses Need an eBPF".
   Tooltips, tabs, and three small SVG renderers that read their data from an
   inline JSON block: a line chart, stacked lanes on a shared x axis, and a
   step-through timeline with a Play button. */
(function () {
  "use strict";
  var NS = "http://www.w3.org/2000/svg";

  /* ------------------------------------------------------------ tooltip */
  var tip = document.createElement("div");
  tip.className = "xf-tip";
  tip.setAttribute("role", "tooltip");
  document.body.appendChild(tip);
  function place(x, y) {
    var r = tip.getBoundingClientRect();
    var L = x + 14, T = y + 16;
    if (L + r.width > window.innerWidth - 8) L = x - r.width - 14;
    if (T + r.height > window.innerHeight - 8) T = y - r.height - 14;
    tip.style.left = Math.max(8, L) + "px";
    tip.style.top = Math.max(8, T) + "px";
  }
  function showTip(html, x, y) { tip.innerHTML = html; tip.classList.add("on"); place(x, y); }
  function hideTip() { tip.classList.remove("on"); }
  document.addEventListener("pointerover", function (e) {
    var t = e.target.closest && e.target.closest(".xf [data-tip]");
    if (t) showTip(t.getAttribute("data-tip"), e.clientX, e.clientY);
  });
  document.addEventListener("pointermove", function (e) { if (tip.classList.contains("on")) place(e.clientX, e.clientY); });
  document.addEventListener("pointerout", function (e) {
    var t = e.target.closest && e.target.closest(".xf [data-tip]");
    if (t && !t.contains(e.relatedTarget)) hideTip();
  });
  document.addEventListener("focusin", function (e) {
    var t = e.target.closest && e.target.closest(".xf [data-tip]");
    if (!t) return;
    var r = t.getBoundingClientRect();
    showTip(t.getAttribute("data-tip"), r.left + r.width / 2, r.bottom);
  });
  document.addEventListener("focusout", hideTip);
  window.addEventListener("scroll", hideTip, { passive: true });

  /* --------------------------------------------------------------- tabs */
  document.querySelectorAll(".xf [data-xf-tabs]").forEach(function (root) {
    var tabs = Array.prototype.slice.call(root.querySelectorAll('[role="tab"]'));
    var panels = Array.prototype.slice.call(root.querySelectorAll('[role="tabpanel"]'));
    function select(i, focus) {
      tabs.forEach(function (t, j) {
        var on = i === j;
        t.setAttribute("aria-selected", on ? "true" : "false");
        t.tabIndex = on ? 0 : -1;
        t.classList.toggle("on", on);
      });
      panels.forEach(function (p, j) { p.hidden = i !== j; });
      if (focus) tabs[i].focus();
      if (panels[i]) panels[i].querySelectorAll(".h1-hero").forEach(heroCount);
    }
    tabs.forEach(function (t, i) {
      t.addEventListener("click", function () { select(i); });
      t.addEventListener("keydown", function (e) {
        if (e.key === "Home") { e.preventDefault(); select(0, true); }
        if (e.key === "End") { e.preventDefault(); select(tabs.length - 1, true); }
        if (e.key === "ArrowRight") { e.preventDefault(); select((i + 1) % tabs.length, true); }
        if (e.key === "ArrowLeft") { e.preventDefault(); select((i - 1 + tabs.length) % tabs.length, true); }
      });
    });
    select(parseInt(root.getAttribute("data-xf-tabs"), 10) || 0);
    root.xfSelect = select;
    root.xfPanels = panels;
  });
  /* Scroll reveal: elements marked data-xf-reveal get .in once they are on screen. */
  document.documentElement.classList.add("xf-js");
  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var revealIO = ("IntersectionObserver" in window && !reduceMotion) ? new IntersectionObserver(function (es) {
    es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add("in"); revealIO.unobserve(e.target); } });
  }, { threshold: 0.3 }) : null;
  document.querySelectorAll(".xf [data-xf-reveal]").forEach(function (n) { if (revealIO) revealIO.observe(n); else n.classList.add("in"); });
  /* Every figure plays once, when it first comes into view: its marks pop, grow or draw in turn. */
  function playMarks(fig) {
    if (fig.id === "fig-sawtooth" || fig.querySelector(".s3")) return;                 /* these run their own replay */
    fig.querySelectorAll("svg").forEach(function (svg) {
      if (svg.closest(".legend, .xf-setup, button, [hidden]") || svg.classList.contains("s3-svg")) return;
      var marks = [].filter.call(svg.querySelectorAll("circle, rect, path, polyline"), function (el) {
        if (el.closest("defs, pattern, clipPath") || el.classList.contains("fp-draw") || el.getAttribute("visibility") === "hidden") return false;
        var f = el.getAttribute("fill"), st = el.getAttribute("stroke");
        return !((f === "transparent" || f === "none") && (!st || st === "transparent" || st === "none"));
      });
      var n = marks.length, gap = n ? Math.min(26, 900 / n) : 0;
      marks.forEach(function (el, i) {
        var tag = el.tagName.toLowerCase(), f = el.getAttribute("fill"), delay = 120 + i * gap, opt = { duration: 460, delay: delay, easing: "cubic-bezier(.2,.9,.3,1.15)", fill: "backwards" };
        try {
          if ((tag === "path" || tag === "polyline") && f === "none") {
            var L = el.getTotalLength ? el.getTotalLength() : 0;
            if (L < 40) { el.animate([{ opacity: 0 }], opt); return; }
            el.animate([{ strokeDasharray: L + " " + L, strokeDashoffset: L }, { strokeDasharray: L + " " + L, strokeDashoffset: 0 }], { duration: 900, delay: delay, easing: "cubic-bezier(.45,0,.2,1)", fill: "backwards" });
          } else if (el.hasAttribute("transform")) { el.animate([{ opacity: 0 }], opt);
          } else if (tag === "rect") {
            var wide = parseFloat(el.getAttribute("width")) >= parseFloat(el.getAttribute("height"));
            el.style.transformBox = "fill-box"; el.style.transformOrigin = wide ? "left center" : "center bottom";
            el.animate([{ opacity: 0, transform: wide ? "scaleX(0)" : "scaleY(0)" }], opt);
          } else {
            el.style.transformBox = "fill-box"; el.style.transformOrigin = "center";
            el.animate([{ opacity: 0, transform: "scale(.2)" }], opt);
          }
        } catch (err) {}
      });
    });
  }
  function figureSeen(fig) { fig.classList.add("xf-seen"); playMarks(fig); fig.dispatchEvent(new CustomEvent("xf:seen")); }
  var animated = document.documentElement.classList.contains("xf-anim");
  var seenIO = animated ? new IntersectionObserver(function (es) {
    es.forEach(function (e) { if (e.isIntersecting) { seenIO.unobserve(e.target); figureSeen(e.target); } });
  }, { rootMargin: "0px 0px -18% 0px", threshold: 0.01 }) : null;
  document.querySelectorAll("figure.xf").forEach(function (f) { if (seenIO) seenIO.observe(f); else f.classList.add("xf-seen"); });
  window.xfReady = true;
  /* Count-ups: a number climbs to its value when its block is revealed. */
  function countUp(node) {
    var to = +node.dataset.to, t0 = performance.now(), dur = 900;
    (function f(now) { var k = Math.min(1, (now - t0) / dur); node.textContent = Math.round(to * (1 - Math.pow(1 - k, 3))); if (k < 1) requestAnimationFrame(f); })(t0);
  }
  if (revealIO) {
    var countIO = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { countIO.unobserve(e.target); countUp(e.target); } });
    }, { threshold: 0.6 });
    document.querySelectorAll(".xf .f10-count").forEach(function (n) { countIO.observe(n); });
  }

  /* A link to something inside a hidden tab opens that tab first. */
  function revealHash(id) {
    var target = id && document.getElementById(id);
    if (!target) return;
    var panel = target.closest('[role="tabpanel"]'), root = panel && panel.closest("[data-xf-tabs]");
    if (root && root.xfSelect) root.xfSelect(root.xfPanels.indexOf(panel));
  }
  document.addEventListener("click", function (e) {
    var a = e.target.closest && e.target.closest('a[href^="#"]');
    if (a) revealHash(a.getAttribute("href").slice(1));
  });
  revealHash(location.hash.slice(1));

  document.querySelectorAll("[data-count]").forEach(function (node) {
    node.textContent = Number(node.textContent).toLocaleString("en-US");
  });

  function compactPolicy(root) {
    const age = root.querySelector("#policy-age");
    const pin = root.querySelector("#policy-pin");
    const example = root.querySelector("#policy-case");
    // The example always has 600 output tokens. Keep branch order from compact_action.
    function decision(step) {
      if (pin.checked) return ["KEEP", "b.pinned", "Pinned evidence stays verbatim at every age."];
      if (step <= 1) return ["KEEP", "b.age <= 1", "The two newest steps stay verbatim."];
      if (example.value === "error" && step <= 4) {
        return ["KEEP", "b.is_error and b.age <= 4", "The policy preserves a recent failure for debugging."];
      }
      if (step >= 12) return ["MASK", "b.age >= 12", "The command stays visible. Its output can be recalled from disk."];
      if (example.value !== "current") {
        return ["MASK", "not b.in_current_subtask and b.output_tokens > 150", "The previous subtask’s 600-token output can be recalled from disk."];
      }
      return ["KEEP", "return KEEP", "The output stays in context for the current subtask."];
    }
    function render() {
      const selected = Number(age.value);
      const [action, branch, effect] = decision(selected);
      root.querySelector("output").value = selected;
      root.querySelectorAll("[data-age]").forEach(function (cell) {
        const step = Number(cell.dataset.age);
        cell.dataset.action = decision(step)[0];
        cell.classList.toggle("selected", step === selected);
      });
      root.querySelector(".policy-decision").textContent = action;
      root.querySelector(".policy-branch").textContent = branch;
      root.querySelector(".policy-effect").textContent = effect;
    }
    root.addEventListener("input", render);
    render();
  }
  document.querySelectorAll(".policy-demo").forEach(compactPolicy);

  /* A big number counts up to its value; the text around it stays put. */
  function heroCount(node) {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (!node.dataset.final) node.dataset.final = node.innerHTML;
    var m = node.dataset.final.match(/^([^0-9]*)(\d+)(.*)$/s);
    if (!m) return;
    var to = +m[2], t0 = performance.now(), dur = 700;
    (function f(now) {
      var k = Math.min(1, (now - t0) / dur);
      node.innerHTML = m[1] + Math.round(to * (1 - Math.pow(1 - k, 3))) + m[3];
      if (k < 1) requestAnimationFrame(f); else node.innerHTML = node.dataset.final;
    })(t0);
  }

  /* ------------------------------------------------------------ helpers */
  function el(name, attrs, parent) {
    var n = document.createElementNS(NS, name);
    for (var k in attrs) n.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(n);
    return n;
  }
  function txt(parent, x, y, s, cls, anchor) {
    var t = el("text", { x: x, y: y, "class": cls || "ax", "text-anchor": anchor || "start" }, parent);
    t.textContent = s;
    return t;
  }
  function fmtK(v) { return v >= 1000 ? Math.round(v / 1000) + "K" : String(v); }
  function fmtOf(axis) { return axis && axis.fmt === "k" ? fmtK : function (v) { return String(v); }; }
  var COLORS = { ext: "var(--xf-ext)", def: "var(--xf-def)", amb: "var(--xf-amb)", gray: "var(--xf-faint)" };
  function pathOf(points, sx, sy, step) {
    return points.map(function (p, i) {
      if (!i) return "M" + sx(p[0]).toFixed(1) + " " + sy(p[1]).toFixed(1);
      return step ? "H" + sx(p[0]).toFixed(1) + "V" + sy(p[1]).toFixed(1)
                  : "L" + sx(p[0]).toFixed(1) + " " + sy(p[1]).toFixed(1);
    }).join("");
  }
  function nearest(points, xv) {
    var best = null, bd = Infinity;
    points.forEach(function (p) { var d = Math.abs(p[0] - xv); if (d < bd) { bd = d; best = p; } });
    return best;
  }
  function label(g, x, y, s, anchor) {
    var t = txt(g, x, y, s, "lbl halo", anchor || "start");
    return t;
  }

  /* --------------------------------------------------------- line chart */
  function lineChart(host, cfg) {
    var W = cfg.width || 640, H = cfg.height || 280;
    var m = Object.assign({ t: 16, r: 18, b: 36, l: 46 }, cfg.margin || {});
    var iw = W - m.l - m.r, ih = H - m.t - m.b;
    var X = cfg.x, Y = cfg.y, yf = fmtOf(Y);
    function sx(v) { return m.l + (v - X.min) / (X.max - X.min) * iw; }
    function sy(v) { return m.t + ih - (v - Y.min) / (Y.max - Y.min) * ih; }
    var svg = el("svg", { viewBox: "0 0 " + W + " " + H, role: "img", "aria-label": cfg.label || "" });
    var g = el("g", {}, svg);
    (Y.ticks || []).forEach(function (v) {
      el("line", { x1: m.l, x2: m.l + iw, y1: sy(v), y2: sy(v), "class": v === Y.min ? "bl" : "gr" }, g);
      txt(g, m.l - 6, sy(v) + 4, yf(v), "ax num", "end");
    });
    (X.ticks || []).forEach(function (v) { txt(g, sx(v), m.t + ih + 17, String(v), "ax num", "middle"); });
    if (X.title) txt(g, m.l + iw / 2, H - 3, X.title, "ax", "middle");
    (cfg.series || []).forEach(function (s) {
      var c = COLORS[s.color] || s.color;
      el("path", { d: pathOf(s.points, sx, sy, s.step), fill: "none", stroke: c, "stroke-width": 2, "stroke-linejoin": "round", "stroke-linecap": "round", pathLength: 1, "class": "xf-draw" }, g);
      (s.marks || []).forEach(function (mk) {
        var dot = el("circle", { cx: sx(mk.x), cy: sy(mk.y), r: mk.r || 4.5, fill: c, stroke: "var(--xf-bg)", "stroke-width": 2, tabindex: 0 }, g);
        if (mk.tip) dot.setAttribute("data-tip", mk.tip);
        if (mk.label) label(g, sx(mk.x) + (mk.dx || 0), sy(mk.y) + (mk.dy || -10), mk.label, mk.anchor);
      });
      if (s.end) {
        var e = s.points[s.points.length - 1], ex = sx(e[0]), ey = sy(e[1]);
        if (s.end.symbol === "x") el("path", { d: "M" + (ex - 5) + " " + (ey - 5) + "L" + (ex + 5) + " " + (ey + 5) + "M" + (ex + 5) + " " + (ey - 5) + "L" + (ex - 5) + " " + (ey + 5), stroke: c, "stroke-width": 2.5, "stroke-linecap": "round" }, g);
        else el("circle", { cx: ex, cy: ey, r: 5, fill: c, stroke: "var(--xf-bg)", "stroke-width": 2 }, g);
        if (s.end.label) label(g, ex + (s.end.dx || 8), ey + (s.end.dy || 4), s.end.label, s.end.anchor);
      }
    });
    var cross = el("line", { y1: m.t, y2: m.t + ih, stroke: "var(--ink)", "stroke-width": 1, opacity: 0 }, svg);
    var hit = el("rect", { x: m.l, y: m.t, width: iw, height: ih, fill: "transparent" }, svg);
    hit.addEventListener("pointermove", function (ev) {
      var r = svg.getBoundingClientRect(), px = (ev.clientX - r.left) / r.width * W;
      var xv = X.min + (px - m.l) / iw * (X.max - X.min), rows = [];
      (cfg.series || []).forEach(function (s) {
        var p = nearest(s.points, xv);
        if (p && xv <= s.points[s.points.length - 1][0] + 0.5) {
          var note = s.notes && s.notes[p[0]] ? "<br>" + s.notes[p[0]] : "";
          rows.push(s.name + ": <b>" + yf(p[1]) + "</b>" + note);
        }
      });
      cross.setAttribute("x1", px); cross.setAttribute("x2", px); cross.setAttribute("opacity", 0.25);
      showTip("<b>" + (X.unit || "x") + " " + Math.round(xv) + "</b><br>" + (rows.join("<br>") || "run ended"), ev.clientX, ev.clientY);
    });
    hit.addEventListener("pointerleave", function () { cross.setAttribute("opacity", 0); hideTip(); });
    host.appendChild(svg);
  }

  /* -------------------------------------------- stacked lanes, shared x */
  function lanesChart(host, cfg) {
    const slider = host.querySelector("input");
    const clock = host.querySelector("output");
    const readout = host.querySelector(".lane-readout");
    const lastCall = Math.max(...cfg.lanes.map(lane => lane.points[lane.points.length - 1][0]));
    slider.max = lastCall;
    const fields = cfg.lanes.map(lane => {
      const field = document.createElement("p");
      const name = document.createElement("strong");
      const value = document.createElement("span");
      name.textContent = lane.name;
      field.append(name, value);
      readout.append(field);
      return value;
    });
    let drawSelection;
    function select(call) {
      slider.value = Math.min(lastCall, Math.max(1, call));
      const index = Number(slider.value);
      clock.value = index;
      slider.setAttribute("aria-valuetext", "Call " + index);
      host.querySelectorAll("[data-call]").forEach(button => {
        button.setAttribute("aria-pressed", String(Number(button.dataset.call) === index));
      });
      cfg.lanes.forEach((lane, i) => {
        const end = lane.points[lane.points.length - 1][0];
        const point = nearest(lane.points, index);
        const count = lane.events.filter(event => event.x <= index).length;
        const event = lane.events.find(event => event.x === index);
        fields[i].textContent = index >= end
          ? "Ended at call " + end + " · " + count + " compactions · " + lane.end.label
          : point[1].toLocaleString("en-US") + " tokens · " + count + (count === 1 ? " compaction" : " compactions");
        if (event) {
          const note = document.createElement("small");
          note.innerHTML = event.tip;
          fields[i].append(note);
        }
      });
      drawSelection(index);
    }
    slider.addEventListener("input", () => select(Number(slider.value)));
    host.querySelectorAll("[data-call]").forEach(button => {
      button.addEventListener("click", () => select(Number(button.dataset.call)));
    });

    const svg = el("svg", { role: "img", "aria-label": cfg.label }, host);
    host.insertBefore(svg, readout);
    function draw() {
      const width = Math.max(230, Math.round(host.clientWidth));
      const left = 40, right = width - 9, laneHeight = 77, rowHeight = 116;
      const height = rowHeight * cfg.lanes.length + 30;
      const x = call => left + (right - left) * (call - 1) / (lastCall - 1);
      svg.replaceChildren();
      svg.setAttribute("viewBox", "0 0 " + width + " " + height);
      const selectedDots = [];
      cfg.lanes.forEach((lane, i) => {
        const top = 27 + i * rowHeight;
        const y = value => top + laneHeight * (1 - value / lane.y.max);
        const color = COLORS[lane.color];
        label(svg, left, top - 8, lane.name);
        if (width > 520) txt(svg, right, top - 8, lane.sub, "ax", "end");
        lane.y.ticks.forEach(value => {
          el("line", {x1:left, x2:right, y1:y(value), y2:y(value), class:"gr"}, svg);
          txt(svg, left - 6, y(value) + 4, fmtK(value), "ax num", "end");
        });
        const path = pathOf(lane.points, x, y, true);
        el("path", { d:path, fill:"none", stroke:color, "stroke-width":2, opacity:0.45 }, svg);
        const past = el("path", { fill:"none", stroke:color, "stroke-width":2.4 }, svg);
        const events = lane.events.map(event => el("circle", {
          cx:x(event.x), cy:y(event.y), r:3.4, fill:color, stroke:"white", "stroke-width":1
        }, svg));
        const dot = el("circle", { r:5, fill:color, stroke:"white", "stroke-width":2 }, svg);
        const valueLabel = txt(svg, right, top + 14, "", "lbl halo lane-value", "end");
        valueLabel.style.fill = color;
        selectedDots.push(call => {
          const endCall = lane.points[lane.points.length - 1][0];
          const pt = nearest(lane.points, call);
          valueLabel.textContent = call > endCall ? "ended at call " + endCall + ": " + (lane.end.label || "") : pt[1].toLocaleString("en-US") + " tokens";
          past.setAttribute("d", pathOf(lane.points.filter(p => p[0] <= call), x, y, true));
          const point = nearest(lane.points, call);
          dot.setAttribute("cx", x(point[0]));
          dot.setAttribute("cy", y(point[1]));
          events.forEach((node, n) => node.setAttribute("opacity", lane.events[n].x <= call ? 1 : 0.45));
        });
      });
      const ticks = width < 420 ? [1, 32, 64, 96, lastCall] : [1, 16, 32, 48, 64, 80, 96, 112, lastCall];
      ticks.forEach(call => txt(svg, x(call), height - 22, call, "ax num", call === lastCall ? "end" : "middle"));
      txt(svg, (left + right) / 2, height - 4, "tool call", "ax", "middle");
      const cursor = el("line", { y1:24, y2:height - 40, stroke:"#45695b", "stroke-dasharray":"3 4" }, svg);
      drawSelection = call => {
        cursor.setAttribute("x1", x(call));
        cursor.setAttribute("x2", x(call));
        selectedDots.forEach(update => update(call));
      };
      function pick(event) {
        const px = (event.clientX - svg.getBoundingClientRect().left) * width / svg.getBoundingClientRect().width;
        select(Math.round(1 + (px - left) / (right - left) * (lastCall - 1)));
      }
      svg.onpointerdown = event => { svg.setPointerCapture(event.pointerId); pick(event); };
      svg.onpointermove = event => pick(event);
      select(Number(slider.value));
    }
    draw();
    if ("IntersectionObserver" in window && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      let touched = false;
      host.addEventListener("pointerdown", () => { touched = true; });
      slider.addEventListener("input", () => { touched = true; });
      const io = new IntersectionObserver(entries => {
        if (!entries.some(e => e.isIntersecting)) return;
        io.disconnect();
        const t0 = performance.now(), dur = 2600;
        const step = now => {
          if (touched) return;
          const k = Math.min(1, (now - t0) / dur), ease = 1 - Math.pow(1 - k, 3);
          select(Math.max(1, Math.round(1 + ease * (lastCall - 1))));
          if (k < 1) requestAnimationFrame(step);
        };
        select(1); setTimeout(() => requestAnimationFrame(step), 300);
      }, { threshold: 0.5 });
      io.observe(host);
    }
    let lastWidth = host.clientWidth;
    new ResizeObserver(() => {
      if (lastWidth !== host.clientWidth) { lastWidth = host.clientWidth; draw(); }
    }).observe(host);
  }

  /* ------------------------------------- step-through timeline with Play */
  function budgetTimeline(host, cfg) {
    var calls = cfg.calls, N = calls.length;
    var narrow = host.clientWidth && host.clientWidth < 600;
    var W = narrow ? 520 : (cfg.width || 860), m = { t: 8, r: 18, b: 34, l: 112 };
    var lanesH = [96, 78, 26], G = 32, iw = W - m.l - m.r;
    var H = m.t + lanesH[0] + lanesH[1] + lanesH[2] + 2 * G + m.b;
    var x0 = calls[0].c, x1 = calls[N - 1].c, step = iw / (x1 - x0 + 1);
    function sx(c) { return m.l + (c - x0 + 0.5) * step; }
    var clock = host.querySelector(".xf-player-clock"), text = host.querySelector(".xf-player-text");
    var btn = host.querySelector(".xf-play");
    var svg = el("svg", { viewBox: "0 0 " + W + " " + H, role: "img", "aria-label": cfg.label || "", tabindex: 0 });
    var g = el("g", {}, svg);
    var topA = m.t, topB = topA + lanesH[0] + G, topC = topB + lanesH[1] + G;
    function syA(v) { return topA + lanesH[0] - v / cfg.roomMax * lanesH[0]; }
    function syB(v) { return topB + lanesH[1] - Math.min(v, cfg.readMax) / cfg.readMax * lanesH[1]; }
    var names = [["Budget left", topA], ["Read size", topB], ["Tool", topC]];
    names.forEach(function (nm) { txt(g, 0, nm[1] + 14, nm[0], "lbl", "start"); });
    txt(g, 0, topA + 31, "as tokens", "ax", "start");
    [["var(--xf-line)", "offered"], ["var(--xf-ext)", "entered whole"], ["var(--xf-ext2)", "cut to fit"]].forEach(function (k, j) {
      el("rect", { x: 0, y: topB + 24 + j * 16, width: 9, height: 9, rx: 2, fill: k[0] }, g);
      txt(g, 14, topB + 32 + j * 16, k[1], "ax", "start");
    });
    [0, cfg.roomMax / 2, cfg.roomMax].forEach(function (v) {
      el("line", { x1: m.l, x2: m.l + iw, y1: syA(v), y2: syA(v), "class": v ? "gr" : "bl" }, g);
      txt(g, m.l - 6, syA(v) + 4, fmtK(v), "ax num", "end");
    });
    [0, cfg.readMax].forEach(function (v) {
      el("line", { x1: m.l, x2: m.l + iw, y1: syB(v), y2: syB(v), "class": v ? "gr" : "bl" }, g);
      txt(g, m.l - 6, syB(v) + 4, fmtK(v), "ax num", "end");
    });
    var roomPts = calls.filter(function (c) { return c.room !== null; }).map(function (c) { return [c.c, c.room]; });
    var roomPath = roomPts.map(function (p, i) {
      var xa = sx(p[0]) - step / 2, xb = sx(p[0]) + step / 2;
      return (i ? "L" : "M") + xa.toFixed(1) + " " + syA(p[1]).toFixed(1) + "H" + xb.toFixed(1);
    }).join("");
    var lastRoom = roomPts[roomPts.length - 1];
    el("path", { d: roomPath + "V" + syA(0) + "H" + (sx(roomPts[0][0]) - step / 2) + "Z", fill: "var(--xf-ext)", opacity: 0.1 }, g);
    el("path", { d: roomPath, fill: "none", stroke: "var(--xf-ext)", "stroke-width": 2 }, g);
    var bars = calls.map(function (c) {
      var grp = el("g", {}, g);
      if (c.offered) {
        el("rect", { x: sx(c.c) - step * 0.32, width: step * 0.64, y: syB(c.offered), height: syB(0) - syB(c.offered), rx: 2, fill: "var(--xf-line)" }, grp);
        el("rect", { x: sx(c.c) - step * 0.32, width: step * 0.64, y: syB(c.admitted), height: Math.max(1.5, syB(0) - syB(c.admitted)), rx: 2, fill: c.action === "keep" ? "var(--xf-ext)" : "var(--xf-ext2)" }, grp);
      }
      return grp;
    });
    (cfg.notes || []).forEach(function (nt) {
      var xa = sx(nt.from) - step / 2, xb = sx(nt.to) + step / 2;
      txt(g, (xa + xb) / 2, syA(0) - 12, nt.text, "ax", "middle");
    });
    (cfg.spans || []).forEach(function (s) {
      var xa = sx(s.from) - step * 0.45, xb = sx(s.to) + step * 0.45;
      el("rect", { x: xa, y: topC + 4, width: xb - xa, height: 18, rx: 4, fill: s.tool === "Grep" ? "var(--xf-ext-soft)" : "#efeee9" }, g);
      if (xb - xa > 26) txt(g, (xa + xb) / 2, topC + 17, s.tool, "ax", "middle");
    });
    var yEnd = topC + lanesH[2];
    [1, 5, 10, 15, 20, 25].forEach(function (c) { if (c >= x0 && c <= x1) txt(g, sx(c), yEnd + 18, String(c), "ax num", "middle"); });
    txt(g, m.l + iw / 2, H - 2, "tool call", "ax", "middle");
    var curG = el("g", { "class": "xf-glide" }, svg);
    var cur = el("line", { x1: 0, x2: 0, y1: topA - 2, y2: yEnd, stroke: "var(--ink)", "stroke-width": 1.5 }, curG);
    var dotG = el("g", { "class": "xf-glide" }, svg);
    var dot = el("circle", { cx: 0, cy: 0, r: 5, fill: "var(--ink)", stroke: "var(--xf-bg)", "stroke-width": 2 }, dotG);
    var slider = document.createElement("input");
    slider.type = "range"; slider.min = 0; slider.max = N - 1; slider.step = 1; slider.className = "xf-player-range";
    slider.setAttribute("aria-label", "Tool call");
    var i = Math.max(0, calls.findIndex(function (c) { return c.c === cfg.start; }));
    function show(k) {
      i = Math.max(0, Math.min(N - 1, k));
      var c = calls[i], x = sx(c.c);
      curG.style.transform = "translate(" + x + "px, 0)";
      dotG.style.transform = "translate(" + x + "px," + syA(c.room !== null ? c.room : 0) + "px)";
      dot.setAttribute("opacity", c.room !== null ? 1 : 0);
      bars.forEach(function (b, j) { b.setAttribute("opacity", j === i ? 1 : 0.5); });
      clock.textContent = "Call " + c.c;
      text.innerHTML = c.text;
      slider.value = i;
    }
    var timer = null;
    function stop() { clearInterval(timer); timer = null; btn.innerHTML = "&#9654; Play"; btn.setAttribute("aria-pressed", "false"); }
    function play() {
      if (i >= N - 1) show(0);
      btn.innerHTML = "&#10074;&#10074; Pause"; btn.setAttribute("aria-pressed", "true");
      timer = setInterval(function () { if (i >= N - 1) { stop(); return; } show(i + 1); }, 650);
    }
    btn.addEventListener("click", function () { if (timer) stop(); else play(); });
    slider.addEventListener("input", function () { stop(); show(parseInt(slider.value, 10)); });
    svg.addEventListener("pointermove", function (ev) {
      if (timer || ev.pointerType === "touch") return;
      var r = svg.getBoundingClientRect(), px = (ev.clientX - r.left) / r.width * W;
      var c = Math.round((px - m.l) / step - 0.5 + x0);
      var k = calls.findIndex(function (q) { return q.c === Math.max(x0, Math.min(x1, c)); });
      if (k !== i) show(k);
    });
    if ("IntersectionObserver" in window && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      var played = false;
      new IntersectionObserver(function (entries, obs) {
        entries.forEach(function (en) {
          if (en.isIntersecting && en.intersectionRatio > 0.6 && !played) { played = true; obs.disconnect(); show(0); play(); }
        });
      }, { threshold: [0.6] }).observe(svg);
    }
    svg.addEventListener("pointerdown", function (ev) {
      var r = svg.getBoundingClientRect(), px = (ev.clientX - r.left) / r.width * W;
      var c = Math.round((px - m.l) / step - 0.5 + x0);
      stop(); show(calls.findIndex(function (k) { return k.c === Math.max(x0, Math.min(x1, c)); }));
    });
    svg.addEventListener("keydown", function (ev) {
      if (ev.key === "ArrowRight") { stop(); show(i + 1); ev.preventDefault(); }
      if (ev.key === "ArrowLeft") { stop(); show(i - 1); ev.preventDefault(); }
    });
    host.appendChild(svg);
    host.appendChild(slider);
    show(i);
  }


  /* ------------------------------------------- opening replay: two runs race */
  function raceChart(host, cfg) {
    var clock = host.querySelector(".race-clock"), btn = host.querySelector(".race-play");
    var maxCall = Math.max.apply(null, cfg.runs.map(function (r) { return r.points[r.points.length - 1][0]; }));
    var MS = 46, reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    var rows = cfg.runs.map(function (run) {
      var row = document.createElement("div");
      row.className = "race-row " + run.key;
      row.innerHTML = '<div class="race-head"><span class="race-name"><i></i>' + run.name + (run.outcome ? '<span class="race-out ' + (run.end && run.end.ok ? "ok" : "bad") + '">' + run.outcome + '</span>' : '') + '</span><span class="race-val"></span></div>' +
        '<div class="race-plot"></div><p class="race-end"></p>';
      host.appendChild(row);
      return { run: run, row: row, val: row.querySelector(".race-val"), plot: row.querySelector(".race-plot"), end: row.querySelector(".race-end") };
    });
    var W = 0, H = 92, L = 4, R = 8, T = 8, B = 6;
    function build() {
      W = Math.max(280, Math.round(host.clientWidth));
      rows.forEach(function (o) {
        var svg = el("svg", { viewBox: "0 0 " + W + " " + H, "aria-hidden": "true" });
        var sy = function (v) { return T + (H - T - B) * (1 - v / cfg.budget); };
        el("line", { x1: L, x2: W - R, y1: sy(cfg.budget), y2: sy(cfg.budget), stroke: "var(--ink)", "stroke-dasharray": "2 3", opacity: .45 }, svg);
        txt(svg, W - R, sy(cfg.budget) + 13, "100K budget", "ax", "end");
        el("line", { x1: L, x2: W - R, y1: sy(0), y2: sy(0), "class": "bl" }, svg);
        o.area = el("path", { fill: o.run.key === "def" ? "var(--xf-host)" : "var(--xf-ext)", opacity: .1 }, svg);
        o.path = el("path", { fill: "none", stroke: o.run.key === "def" ? "var(--xf-host)" : "var(--xf-ext)", "stroke-width": 2, "stroke-linejoin": "round" }, svg);
        o.dots = o.run.compactions.map(function (c) {
          var p = o.run.points.filter(function (q) { return q[0] === c; })[0] || o.run.points[0];
          return el("circle", { cx: 0, cy: sy(p[1]), r: 4, "class": "race-dot", "data-call": c }, svg);
        });
        o.head = el("circle", { r: 4.5, "class": "race-headdot" }, svg);
        o.sy = sy;
        o.plot.replaceChildren(svg);
      });
    }
    function sx(c) { return L + (W - L - R) * (c - 1) / (maxCall - 1); }
    function render(t) {
      rows.forEach(function (o) {
        var pts = o.run.points, last = pts[pts.length - 1][0], c = Math.min(t, last);
        var d = "", n = 0;
        for (var k = 0; k < pts.length && pts[k][0] <= c; k++) {
          d += (k ? "H" + sx(pts[k][0]).toFixed(1) + "V" : "M" + sx(pts[k][0]).toFixed(1) + " ") + o.sy(pts[k][1]).toFixed(1);
          n = k;
        }
        var y = o.sy(pts[n][1]);
        if (c > pts[n][0]) d += "H" + sx(c).toFixed(1);
        o.path.setAttribute("d", d);
        o.area.setAttribute("d", d ? d + "V" + o.sy(0) + "H" + sx(pts[0][0]) + "Z" : "");
        o.head.setAttribute("cx", sx(c)); o.head.setAttribute("cy", y);
        var done = 0;
        o.dots.forEach(function (dot) {
          var cc = +dot.getAttribute("data-call");
          dot.setAttribute("cx", sx(cc));
          var on = cc <= c; dot.classList.toggle("on", on); if (on) done++;
          if (on && !dot.dataset.told && raf) {            /* say what the dot is, right where it appears */
            dot.dataset.told = "1";
            if (o.tag) o.tag.remove();                        /* one label per run: it follows the newest compaction */
            var tag = el("text", { x: sx(cc), y: +dot.getAttribute("cy") - 10, "class": "race-tag", "text-anchor": "middle" }, dot.parentNode);
            tag.textContent = "compaction";
            o.tag = tag;
            setTimeout(function () { if (o.tag === tag) { tag.remove(); o.tag = null; } }, 1300);
          }
          if (!on) delete dot.dataset.told;
        });
        var ended = t >= last && t > 0;
        o.val.innerHTML = "<b>" + pts[n][1].toLocaleString("en-US") + "</b> tokens &middot; " + done + (done === 1 ? " compaction" : " compactions");
        o.row.classList.toggle("ended", ended);
        o.row.classList.toggle("ok", ended && o.run.end.ok);
        o.row.classList.toggle("bad", ended && !o.run.end.ok);
        o.end.innerHTML = "";
      });
      clock.textContent = "Call " + Math.max(1, Math.floor(t));
    }
    var raf = null, t0 = 0, tNow = 1;
    function frame(now) {
      var t = tNow = 1 + (now - t0) / MS;
      if (t >= maxCall) { render(maxCall); tNow = maxCall; raf = null; btn.innerHTML = "&#9654; Replay"; return; }
      render(t); raf = requestAnimationFrame(frame);
    }
    function play(from) {
      if (raf) cancelAnimationFrame(raf);
      if (reduce) { render(maxCall); return; }
      btn.innerHTML = "&#10074;&#10074; Pause"; t0 = performance.now() - ((from || 1) - 1) * MS; raf = requestAnimationFrame(frame);
    }
    btn.addEventListener("click", function () {
      if (raf) { cancelAnimationFrame(raf); raf = null; btn.innerHTML = "&#9654; Resume"; return; }
      play(tNow >= maxCall ? 1 : tNow);
    });
    build(); render(reduce ? maxCall : 0);
    var lastW = host.clientWidth;
    new ResizeObserver(function () { if (host.clientWidth !== lastW) { lastW = host.clientWidth; build(); render(raf ? 1 : maxCall); } }).observe(host);
    if ("IntersectionObserver" in window) {
      new IntersectionObserver(function (es, obs) {
        es.forEach(function (e) { if (e.isIntersecting) { obs.disconnect(); setTimeout(play, 250); } });
      }, { threshold: 0.55 }).observe(host);
    } else { render(maxCall); }
  }


  /* --------------------------------------------- rule deep dive: decision maps */
  function rulesChart(host, cfg) {
    var esc = function (t) { var d = document.createElement("div"); d.textContent = t; return d.innerHTML; };
    function fmt(axis, v) { return axis.fmt === "pct" ? v + "%" : axis.fmt === "k" ? (v >= 1000 ? (v / 1000) + "K" : String(v)) : String(v); }
    function full(axis, v) { return axis.fmt === "pct" ? v + "% of the budget" : axis.fmt === "k" ? v.toLocaleString("en-US") + " tokens" : String(v); }
    var vi = 0, pi = 0;
    function firstBad(v) { var k = (v.policies || []).findIndex(function (p) { return !p.verdict.ok; }); return k < 0 ? 0 : k; }
    var top = document.createElement("div"); top.className = "xf-pills rmap-views"; top.setAttribute("role", "tablist");
    var topLab = document.createElement("span"); topLab.className = "rmap-lab"; topLab.textContent = "Check"; top.appendChild(topLab);
    var items = cfg.items || null, ii = 0;
    if (items) {
      topLab.textContent = "Example";
      items.forEach(function (it, k) {
        var b = document.createElement("button"); b.type = "button"; b.setAttribute("role", "tab"); b.innerHTML = it.label;
        b.addEventListener("click", function () { ii = k; vi = it.vi; pi = it.pi; render(); }); top.appendChild(b);
      });
      vi = items[0].vi; pi = items[0].pi;
    } else cfg.views.forEach(function (v, i) {
      var b = document.createElement("button"); b.type = "button"; b.setAttribute("role", "tab"); b.innerHTML = v.tab;
      b.addEventListener("click", function () { vi = i; pi = firstBad(v); render(); }); top.appendChild(b);
    });
    var body = document.createElement("div"); body.className = "rmap-body";
    host.append(top, body);
    function renderLanguage(v) {
      var a = v.attacks[pi];
      var h = items ? '<p class="rmap-check">' + items[ii].check + '</p>' : '<p class="rmap-intro">' + v.intro + '</p><div class="rmap-pols" role="group" aria-label="Example"><span class="rmap-lab">Example</span>' + v.attacks.map(function (q, i) {
        return '<button type="button" data-p="' + i + '" aria-pressed="' + (i === pi) + '">' + q.name + '</button>'; }).join("") + '</div>';
      h += '<div class="lang-pair"><div class="lang-side bad"><p class="lang-h">In a self-editing harness</p><pre class="xf-code">' + esc(a.edit) + '</pre><p class="lang-fate">' + a.fate + '</p></div>';
      h += '<div class="lang-side ok"><p class="lang-h">As an <code>ext</code> policy</p><pre class="xf-code">' + esc(a.policy) + '</pre>' +
           '<p class="rmap-verdict ok"><b>Blocked before it loads.</b> ' + (a.why || "") + '</p>' +
           '<details class="xf-more"><summary>Show the verifier&rsquo;s message</summary><ul class="lang-err">' +
           a.errors.map(function (e) { return "<li>" + esc(e) + "</li>"; }).join("") + '</ul></details></div></div>';
      body.innerHTML = h;
      body.querySelectorAll(".rmap-pols button").forEach(function (b) { b.addEventListener("click", function () { pi = +b.dataset.p; render(); }); });
    }
    function render() {
      var v = cfg.views[vi];
      top.querySelectorAll("button").forEach(function (b, i) { b.setAttribute("aria-selected", i === (items ? ii : vi) ? "true" : "false"); });
      if (v.kind === "language") { renderLanguage(v); return; }
      var p = v.policies[pi];
      var region = p.region || v.region, cells = p.cells;
      var ruleCode = p.ruleCode || v.rule.code;
      var nx = v.x.values.length, ny = v.y.values.length;
      var h = '<div class="rmap-rule"><code class="rmap-name">' + v.rule.name + (p.ruleCode ? " (first version)" : "") + '</code><p>' + (p.ruleWhy || v.rule.why) + '</p><code class="rmap-code">' + ruleCode + '</code></div>';
      if (items) h = '<p class="rmap-check">' + items[ii].check + '</p>' + h;
      else h += '<div class="rmap-pols" role="group" aria-label="Example"><span class="rmap-lab">Example</span>' + v.policies.map(function (q, i) {
        return '<button type="button" data-p="' + i + '" aria-pressed="' + (i === pi) + '">' + q.label + '</button>'; }).join("") + '</div>';
      h += '<p class="rmap-verdict ' + (p.verdict.ok ? "ok" : "bad") + '">' + (p.verdict.ok ? "&#10003; " : "&#10005; ") + p.verdict.text + ' <span class="rmap-ms">checked in ' + Math.round(p.verdict.ms) + ' ms</span></p>';
      h += '<div class="rmap-plot"><span class="rmap-ylab">' + v.y.label + '</span><div class="rmap-grid" style="grid-template-columns: 34px repeat(' + nx + ', minmax(0, 1fr))">';
      for (var r = ny - 1; r >= 0; r--) {
        h += '<span class="rmap-yt">' + fmt(v.y, v.y.values[r]) + '</span>';
        for (var c = 0; c < nx; c++) {
          var g = region[r][c], on = cells ? cells[r][c] : null;
          var bad = g === "conflict" || (cells && ((g === "forbid" && on === 1) || (g === "force" && on === 0)));
          var cx = p.verdict.cell && p.verdict.cell[0] === v.x.values[c] && p.verdict.cell[1] === v.y.values[r];
          h += '<span class="rmap-c ' + g + (on === 1 ? " on" : on === 0 ? " off" : " none") + (bad ? " bad" : "") + (cx ? " cex" : "") + '" style="--d:' + (c * 18) + 'ms" data-r="' + r + '" data-c="' + c + '" tabindex="-1"></span>';
        }
      }
      h += '<span></span>' + v.x.values.map(function (x, c) { return '<span class="rmap-xt">' + (c % 2 === 0 ? fmt(v.x, x) : "") + '</span>'; }).join("");
      h += '</div><span class="rmap-xlab">' + v.x.label + '</span></div>';
      h += '<div class="rmap-key"><span><i class="rmap-c on"></i>the policy ' + v.decision.yes + '</span><span><i class="rmap-c force"></i>a rule requires this</span>' +
           (Object.prototype.hasOwnProperty.call(v.regionText, "forbid") ? '<span><i class="rmap-c forbid"></i>a rule forbids this</span>' : '') +
           '<span><i class="rmap-c bad kcex"></i>the policy breaks a rule</span></div>';
      h += '<p class="rmap-read" aria-live="polite">' + v.fixed + '</p>';
      if (p.code) h += '<details class="xf-more"><summary>Show the policy code</summary><pre class="xf-code">' + esc(p.code) + '</pre></details>';
      body.innerHTML = h;
      body.querySelectorAll(".rmap-pols button").forEach(function (b) { b.addEventListener("click", function () { pi = +b.dataset.p; render(); }); });
      var read = body.querySelector(".rmap-read");
      body.querySelector(".rmap-grid").addEventListener("pointerover", function (e) {
        var t = e.target.closest(".rmap-c"); if (!t) return;
        var r = +t.dataset.r, c = +t.dataset.c, g = region[r][c], on = cells ? cells[r][c] : null;
        var who = p.fn ? (on ? v.decision.yes : v.decision.no) : "";
        var bad = g === "conflict" || (cells && ((g === "forbid" && on === 1) || (g === "force" && on === 0)));
        read.innerHTML = "<b>" + v.x.label.replace(/,.*$/, "") + " " + full(v.x, v.x.values[c]).replace(/^\d+% of the budget$/, function (m) { return m; }) + ", " + v.y.label.replace(/,.*$/, "") + " " + (v.y.fmt === "k" ? v.y.values[r].toLocaleString("en-US") : v.y.values[r]) + ":</b> " +
          (who ? "the policy " + who + ". " : "") + v.regionText[g] + (bad ? ' <span class="rmap-x">&#10005; breaks the rule here</span>' : "");
      });
    }
    render();
  }


  /* -------------------------------------------- Figure 5: play one session */
  function sessionChart(host, cfg) {
    var fig = host.closest(".xf-box"), grid = fig.querySelector(".f5");
    var clock = host.querySelector(".f5-clock"), say = host.querySelector(".f5-say"), btn = host.querySelector(".xf-play");
    var n = cfg.steps.length, i = -1, timer = null;
    grid.querySelectorAll(".f5-m").forEach(function (m) { var d = document.createElement("b"); d.className = "f5-dot"; m.appendChild(d); });
    function show(k) {
      i = k; var st = cfg.steps[k];
      grid.querySelectorAll("[data-row]").forEach(function (c) { c.classList.toggle("lit", +c.dataset.row === st.row); c.classList.remove("go", "back", "both"); });
      var m = grid.querySelector('.f5-m[data-row="' + st.row + '"], .f5-m.api[data-row="' + st.row + '"]');
      if (m) { void m.offsetWidth; m.classList.add(st.dir); }
      clock.textContent = "Step " + (k + 1) + " of " + n;
      say.innerHTML = st.text;
    }
    function stop() { clearInterval(timer); timer = null; btn.innerHTML = "&#9654; Play again"; }
    btn.addEventListener("click", function () {
      if (timer) { stop(); return; }
      btn.innerHTML = "&#10074;&#10074; Pause"; show(0);
      timer = setInterval(function () { if (i >= n - 1) { stop(); return; } show(i + 1); }, 2300);
    });
    grid.querySelectorAll("[data-row]").forEach(function (c) {
      c.addEventListener("click", function () {
        var k = cfg.steps.findIndex(function (st) { return st.row === +c.dataset.row; });
        if (k >= 0) { if (timer) stop(); show(k); }
      });
    });
  }

  /* -------------------------------------------- 3D scenes: boxes on a ground, a camera to turn and zoom,
     and tokens that fly between boxes along arcs. Drawn as SVG with an orthographic projection. */
  function scene3d(host, cfg) {
    var W = cfg.width || 760, H = cfg.height || 450, S0 = cfg.scale || 26;
    var home = { yaw: cfg.yaw, pitch: cfg.pitch, zoom: 1, c: cfg.center.slice() };
    var cam = { yaw: home.yaw, pitch: home.pitch, zoom: 1, c: home.c.slice() };
    var KIND = { slab: "#e9e6dd", "slab-blue": "#dde3f6", edit: "#f3ddd0", guard: "#f3ddd0", host: "#cdd6f2", slot: "#bcc8ef", gate: "#3451b2",
                 agent: "#2c302c", cc: "#f6f4ee", stud: "#dcd8cc", paper: "#ffffff", api: "#dcd8cc" };
    var STATE = { hit: "#b5532c", lit: "#3451b2", bad: "#b5532c", ok: "#5b78e0" };
    var TONE = { neutral: "#2c302c", ok: "#3451b2", bad: "#b5532c" };
    var marks = {}, tokens = [], focusId = null, runId = 0, byId = {}, wob = {}, fx = [];
    /* a box as it is this frame: reactions (a shake, a squash, a recoil) offset it without touching the scene */
    function live(b) { var w = b.id && wob[b.id]; return w ? { id: b.id, x: b.x + (w.x || 0), y: b.y + (w.y || 0), z: b.z + (w.z || 0), w: b.w, d: b.d, h: b.h * (w.s == null ? 1 : w.s), la: b.la } : b; }
    cfg.boxes.forEach(function (b) { byId[b.id] = b; });
    function shade(hex, k) { var n = parseInt(hex.slice(1), 16), r = n >> 16, g = (n >> 8) & 255, b = n & 255;
      return "rgb(" + Math.round(r * (1 - k)) + "," + Math.round(g * (1 - k)) + "," + Math.round(b * (1 - k)) + ")"; }
    function lum(hex) { var n = parseInt(hex.slice(1), 16); return (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255; }
    function P(p) {
      var x = p[0] - cam.c[0], y = p[1] - cam.c[1], z = p[2] - cam.c[2], cy = Math.cos(cam.yaw), sn = Math.sin(cam.yaw);
      var xr = x * cy - y * sn, yr = x * sn + y * cy, sp = Math.sin(cam.pitch), cp = Math.cos(cam.pitch), k = S0 * cam.zoom;
      return [W / 2 + xr * k, H / 2 + (yr * sp - z * cp) * k, yr * cp + z * sp];
    }
    function pts(a) { return a.map(function (p) { var q = P(p); return q[0].toFixed(1) + "," + q[1].toFixed(1); }).join(" "); }
    function topOf(id) { var b = live(byId[id]); return [b.x + b.w / 2, b.y + b.d / 2, b.z + b.h]; }
    function fillOf(b) { var m = marks[b.id]; return (m && STATE[m.state]) || KIND[b.kind] || "#eeeeee"; }
    function boxSvg(b, fill, extra) {
      var x0 = b.x, x1 = b.x + b.w, y0 = b.y, y1 = b.y + b.d, z0 = b.z, z1 = b.z + b.h, sn = Math.sin(cam.yaw), cy = Math.cos(cam.yaw), o = "";
      var fy = cy > 0 ? y1 : y0, fx = sn > 0 ? x1 : x0;
      o += '<polygon points="' + pts([[x0, fy, z0], [x1, fy, z0], [x1, fy, z1], [x0, fy, z1]]) + '" fill="' + shade(fill, 0.10) + '"/>';
      o += '<polygon points="' + pts([[fx, y0, z0], [fx, y1, z0], [fx, y1, z1], [fx, y0, z1]]) + '" fill="' + shade(fill, 0.2) + '"/>';
      o += '<polygon points="' + pts([[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]]) + '" fill="' + fill + '"/>';
      return '<g class="s3-box' + (b.id && focusId === b.id ? " on" : "") + '"' + (extra || "") + ">" + o + "</g>";
    }
    var svg = el("svg", { viewBox: "0 0 " + W + " " + H, "class": "s3-svg", role: "img", "aria-label": cfg.label || "", tabindex: 0 }, host);
    var ctl = document.createElement("div"); ctl.className = "s3-ctl";
    ctl.innerHTML = '<button type="button" class="xf-play s3-play">&#9654; Play</button><button type="button" data-z="-1" aria-label="Zoom out" title="Zoom out">&minus;</button>' +
      '<button type="button" data-z="1" aria-label="Zoom in" title="Zoom in">+</button><button type="button" data-z="0" aria-label="Reset the view" title="Reset the view">&#8634;</button>';
    host.appendChild(ctl);
    var foot = document.createElement("div"); foot.className = "s3-foot";
    foot.innerHTML = '<div class="s3-steps" role="tablist" aria-label="Steps">' + cfg.acts.map(function (a, i) {
      return '<button type="button" role="tab" data-i="' + i + '" aria-label="Step ' + (i + 1) + (a.name ? ": " + a.name : "") + '">' + (a.name ? '<b>' + (i + 1) + '</b> ' + a.name : i + 1) + "</button>"; }).join("") + '</div><p class="s3-read" aria-live="polite"></p>';
    if (cfg.acts[0].name) foot.classList.add("named");
    host.appendChild(foot);
    var read = foot.querySelector(".s3-read"), playBtn = ctl.querySelector(".s3-play");
    function setStep(i) { foot.querySelectorAll(".s3-steps button").forEach(function (b, k) { b.setAttribute("aria-selected", k === i ? "true" : "false"); }); }
    var raf = null;
    function need() { if (!raf) raf = requestAnimationFrame(function () { raf = null; draw(); }); }
    function draw() {
      var items = [];
      cfg.boxes.forEach(function (b) {
        if (b.lod && cam.zoom < b.lod) return;
        var c = P([b.x + b.w / 2, b.y + b.d / 2, b.z + b.h / 2]);
        items.push({ t: b.t || 0, d: c[2] + (b.ground ? -1e3 : 0), s: boxSvg(live(b), fillOf(b), ' data-id="' + b.id + '"' + (b.tip ? ' data-tip="' + b.tip.replace(/"/g, "&quot;") + '"' : "")) });
      });
      (cfg.planes || []).forEach(function (p) {
        items.push({ t: p.t, d: -1e3, s: '<polygon class="s3-plane" points="' + pts([[p.x, p.y, p.z], [p.x + p.w, p.y, p.z], [p.x + p.w, p.y + p.d, p.z], [p.x, p.y + p.d, p.z]]) + '"/>' });
      });
      (cfg.lines || []).forEach(function (l) { items.push({ t: l.t || 0, d: 1e3, s: '<polyline class="s3-line" points="' + pts([l.a, l.b]) + '"/>' }); });
      items.sort(function (a, b) { return a.t - b.t || a.d - b.d; });
      var o = items.map(function (i) { return i.s; }).join("");
      tokens.forEach(function (tk) {
        if (tk.trail.length > 1) o += '<polyline class="s3-trail" points="' + pts(tk.trail) + '" stroke="' + TONE[tk.tone] + '"/>';
        var s = 0.26 * (tk.scale || 1);
        o += tk.rot ? spinSvg(tk.p, s, tk.rot, TONE[tk.tone]) : boxSvg({ x: tk.p[0] - s, y: tk.p[1] - s, z: tk.p[2], w: 2 * s, d: 2 * s, h: 2 * s }, TONE[tk.tone], ' class="s3-token"');
        if (tk.label) { var q = P([tk.p[0], tk.p[1], tk.p[2] + 2 * s]); o += '<text class="s3-tl" x="' + q[0].toFixed(1) + '" y="' + (q[1] - 8).toFixed(1) + '" fill="' + TONE[tk.tone] + '">' + tk.label + "</text>"; }
      });
      var detail = cam.zoom >= 1.3;
      cfg.boxes.forEach(function (b) {
        if (!b.label || (b.lod && cam.zoom < b.lod)) return;
        var lb = live(b), q = P(b.la || [lb.x + lb.w / 2, lb.y + lb.d / 2, lb.z + lb.h]), m = marks[b.id], fill = fillOf(b), dark = lum(fill) < 0.55 && !b.la;
        var sub = (m && m.sub) || b.sub;
        o += '<text class="s3-l' + (dark ? " dk" : "") + (b.mono ? " mono" : "") + (b.la ? " edge" : "") + '" x="' + q[0].toFixed(1) + '" y="' + (q[1] + (sub && (detail || b.la || b.subshow || (m && m.sub)) ? -3 : 4)).toFixed(1) + '">' + b.label + "</text>";
        if (sub && (detail || b.la || b.subshow || (m && m.sub) || focusId === b.id)) o += '<text class="s3-s' + (dark ? " dk" : "") + '" x="' + q[0].toFixed(1) + '" y="' + (q[1] + 12).toFixed(1) + '">' + sub + "</text>";
      });
      (cfg.planes || []).forEach(function (p) { if (p.label) { var q = P([p.x, p.y + p.d, p.z]); o += '<text class="s3-pl" x="' + (q[0] + 4).toFixed(1) + '" y="' + (q[1] + 14).toFixed(1) + '">' + p.label + "</text>"; } });
      (cfg.lines || []).forEach(function (l) { if (l.label) { var q = P(l.b); o += '<text class="s3-pl" x="' + q[0].toFixed(1) + '" y="' + (q[1] + 16).toFixed(1) + '" text-anchor="middle">' + l.label + "</text>"; } });
      /* irritation marks: short strokes that burst from a box that has just refused something */
      fx.forEach(function (f) {
        var b = live(byId[f.id]), q = P([b.x + b.w / 2, b.y + b.d / 2, b.z + b.h]), k = f.t, op = k < 0.12 ? k / 0.12 : 1 - Math.max(0, (k - 0.55) / 0.45);
        var half = Math.abs(P([b.x + b.w, b.y, b.z + b.h])[0] - P([b.x, b.y + b.d, b.z + b.h])[0]) / 2;
        var r0 = Math.min(34, Math.max(18, half * 0.55)) + 10 * (1 - Math.pow(1 - k, 3)), len = 8;
        [-0.8, -0.28, 0.28, 0.8].forEach(function (a) {
          var sx = Math.sin(a), cx = Math.cos(a);
          o += '<line class="s3-huff" x1="' + (q[0] + sx * r0).toFixed(1) + '" y1="' + (q[1] - 6 - cx * r0 * 0.8).toFixed(1) + '" x2="' + (q[0] + sx * (r0 + len)).toFixed(1) + '" y2="' + (q[1] - 6 - cx * (r0 + len) * 0.8).toFixed(1) + '" opacity="' + op.toFixed(2) + '"/>';
        });
      });
      svg.innerHTML = o;
    }
    /* a token turned about its vertical axis, so a rejected policy tumbles on its way back */
    function spinSvg(p, s, rot, fill) {
      var cs = [], sn = Math.sin(cam.yaw), cy = Math.cos(cam.yaw), o = "", i, z0 = p[2], z1 = p[2] + 2 * s, R = Math.SQRT2 * s;
      for (i = 0; i < 4; i++) { var a = rot + Math.PI / 4 + i * Math.PI / 2; cs.push([p[0] + R * Math.cos(a), p[1] + R * Math.sin(a)]); }
      for (i = 0; i < 4; i++) {
        var c0 = cs[i], c1 = cs[(i + 1) % 4], nx = (c0[0] + c1[0]) / 2 - p[0], ny = (c0[1] + c1[1]) / 2 - p[1];
        if (nx * sn + ny * cy <= 0) continue;
        o += '<polygon points="' + pts([[c0[0], c0[1], z0], [c1[0], c1[1], z0], [c1[0], c1[1], z1], [c0[0], c0[1], z1]]) + '" fill="' + shade(fill, 0.1 + 0.12 * (i % 2)) + '"/>';
      }
      o += '<polygon points="' + pts(cs.map(function (c) { return [c[0], c[1], z1]; })) + '" fill="' + fill + '"/>';
      return '<g class="s3-box s3-token">' + o + "</g>";
    }
    /* camera */
    function tween(ms, fn, done) {
      if (reduceMotion) { fn(1); need(); if (done) done(); return; }
      var t0 = performance.now();
      (function step(now) { var t = Math.min(1, (now - t0) / ms); fn(t); need(); if (t < 1) requestAnimationFrame(step); else if (done) done(); })(t0);
    }
    function flyTo(to, ms) {
      var a = { yaw: cam.yaw, pitch: cam.pitch, zoom: cam.zoom, c: cam.c.slice() };
      tween(ms || 650, function (t) { var e = 1 - Math.pow(1 - t, 3);
        cam.yaw = a.yaw + (to.yaw - a.yaw) * e; cam.pitch = a.pitch + (to.pitch - a.pitch) * e; cam.zoom = a.zoom + (to.zoom - a.zoom) * e;
        cam.c = [0, 1, 2].map(function (i) { return a.c[i] + (to.c[i] - a.c[i]) * e; }); });
    }
    function focus(id) {
      focusId = id;
      if (!id) { flyTo(home); return; }
      var b = byId[id]; flyTo({ yaw: cam.yaw, pitch: cam.pitch, zoom: Math.max(cam.zoom, 1.9), c: [b.x + b.w / 2, b.y + b.d / 2, b.z + b.h / 2] });
      if (b.tip) read.innerHTML = "<b>" + b.label + ".</b> " + b.tip;
    }
    var drag = null;
    svg.addEventListener("pointerdown", function (e) { var g = e.target.closest && e.target.closest("[data-id]");
      drag = { x: e.clientX, y: e.clientY, yaw: cam.yaw, pitch: cam.pitch, c: cam.c.slice(), moved: false, pan: e.shiftKey, id: g ? g.getAttribute("data-id") : null }; svg.setPointerCapture(e.pointerId); });
    svg.addEventListener("pointermove", function (e) {
      if (!drag) return;
      var dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      if (Math.abs(dx) + Math.abs(dy) > 4) drag.moved = true;
      if (!drag.moved) return;
      if (drag.pan) { var k = S0 * cam.zoom, cy = Math.cos(cam.yaw), sn = Math.sin(cam.yaw), sp = Math.sin(cam.pitch);
        var ux = -dx / k, uy = -dy / k / sp; cam.c = [drag.c[0] + ux * cy + uy * sn, drag.c[1] - ux * sn + uy * cy, drag.c[2]]; }
      else { cam.yaw = drag.yaw - dx * 0.008; cam.pitch = Math.max(0.3, Math.min(1.25, drag.pitch + dy * 0.006)); }
      svg.classList.add("dragging"); need();
    });
    function endDrag(e) {
      if (!drag) return; var was = drag; drag = null; svg.classList.remove("dragging");
      if (!was.moved) focus(was.id && focusId !== was.id ? was.id : null);
    }
    svg.addEventListener("pointerup", endDrag); svg.addEventListener("pointercancel", function () { drag = null; svg.classList.remove("dragging"); });
    svg.addEventListener("wheel", function (e) { if (!(e.ctrlKey || e.metaKey)) return; e.preventDefault(); cam.zoom = Math.max(0.6, Math.min(3.2, cam.zoom * Math.exp(-e.deltaY * 0.01))); need(); }, { passive: false });
    svg.addEventListener("dblclick", function (e) { e.preventDefault(); flyTo({ yaw: cam.yaw, pitch: cam.pitch, zoom: Math.min(3.2, cam.zoom * 1.5), c: cam.c }, 350); });
    svg.addEventListener("keydown", function (e) {
      var k = e.key, used = true;
      if (k === "ArrowLeft") cam.yaw += 0.12; else if (k === "ArrowRight") cam.yaw -= 0.12;
      else if (k === "ArrowUp") cam.pitch = Math.min(1.25, cam.pitch + 0.08); else if (k === "ArrowDown") cam.pitch = Math.max(0.3, cam.pitch - 0.08);
      else if (k === "+" || k === "=") cam.zoom = Math.min(3.2, cam.zoom * 1.2); else if (k === "-") cam.zoom = Math.max(0.6, cam.zoom / 1.2);
      else if (k === "0") { focus(null); } else used = false;
      if (used) { e.preventDefault(); need(); }
    });
    ctl.addEventListener("click", function (e) {
      var b = e.target.closest("button[data-z]"); if (!b) return;
      var z = +b.getAttribute("data-z");
      if (z === 0) { focusId = null; flyTo(home); } else flyTo({ yaw: cam.yaw, pitch: cam.pitch, zoom: Math.max(0.6, Math.min(3.2, cam.zoom * (z > 0 ? 1.35 : 1 / 1.35))), c: cam.c }, 300);
    });
    /* tokens */
    function fly(tk, a, b, ms, lift, id, opt) {
      return new Promise(function (res) {
        var dist = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]); lift = lift == null ? Math.max(1.2, dist * 0.28) : lift;
        tween(ms || Math.max(650, dist * 110), function (u) {
          if (id !== runId) return;
          var t = opt && opt.thrown ? 1 - Math.pow(1 - u, 1.8) : u;                    /* thrown: leaves fast, settles slowly */
          tk.p = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t + lift * 4 * t * (1 - t)];
          if (opt && opt.spin) tk.rot = 0.001 + opt.spin * 2 * Math.PI * t;
          tk.trail.push(tk.p.slice());
        }, res);
      });
    }
    /* move a box for a moment: fn(t) returns its offset {x, y, z, s} at time t in [0, 1] */
    function wobble(boxId, ms, fn, id) {
      return new Promise(function (res) {
        tween(ms, function (t) { if (id !== runId) return; if (t >= 1) delete wob[boxId]; else wob[boxId] = fn(t); }, res);
      });
    }
    function spring(t, freq, damp) { return Math.exp(-damp * t) * Math.cos(freq * 2 * Math.PI * t); }
    /* the verifier refuses a policy: it reddens, shakes its head with the policy still on it, then bats the policy back */
    async function reject(mv, tk, id) {
      var v = mv.to, back = mv.back || {}, home = tk.p.slice(), cy = Math.cos(cam.yaw), sn = Math.sin(cam.yaw);
      marks[v] = { state: "bad", sub: mv.says || "" };
      tk.label = "";                                                                    /* its name would sit on the verifier's own label */
      if (reduceMotion) { need(); await wait(0); tokens.splice(tokens.indexOf(tk), 1); delete marks[v]; return; }
      var burst = { id: v, t: 0 }; fx.push(burst);
      tween(760, function (t) { burst.t = t; }, function () { var i = fx.indexOf(burst); if (i >= 0) fx.splice(i, 1); need(); });
      await wobble(v, 720, function (t) {                                               /* a head shake across the screen, dying away */
        var a = 0.3 * Math.sin(t * 2 * Math.PI * 4.5) * Math.pow(1 - t, 1.3), o = { x: a * cy, y: -a * sn, s: 1 - 0.05 * Math.sin(Math.PI * Math.min(1, t * 6)) };
        tk.p = [home[0] + o.x, home[1] + o.y, topOf(v)[2] + 0.8 + 0.12 * Math.sin(t * 2 * Math.PI * 2)]; return o;
      }, id);
      if (id !== runId) return;
      await wobble(v, 150, function (t) { var o = { s: 1 - 0.2 * t * t }; tk.p = [home[0], home[1], byId[v].z + byId[v].h * o.s + 0.8 * (1 - t * t)]; return o; }, id);   /* wind up */
      if (id !== runId) return;
      tk.tone = "bad"; tk.label = back.label || ""; tk.trail = [];
      wobble(v, 520, function (t) { return { s: 1 + 0.2 * spring(t, 2.2, 5) * (t < 0.08 ? t / 0.08 * 1.6 - 0.8 : 1) }; }, id);                    /* and spring up under it */
      var dest = topOf(mv.from);
      await fly(tk, [home[0], home[1], byId[v].z + byId[v].h], dest, back.ms || 900, back.lift == null ? 2.6 : back.lift, id, { thrown: true, spin: 1.75 });
      if (id !== runId) return;
      tokens.splice(tokens.indexOf(tk), 1);
      delete marks[v]; need();
      var floats = byId[mv.from].kind === "agent";                                      /* the sender takes the hit: a floating agent dips, a seated box squashes */
      await wobble(mv.from, 520, function (t) { var k = spring(t, 1.6, 5.5) * Math.sin(Math.PI * Math.min(1, t * 5) / 2); return floats ? { z: -0.45 * k } : { s: 1 - 0.1 * k }; }, id);
    }
    function wait(ms) { return new Promise(function (r) { setTimeout(r, reduceMotion ? 0 : ms); }); }
    function flash(idBox, state, ms, id) { marks[idBox] = { state: state }; need(); return wait(ms).then(function () { if (id === runId) { delete marks[idBox]; need(); } }); }
    async function runAct(i, id) {
      var act = cfg.acts[i]; setStep(i); read.textContent = act.text;
      for (var k = 0; k < act.moves.length; k++) {
        var mv = act.moves[k]; if (id !== runId) return;
        var a = topOf(mv.from), b = topOf(mv.to), tk = { p: a, tone: mv.tone || "neutral", label: mv.label || "", trail: [] };
        if (mv.react === "reject") { var tb = byId[mv.to]; b = [b[0] - 0.4 * tb.w * Math.sin(cam.yaw), b[1] - 0.4 * tb.d * Math.cos(cam.yaw), b[2] + 0.8]; }
        tokens.push(tk);
        await fly(tk, a, b, mv.ms, mv.lift, id);
        if (id !== runId) return;
        if (!reduceMotion) { tk.trail = []; await fly(tk, b, b, 170, 0.35, id); }      /* a small hop as it lands */
        if (mv.react === "reject") { await reject(mv, tk, id); if (id !== runId) return; continue; }
        tokens.splice(tokens.indexOf(tk), 1);
        if (mv.react === "accept" && !reduceMotion) wobble(mv.to, 460, function (t) { return { s: 1 - 0.12 * spring(t, 1.5, 5) * Math.sin(Math.PI * Math.min(1, t * 6) / 2) }; }, id);   /* a nod */
        if (mv.flash) await flash(mv.to, mv.flash, 420, id);
        if (mv.mark) marks[mv.to] = mv.mark;
        need();
      }
      await wait(act.hold || 900);
    }
    async function play(from) {
      var id = ++runId; tokens = []; wob = {}; fx = [];
      if (!from) marks = {};
      playBtn.innerHTML = "Restart"; need();
      for (var i = from || 0; i < cfg.acts.length; i++) { if (id !== runId) return; await runAct(i, id); }
      if (id === runId) playBtn.innerHTML = "&#9654; Replay";
    }
    function finalState() { marks = {}; cfg.acts.forEach(function (a) { a.moves.forEach(function (m) { if (m.mark) marks[m.to] = m.mark; }); }); read.textContent = cfg.acts[cfg.acts.length - 1].text; setStep(cfg.acts.length - 1); need(); }
    playBtn.addEventListener("click", function () { play(0); });
    foot.querySelector(".s3-steps").addEventListener("click", function (e) {
      var b = e.target.closest("button[data-i]"); if (!b) return;
      var i = +b.getAttribute("data-i"), id = ++runId; tokens = []; marks = {}; wob = {}; fx = [];
      for (var k = 0; k < i; k++) cfg.acts[k].moves.forEach(function (m) { if (m.mark) marks[m.to] = m.mark; });
      runAct(i, id).then(function () { if (id === runId) playBtn.innerHTML = "&#9654; Replay"; });
    });
    finalState(); playBtn.innerHTML = "&#9654; Play";
    if (!reduceMotion && "IntersectionObserver" in window) {
      var seen = false;
      new IntersectionObserver(function (en, io) { if (!seen && en[0].isIntersecting) { seen = true; io.disconnect(); play(0); } }, { threshold: 0.55 }).observe(svg);
    }
  }

  function each(kind, fn) {
    document.querySelectorAll('.xf [data-xf-chart="' + kind + '"]').forEach(function (host) {
      var src = host.querySelector('script[type="application/json"]');
      if (!src) return;
      try { fn(host, JSON.parse(src.textContent)); } catch (err) { host.insertAdjacentText("beforeend", "Chart failed to render: " + err.message); }
    });
  }
  each("line", lineChart);
  each("lanes", lanesChart);
  each("budget", budgetTimeline);
  each("race", raceChart);
  each("rules", rulesChart);
  each("session", sessionChart);
  each("scene3d", scene3d);

  /* "Figure N" links in the prose take the number the page gives the target figure */
  /* code blocks fade at the right edge only when a line really runs past it */
  document.querySelectorAll(".rp-prose pre").forEach(function (pre) { if (!pre.closest(".xf") && pre.scrollWidth > pre.clientWidth + 1) pre.classList.add("rp-clip"); });
  (function () {
    /* only figures whose caption actually prints a number: the opening replay has a caption but no number */
    var numbered = [].slice.call(document.querySelectorAll("figure.xf")).filter(function (f) {
      var c = f.querySelector("figcaption.n"); return c && getComputedStyle(c, "::before").content !== "none";
    });
    document.querySelectorAll("a.fig-ref").forEach(function (a) {
      var id = a.getAttribute("href").slice(1), k = numbered.findIndex(function (f) { return f.id === id; });
      if (k >= 0) a.textContent = "Figure " + (k + 1);
    });
  })();
})();