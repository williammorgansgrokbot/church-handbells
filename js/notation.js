// Staff notation for a single treble line. X is proportional to time so the
// playhead can move at a steady speed. Noteheads use each bell's color.

import { BELL_BY_ID } from "./bells.js";

const SVG = "http://www.w3.org/2000/svg";

// Public-domain treble clef (Wikimedia Commons, GClef.svg). The curl sits
// on the G line when the glyph is scaled and aligned.
const CLEF_D =
  "m12.049 3.5296c0.305 3.1263-2.019 5.6563-4.0772 7.7014-0.9349 0.897-0.155 0.148-0.6437 0.594-0.1022-0.479-0.2986-1.731-0.2802-2.11 0.1304-2.6939 2.3198-6.5875 4.2381-8.0236 0.309 0.5767 0.563 0.6231 0.763 1.8382zm0.651 16.142c-1.232-0.906-2.85-1.144-4.3336-0.885-0.1913-1.255-0.3827-2.51-0.574-3.764 2.3506-2.329 4.9066-5.0322 5.0406-8.5394 0.059-2.232-0.276-4.6714-1.678-6.4836-1.7004 0.12823-2.8995 2.156-3.8019 3.4165-1.4889 2.6705-1.1414 5.9169-0.57 8.7965-0.8094 0.952-1.9296 1.743-2.7274 2.734-2.3561 2.308-4.4085 5.43-4.0046 8.878 0.18332 3.334 2.5894 6.434 5.8702 7.227 1.2457 0.315 2.5639 0.346 3.8241 0.099 0.2199 2.25 1.0266 4.629 0.0925 6.813-0.7007 1.598-2.7875 3.004-4.3325 2.192-0.5994-0.316-0.1137-0.051-0.478-0.252 1.0698-0.257 1.9996-1.036 2.26-1.565 0.8378-1.464-0.3998-3.639-2.1554-3.358-2.262 0.046-3.1904 3.14-1.7356 4.685 1.3468 1.52 3.833 1.312 5.4301 0.318 1.8125-1.18 2.0395-3.544 1.8325-5.562-0.07-0.678-0.403-2.67-0.444-3.387 0.697-0.249 0.209-0.059 1.193-0.449 2.66-1.053 4.357-4.259 3.594-7.122-0.318-1.469-1.044-2.914-2.302-3.792zm0.561 5.757c0.214 1.991-1.053 4.321-3.079 4.96-0.136-0.795-0.172-1.011-0.2626-1.475-0.4822-2.46-0.744-4.987-1.116-7.481 1.6246-0.168 3.4576 0.543 4.0226 2.184 0.244 0.577 0.343 1.197 0.435 1.812zm-5.1486 5.196c-2.5441 0.141-4.9995-1.595-5.6343-4.081-0.749-2.153-0.5283-4.63 0.8207-6.504 1.1151-1.702 2.6065-3.105 4.0286-4.543 0.183 1.127 0.366 2.254 0.549 3.382-2.9906 0.782-5.0046 4.725-3.215 7.451 0.5324 0.764 1.9765 2.223 2.7655 1.634-1.102-0.683-2.0033-1.859-1.8095-3.227-0.0821-1.282 1.3699-2.911 2.6513-3.198 0.4384 2.869 0.9413 6.073 1.3797 8.943-0.5054 0.1-1.0211 0.143-1.536 0.143z";

const LETTER = { C: 0, D: 1, E: 2, F: 3, G: 4, A: 5, B: 6 };
const BASES = [4, 2, 1, 0.5, 0.25, 0.125];

function el(name, attrs) {
  const node = document.createElementNS(SVG, name);
  for (const [k, v] of Object.entries(attrs || {})) node.setAttribute(k, String(v));
  return node;
}

function noteValue(d) {
  for (const base of BASES) {
    if (Math.abs(d - base) < 1e-3) return { base, dots: 0 };
    if (Math.abs(d - base * 1.5) < 1e-3) return { base, dots: 1 };
  }
  return { base: 1, dots: 0 };
}

function staffStep(pitch) {
  const letter = pitch[0];
  const octave = Number(pitch.slice(1));
  return LETTER[letter] + (octave - 4) * 7 - 2;
}

