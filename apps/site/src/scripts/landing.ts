// The landing page's sample mocks, tabs and light streaks.

const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** A seeded pseudo-random source, so the sample mocks look the same on every visit. */
function seeded(seed: number): () => number {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
}

/* ---------- heatmap mock ---------- */
{
  const heat = document.getElementById("heat")!;
  const cols = ["#1A1B1E", "#3A1D12", "#6B2A14", "#B5431C", "#F25C2A"];
  const rnd = seeded(7);
  for (let d = 0; d < 7; d++) {
    for (let h = 0; h < 18; h++) {
      const hour = h + 6;
      let v = 0.15 + 0.55 * Math.exp(-Math.pow((hour - 12.5) / 1.6, 2)) + 0.9 * Math.exp(-Math.pow((hour - 20) / 1.8, 2));
      v *= d >= 5 ? 1.2 : 0.85;
      v += (rnd() - 0.5) * 0.35;
      const level = Math.max(0, Math.min(4, Math.floor(v * 4.2)));
      const cell = document.createElement("i");
      cell.style.background = cols[level]!;
      heat.appendChild(cell);
    }
  }
}

/* ---------- QR mock ---------- */
{
  const n = 25;
  const r = seeded(11);
  let d = "";
  const inFinder = (x: number, y: number) => (x < 8 && y < 8) || (x >= n - 8 && y < 8) || (x < 8 && y >= n - 8);
  const finder = (ox: number, oy: number) => {
    for (let y = 0; y < 7; y++) {
      for (let x = 0; x < 7; x++) {
        const on = x === 0 || x === 6 || y === 0 || y === 6 || (x >= 2 && x <= 4 && y >= 2 && y <= 4);
        if (on) d += `M${ox + x} ${oy + y}h1v1h-1z`;
      }
    }
  };
  finder(0, 0);
  finder(n - 7, 0);
  finder(0, n - 7);
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      if (!inFinder(x, y) && r() < 0.47) d += `M${x} ${y}h1v1h-1z`;
    }
  }
  document.getElementById("qrPath")!.setAttribute("d", d);
}

/* ---------- vertical tabs ---------- */
{
  const copies = [
    "A click goes <b>straight to your page</b>. There is never an ad or a waiting page in between.",
    "If our database can't be read, <b>a saved copy keeps recent links working</b>. Links have no expiry date.",
    "Every click is recorded without cookies and without the visitor's IP address. <b>The reports page is not ready yet.</b>",
  ];
  const tabs = [...document.querySelectorAll<HTMLButtonElement>(".tabs-v [role=tab]")];
  const panel = document.getElementById("tp")!;
  const select = (i: number, focus = false) => {
    tabs.forEach((tab, j) => {
      tab.setAttribute("aria-selected", String(i === j));
      tab.tabIndex = i === j ? 0 : -1;
    });
    panel.innerHTML = copies[i]!;
    panel.setAttribute("aria-labelledby", tabs[i]!.id);
    if (focus) tabs[i]!.focus();
  };
  tabs.forEach((tab, i) => {
    tab.addEventListener("click", () => select(i));
    tab.addEventListener("keydown", (e) => {
      if (e.key === "ArrowDown" || e.key === "ArrowRight") {
        e.preventDefault();
        select((i + 1) % tabs.length, true);
      }
      if (e.key === "ArrowUp" || e.key === "ArrowLeft") {
        e.preventDefault();
        select((i + tabs.length - 1) % tabs.length, true);
      }
    });
  });
}

/* ---------- compare tabs ---------- */
{
  const body = document.getElementById("cmpBody")!;
  const rows = JSON.parse(body.dataset.rows!) as Record<"free" | "paid", string[][]>;
  const free = document.getElementById("cmpFree")!;
  const paid = document.getElementById("cmpPaid")!;
  const select = (key: "free" | "paid", focus = false) => {
    const isFree = key === "free";
    free.setAttribute("aria-selected", String(isFree));
    paid.setAttribute("aria-selected", String(!isFree));
    free.tabIndex = isFree ? 0 : -1;
    paid.tabIndex = isFree ? -1 : 0;
    body.setAttribute("aria-labelledby", isFree ? "cmpFree" : "cmpPaid");
    body.replaceChildren(
      ...rows[key].map(([feature, them, us]) => {
        const tr = document.createElement("tr");
        const th = document.createElement("th");
        th.scope = "row";
        th.textContent = feature!;
        const themCell = document.createElement("td");
        themCell.className = "them";
        themCell.textContent = them!;
        const usCell = document.createElement("td");
        usCell.className = "us";
        usCell.textContent = us!;
        tr.append(th, themCell, usCell);
        return tr;
      }),
    );
    if (focus) (isFree ? free : paid).focus();
  };
  free.addEventListener("click", () => select("free"));
  paid.addEventListener("click", () => select("paid"));
  for (const tab of [free, paid]) {
    tab.addEventListener("keydown", (e) => {
      if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
        e.preventDefault();
        select(tab === free ? "paid" : "free", true);
      }
    });
  }
}

/* ---------- light streaks (2D canvas at device resolution, 30 fps, paused off screen) ---------- */

interface Drop {
  x: number;
  w: number;
  y: number;
  len: number;
  a: number;
  sp: number;
  ph: number;
  f: number;
  warm: boolean;
}

interface Hot {
  x: number;
  y: number;
  len: number;
  a: number;
  ph: number;
  f: number;
  warm: boolean;
  on: boolean;
}

