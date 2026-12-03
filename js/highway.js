// The note highway. Notes travel downward; the bottom edge is the attack.
// Ring the bell when that edge meets the brass line.

import { BELL_BY_ID } from "./bells.js";

function roundRect(ctx, x, y, w, h, r) {
  const rr = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

export class Highway {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.song = null;
    this.mode = "listen";
    this.mine = new Set();
    this.hitYRatio = 0.8;
  }

  setSong(song) {
    this.song = song;
  }

  setAssignment(mode, mine) {
    this.mode = mode;
    this.mine = new Set(mine);
  }

  resize() {
    const canvas = this.canvas;
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(1, Math.floor(rect.width));
    const h = Math.max(1, Math.floor(rect.height));
    if (canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(h * dpr)) {
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
    }
    this.w = w;
    this.h = h;
    this.dpr = dpr;
  }

  layout() {
    const pitches = this.song ? this.song.pitches : [];
    const compact = this.h < 210;
    const header = compact ? 20 : 26;
    const pad = 8;
    const n = Math.max(1, pitches.length);
    const laneW = (this.w - pad * 2) / n;
    const hitY = Math.max(header + 36, this.h * this.hitYRatio);
    const travel = Math.max(40, hitY - header - 6);
    const px = travel / 4.2;
    return { pitches, header, pad, laneW, hitY, px, compact };
  }

  required(pitch) {
    if (this.mode === "listen") return false;
    if (this.mode === "all") return true;
    return this.mine.has(pitch);
  }

  draw(beat, loop) {
    if (!this.w) this.resize();
    const ctx = this.ctx;
    const { w, h, dpr } = this;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);

    const sky = ctx.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, "#122033");
    sky.addColorStop(1, "#0c1626");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);

    if (!this.song) return;
    const L = this.layout();
    const { pitches, header, pad, laneW, hitY, px } = L;

    pitches.forEach((pitch, i) => {
      const x = pad + i * laneW;
      const mine = this.required(pitch);
      const dim = this.mode === "mine" && !mine;
      ctx.fillStyle = dim ? "rgba(255,255,255,0.015)" : hexAlpha(BELL_BY_ID[pitch].color, mine ? 0.14 : 0.07);
      ctx.fillRect(x + 1, header, laneW - 2, h - header);
      ctx.fillStyle = hexAlpha(BELL_BY_ID[pitch].color, 0.35);
      ctx.fillRect(x + laneW / 2 - 0.5, header, 1, hitY - header);
    });

    ctx.save();
    ctx.beginPath();
    ctx.rect(0, header, w, h - header);
    ctx.clip();

    const loopStart = loop ? (loop.start - 1) * this.song.beatsPerMeasure : null;
    const loopEnd = loop ? loop.end * this.song.beatsPerMeasure : null;

    for (const note of this.song.notes) {
      if (note.rest) continue;
      if (loop && (note.start < loopStart - 0.01 || note.start >= loopEnd - 0.01)) continue;
      const i = pitches.indexOf(note.p);
      if (i < 0) continue;
      const yAttack = hitY + (beat - note.start) * px;
      const tail = Math.max(L.compact ? 8 : 12, note.d * px * 0.92);
      if (yAttack < header - 20 || yAttack - tail > h + 30) continue;

      const laneX = pad + i * laneW;
      const jewelW = Math.max(14, Math.min(laneW * 0.62, 56));
      const x = laneX + (laneW - jewelW) / 2;
      const y = yAttack - tail;
      const mine = this.required(note.p);
      const dim = this.mode === "mine" && !mine;
      const missed = note.judged === "miss";
      const color = missed ? "#8d93a0" : BELL_BY_ID[note.p].color;

      let alpha = 1;
      if (yAttack > hitY) alpha = Math.max(0, 1 - (yAttack - hitY) / (px * 1.7));
      if (missed) alpha *= 0.55;
      if (dim) alpha *= 0.42;
      if (alpha <= 0.02) continue;

      ctx.save();
      ctx.globalAlpha = alpha;
      const grad = ctx.createLinearGradient(x, y, x, yAttack);
      grad.addColorStop(0, shade(color, 1.18));
      grad.addColorStop(0.55, color);
      grad.addColorStop(1, shade(color, 0.72));
      roundRect(ctx, x, y, jewelW, tail, Math.min(10, jewelW / 2));
      ctx.fillStyle = grad;
      ctx.fill();
      ctx.fillStyle = "rgba(255,255,255,0.28)";
      roundRect(ctx, x + 2, yAttack - Math.min(7, tail), jewelW - 4, Math.min(6, tail), 3);
      ctx.fill();
      if (mine || this.mode === "listen") {
        ctx.strokeStyle = "rgba(255,255,255,0.35)";
        ctx.lineWidth = 1;
        roundRect(ctx, x + 0.5, y + 0.5, jewelW - 1, tail - 1, Math.min(10, jewelW / 2));
        ctx.stroke();
      }
      ctx.restore();
    }
    ctx.restore();

    ctx.fillStyle = "#122033";
    ctx.fillRect(0, 0, w, header);
    pitches.forEach((pitch, i) => {
      const x = pad + i * laneW;
      const mine = this.required(pitch);
      const dim = this.mode === "mine" && !mine;
      ctx.font = `700 ${L.compact ? 12 : 14}px Palatino, Georgia, serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = dim ? "rgba(246,241,230,0.45)" : BELL_BY_ID[pitch].color;
      ctx.fillText(pitch, x + laneW / 2, header / 2 + 1);
      if (this.mode === "mine" && mine) {
        ctx.fillStyle = "#e0b15a";
        ctx.fillRect(x + laneW * 0.22, header - 2, laneW * 0.56, 2);
      }
    });

    const pulse = 1 - Math.min(1, (beat - Math.floor(beat)) / 0.18);
    ctx.save();
    ctx.shadowColor = "rgba(224,177,90,0.85)";
    ctx.shadowBlur = 8 + pulse * 8;
    ctx.strokeStyle = `rgba(240, 214, 156, ${0.85 + pulse * 0.15})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(6, hitY);
    ctx.lineTo(w - 6, hitY);
    ctx.stroke();
    ctx.restore();

    ctx.font = "600 11px Palatino, Georgia, serif";
    ctx.fillStyle = "rgba(240,214,156,0.8)";
    ctx.textAlign = "left";
    ctx.textBaseline = "alphabetic";
    ctx.fillText("ring", 10, hitY - 8);
  }
}

function hexAlpha(hex, a) {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return `rgba(${r},${g},${b},${a})`;
}

function shade(hex, k) {
  const r = Math.max(0, Math.min(255, Math.round(parseInt(hex.slice(1, 3), 16) * k)));
  const g = Math.max(0, Math.min(255, Math.round(parseInt(hex.slice(3, 5), 16) * k)));
  const b = Math.max(0, Math.min(255, Math.round(parseInt(hex.slice(5, 7), 16) * k)));
  return `rgb(${r} ${g} ${b})`;
}
