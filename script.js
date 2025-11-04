const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
const lerp = (a, b, t) => a + (b - a) * t;

function setTheme(mode) {
  const body = document.body;
  if (mode === "light") body.classList.add("light");
  else body.classList.remove("light");
}

// Palettes
const PALETTES = {
  sunset: ["#fb7185", "#f97316", "#f59e0b", "#a78bfa", "#22d3ee"],
  ocean: ["#38bdf8", "#0ea5e9", "#22d3ee", "#34d399", "#60a5fa"],
  aurora: ["#34d399", "#22c55e", "#a3e635", "#67e8f9", "#22d3ee"],
  mono: ["#ffffff", "#e2e8f0", "#94a3b8", "#64748b", "#475569"],
};

class ParticleSystem {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = this.canvas.getContext("2d");
    this.dpr = Math.max(1, Math.min(2, window.devicePixelRatio || 1));
    this.width = 0;
    this.height = 0;

    this.particles = [];
    this.links = [];
    this.pointer = { x: 0, y: 0, active: false };

    // Settings
    this.count = 160;
    this.speed = 0.35; // px/ms
    this.linkRadius = 120;
    this.palette = PALETTES.sunset;
    this.running = true;

    this._last = performance.now();

    this._onResize = this.resize.bind(this);
    this._onPointerMove = this.onPointerMove.bind(this);
    this._onPointerLeave = this.onPointerLeave.bind(this);

    window.addEventListener("resize", this._onResize);
    this.canvas.addEventListener("pointermove", this._onPointerMove);
    this.canvas.addEventListener("pointerleave", this._onPointerLeave);

    this.resize();
    this.resetParticles();
    this.loop();
  }

  destroy() {
    window.removeEventListener("resize", this._onResize);
    this.canvas.removeEventListener("pointermove", this._onPointerMove);
    this.canvas.removeEventListener("pointerleave", this._onPointerLeave);
  }

  resize() {
    const { clientWidth, clientHeight } = this.canvas;
    this.width = clientWidth;
    this.height = clientHeight;
    this.canvas.width = Math.floor(clientWidth * this.dpr);
    this.canvas.height = Math.floor(clientHeight * this.dpr);
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
  }

  resetParticles() {
    this.particles = new Array(this.count).fill(0).map(() => this.createParticle());
  }

  createParticle() {
    const angle = Math.random() * Math.PI * 2;
    const speed = (0.3 + Math.random()) * this.speed; // px/ms
    const color = this.palette[Math.floor(Math.random() * this.palette.length)];
    return {
      x: Math.random() * this.width,
      y: Math.random() * this.height,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      r: 1 + Math.random() * 2,
      color,
    };
  }

  setCount(n) {
    this.count = n;
    const diff = n - this.particles.length;
    if (diff > 0) {
      for (let i = 0; i < diff; i++) this.particles.push(this.createParticle());
    } else if (diff < 0) {
      this.particles.length = n;
    }
  }

  setPalette(name) {
    this.palette = PALETTES[name] || PALETTES.sunset;
    // recolor existing
    for (const p of this.particles) {
      p.color = this.palette[Math.floor(Math.random() * this.palette.length)];
    }
  }

  onPointerMove(e) {
    const rect = this.canvas.getBoundingClientRect();
    this.pointer.x = e.clientX - rect.left;
    this.pointer.y = e.clientY - rect.top;
    this.pointer.active = true;
  }
  onPointerLeave() {
    this.pointer.active = false;
  }

  step(dt) {
    const w = this.width;
    const h = this.height;

    for (const p of this.particles) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;

      // bounce
      if (p.x < 0) { p.x = 0; p.vx *= -1; }
      if (p.x > w) { p.x = w; p.vx *= -1; }
      if (p.y < 0) { p.y = 0; p.vy *= -1; }
      if (p.y > h) { p.y = h; p.vy *= -1; }

      // pointer influence
      if (this.pointer.active) {
        const dx = this.pointer.x - p.x;
        const dy = this.pointer.y - p.y;
        const dist2 = dx * dx + dy * dy;
        const r = 120;
        if (dist2 < r * r) {
          const f = -0.015; // repulse
          p.vx += f * dx / Math.sqrt(dist2 + 0.001);
          p.vy += f * dy / Math.sqrt(dist2 + 0.001);
        }
      }
    }
  }

  draw() {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.width, this.height);

    // lines
    const r = this.linkRadius;
    for (let i = 0; i < this.particles.length; i++) {
      const a = this.particles[i];
      for (let j = i + 1; j < this.particles.length; j++) {
        const b = this.particles[j];
        const dx = a.x - b.x;
        const dy = a.y - b.y;
        const d = Math.hypot(dx, dy);
        if (d < r) {
          const t = 1 - d / r;
          ctx.globalAlpha = 0.15 * t;
          const g = ctx.createLinearGradient(a.x, a.y, b.x, b.y);
          g.addColorStop(0, a.color);
          g.addColorStop(1, b.color);
          ctx.strokeStyle = g;
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(b.x, b.y);
          ctx.stroke();
        }
      }
    }
    ctx.globalAlpha = 1;

    // dots
    for (const p of this.particles) {
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  loop() {
    if (!this.running) return;
    const now = performance.now();
    const dt = now - this._last; // ms
    this._last = now;

    this.step(dt);
    this.draw();

    requestAnimationFrame(() => this.loop());
  }
}