function inkOf(hex) {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  const mix = (c) => Math.round(c * 0.78 + 0x24 * 0.22);
  return `rgb(${mix(r)} ${mix(g)} ${mix(b)})`;
}

function beamGroups(items) {
  const groups = [];
  let group = [];
  const flush = () => {
    if (group.length) groups.push(group);
    group = [];
  };
  for (const item of items) {
    const { base } = noteValue(item.d);
    const beamable = !item.rest && base <= 0.5;
    if (!beamable) {
      flush();
      continue;
    }
    if (group.length) {
      const beat0 = Math.floor(group[0].start + 1e-6);
      if (item.start + 1e-6 >= beat0 + 1) flush();
    }
    group.push(item);
    const beat0 = Math.floor(group[0].start + 1e-6);
    if (item.start + item.d >= beat0 + 1 - 1e-4) flush();
  }
  flush();
  return groups;
}

function shapeStems(group, s) {
  const rx = s * 0.58 * 0.84;
  if (group.length === 1) {
    const n = group[0];
    n.up = n.step < 4;
    n.stemX = n.up ? n.x + rx : n.x - rx;
    n.stemTip = n.up ? n.y - s * 3.35 : n.y + s * 3.35;
    n.beamed = false;
    return;
  }
  const avg = group.reduce((sum, n) => sum + n.step, 0) / group.length;
  const up = avg < 4;
  const minLen = s * 3.15;
  const xs = group.map((n) => (up ? n.x + rx : n.x - rx));
  const dx = xs[xs.length - 1] - xs[0] || 1;
  let y1 = up ? group[0].y - minLen : group[0].y + minLen;
  let y2 = up ? group[group.length - 1].y - minLen : group[group.length - 1].y + minLen;
  const cap = Math.abs(dx) * 0.3;
  if (y2 - y1 > cap) y2 = y1 + cap;
  if (y2 - y1 < -cap) y2 = y1 - cap;
  const tip = (i) => y1 + ((y2 - y1) * (xs[i] - xs[0])) / dx;
  let push = 0;
  group.forEach((n, i) => {
    const len = up ? n.y - tip(i) : tip(i) - n.y;
    if (len < s * 2.5) push = Math.max(push, s * 2.5 - len);
  });
  if (push) {
    const delta = up ? -push : push;
    y1 += delta;
    y2 += delta;
  }
  group.forEach((n, i) => {
    n.up = up;
    n.stemX = xs[i];
    n.stemTip = y1 + ((y2 - y1) * (xs[i] - xs[0])) / dx;
    n.beamed = true;
  });
}

function addBeamLine(parent, x1, y1, x2, y2, width, color) {
  parent.append(
    el("line", {
      x1,
      y1,
      x2,
      y2,
      stroke: color,
      "stroke-width": width,
      "stroke-linecap": "butt",
    })
  );
}

function flagPath(x, y, s, up, index) {
  const dir = up ? 1 : -1;
  const y0 = y + dir * index * s * 0.88;
  const w = s * 0.92;
  const h = s * 1.35 * dir;
  return `M ${x} ${y0}
    C ${x + w * 0.2} ${y0 + h * 0.08}, ${x + w * 1.05} ${y0 + h * 0.42}, ${x + w * 0.62} ${y0 + h * 0.78}
    C ${x + w * 0.95} ${y0 + h * 0.58}, ${x + w * 0.72} ${y0 + h * 0.22}, ${x} ${y0 + h * 0.42}
    Z`;
}

