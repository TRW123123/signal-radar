// Karte & Globus: Dual-Engine (2D Mercator im Google-Maps-Stil + 3D Orthografisch) auf Canvas.
// Farben kommen aus CSS-Variablen am Canvas (--g-*), keine externen Requests (100% CSP-konform).
import { geoOrthographic, geoMercator, geoPath, geoGraticule10, geoDistance, geoInterpolate, geoCircle } from '../assets/vendor/d3-geo.min.js';
import feature from '../assets/vendor/topojson-client/feature.js';
import mesh from '../assets/vendor/topojson-client/mesh.js';

let atlas = null;
export async function ladeAtlas({ signal } = {}) {
  if (atlas) return atlas;
  const res = await fetch('assets/vendor/countries-110m.json', { signal });
  if (!res.ok) throw new Error(`atlas ${res.status}`);
  const topo = await res.json();
  atlas = {
    laender: feature(topo, topo.objects.countries).features,
    land: feature(topo, topo.objects.land),
    grenzen: mesh(topo, topo.objects.countries, (a, b) => a !== b),
    netz: geoGraticule10(),
  };
  return atlas;
}

const HUBS = [
  { name: 'Frankfurt', lon: 8.68, lat: 50.11, minZ: 1.0 },
  { name: 'London', lon: -0.12, lat: 51.51, minZ: 1.3 },
  { name: 'New York', lon: -74.01, lat: 40.71, minZ: 1.0 },
  { name: 'Washington', lon: -77.04, lat: 38.91, minZ: 1.8 },
  { name: 'San Francisco', lon: -122.42, lat: 37.77, minZ: 1.4 },
  { name: 'Tokyo', lon: 139.69, lat: 35.69, minZ: 1.0 },
  { name: 'Singapore', lon: 103.82, lat: 1.35, minZ: 1.0 },
  { name: 'Dubai', lon: 55.27, lat: 25.20, minZ: 1.1 },
  { name: 'Kyiv', lon: 30.52, lat: 50.45, minZ: 1.4 },
  { name: 'Tel Aviv', lon: 34.78, lat: 32.09, minZ: 1.5 },
  { name: 'Taipei', lon: 121.56, lat: 25.03, minZ: 1.4 },
  { name: 'Mumbai', lon: 72.88, lat: 19.08, minZ: 1.3 },
  { name: 'São Paulo', lon: -46.63, lat: -23.55, minZ: 1.1 },
  { name: 'Sydney', lon: 151.21, lat: -33.87, minZ: 1.1 },
  { name: 'Cairo', lon: 31.24, lat: 30.04, minZ: 1.6 },
  { name: 'Paris', lon: 2.35, lat: 48.86, minZ: 2.0 },
  { name: 'Madrid', lon: -3.70, lat: 40.42, minZ: 2.0 },
  { name: 'Johannesburg', lon: 28.05, lat: -26.20, minZ: 1.2 },
];

const STARS = Array.from({ length: 140 }, (_, i) => {
  const s1 = Math.sin(i * 12.9898 + 78.233) * 43758.5453;
  const s2 = Math.sin(i * 93.9898 + 19.13) * 24634.6345;
  return { x: s1 - Math.floor(s1), y: s2 - Math.floor(s2), r: (i % 5 === 0 ? 1.25 : 0.75), a: 0.16 + ((i * 17) % 10) * 0.045 };
});

const GRAD_S = 2.6;
const RUHE_MS = 5000;
const BILD_MS = 33;
const MAX_PUNKTE = 1500;

function sonne(d) {
  const jahr = Date.UTC(d.getUTCFullYear(), 0, 0);
  const tag = (d.getTime() - jahr) / 864e5;
  const dekl = -23.44 * Math.cos(((2 * Math.PI) / 365) * (tag + 10));
  const std = d.getUTCHours() + d.getUTCMinutes() / 60;
  return [-15 * (std - 12), dekl];
}

const phase = (s) => {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return ((h >>> 0) % 1000) / 1000 * Math.PI * 2;
};