// Tilt cards
function enableTilt(root = document) {
  const cards = [...root.querySelectorAll(".tilt")];
  cards.forEach((card) => {
    const strength = 10;
    let rect = card.getBoundingClientRect();

    const onEnter = () => { rect = card.getBoundingClientRect(); };
    const onMove = (e) => {
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      const rx = ((y / rect.height) - 0.5) * -strength;
      const ry = ((x / rect.width) - 0.5) * strength;
      card.style.setProperty("--rx", rx.toFixed(2) + "deg");
      card.style.setProperty("--ry", ry.toFixed(2) + "deg");
      card.style.setProperty("--mx", (x / rect.width * 100).toFixed(2) + "%");
      card.style.setProperty("--my", (y / rect.height * 100).toFixed(2) + "%");
    };
    const onLeave = () => {
      card.style.setProperty("--rx", "0deg");
      card.style.setProperty("--ry", "0deg");
      card.style.setProperty("--mx", "50%");
      card.style.setProperty("--my", "50%");
    };

    card.addEventListener("pointerenter", onEnter);
    card.addEventListener("pointermove", onMove);
    card.addEventListener("pointerleave", onLeave);
  });
}

function init() {
  const canvas = document.getElementById("scene");
  const system = new ParticleSystem(canvas);

  // Controls
  const $ = (id) => document.getElementById(id);
  const count = $("count");
  const speed = $("speed");
  const radius = $("radius");
  const countOut = $("countOut");
  const speedOut = $("speedOut");
  const radiusOut = $("radiusOut");
  const palette = $("palette");
  const randomize = $("randomize");
  const pause = $("pause");
  const themeToggle = $("themeToggle");

  const updateOutputs = () => {
    countOut.textContent = String(system.count);
    speedOut.textContent = (system.speed).toFixed(2);
    radiusOut.textContent = String(system.linkRadius);
  };
  updateOutputs();

  count.addEventListener("input", () => {
    const v = clamp(parseInt(count.value, 10) || 0, 10, 800);
    system.setCount(v);
    updateOutputs();
  });
  speed.addEventListener("input", () => {
    const v = clamp(parseInt(speed.value, 10) || 0, 0, 200) / 100;
    system.speed = v;
    updateOutputs();
  });
  radius.addEventListener("input", () => {
    const v = clamp(parseInt(radius.value, 10) || 0, 20, 400);
    system.linkRadius = v;
    updateOutputs();
  });
  palette.addEventListener("change", () => {
    system.setPalette(palette.value);
  });

  randomize.addEventListener("click", () => {
    const next = Object.keys(PALETTES)[Math.floor(Math.random() * Object.keys(PALETTES).length)];
    palette.value = next;
    system.setPalette(next);

    const c = Math.floor(80 + Math.random() * 360);
    const s = (Math.random() * 0.9).toFixed(2);
    const r = Math.floor(60 + Math.random() * 200);
    count.value = String(c);
    speed.value = String(Math.floor(s * 100));
    radius.value = String(r);
    system.setCount(c);
    system.speed = parseInt(speed.value, 10) / 100;
    system.linkRadius = r;
    updateOutputs();
  });

  pause.addEventListener("click", () => {
    system.running = !system.running;
    if (system.running) {
      pause.classList.add("ghost");
      pause.textContent = "Pause";
      pause.setAttribute("aria-pressed", "false");
      system._last = performance.now();
      system.loop();
    } else {
      pause.classList.remove("ghost");
      pause.textContent = "Resume";
      pause.setAttribute("aria-pressed", "true");
    }
  });

  // Theme toggle
  const prefersLight = window.matchMedia && window.matchMedia('(prefers-color-scheme: light)');
  const stored = localStorage.getItem('theme');
  if (stored) setTheme(stored);
  else if (prefersLight.matches) setTheme('light');

  themeToggle.addEventListener('click', () => {
    const isLight = document.body.classList.toggle('light');
    localStorage.setItem('theme', isLight ? 'light' : 'dark');
  });

  // Footer year
  const y = document.getElementById('year');
  if (y) y.textContent = String(new Date().getFullYear());

  enableTilt();
}

window.addEventListener("DOMContentLoaded", init);