function quarterRestPath(cx, mid, s) {
  // A compact crotchet rest, centered on the middle line.
  const x = cx;
  const y = mid;
  return `M ${x + s * 0.28} ${y - s * 1.45}
    C ${x - s * 0.55} ${y - s * 1.15}, ${x - s * 0.05} ${y - s * 0.72}, ${x + s * 0.42} ${y - s * 0.48}
    C ${x + s * 0.95} ${y - s * 0.22}, ${x + s * 0.2} ${y + s * 0.05}, ${x - s * 0.32} ${y - s * 0.02}
    C ${x - s * 0.95} ${y - s * 0.1}, ${x - s * 0.15} ${y + s * 0.42}, ${x + s * 0.38} ${y + s * 0.62}
    C ${x + s * 0.78} ${y + s * 0.78}, ${x + s * 0.12} ${y + s * 1.15}, ${x - s * 0.48} ${y + s * 1.22}
    L ${x - s * 0.22} ${y + s * 1.48}
    L ${x + s * 0.15} ${y + s * 1.38}
    C ${x + s * 0.72} ${y + s * 1.22}, ${x + s * 0.95} ${y + s * 0.72}, ${x + s * 0.22} ${y + s * 0.48}
    C ${x - s * 0.35} ${y + s * 0.28}, ${x - s * 0.55} ${y + s * 0.02}, ${x + s * 0.05} ${y + s * 0.12}
    C ${x + s * 0.72} ${y + s * 0.22}, ${x + s * 0.55} ${y - s * 0.28}, ${x - s * 0.05} ${y - s * 0.42}
    C ${x - s * 0.62} ${y - s * 0.55}, ${x - s * 0.35} ${y - s * 1.05}, ${x + s * 0.22} ${y - s * 1.22}
    C ${x + s * 0.62} ${y - s * 1.32}, ${x + s * 0.55} ${y - s * 1.55}, ${x + s * 0.28} ${y - s * 1.45} Z`;
}