function streaks(canvas: HTMLCanvasElement, opt: { env: boolean; dim: number; seed: number }) {
  const ctx = canvas.getContext("2d", { alpha: false })!;
  let W = 0;
  let H = 0;
  let rain: Drop[] = [];
  let hot: Hot[] = [];
  let r = seeded(opt.seed);
  let visible = true;
  let last = 0;
  let t = 0;
  let raf = 0;
  const g = (x: number, m: number, w: number) => {
    const z = (x - m) / w;
    return Math.exp(-z * z);
  };

  function build() {
    const rc = canvas.getBoundingClientRect();
    if (!rc.width) return;
    const mobile = rc.width < 700;
    const cell = mobile ? 3 : 4;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(rc.width * dpr);
    canvas.height = Math.round(rc.height * dpr);
    const k = cell * dpr;
    W = rc.width / cell;
    H = rc.height / cell;
    ctx.setTransform(k, 0, 0, k, 0, 0);
    r = seeded(opt.seed);
    rain = [];
    hot = [];
    for (let x = 0; x < Math.floor(W); x++) {
      const u = x / W;
      const env = opt.env
        ? mobile
          ? 0.3 + 0.9 * g(u, 0.62, 0.28)
          : 0.22 + 0.9 * g(u, 0.72, 0.17) + 0.45 * g(u, 0.93, 0.05)
        : 0.6;
      const count = 1 + Math.floor(r() * 2.6);
      for (let j = 0; j < count; j++) {
        const len = H * (0.08 + r() * 0.6);
        rain.push({
          x: x + 0.5,
          w: 0.22 + r() * 0.34,
          y: r() * (H + len),
          len,
          a: (0.04 + r() * r() * 0.42) * env * opt.dim,
          sp: (r() - 0.5) * 2.4,
          ph: r() * 6.28,
          f: 0.4 + r() * 2.4,
          warm: r() < 0.55,
        });
      }
      if (opt.env && r() < 0.08 * env) {
        const len = H * (0.25 + r() * 0.6);
        hot.push({
          x: x + 0.5,
          y: (r() * 0.6 - 0.1) * H,
          len,
          a: 0.45 + r() * 0.5,
          ph: r() * 6.28,
          f: 0.3 + r() * 1.4,
          warm: r() < 0.6,
          on: true,
        });
      }
    }
  }

  function draw() {
    ctx.globalCompositeOperation = "source-over";
    ctx.globalAlpha = 1;
    ctx.fillStyle = "#000";
    ctx.fillRect(0, 0, W + 1, H + 1);
    ctx.globalCompositeOperation = "lighter";
    for (let pass = 0; pass < 2; pass++) {
      ctx.fillStyle = pass === 0 ? "rgb(242,92,42)" : "rgb(236,231,222)";
      for (const d of rain) {
        if (d.warm !== (pass === 0)) continue;
        const a = d.a * (pass ? 0.7 : 1) * (0.6 + 0.4 * Math.sin(t * d.f + d.ph));
        const span = H + d.len;
        const y = (((d.y + t * d.sp) % span) + span) % span - d.len;
        ctx.globalAlpha = a;
        ctx.fillRect(d.x - d.w / 2, y, d.w, d.len);
      }
    }
    for (const d of hot) {
      if (!reduce && r() < 0.012) d.on = !d.on;
      if (!d.on) continue;
      const a = d.a * (0.55 + 0.45 * Math.sin(t * d.f + d.ph));
      ctx.fillStyle = d.warm ? "rgb(255,112,62)" : "rgb(248,244,238)";
      ctx.globalAlpha = a * 0.07;
      ctx.fillRect(d.x - 1.1, d.y, 2.2, d.len);
      ctx.globalAlpha = a * 0.16;
      ctx.fillRect(d.x - 0.45, d.y, 0.9, d.len);
      ctx.globalAlpha = a * 0.4;
      ctx.fillRect(d.x - 0.2, d.y - d.len * 0.15, 0.4, d.len * 1.3);
      ctx.globalAlpha = a;
      ctx.fillRect(d.x - 0.2, d.y + d.len * 0.2, 0.4, d.len * 0.6);
    }
    ctx.globalAlpha = 1;
  }

  function loop(ts: number) {
    raf = 0;
    if (!visible || document.hidden) return;
    if (ts - last >= 33) {
      t += Math.min(0.1, (ts - last) / 1000);
      last = ts;
      draw();
    }
    raf = requestAnimationFrame(loop);
  }

  function start() {
    if (reduce) {
      draw();
      return;
    }
    if (!raf) {
      last = performance.now();
      raf = requestAnimationFrame(loop);
    }
  }

  build();
  draw();
  if ("IntersectionObserver" in window) {
    new IntersectionObserver(
      (entries) => {
        visible = entries[0]!.isIntersecting;
        if (visible) start();
      },
      { rootMargin: "80px" },
    ).observe(canvas);
  }
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) start();
  });
  let resize = 0;
  window.addEventListener("resize", () => {
    clearTimeout(resize);
    resize = window.setTimeout(() => {
      build();
      draw();
    }, 150);
  });
  start();
}

try {
  streaks(document.getElementById("heroCanvas") as HTMLCanvasElement, { env: true, dim: 1, seed: 3 });
  streaks(document.getElementById("finalCanvas") as HTMLCanvasElement, { env: false, dim: 0.8, seed: 9 });
} catch {
  // A missing 2D context only loses the decoration.
}
