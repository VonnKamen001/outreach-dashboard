// The pixel breakup: a pill or rounded tile turns blocky, then breaks apart into pixels that drift away.
// Used by setup's "Engage Dashboard" button and by the opening animation.

export const PIXEL = 6; // size of each pixel block, in CSS px

// Redraw the element on a canvas so it can be cut into pixels.
// Colors come from its CSS (--pill-top/--pill-bottom/--pill-edge/--pill-ink) and the corner radius from border-radius,
// so the pixels match what you see.
function paintPill(el) {
  const r = el.getBoundingClientRect();
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const c = document.createElement("canvas");
  c.width = Math.ceil(r.width * dpr); c.height = Math.ceil(r.height * dpr);
  const g = c.getContext("2d");
  g.scale(dpr, dpr);
  const cs = getComputedStyle(el);
  const h = r.height, w = r.width, rad = Math.min(h / 2, w / 2, parseFloat(cs.borderTopLeftRadius) || h / 2);
  const pill = new Path2D();
  pill.moveTo(rad, 0); pill.arcTo(w, 0, w, h, rad); pill.arcTo(w, h, 0, h, rad); pill.arcTo(0, h, 0, 0, rad); pill.arcTo(0, 0, w, 0, rad); pill.closePath();
  const v = (name, fallback) => cs.getPropertyValue(name).trim() || fallback;
  const dark = Boolean(cs.getPropertyValue("--pill-top").trim());
  const fill = g.createLinearGradient(0, 0, 0, h);
  fill.addColorStop(0, v("--pill-top", "rgba(255,255,255,0.34)")); fill.addColorStop(1, v("--pill-bottom", "rgba(255,255,255,0.16)"));
  if (!dark) { g.fillStyle = "rgba(40,30,25,0.18)"; g.fill(pill); }
  g.fillStyle = fill; g.fill(pill);
  g.strokeStyle = v("--pill-edge", "rgba(255,255,255,0.55)"); g.lineWidth = 1.2; g.stroke(pill);

  // label where the real one sits
  const ink = v("--pill-ink", "#fff");
  const labelEl = el.querySelector("[data-label]");
  if (labelEl) {
    const lr = labelEl.getBoundingClientRect(), ls = getComputedStyle(labelEl);
    g.fillStyle = ink; g.font = `${ls.fontWeight} ${ls.fontSize} ${ls.fontFamily}`; g.textBaseline = "middle";
    g.fillText(labelEl.textContent, lr.left - r.left, h / 2 + 0.5);
  }
  const icon = (sel, draw) => {
    const box = el.querySelector(sel)?.getBoundingClientRect();
    if (!box) return;
    const x = box.left - r.left, y = box.top - r.top, s = box.width / 24;
    g.save(); g.strokeStyle = ink; g.fillStyle = ink; g.lineWidth = 2 * s; g.lineCap = "round"; g.lineJoin = "round";
    draw(x, y, s); g.restore();
  };
  // arrow →
  icon(".engage-arrow", (x, y, s) => {
    g.beginPath(); g.moveTo(x + 5 * s, y + 12 * s); g.lineTo(x + 19 * s, y + 12 * s);
    g.moveTo(x + 12 * s, y + 5 * s); g.lineTo(x + 19 * s, y + 12 * s); g.lineTo(x + 12 * s, y + 19 * s); g.stroke();
  });
  // the logo: a dot and two signal arcs
  icon("[data-mark]", (x, y, s) => {
    g.lineWidth = 2.4 * s;
    g.beginPath(); g.arc(x + 6.5 * s, y + 17.5 * s, 2.7 * s, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.arc(x + 6.5 * s, y + 17.5 * s, 7 * s, -Math.PI / 2, 0); g.stroke();
    g.globalAlpha = 0.55; g.beginPath(); g.arc(x + 6.5 * s, y + 17.5 * s, 13.5 * s, -Math.PI / 2, 0); g.stroke();
  });
  return { canvas: c, rect: r, dpr };
}

// Average each PIXEL×PIXEL block into one colored square.
function toBlocks({ canvas, rect, dpr }, { mosaic, sweep }) {
  const g = canvas.getContext("2d");
  const { data, width } = g.getImageData(0, 0, canvas.width, canvas.height);
  const blocks = [];
  const step = PIXEL * dpr;
  for (let by = 0; by < canvas.height; by += step) {
    for (let bx = 0; bx < canvas.width; bx += step) {
      let R = 0, G = 0, B = 0, A = 0, n = 0;
      for (let y = by; y < Math.min(by + step, canvas.height); y += 2) {
        for (let x = bx; x < Math.min(bx + step, canvas.width); x += 2) {
          const i = (y * width + x) * 4, a = data[i + 3] / 255;
          R += data[i] * a; G += data[i + 1] * a; B += data[i + 2] * a; A += a; n++;
        }
      }
      if (A / n < 0.04) continue;
      const x = rect.left + bx / dpr, y = rect.top + by / dpr;
      blocks.push({
        x, y, ox: x, oy: y,
        color: `rgb(${R / A | 0},${G / A | 0},${B / A | 0})`, alpha: Math.min(1, A / n),
        // break off left to right, with a ragged edge
        at: mosaic + (bx / canvas.width) * sweep + (Math.random() - 0.5) * 380,
        vx: 18 + Math.random() * 70, vy: -(14 + Math.random() * 60),
      });
    }
  }
  return blocks;
}

// Plays the breakup of `el` on the full-screen canvas `stage`. Call right before hiding `el`.
// Returns the total time in ms; onDone runs when the last pixel is gone.
export function pixelBreak(el, stage, { mosaic = 650, sweep = 1700, fly = 1100, onDone } = {}) {
  const pill = paintPill(el);
  const blocks = toBlocks(pill, { mosaic, sweep });
  const dpr = pill.dpr;
  stage.width = innerWidth * dpr; stage.height = innerHeight * dpr;
  const g = stage.getContext("2d");
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.imageSmoothingEnabled = false;
  const small = document.createElement("canvas");
  const { rect } = pill;
  const end = mosaic + sweep + fly + 400;
  const start = performance.now();

  const frame = (now) => {
    const t = Math.max(0, now - start);
    g.clearRect(0, 0, innerWidth, innerHeight);
    if (t < mosaic) {
      // step 1: the pill gets blockier, in a few hard steps
      const k = Math.min(1, t / mosaic);
      const size = [1.5, 2.5, 3.5, 5, PIXEL][Math.min(4, Math.floor(k * 5))];
      small.width = Math.max(1, Math.round(rect.width / size)); small.height = Math.max(1, Math.round(rect.height / size));
      const sg = small.getContext("2d"); sg.imageSmoothingEnabled = true;
      sg.clearRect(0, 0, small.width, small.height); sg.drawImage(pill.canvas, 0, 0, small.width, small.height);
      g.drawImage(small, rect.left, rect.top, rect.width, rect.height);
    } else {
      // step 2: pixels break off and drift up and away
      for (const b of blocks) {
        const life = (t - b.at) / fly;
        if (life >= 1) continue;
        let size = PIXEL, alpha = b.alpha;
        if (life > 0) {
          const e = life * life;
          b.x = b.ox + b.vx * life * 1.6 + Math.sin(life * 9 + b.oy) * 3;
          b.y = b.oy + b.vy * life * 1.6 - e * 30;
          size = PIXEL * (1 - life * 0.65);
          alpha = b.alpha * (1 - e) * (Math.random() < 0.12 ? 0.45 : 1); // a little flicker
        } else if (life > -0.12) {
          alpha = b.alpha * (Math.random() < 0.5 ? 1 : 0.6); // shimmer just before letting go
        }
        g.globalAlpha = Math.max(0, alpha);
        g.fillStyle = b.color;
        g.fillRect(Math.round(b.x), Math.round(b.y), Math.max(1, Math.round(size)), Math.max(1, Math.round(size)));
      }
      g.globalAlpha = 1;
    }
    if (t < end) requestAnimationFrame(frame);
    else { g.clearRect(0, 0, innerWidth, innerHeight); onDone?.(); }
  };
  requestAnimationFrame(frame);
  return end;
}