export function renderScore(song, options = {}) {
  const s = options.staffSpace || 11;
  const px = options.pxPerBeat || s * 7.5;
  const ink = "#2c241c";
  const top = s * 3.15;
  const bottom = top + 4 * s;
  const left = s * 7.6;
  const nudge = s * 1.05;
  const lyricY = bottom + s * 2.35;
  const height = Math.ceil(lyricY + s * 1.15);
  const width = Math.ceil(left + song.totalBeats * px + nudge + s * 2.4);

  const xOf = (beat) => left + beat * px;
  const yOf = (step) => bottom - step * (s / 2);

  const svg = el("svg", {
    width,
    height,
    viewBox: `0 0 ${width} ${height}`,
    role: "img",
  });
  svg.setAttribute("aria-label", `${song.title}, treble clef`);

  const band = el("rect", {
    x: 0,
    y: top - s * 0.15,
    width: 0,
    height: 4 * s + s * 0.3,
    fill: "#e4b86a",
    opacity: 0.22,
    rx: 3,
  });
  svg.append(band);

  for (let i = 0; i < 5; i++) {
    const y = top + i * s;
    svg.append(
      el("line", {
        x1: s * 0.35,
        x2: width - s * 0.5,
        y1: y,
        y2: y,
        stroke: "#6b5840",
        "stroke-width": 1,
      })
    );
  }

  const clefScale = (s * 7.55) / 40.768;
  const gLine = bottom - s;
  const clefY = gLine - 0.66 * 40.768 * clefScale;
  const clef = el("g", { transform: `translate(${s * 0.45} ${clefY}) scale(${clefScale})` });
  clef.append(el("path", { d: CLEF_D, fill: ink }));
  svg.append(clef);

  const tx = s * 4.85;
  for (const [digit, dy] of [
    [song.time[0], 1.72],
    [song.time[1], 3.78],
  ]) {
    const t = el("text", {
      x: tx,
      y: top + s * dy,
      "text-anchor": "middle",
      "font-family": "Palatino, 'Iowan Old Style', Georgia, serif",
      "font-weight": "700",
      "font-size": s * 2,
      fill: ink,
    });
    t.textContent = String(digit);
    svg.append(t);
  }

  const per = song.beatsPerMeasure;
  for (let m = 0; m <= song.measures; m++) {
    const x = xOf(m * per);
    const last = m === song.measures;
    if (last) {
      svg.append(
        el("line", {
          x1: x - s * 0.38,
          x2: x - s * 0.38,
          y1: top,
          y2: bottom,
          stroke: ink,
          "stroke-width": 1,
        })
      );
      svg.append(
        el("line", {
          x1: x,
          x2: x,
          y1: top,
          y2: bottom,
          stroke: ink,
          "stroke-width": s * 0.28,
        })
      );
    } else {
      svg.append(
        el("line", { x1: x, x2: x, y1: top, y2: bottom, stroke: ink, "stroke-width": 1 })
      );
      const num = el("text", {
        x: x + s * 0.28,
        y: top - s * 0.72,
        "font-family": "Palatino, Georgia, serif",
        "font-size": s * 0.78,
        fill: "#8d7044",
      });
      num.textContent = String(m + 1);
      svg.append(num);
    }
  }

  const items = song.notes.map((note) => {
    const step = note.rest ? 4 : staffStep(note.p);
    return {
      ...note,
      step,
      x: xOf(note.start) + nudge,
      y: yOf(step),
    };
  });

  for (const group of beamGroups(items)) shapeStems(group, s);
  const side = s * 0.58 * 0.84;
  for (const item of items) {
    if (item.rest || item.stemX != null) continue;
    const { base } = noteValue(item.d);
    if (base >= 4) continue;
    item.up = item.step < 4;
    item.stemX = item.up ? item.x + side : item.x - side;
    item.stemTip = item.up ? item.y - s * 3.35 : item.y + s * 3.35;
    item.beamed = false;
  }

  const rx = s * 0.58;
  const ry = s * 0.43;
  let melisma = false;
  const lyricEls = [];

  for (const item of items) {
    if (item.rest) {
      melisma = false;
      if (item.d >= 2) {
        const w = s * 1.15;
        const h = s * 0.42;
        const y = item.d >= 4 ? bottom - 2 * s - h : bottom - 2 * s;
        svg.append(el("rect", { x: item.x - w / 2, y, width: w, height: h, fill: ink }));
      } else {
        svg.append(el("path", { d: quarterRestPath(item.x, bottom - 2 * s, s), fill: ink }));
      }
      continue;
    }

    const { base, dots } = noteValue(item.d);
    const color = inkOf(BELL_BY_ID[item.p].color);
    const open = base >= 2;

    if (item.step <= -2) {
      svg.append(
        el("line", {
          x1: item.x - s * 0.95,
          x2: item.x + s * 0.95,
          y1: item.y,
          y2: item.y,
          stroke: "#6b5840",
          "stroke-width": 1,
        })
      );
    }

    if (base < 4 && !item.beamed) {
      const y0 = item.up ? item.y - ry * 0.15 : item.y + ry * 0.15;
      svg.append(
        el("line", {
          x1: item.stemX,
          x2: item.stemX,
          y1: y0,
          y2: item.stemTip,
          stroke: ink,
          "stroke-width": 1.15,
          "stroke-linecap": "butt",
        })
      );
    }

    if (!item.beamed && base <= 0.5) {
      const flags = base <= 0.25 ? 2 : 1;
      for (let f = 0; f < flags; f++) {
        svg.append(el("path", { d: flagPath(item.stemX, item.stemTip, s, item.up, f), fill: ink }));
      }
    }

    const headRx = base >= 4 ? rx * 1.18 : rx;
    const headRy = base >= 4 ? ry * 0.78 : ry;
    svg.append(
      el("ellipse", {
        cx: item.x,
        cy: item.y,
        rx: headRx,
        ry: headRy,
        transform: `rotate(-20 ${item.x} ${item.y})`,
        fill: open ? "#fbf6ec" : color,
        stroke: color,
        "stroke-width": open ? Math.max(1.2, s * 0.13) : 0,
      })
    );

    if (dots) {
      const onLine = item.step % 2 === 0;
      svg.append(
        el("circle", {
          cx: item.x + headRx + s * 0.38,
          cy: onLine ? item.y - s / 2 : item.y,
          r: s * 0.13,
          fill: color,
        })
      );
    }

    if (item.lyric) {
      const text = el("text", {
        x: item.x,
        y: lyricY,
        "text-anchor": "middle",
        "font-family": "Palatino, 'Iowan Old Style', Georgia, serif",
        "font-size": s * 0.98,
        fill: "#3d3226",
      });
      text.textContent = item.lyric;
      svg.append(text);
      lyricEls.push({
        el: text,
        x: item.x,
        w: Math.max(s * 0.8, item.lyric.length * s * 0.5),
      });
      melisma = true;
    } else if (melisma) {
      svg.append(
        el("line", {
          x1: item.x - s * 0.45,
          x2: item.x + s * 0.45,
          y1: lyricY - s * 0.28,
          y2: lyricY - s * 0.28,
          stroke: "#3d3226",
          "stroke-width": 1,
        })
      );
    }
  }

  lyricEls.sort((a, b) => a.x - b.x);
  let lyricEdge = -1e9;
  for (const lyr of lyricEls) {
    let x = lyr.x;
    if (x - lyr.w / 2 < lyricEdge) x = lyricEdge + lyr.w / 2;
    if (x - lyr.x > s * 1.6) {
      lyr.el.setAttribute("opacity", "0");
      continue;
    }
    lyr.el.setAttribute("x", x);
    lyricEdge = x + lyr.w / 2 + s * 0.18;
  }

  const beamW = Math.max(1.6, s * 0.28);
  for (const group of beamGroups(items)) {
    if (group.length < 2) continue;
    const up = group[0].up;
    const sign = up ? 1 : -1;
    for (const note of group) {
      const y0 = up ? note.y - ry * 0.2 : note.y + ry * 0.2;
      svg.append(
        el("line", {
          x1: note.stemX,
          y1: y0,
          x2: note.stemX,
          y2: note.stemTip,
          stroke: ink,
          "stroke-width": 1.15,
          "stroke-linecap": "butt",
        })
      );
    }
    const last = group[group.length - 1];
    addBeamLine(svg, group[0].stemX, group[0].stemTip, last.stemX, last.stemTip, beamW, ink);
    const is16 = (n) => noteValue(n.d).base <= 0.25;
    const shift = sign * (beamW + s * 0.16);
    const span = last.stemX - group[0].stemX || 1;
    const slope = (last.stemTip - group[0].stemTip) / span;
    for (let i = 0; i < group.length; i++) {
      if (!is16(group[i])) continue;
      const next = group[i + 1];
      const prev = group[i - 1];
      const yAt = (x) => group[0].stemTip + slope * (x - group[0].stemX) + shift;
      if (next && is16(next)) {
        addBeamLine(svg, group[i].stemX, yAt(group[i].stemX), next.stemX, yAt(next.stemX), beamW, ink);
      } else if (!(prev && is16(prev))) {
        const toward = next || prev;
        if (!toward) continue;
        const dir = Math.sign(toward.stemX - group[i].stemX) || 1;
        const len = Math.min(s * 1.05, Math.abs(toward.stemX - group[i].stemX) * 0.45);
        const x2 = group[i].stemX + dir * len;
        addBeamLine(svg, group[i].stemX, yAt(group[i].stemX), x2, yAt(x2), beamW, ink);
      }
    }
  }

  const play = el("line", {
    y1: top - s * 0.45,
    y2: bottom + s * 0.35,
    stroke: "#b8862e",
    "stroke-width": 2,
    "stroke-linecap": "round",
  });
  const halo = el("ellipse", {
    rx: rx + s * 0.28,
    ry: ry + s * 0.22,
    fill: "none",
    stroke: "#6d5012",
    "stroke-width": 2,
  });
  svg.append(play, halo);

  function xForBeat(beat) {
    return xOf(beat) + nudge;
  }

  function measureAt(x) {
    const beat = (x - left) / px;
    if (beat < -0.2) return 1;
    const m = Math.floor(beat / per) + 1;
    return Math.min(song.measures, Math.max(1, m));
  }

  function update(beat, loop) {
    const x = xForBeat(Math.max(0, beat));
    play.setAttribute("x1", x);
    play.setAttribute("x2", x);
    play.style.opacity = beat < -0.05 ? 0.35 : 1;

    let current = null;
    for (const item of items) {
      if (item.rest) continue;
      if (beat + 1e-4 >= item.start && beat < item.start + item.d) {
        current = item;
        break;
      }
    }
    if (current) {
      halo.setAttribute("cx", current.x);
      halo.setAttribute("cy", current.y);
      halo.setAttribute("transform", `rotate(-20 ${current.x} ${current.y})`);
      halo.style.opacity = 1;
    } else {
      halo.style.opacity = 0;
    }

    if (loop) {
      const x1 = xOf((loop.start - 1) * per);
      const x2 = xOf(loop.end * per);
      band.setAttribute("x", x1);
      band.setAttribute("width", Math.max(0, x2 - x1));
      band.style.display = "";
    } else {
      band.style.display = "none";
    }
  }

  update(0, null);

  return { svg, width, height, xForBeat, measureAt, update };
}