export function erstelleGlobus(canvas, { onPick, onZoom, onMode, start = [12, 24], beschriften = 3, modus: initModus = 'map' } = {}) {
  const ctx = canvas.getContext('2d');
  const ortho = geoOrthographic().clipAngle(90).precision(0.6);
  const merc = geoMercator().precision(0.5);
  let modus = initModus === 'globe' ? 'globe' : 'map';
  const ruhigBewegung = matchMedia('(prefers-reduced-motion: reduce)');
  let rot = [-start[0], -start[1], 0];
  let center = [start[0], start[1]];
  let zoom = 1;
  const MIN_ZOOM = 1;
  const MAX_ZOOM = 8;
  let punkte = [];
  let ring = [];
  let schicht = [];
  let kabel = [];
  let laender = new Map();
  let auswahl = null;
  let zeiger = null;
  let breite = 0;
  let hoehe = 0;
  let dpr = 1;
  let farben = {};
  let sichtbar = true;
  let letzteBenutzung = -1e9;
  let anim = null;
  let raf = 0;
  let tLetzt = 0;
  let tBild = 0;
  let zug = null;
  let aus = false;
  let eigen = true;
  let tippZiel = null;
  let zeit = new Date();
  let nacht = null;
  const beobachter = [];

  function setzeZeit(d) {
    zeit = d;
    const [lon, lat] = sonne(d);
    nacht = [geoCircle().center([lon + 180, -lat]).radius(90)(), geoCircle().center([lon + 180, -lat]).radius(82)()];
  }
  setzeZeit(zeit);

  function leseFarben() {
    const cs = getComputedStyle(canvas);
    const v = (n) => cs.getPropertyValue(n).trim();
    farben = {
      meer: v('--g-meer') || '#050b14',
      meerHell: v('--g-meer-hell') || '#0a1628',
      land: v('--g-land') || '#111c2e',
      grenze: v('--g-grenze') || 'rgba(130, 178, 232, 0.24)',
      netz: v('--g-netz') || 'rgba(130, 178, 232, 0.06)',
      ruhig: v('--g-ruhig') || '#4fe3ff',
      etwas: v('--g-etwas') || '#ffb547',
      hof: v('--g-hof') || 'rgba(79, 227, 255, 0.16)',
      rand: v('--g-rand') || 'rgba(79, 227, 255, 0.35)',
      kern: v('--g-kern') || '#ffffff',
      nacht: v('--g-nacht') || 'rgba(2, 6, 14, 0.34)',
      schicht: v('--g-schicht') || '#ffb547',
      schicht2: v('--g-schicht2') || '#ff8c42',
      auf: v('--g-auf') || '#ff4f64',
      zahl: v('--g-zahl') || '#060c16',
      tinte: v('--tinte') || '#e6eefb',
      grund: v('--grund') || 'rgba(8, 14, 24, 0.94)',
      schrift: cs.fontFamily || 'system-ui, sans-serif',
    };
  }

  function messen() {
    const rect = canvas.parentElement.getBoundingClientRect();
    const w = Math.round(rect.width);
    const h = Math.round(rect.height || rect.width);
    if (!w || !h || (w === breite && h === hoehe)) return false;
    breite = w;
    hoehe = h;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    return true;
  }

  const aktiveProj = () => (modus === 'map' ? merc : ortho);
  const mitte = () => (modus === 'map' ? [center[0], center[1]] : [-rot[0], -rot[1]]);
  const istVorne = (p) => (modus === 'map' ? (p.lat > -80 && p.lat < 83) : geoDistance([p.lon, p.lat], [-rot[0], -rot[1]]) < Math.PI / 2 - 0.14);
  const bewegt = () => !ruhigBewegung.matches;

  function aktualisiereProjektion() {
    if (modus === 'map') {
      const baseScale = Math.max(breite / (2 * Math.PI), hoehe / (Math.PI * 1.38));
      merc
        .scale(baseScale * zoom)
        .center([center[0], Math.max(-68, Math.min(72, center[1]))])
        .translate([breite / 2, hoehe / 2]);
    } else {
      const dim = Math.min(breite > 960 ? breite - 300 : breite, hoehe);
      const gx = breite > 960 ? (breite + 290) / 2 : breite / 2;
      const gy = breite > 960 ? hoehe / 2 + 10 : hoehe * 0.42;
      ortho
        .rotate(rot)
        .translate([gx, gy])
        .scale((dim / 2) * 0.88 * zoom);
    }
  }

  function kreis(x, y, r) { ctx.beginPath(); ctx.arc(x, y, Math.max(0.1, r), 0, 2 * Math.PI); }

  function leuchtpunkt(x, y, pr, farbe, t, ph, gross) {
    if (gross && bewegt()) {
      const k = ((t / 2200 + ph / (2 * Math.PI)) % 1);
      ctx.strokeStyle = farbe; ctx.globalAlpha = 0.72 * (1 - k); ctx.lineWidth = 1.6;
      kreis(x, y, pr * (1.5 + k * 5.2)); ctx.stroke();
    }
    const hof = ctx.createRadialGradient(x, y, 0, x, y, pr * (gross ? 5.2 : 3.6));
    hof.addColorStop(0, farbe); hof.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.globalAlpha = 0.48; ctx.fillStyle = hof; kreis(x, y, pr * (gross ? 5.2 : 3.6)); ctx.fill();
    ctx.globalAlpha = 1; ctx.fillStyle = farbe; kreis(x, y, pr * (gross ? 1.45 : 1.15)); ctx.fill();
    ctx.strokeStyle = farbe; ctx.lineWidth = 1.3; kreis(x, y, pr * (gross ? 2.15 : 1.75)); ctx.stroke();
    ctx.fillStyle = farben.kern; kreis(x, y, pr * 0.45); ctx.fill();
  }

  function zeichneSchichtSymbol(p, x, y, pr, t) {
    const s = pr * (0.95 + (p.staerke ?? 0.35) * 0.8);
    const col = p.farbe || p.historyColor || (p.form === 'dreieck' ? farben.schicht2 : farben.schicht);
    ctx.save();
    if (p.form === 'quake') {
      // Konzentrische seismische Wellen statt solidem Alarm-Kreis
      const mag = Number(p.mag || 0);
      const pulsiert = mag >= 5.5 && bewegt();
      const k = pulsiert ? ((t / 2400 + p.ph / (2 * Math.PI)) % 1) : 0;
      ctx.strokeStyle = col;
      ctx.globalAlpha = mag >= 5.5 ? 0.92 : 0.72;
      ctx.lineWidth = mag >= 5.5 ? 1.6 : 1.2;
      kreis(x, y, s * 1.15); ctx.stroke();
      ctx.globalAlpha = mag >= 5.5 ? 0.55 : 0.35;
      ctx.lineWidth = 1;
      kreis(x, y, s * (1.85 + k * 2.2)); ctx.stroke();
      ctx.globalAlpha = 0.95;
      ctx.fillStyle = col;
      kreis(x, y, Math.max(2, s * 0.48)); ctx.fill();
    } else if (p.form === 'ioda') {
      // Gestrichelter Netz-Ring
      ctx.strokeStyle = col;
      ctx.lineWidth = 1.6;
      ctx.setLineDash([3, 2]);
      ctx.globalAlpha = 0.9;
      kreis(x, y, s * 1.35); ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = col;
      kreis(x, y, s * 0.5); ctx.fill();
    } else if (p.form === 'dreieck') {
      ctx.globalAlpha = 0.88;
      ctx.fillStyle = col;
      ctx.strokeStyle = farben.zahl;
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(x, y - s * 1.15);
      ctx.lineTo(x + s * 1.05, y + s * 0.8);
      ctx.lineTo(x - s * 1.05, y + s * 0.8);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (p.form === 'ring') {
      // Maritimer Chokepoint (Fadenkreuz-Raute)
      ctx.strokeStyle = col;
      ctx.lineWidth = 1.5;
      ctx.globalAlpha = 0.92;
      kreis(x, y, s * 1.15); ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(x - s * 1.55, y); ctx.lineTo(x + s * 1.55, y);
      ctx.moveTo(x, y - s * 1.55); ctx.lineTo(x, y + s * 1.55);
      ctx.stroke();
      if (modus === 'map' && zoom >= 1.7 && p.marke) {
        ctx.font = `600 9.5px ${farben.schrift}`;
        ctx.fillStyle = 'rgba(255, 200, 110, 0.85)';
        ctx.textBaseline = 'middle';
        ctx.fillText(p.marke, x + s * 1.85, y);
      }
    } else if (p.form === 'hex') {
      ctx.globalAlpha = 0.88;
      ctx.fillStyle = col;
      ctx.strokeStyle = farben.zahl;
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3 - Math.PI / 6;
        const px = x + Math.cos(a) * s * 0.98;
        const py = y + Math.sin(a) * s * 0.98;
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.closePath(); ctx.fill(); ctx.stroke();
    } else {
      ctx.globalAlpha = 0.82;
      ctx.fillStyle = col;
      ctx.strokeStyle = farben.zahl;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x, y - s); ctx.lineTo(x + s, y); ctx.lineTo(x, y + s); ctx.lineTo(x - s, y);
      ctx.closePath(); ctx.fill(); ctx.stroke();
    }
    if (zeiger === p) {
      ctx.globalAlpha = 1;
      ctx.strokeStyle = farben.kern;
      ctx.lineWidth = 1.6;
      kreis(x, y, s * 1.9); ctx.stroke();
    }
    ctx.restore();
  }

  function etikett(x, y, cx, cy, p, w, h, belegt, immer) {
    const name = p.marke || p.titel || '';
    const amOrt = /^en/i.test(document.documentElement.lang || '') ? 'at this place' : 'am selben Ort';
    const kopf = p.anzahl > 1 ? `${name} (+${p.anzahl - 1} ${amOrt})` : name;
    const kat = p.kategorie ? String(p.kategorie).toUpperCase() : '';
    const maxB = Math.max(150, Math.min(270, w * 0.42)) - 16;

    const wrapText = (str, font, maxLines) => {
      ctx.font = font;
      const out = [];
      let rest = String(str ?? '').split(/\s+/).filter(Boolean);
      while (rest.length && out.length < maxLines) {
        let n = rest.length;
        while (n > 1 && ctx.measureText(rest.slice(0, n).join(' ')).width > maxB) n--;
        out.push(rest.slice(0, n).join(' '));
        rest = rest.slice(n);
      }
      if (rest.length && out.length) out[out.length - 1] += ' ' + rest.join(' ');
      return out;
    };

    const fKat = `700 9.5px ${farben.schrift}`;
    const fOben = `700 12px ${farben.schrift}`;
    const fUnten = `400 11px ${farben.schrift}`;

    const zeilen = [];
    if (kat) zeilen.push({ txt: kat, font: fKat, color: p.farbe || farben.ruhig, h: 13 });
    for (const z of wrapText(kopf, fOben, 2)) zeilen.push({ txt: z, font: fOben, color: farben.tinte, h: 15 });
    for (const z of wrapText(p.info, fUnten, 2)) zeilen.push({ txt: z, font: fUnten, color: 'rgba(205, 220, 240, 0.85)', h: 14 });
    if (!zeilen.length) return;

    const breiten = zeilen.map((z) => { ctx.font = z.font; return ctx.measureText(z.txt).width; });
    const bw = Math.min(Math.max(...breiten) + 18, maxB + 18);
    const bh = zeilen.reduce((sum, z) => sum + z.h, 0) + 12;
    const rechts = x < w - bw - 26;
    let lx = rechts ? x + 16 : x - 16 - bw;
    let ly = y + (y > h - bh - 26 ? -bh - 8 : 8);
    lx = Math.max(8, Math.min(w - bw - 8, lx));
    ly = Math.max(64, Math.min(h - bh - 12, ly));

    const stoesst = (yy) => belegt.some((b) => lx < b[0] + b[2] + 4 && lx + bw + 4 > b[0] && yy < b[1] + b[3] + 4 && yy + bh + 4 > b[1]);
    if (stoesst(ly)) {
      const alt = [ly + bh + 8, ly - bh - 8, ly + 2 * (bh + 8), ly - 2 * (bh + 8)].map((v) => Math.max(64, Math.min(h - bh - 12, v))).find((v) => !stoesst(v));
      if (alt == null && !immer) return;
      if (alt != null) ly = alt;
    }
    belegt.push([lx, ly, bw, bh]);

    ctx.save();
    ctx.globalAlpha = 0.78;
    ctx.strokeStyle = p.farbe || farben.rand;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(rechts ? lx : lx + bw, ly + bh / 2);
    ctx.stroke();

    ctx.globalAlpha = 0.96;
    ctx.fillStyle = farben.grund;
    ctx.beginPath();
    ctx.roundRect ? ctx.roundRect(lx, ly, bw, bh, 8) : ctx.rect(lx, ly, bw, bh);
    ctx.fill();
    ctx.strokeStyle = p.farbe || farben.rand;
    ctx.lineWidth = 1.2;
    ctx.stroke();

    ctx.textBaseline = 'top';
    const kuerze = (s, max) => { if (ctx.measureText(s).width <= max) return s; while (s.length > 3 && ctx.measureText(s + '…').width > max) s = s.slice(0, -1); return s + '…'; };
    let cyTxt = ly + 6;
    for (const z of zeilen) {
      ctx.font = z.font;
      ctx.fillStyle = z.color;
      ctx.fillText(kuerze(z.txt, bw - 16), lx + 9, cyTxt);
      cyTxt += z.h;
    }
    ctx.restore();
  }

  function zeichnen(t = performance.now()) {
    if (!atlas || !breite || !hoehe) return;
    aktualisiereProjektion();
    const proj = aktiveProj();
    const path = geoPath(proj, ctx);
    const w = breite;
    const h = hoehe;
    const [cx, cy] = modus === 'globe' ? ortho.translate() : [w / 2, h / 2];
    const welle = (ph, sp = 1800) => (bewegt() ? Math.sin(t / sp + ph) : 0);

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    ctx.globalAlpha = 1;

    let maxR = Infinity;

    if (modus === 'map') {
      // Dunkler Google-Maps / Ops-Ozean
      const bg = ctx.createRadialGradient(cx, cy * 0.85, 60, cx, cy, Math.max(w, h) * 0.78);
      bg.addColorStop(0, farben.meerHell);
      bg.addColorStop(1, farben.meer);
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      ctx.beginPath(); path(atlas.netz); ctx.strokeStyle = farben.netz; ctx.lineWidth = 0.6; ctx.stroke();
      ctx.beginPath(); path(atlas.land); ctx.fillStyle = farben.land; ctx.fill();

      for (const f of atlas.laender) {
        const z = laender.get(f.id);
        if (!z) continue;
        ctx.beginPath(); path(f);
        ctx.globalAlpha = z.historyFill ? 0.75 : z.auf ? 0.34 : 0.14;
        ctx.fillStyle = z.historyFill || (z.auf ? farben.auf || z.farbe : farben.ruhig);
        ctx.fill();
        ctx.globalAlpha = 1;
      }
      ctx.beginPath(); path(atlas.grenzen); ctx.strokeStyle = farben.grenze; ctx.lineWidth = 0.65; ctx.stroke();

      // Sanfter Tag/Nacht-Schleier
      if (nacht) {
        ctx.fillStyle = farben.nacht;
        ctx.beginPath(); path(nacht[1]); ctx.fill();
      }

      // Globale Orientierungs-Hubs (Städte-Labels im Google-Maps-Stil)
      ctx.save();
      ctx.font = `500 10px ${farben.schrift}`;
      ctx.textBaseline = 'middle';
      for (const hub of HUBS) {
        if (zoom < hub.minZ) continue;
        const pt = proj([hub.lon, hub.lat]);
        if (!pt || pt[0] < 10 || pt[0] > w - 10 || pt[1] < 10 || pt[1] > h - 10) continue;
        ctx.fillStyle = 'rgba(180, 206, 238, 0.36)';
        kreis(pt[0], pt[1], 1.7); ctx.fill();
        ctx.fillStyle = 'rgba(180, 206, 238, 0.46)';
        ctx.fillText(hub.name, pt[0] + 5, pt[1]);
      }
      ctx.restore();
    } else {
      // 3D-Globus-Modus im Vollbild-Weltraum
      const r = proj.scale();
      maxR = r - Math.max(3, Math.min(w, h) / 140) * 2.4;

      // Tiefes Weltraum-Radial + feines Sternenfeld
      const space = ctx.createRadialGradient(cx, cy, r * 0.7, cx, cy, Math.max(w, h) * 0.85);
      space.addColorStop(0, '#091527');
      space.addColorStop(0.55, '#040812');
      space.addColorStop(1, '#02040a');
      ctx.fillStyle = space;
      ctx.fillRect(0, 0, w, h);

      ctx.save();
      for (const st of STARS) {
        const sx = st.x * w, sy = st.y * h;
        if ((sx - cx) ** 2 + (sy - cy) ** 2 < (r * 1.04) ** 2) continue;
        ctx.fillStyle = `rgba(195, 222, 255, ${st.a})`;
        kreis(sx, sy, st.r); ctx.fill();
      }
      ctx.restore();

      // Atmosphären-Saum
      const saum = ctx.createRadialGradient(cx, cy, r * 0.94, cx, cy, r * 1.24);
      saum.addColorStop(0, 'rgba(79, 227, 255, 0.34)');
      saum.addColorStop(0.32, 'rgba(79, 227, 255, 0.14)');
      saum.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = saum; kreis(cx, cy, r * 1.24); ctx.fill();

      const meer = ctx.createRadialGradient(cx - r * 0.35, cy - r * 0.4, r * 0.08, cx, cy, r);
      meer.addColorStop(0, '#0f233f'); meer.addColorStop(1, '#050c19');
      ctx.beginPath(); path({ type: 'Sphere' }); ctx.fillStyle = meer; ctx.fill();
      ctx.beginPath(); path(atlas.netz); ctx.strokeStyle = farben.netz; ctx.lineWidth = 0.6; ctx.stroke();
      ctx.beginPath(); path(atlas.land); ctx.fillStyle = '#15253d'; ctx.fill();
      for (const f of atlas.laender) {
        const z = laender.get(f.id);
        if (!z) continue;
        ctx.beginPath(); path(f);
        ctx.globalAlpha = z.historyFill ? 0.83 : z.auf ? 0.38 : 0.16;
        ctx.fillStyle = z.historyFill || (z.auf ? farben.auf || z.farbe : farben.ruhig);
        ctx.fill();
        ctx.globalAlpha = 1;
      }
      ctx.beginPath(); path(atlas.grenzen); ctx.strokeStyle = farben.grenze; ctx.lineWidth = 0.55; ctx.stroke();
      if (nacht) {
        ctx.fillStyle = farben.nacht;
        for (const n of nacht) { ctx.beginPath(); path(n); ctx.fill(); }
      }
      // Städte-Hubs auf der Vorderseite der Kugel
      ctx.save();
      ctx.font = `500 9.5px ${farben.schrift}`;
      ctx.textBaseline = 'middle';
      for (const hub of HUBS) {
        if (zoom < hub.minZ) continue;
        if (geoDistance([hub.lon, hub.lat], [-rot[0], -rot[1]]) >= Math.PI / 2 - 0.18) continue;
        const pt = proj([hub.lon, hub.lat]);
        if (!pt) continue;
        ctx.fillStyle = 'rgba(180, 206, 238, 0.38)';
        kreis(pt[0], pt[1], 1.5); ctx.fill();
        ctx.fillStyle = 'rgba(180, 206, 238, 0.48)';
        ctx.fillText(hub.name, pt[0] + 4, pt[1]);
      }
      ctx.restore();

      const glanz = ctx.createRadialGradient(cx - r * 0.42, cy - r * 0.46, 0, cx - r * 0.42, cy - r * 0.46, r * 1.05);
      glanz.addColorStop(0, 'rgba(140, 210, 255, 0.12)'); glanz.addColorStop(1, 'rgba(140, 210, 255, 0)');
      ctx.beginPath(); path({ type: 'Sphere' }); ctx.fillStyle = glanz; ctx.fill();
      ctx.beginPath(); path({ type: 'Sphere' }); ctx.strokeStyle = 'rgba(79, 227, 255, 0.48)'; ctx.lineWidth = 1.6; ctx.stroke();
    }

    // Strategische Unterseekabel (im 2D- & 3D-Modus mit feinem Glasfaser-Glow)
    if (kabel.length) {
      ctx.save();
      if (modus === 'globe') {
        ctx.beginPath(); ctx.arc(cx, cy, proj.scale() - 1, 0, Math.PI * 2); ctx.clip();
      }
      ctx.strokeStyle = 'rgba(56, 217, 255, 0.16)';
      ctx.lineWidth = 3.2;
      for (const c of kabel) {
        ctx.beginPath(); path({ type: 'LineString', coordinates: c.coords }); ctx.stroke();
      }
      ctx.strokeStyle = 'rgba(79, 227, 255, 0.58)';
      ctx.lineWidth = 1.25;
      ctx.setLineDash([5, 3]);
      for (const c of kabel) {
        ctx.beginPath(); path({ type: 'LineString', coordinates: c.coords }); ctx.stroke();
      }
      ctx.setLineDash([]);
      // Landepunkte der Seekabel
      ctx.fillStyle = 'rgba(79, 227, 255, 0.72)';
      for (const c of kabel) {
        for (const endPt of [c.coords[0], c.coords[c.coords.length - 1]]) {
          if (!endPt) continue;
          if (modus === 'globe' && geoDistance(endPt, [-rot[0], -rot[1]]) >= Math.PI / 2 - 0.14) continue;
          const xy = proj(endPt);
          if (xy) { kreis(xy[0], xy[1], 2.1); ctx.fill(); }
        }
      }
      ctx.restore();
    }

    const pr = Math.max(3.2, Math.min(4.8, Math.min(w, h) / 145));

    // Striktes Clipping (Kugeloberfläche im 3D-Modus, Viewport im 2D-Modus)
    ctx.save();
    ctx.beginPath();
    if (modus === 'globe') ctx.arc(cx, cy, proj.scale() - 2, 0, Math.PI * 2);
    else ctx.rect(0, 0, w, h);
    ctx.clip();

    // Orientierungs-Schichten (eindeutige Symbole je Typ)
    for (const p of schicht) {
      if (!istVorne(p)) { p.xy = null; continue; }
      const pt = proj([p.lon, p.lat]);
      if (!pt) { p.xy = null; continue; }
      const [x, y] = pt;
      if (modus === 'globe' && (x - cx) ** 2 + (y - cy) ** 2 > maxR * maxR) { p.xy = null; continue; }
      if (modus === 'map' && (x < -12 || x > w + 12 || y < -12 || y > h + 12)) { p.xy = null; continue; }
      p.xy = [x, y];
      zeichneSchichtSymbol(p, x, y, pr, t);
    }
    ctx.globalAlpha = 1;

    // Live-Messorte (geclustert bei Nähe)
    const rang = { leer: 0, ruhig: 1, erhoeht: 2, auf: 3 };
    const sortiert = [...punkte].sort((a, b) => rang[b.zustand] - rang[a.zustand] || (b.staerke ?? 0) - (a.staerke ?? 0));
    const gruppen = [];
    const nah = (pr * (modus === 'map' ? 3.8 : 3.2)) ** 2;
    for (const p of sortiert) {
      p.anzahl = 0;
      if (!istVorne(p)) { p.xy = null; continue; }
      const pt = proj([p.lon, p.lat]);
      if (!pt) { p.xy = null; continue; }
      const [x, y] = pt;
      if (modus === 'globe' && (x - cx) ** 2 + (y - cy) ** 2 > maxR * maxR) { p.xy = null; continue; }
      if (modus === 'map' && (x < -16 || x > w + 16 || y < -16 || y > h + 16)) { p.xy = null; continue; }
      const g = gruppen.find((q) => (q.x - x) ** 2 + (q.y - y) ** 2 < nah);
      if (g) { g.n++; g.ids.push(p.id); p.xy = null; if (auswahl === p.id) g.wahl = true; continue; }
      p.xy = [x, y];
      gruppen.push({ p, x, y, n: 1, ids: [p.id], wahl: auswahl === p.id });
    }
    for (const g of gruppen.reverse()) {
      const { p, x, y } = g;
      p.anzahl = g.n;
      p.gruppe = g.ids;
      const k = g.n > 1 ? 1 + 0.11 * Math.min(5, g.n - 1) : 1;
      if (p.zustand === 'auf') leuchtpunkt(x, y, pr * k, p.farbe || farben.auf, t, p.ph, true);
      else if (p.zustand === 'erhoeht') leuchtpunkt(x, y, pr * 0.85 * k, p.farbe || farben.etwas, t, p.ph, false);
      else if (p.zustand === 'leer') {
        ctx.strokeStyle = p.archived ? p.farbe : farben.ruhig; ctx.lineWidth = 1.4;
        ctx.globalAlpha = 0.55 + 0.2 * welle(p.ph); kreis(x, y, pr * 1.05 * k); ctx.stroke();
      } else {
        const a = welle(p.ph, 1600);
        const dotCol = p.farbe || farben.ruhig;
        const hof = ctx.createRadialGradient(x, y, 0, x, y, pr * (2.6 + 0.5 * a) * k);
        hof.addColorStop(0, dotCol); hof.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.globalAlpha = 0.30 + 0.14 * a; ctx.fillStyle = hof; kreis(x, y, pr * (2.6 + 0.5 * a) * k); ctx.fill();
        ctx.globalAlpha = 0.95; ctx.fillStyle = dotCol; kreis(x, y, pr * (0.85 + 0.08 * a) * k); ctx.fill();
        ctx.fillStyle = farben.kern; ctx.globalAlpha = 0.82; kreis(x, y, pr * 0.30 * k); ctx.fill();
      }
      ctx.globalAlpha = 1;
      if (g.n > 1) {
        const bx = x + pr * 1.65 * k, by = y - pr * 1.65 * k;
        const txt = String(g.n);
        ctx.font = `700 10px ${farben.schrift}`;
        const bw = Math.max(15, ctx.measureText(txt).width + 8);
        ctx.fillStyle = farben.zahl;
        ctx.strokeStyle = p.zustand === 'auf' ? (p.farbe || farben.auf) : p.zustand === 'erhoeht' ? farben.etwas : (p.farbe || farben.ruhig);
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.roundRect ? ctx.roundRect(bx - bw / 2, by - 7.5, bw, 15, 7.5) : ctx.rect(bx - bw / 2, by - 7.5, bw, 15);
        ctx.fill(); ctx.stroke();
        ctx.fillStyle = farben.kern; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(txt, bx, by + 0.5); ctx.textAlign = 'start';
      }
      if (g.wahl) { ctx.strokeStyle = farben.kern; ctx.lineWidth = 2; kreis(x, y, pr * 3.2 * k); ctx.stroke(); }
    }

    ctx.restore();

    // Beschriftung (über dem Clip): nur der Punkt unter dem Zeiger + max. 2 echte Anomalien
    const marken = [...punkte].filter((p) => p.xy && p.zustand === 'auf').sort((a, b) => (b.staerke ?? 0) - (a.staerke ?? 0)).slice(0, beschriften);
    if (zeiger?.xy && !marken.includes(zeiger)) marken.push(zeiger);
    const belegt = [];
    for (const p of marken) etikett(p.xy[0], p.xy[1], cx, cy, p, w, h, belegt, p === zeiger);
  }

  // ---------- Bewegung ----------
  const darfDrehen = () => modus === 'globe' && eigen && bewegt() && performance.now() - letzteBenutzung > RUHE_MS;
  const laeuft = () => bewegt() && sichtbar && !document.hidden;

  function schleife(t) {
    raf = 0;
    if (aus || !canvas.isConnected) return;
    const dt = tLetzt ? Math.min(t - tLetzt, 100) : 16;
    tLetzt = t;
    if (anim) {
      const k = Math.min(1, (t - anim.t0) / anim.dauer);
      const e = k < 0.5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2;
      if (anim.interp) {
        const p = anim.interp(e);
        rot = [-p[0], -p[1], 0];
        center = [p[0], p[1]];
      }
      if (anim.z0 != null && anim.z1 != null) {
        zoom = anim.z0 + (anim.z1 - anim.z0) * e;
        if (onZoom) onZoom(zoom);
      }
      if (k >= 1) anim = null;
    } else if (darfDrehen() && zoom <= 1.05 && sichtbar && !document.hidden) {
      rot[0] += (GRAD_S * dt) / 1000;
      center[0] = -rot[0];
    }
    const takt = (anim || zug || (modus === 'globe' && zoom <= 1.05)) ? BILD_MS : 160;
    if (anim || t - tBild >= takt) { tBild = t; zeichnen(t); }
    if (anim || laeuft()) anfordern();
    else tLetzt = 0;
  }
  function anfordern() { if (!raf && !aus) raf = requestAnimationFrame(schleife); }

  const clampZoom = (z) => Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, Number(z) || 1));

  function setzeZoom(z, animiert = true) {
    const zielZ = clampZoom(z);
    letzteBenutzung = performance.now();
    if (!animiert || !bewegt()) {
      zoom = zielZ;
      if (onZoom) onZoom(zoom);
      zeichnen();
      return;
    }
    anim = { interp: null, z0: zoom, z1: zielZ, t0: performance.now(), dauer: 300 };
    anfordern();
  }

  function setzeModus(m) {
    const neu = m === 'globe' ? 'globe' : 'map';
    if (neu === modus) return;
    if (neu === 'globe') rot = [-center[0], -Math.max(-55, Math.min(55, center[1])), 0];
    else center = [-rot[0], Math.max(-65, Math.min(68, -rot[1]))];
    modus = neu;
    anim = null;
    if (onMode) onMode(modus);
    zeichnen();
    anfordern();
  }

  function zuOrt(lon, lat, zielZoom = null) {
    const ziel = [lon, Math.max(-60, Math.min(65, lat))];
    const z1 = zielZoom != null ? clampZoom(zielZoom) : zoom;
    letzteBenutzung = performance.now();
    if (!bewegt()) {
      rot = [-ziel[0], -ziel[1], 0];
      center = [ziel[0], ziel[1]];
      zoom = z1;
      if (onZoom) onZoom(zoom);
      zeichnen();
      return;
    }
    anim = { interp: geoInterpolate(mitte(), ziel), z0: zoom, z1, t0: performance.now(), dauer: 620 };
    anfordern();
  }

  // ---------- Zeiger ----------
  function naechster(x, y, max) {
    const suche = (liste) => {
      let best = null;
      let bd = max * max;
      for (const p of liste) {
        if (!p.xy) continue;
        const d = (p.xy[0] - x) ** 2 + (p.xy[1] - y) ** 2;
        if (d < bd) { bd = d; best = p; }
      }
      return best;
    };
    return suche([...punkte, ...ring]) ?? suche(schicht);
  }
  const lokal = (e) => { const b = canvas.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };

  canvas.addEventListener('pointerdown', (e) => {
    zug = { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, t: performance.now(), id: e.pointerId };
    letzteBenutzung = performance.now();
    anim = null;
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!zug || e.pointerId !== zug.id) {
      if (e.pointerType === 'mouse') {
        const p = naechster(...lokal(e), 15);
        canvas.style.cursor = p ? 'pointer' : 'grab';
        if (p !== zeiger) { zeiger = p; letzteBenutzung = p ? performance.now() + 60_000 : performance.now() - RUHE_MS + 1500; zeichnen(); anfordern(); }
      }
      return;
    }
    if (Math.abs(e.clientX - zug.x0) + Math.abs(e.clientY - zug.y0) > 4 && !zug.gefangen) {
      zug.gefangen = true;
      canvas.style.cursor = 'grabbing';
      try { canvas.setPointerCapture(e.pointerId); } catch { /* ignorieren */ }
    }
    const dx = e.clientX - zug.x;
    const dy = e.clientY - zug.y;
    const k = 180 / (Math.PI * aktiveProj().scale());
    if (modus === 'map') {
      center[0] = ((center[0] - dx * k + 540) % 360) - 180;
      center[1] = Math.max(-68, Math.min(72, center[1] + dy * k * Math.cos((center[1] * Math.PI) / 180)));
      rot = [-center[0], -center[1], 0];
    } else {
      rot[0] += dx * k;
      rot[1] = Math.max(-60, Math.min(60, rot[1] - dy * k));
      center = [-rot[0], -rot[1]];
    }
    zug.x = e.clientX; zug.y = e.clientY;
    letzteBenutzung = performance.now();
    zeichnen();
  });
  canvas.addEventListener('pointerleave', () => {
    if (zeiger && !zug) { zeiger = null; letzteBenutzung = performance.now() - RUHE_MS + 1500; zeichnen(); anfordern(); }
  });
  const ende = (e) => {
    if (!zug || e.pointerId !== zug.id) return;
    const weg = Math.abs(e.clientX - zug.x0) + Math.abs(e.clientY - zug.y0);
    if (e.type === 'pointerup' && weg < 8 && performance.now() - zug.t < 600) {
      tippZiel = naechster(...lokal(e), e.pointerType === 'mouse' ? 15 : 24) ?? null;
    }
    zug = null;
    canvas.style.cursor = 'grab';
    letzteBenutzung = performance.now();
    anfordern();
  };
  canvas.addEventListener('pointerup', ende);
  canvas.addEventListener('click', () => {
    const p = tippZiel; tippZiel = null;
    if (!p) { if (zeiger) { zeiger = null; zeichnen(); } return; }
    if (p.id && onPick) onPick(p.id, (p.gruppe ?? []).filter(Boolean));
    else { zeiger = p; letzteBenutzung = performance.now(); zeichnen(); }
  });
  canvas.addEventListener('pointercancel', ende);

  // Direktes Mausrad-Zoomen wie bei Google Maps (im Vollbild-Dashboard)
  canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    const faktor = e.deltaY < 0 ? 1.22 : 0.82;
    const neuZ = clampZoom(zoom * faktor);
    if (modus === 'map' && neuZ !== zoom) {
      aktualisiereProjektion();
      const [mx, my] = lokal(e);
      const vor = merc.invert([mx, my]);
      zoom = neuZ;
      aktualisiereProjektion();
      const nach = merc.invert([mx, my]);
      if (vor && nach) {
        center[0] = ((center[0] + (vor[0] - nach[0]) + 540) % 360) - 180;
        center[1] = Math.max(-68, Math.min(72, center[1] + (vor[1] - nach[1])));
      }
      if (onZoom) onZoom(zoom);
      letzteBenutzung = performance.now();
      zeichnen();
    } else {
      setzeZoom(neuZ, false);
    }
  }, { passive: false });

  canvas.addEventListener('dblclick', (e) => {
    if (modus === 'map') {
      aktualisiereProjektion();
      const ziel = merc.invert(lokal(e));
      if (ziel) zuOrt(ziel[0], ziel[1], zoom >= 5 ? 1 : zoom * 1.8);
    } else {
      setzeZoom(zoom >= 3.2 ? 1 : zoom * 1.6, true);
    }
  });

  // ---------- Sichtbarkeit, Größe, Farbschema ----------
  const io = new IntersectionObserver((es) => { sichtbar = es.some((x) => x.isIntersecting); if (sichtbar) anfordern(); });
  io.observe(canvas);
  const ro = new ResizeObserver(() => { if (messen()) zeichnen(); });
  ro.observe(canvas.parentElement);
  beobachter.push(io, ro);
  const beiSichtbar = () => { if (!document.hidden) anfordern(); };
  const beiSchema = () => { leseFarben(); zeichnen(); };
  const schema = matchMedia('(prefers-color-scheme: dark)');
  document.addEventListener('visibilitychange', beiSichtbar);
  schema.addEventListener('change', beiSchema);
  const beiBewegung = () => { zeichnen(); anfordern(); };
  ruhigBewegung.addEventListener('change', beiBewegung);

  leseFarben();
  messen();

  return {
    setze({ punkte: p = [], ring: r = [], schicht: s = [], kabel: k = [], laender: l = new Map() }) {
      const mitPhase = (x) => ({ ...x, xy: null, ph: phase(String(x.id ?? `${x.lon},${x.lat}`)) });
      punkte = p.map(mitPhase);
      ring = r.map(mitPhase);
      schicht = s.slice(0, Math.max(0, MAX_PUNKTE - punkte.length - ring.length)).map(mitPhase);
      kabel = k;
      laender = l;
      if (zeiger) zeiger = null;
      leseFarben();
      zeichnen();
      anfordern();
    },
    setzeZeit(d) { setzeZeit(d); zeichnen(); },
    setzeModus,
    getModus: () => modus,
    zuOrt,
    setzeZoom,
    getZoom: () => zoom,
    waehle(id) {
      auswahl = id;
      const p = punkte.find((x) => x.id === id);
      if (p) zuOrt(p.lon, p.lat); else zeichnen();
    },
    drehen(an) { eigen = !!an; if (an) anfordern(); },
    pause() { letzteBenutzung = performance.now() + 60_000; },
    weiter() { letzteBenutzung = performance.now() - RUHE_MS + 1500; anfordern(); },
    zeichnen,
    zerstoere() {
      aus = true;
      if (raf) cancelAnimationFrame(raf);
      beobachter.forEach((b) => b.disconnect());
      document.removeEventListener('visibilitychange', beiSichtbar);
      schema.removeEventListener('change', beiSchema);
      ruhigBewegung.removeEventListener('change', beiBewegung);
    },
  };
}
