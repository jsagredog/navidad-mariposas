/* ════════════════════════════════════════════════════════════════════════
   UNA NAVIDAD ENTRE MARIPOSAS
   ------------------------------------------------------------------------
   Película interactiva en WebGL2 + Canvas 2D, sin librerías externas.

   ÍNDICE
     1. Configuración y textos
     2. Utilidades matemáticas
     3. Arte · mariposas y árbol          (todo se pinta con código)
     4. Arte · habitación navideña
     5. Arte · el recuerdo (la pareja)
     6. Arte · la habitación de los cuadros
     7. Motor gráfico (WebGL2 y alternativa Canvas 2D)
     8. Guion, cámara y escenas
     9. Música y sonido
    10. Textos en pantalla, interfaz y arranque
   ════════════════════════════════════════════════════════════════════════ */
(() => {
'use strict';

/* ═══════════════ 1. CONFIGURACIÓN Y TEXTOS ═══════════════ */

const MENSAJE = 'malu feliz navidad gracias por todo lo que compartimos este año hiciste que terminará mucho mejor de lo que empezó, que todos tus deseos se cumplan, y que juntos nos encontremos de nuevo';

/* Mensaje final: cada elemento aparece solo, en este orden. */
const PALABRAS = ['por una', 'navidad', 'y', 'un', 'nuevo', 'año', 'juntos', 'te amo'];

/* Archivos de música que se buscan junto a index.html, en orden. */
const MUSICA = ['musica.mp3', 'assets/musica.mp3'];

/* Guion: segundos en los que ocurre cada momento. */
const T = {
  cubre: 15.6, abre: 17.6, arbol: 23,
  recuerdoVa: 30, recuerdoLlega: 37, recuerdoSale: 50, recuerdoFin: 55.5,
  mensajeVa: 57, mensajeEntra: 63.4, mensajeDentro: 65.6, escribe: 66.2, mensajeSale: 91.5, mensajeFuera: 93.8, mensajeFin: 98.5,
  cuadrosVa: 99.5, cuadrosEntra: 105.6, cuadrosDentro: 107.8, cuadrosSale: 130.5, cuadrosFuera: 132.8, cuadrosFin: 137.5,
  sube: 138.5, estrella: 150.5, oscurece: 152.5, palabras: 156.5, teAmo: 176.5, fin: 192
};
/* Momento de aparición de cada palabra final (pausas emocionales). */
const T_PALABRA = [156.5, 159.3, 162.2, 164.2, 166.2, 168.4, 172.0, 176.5];

const RITMO_LETRA = 0.075;           // segundos entre letra y letra del mensaje


/* ═══════════════ 2. UTILIDADES ═══════════════ */

const PI = Math.PI, TAU = PI * 2;
const { sin, cos, abs, min, max, sqrt, pow, floor, atan2, exp } = Math;
const clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x;
const lerp = (a, b, k) => a + (b - a) * k;
const paso = (a, b, x) => { const k = clamp((x - a) / (b - a)); return k * k * (3 - 2 * k); };
const paso5 = (a, b, x) => { const k = clamp((x - a) / (b - a)); return k * k * k * (k * (k * 6 - 15) + 10); };
const ventana = (a, b, c, d, x) => paso(a, b, x) * (1 - paso(c, d, x));
const mezcla3 = (a, b, k) => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];

/* Azar con semilla: la película es idéntica en cada reproducción. */
const azar = semilla => () => {
  semilla = semilla + 0x6D2B79F5 | 0;
  let t = Math.imul(semilla ^ semilla >>> 15, 1 | semilla);
  t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
  return ((t ^ t >>> 14) >>> 0) / 4294967296;
};
const hash = n => { const s = sin(n * 127.1 + 11.7) * 43758.5453; return s - floor(s); };
/* Balanceo suave y orgánico (suma de senos inconmensurables). */
const vaiven = (t, s = 0) => sin(t * .61 + s) * .5 + sin(t * 1.07 + s * 2.3) * .3 + sin(t * 1.73 + s * 5.1) * .2;

const V = {
  resta: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
  suma: (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k],
  cruz: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  punto: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
  largo: a => Math.hypot(a[0], a[1], a[2]),
  uni: a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }
};

/* Escala de las texturas: baja en teléfonos modestos para cuidar la memoria. */
const ES_MOVIL = matchMedia('(pointer: coarse)').matches || Math.min(screen.width, screen.height) < 700;
const MEMORIA = navigator.deviceMemory || (ES_MOVIL ? 4 : 8);
let Q = ES_MOVIL ? (MEMORIA <= 3 ? .5 : .75) : 1;

const lienzo = (w, h) => {
  const c = document.createElement('canvas');
  c.width = Math.round(w * Q); c.height = Math.round(h * Q);
  const g = c.getContext('2d');
  g.scale(Q, Q); g.lineCap = g.lineJoin = 'round';
  return [c, g];
};
const celda = (g, x, y, w, h, pintar) => {
  g.save(); g.translate(x, y);
  g.beginPath(); g.rect(3, 3, w - 6, h - 6); g.clip();
  pintar(g); g.restore();
};
const brillo = (g, n, color) => { g.shadowBlur = n * Q; g.shadowColor = color; };
const sinBrillo = g => { g.shadowBlur = 0; g.shadowColor = 'transparent'; };
const radial = (g, x, y, r, paradas, r0 = 0) => {
  const d = g.createRadialGradient(x, y, r0, x, y, r);
  paradas.forEach(p => d.addColorStop(p[0], p[1])); return d;
};
const lineal = (g, x0, y0, x1, y1, paradas) => {
  const d = g.createLinearGradient(x0, y0, x1, y1);
  paradas.forEach(p => d.addColorStop(p[0], p[1])); return d;
};
const circulo = (g, x, y, r) => { g.beginPath(); g.arc(x, y, r, 0, TAU); };
/* Mancha de luz suave. */
const luz = (g, x, y, r, color, modo = 'lighter', ey = 1) => {
  g.save(); g.globalCompositeOperation = modo;
  g.translate(x, y); g.scale(1, ey);
  g.fillStyle = radial(g, 0, 0, r, [[0, color], [.35, color.replace(/[\d.]+\)$/, m => parseFloat(m) * .45 + ')')], [1, color.replace(/[\d.]+\)$/, '0)')]]);
  g.fillRect(-r, -r, 2 * r, 2 * r); g.restore();
};
/* Rizo de filigrana: espiral que nace en (x,y). */
const rizo = (g, x, y, ang, r, dir, vueltas = 1.25) => {
  const cx = x + r * cos(ang), cy = y + r * sin(ang);
  g.beginPath();
  for (let i = 0; i <= 26; i++) {
    const k = i / 26, a = ang + PI + dir * k * vueltas * TAU, rr = r * pow(1 - k * .93, 1.15);
    const px = cx + cos(a) * rr, py = cy + sin(a) * rr;
    i ? g.lineTo(px, py) : g.moveTo(px, py);
  }
  g.stroke();
  g.beginPath(); g.arc(cx, cy, r * .13, 0, TAU); g.fill();
};
const hoja = (g, x, y, ang, l, a = .34) => {
  g.save(); g.translate(x, y); g.rotate(ang);
  g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(l * .5, -l * a, l, 0); g.quadraticCurveTo(l * .5, l * a, 0, 0);
  g.fill(); g.restore();
};
const flor = (g, x, y, r, petalos, giro, relleno, borde, centro) => {
  g.save(); g.translate(x, y); g.rotate(giro);
  for (let i = 0; i < petalos; i++) {
    g.save(); g.rotate(i / petalos * TAU);
    g.beginPath(); g.moveTo(0, 0);
    g.bezierCurveTo(r * .2, -r * .62, r * .82, -r * .5, r, 0);
    g.bezierCurveTo(r * .82, r * .5, r * .2, r * .62, 0, 0);
    if (relleno) { g.fillStyle = relleno; g.fill(); }
    g.strokeStyle = borde; g.stroke();
    g.beginPath(); g.moveTo(r * .25, 0); g.lineTo(r * .72, 0); g.stroke();
    g.restore();
  }
  g.fillStyle = centro; circulo(g, 0, 0, r * .17); g.fill();
  for (let i = 0; i < petalos * 2; i++) { const a = i / petalos * PI; circulo(g, cos(a) * r * .32, sin(a) * r * .32, r * .045); g.fill(); }
  g.restore();
};
/* Cede el hilo para que la pantalla inicial siga fluida mientras se pinta. */
const respiro = () => new Promise(r => setTimeout(r, 0));


/* ═══════════════ 3. ARTE · MARIPOSAS Y ÁRBOL ═══════════════ */

/* Contornos vectoriales (SVG) de las alas, en una celda de 512 × 512. */
const ALA_SUP = 'M14,250 C60,168 150,58 300,26 C385,10 468,14 492,50 C500,72 480,92 478,112 C474,134 456,146 452,166 C446,186 428,194 418,212 C396,242 332,268 250,273 C160,277 70,268 14,250 Z';
const ALA_INF = 'M14,254 C90,262 200,266 296,284 C350,294 392,312 404,340 C398,354 410,368 402,386 C390,396 392,410 376,416 C362,420 356,424 348,432 C342,452 356,474 362,504 C330,500 306,470 296,438 C274,446 262,430 246,432 C196,420 150,402 100,352 C60,312 30,282 14,254 Z';

const PALETAS_ALA = [
  { a: '#1b0540', b: '#5a1fc4', c: '#8f4dff', d: '#d9b8ff', borde: '#e6d0ff', oro: 0 },
  { a: '#220848', b: '#7a2be0', c: '#b06bff', d: '#efd9ff', borde: '#f3e2ff', oro: 0 },
  { a: '#120a44', b: '#3d2bc0', c: '#7466ff', d: '#c5c4ff', borde: '#d5d6ff', oro: 0 },
  { a: '#2a0640', b: '#8a22b8', c: '#c65cf0', d: '#f6c8ff', borde: '#fadcff', oro: 0 },
  { a: '#180436', b: '#4b16a8', c: '#8b46ee', d: '#caa2ff', borde: '#ffe2a0', oro: 1 },
  { a: '#26084e', b: '#6f35cf', c: '#a986f5', d: '#ece0ff', borde: '#fff0c8', oro: 1 },
  { a: '#0e0630', b: '#34189a', c: '#6a3ff0', d: '#b79cff', borde: '#c9b4ff', oro: 0 },
  { a: '#200438', b: '#6a169a', c: '#a43fe0', d: '#e3a8ff', borde: '#ffd98a', oro: 1 }
];

const trazoSVG = d => { const p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); p.setAttribute('d', d); return p; };

function pintarAla(g, pal, r) {
  const linea = pal.oro ? '#ffd88a' : pal.d;
  const media = (d, raices, desde, hasta, n, flores) => {
    const P = new Path2D(d), svg = trazoSVG(d), L = svg.getTotalLength();
    const enBorde = f => { const p = svg.getPointAtLength(L * f); return [p.x, p.y]; };
    g.save(); g.clip(P);
    g.fillStyle = radial(g, 14, 252, 500, [[0, pal.a], [.28, pal.b], [.62, pal.c], [.86, pal.b], [1, pal.a]]);
    g.fillRect(0, 0, 512, 512);
    /* irisaciones */
    for (let i = 0; i < 9; i++) { const p = enBorde(r()); luz(g, lerp(60, p[0], .3 + r() * .5), lerp(250, p[1], .3 + r() * .5), 40 + r() * 70, i % 3 ? 'rgba(190,130,255,.30)' : 'rgba(120,150,255,.34)', 'screen'); }

    /* nervaduras y vitrales entre ellas */
    const venas = [];
    for (let i = 0; i < n; i++) {
      const e = enBorde(lerp(desde, hasta, i / (n - 1)));
      venas.push([raices[0], raices[1], lerp(raices[0], e[0], .5) + (i - n / 2) * 2, lerp(raices[1], e[1], .5) - 14 + i * 3, e[0], e[1]]);
    }
    const en = (v, k) => { const q = 1 - k; return [q * q * v[0] + 2 * q * k * v[2] + k * k * v[4], q * q * v[1] + 2 * q * k * v[3] + k * k * v[5]]; };
    for (let i = 0; i < n - 1; i++) {
      const A = venas[i], B = venas[i + 1];
      for (const [k0, k1, alfa] of [[.36, .6, .34], [.64, .86, .62]]) {
        const a0 = en(A, k0), a1 = en(A, k1), b0 = en(B, k0), b1 = en(B, k1), m = .16;
        const p = (u, v) => [lerp(u[0], v[0], m), lerp(u[1], v[1], m)];
        const q0 = p(a0, b0), q1 = p(a1, b1), q2 = p(b1, a1), q3 = p(b0, a0), punta = en([0, 1, 2, 3, 4, 5].map(j => (A[j] + B[j]) / 2), k1 + .05), cola = en([0, 1, 2, 3, 4, 5].map(j => (A[j] + B[j]) / 2), k0 - .05);
        g.beginPath(); g.moveTo(...q0); g.lineTo(...q1); g.quadraticCurveTo(...punta, ...q2); g.lineTo(...q3); g.quadraticCurveTo(...cola, ...q0); g.closePath();
        g.globalAlpha = alfa;
        g.fillStyle = lineal(g, ...cola, ...punta, [[0, pal.c], [1, pal.d]]); g.fill();
        g.globalAlpha = .55; g.lineWidth = 1.1; g.strokeStyle = linea; g.stroke(); g.globalAlpha = 1;
      }
    }
    /* banda oscura del borde con perlas de luz */
    g.lineWidth = 44; g.strokeStyle = 'rgba(16,3,40,.80)'; g.stroke(P);
    g.lineWidth = 1.6; g.strokeStyle = linea; g.globalAlpha = .7;
    venas.forEach(v => { g.beginPath(); g.moveTo(v[0], v[1]); g.quadraticCurveTo(v[2], v[3], v[4], v[5]); g.lineWidth = 4.5; g.strokeStyle = 'rgba(16,3,40,.75)'; g.stroke(); g.lineWidth = 1.5; g.strokeStyle = linea; g.stroke(); });
    g.globalAlpha = 1;
    const c = [raices[2], raices[3]];
    brillo(g, 7, pal.c);
    for (let f = desde - .04; f < hasta + .04; f += .0165) {
      const p = enBorde(f), dx = c[0] - p[0], dy = c[1] - p[1], l = Math.hypot(dx, dy);
      const grande = floor((f - desde) / .0165) % 2 === 0;
      g.fillStyle = pal.oro && grande ? '#ffe6a8' : '#f4e8ff';
      circulo(g, p[0] + dx / l * 13, p[1] + dy / l * 13, grande ? 3.7 : 1.9); g.fill();
    }
    /* filigranas */
    g.lineWidth = 1.7; g.strokeStyle = linea; g.fillStyle = linea; brillo(g, 5, pal.c);
    venas.forEach((v, i) => {
      if (i % 2) return;
      const p = en(v, .5), q = en(v, .62), a = atan2(q[1] - p[1], q[0] - p[0]);
      rizo(g, ...p, a - 1.1, 13 + r() * 6, 1); rizo(g, ...p, a + 1.1, 11 + r() * 6, -1);
      hoja(g, ...p, a, 20);
    });
    /* flores */
    flores.forEach(f => {
      luz(g, f[0], f[1], f[2] * 1.7, 'rgba(230,190,255,.55)', 'screen');
      g.lineWidth = 1.4;
      flor(g, f[0], f[1], f[2], f[3], r() * 2, 'rgba(70,20,150,.55)', linea, pal.oro ? '#ffd277' : '#fff2ff');
      g.strokeStyle = linea; g.fillStyle = linea;
      for (let i = 0; i < 5; i++) { const a = i / 5 * TAU + .3; rizo(g, f[0] + cos(a) * f[2] * 1.05, f[1] + sin(a) * f[2] * 1.05, a + .7, f[2] * .3, 1, 1); }
    });
    sinBrillo(g);
    /* polvo de escamas */
    for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(255,240,255,${r() * .4})`; g.fillRect(r() * 500, r() * 505, 1.3, 1.3); }
    g.fillStyle = radial(g, 14, 252, 120, [[0, 'rgba(12,2,34,.85)'], [1, 'rgba(12,2,34,0)']]); g.fillRect(0, 100, 160, 300);
    g.restore();
    /* borde luminoso */
    brillo(g, 12, pal.c); g.strokeStyle = pal.borde; g.lineWidth = 2.6; g.stroke(P); g.globalAlpha = .7; g.stroke(P); g.globalAlpha = 1; sinBrillo(g);
  };
  media(ALA_INF, [14, 254, 200, 330], .30, .80, 7, [[232, 352, 30, 6], [330, 366, 17, 5]]);
  media(ALA_SUP, [14, 250, 250, 170], .27, .72, 8, [[262, 150, 36, 5], [376, 104, 22, 6], [172, 208, 17, 5]]);
}

function pintarCuerpo(g) {
  g.strokeStyle = '#d9b8ff'; g.lineWidth = 2.6; brillo(g, 6, '#a060ff');
  for (const s of [-1, 1]) { g.beginPath(); g.moveTo(128 + s * 4, 78); g.bezierCurveTo(128 + s * 14, 40, 128 + s * 34, 30, 128 + s * 46, 14); g.stroke(); g.fillStyle = '#ffe2a8'; circulo(g, 128 + s * 46, 14, 4.5); g.fill(); }
  const cuerpo = new Path2D('M128,66 C142,66 142,84 138,92 C146,104 145,128 138,140 C142,170 136,226 128,246 C120,226 114,170 118,140 C111,128 110,104 118,92 C114,84 114,66 128,66 Z');
  g.fillStyle = lineal(g, 108, 0, 148, 0, [[0, '#12052c'], [.4, '#6a3bb8'], [.55, '#a982ee'], [1, '#12052c']]); g.fill(cuerpo); sinBrillo(g);
  g.save(); g.clip(cuerpo); g.strokeStyle = 'rgba(255,214,140,.75)'; g.lineWidth = 2.2;
  for (let y = 150; y < 240; y += 13) { g.beginPath(); g.ellipse(128, y - 5, 16, 6, 0, 0, PI); g.stroke(); }
  g.restore();
}

/* ── Ramas de abeto, aguja por aguja ── */
function agujas(g, r, x, y, ang, largo, curva, capa, escala = 1) {
  const n = floor(largo / 3.1);
  let px = x, py = y, a = ang;
  if (capa === 0) { g.strokeStyle = '#1c1210'; g.lineWidth = 2.4; g.beginPath(); g.moveTo(x, y); }
  for (let i = 0; i < n; i++) {
    const q = i / n; a += curva / n; px += cos(a) * 3.1; py += sin(a) * 3.1;
    if (capa === 0) g.lineTo(px, py);
  }
  if (capa === 0) g.stroke();
  px = x; py = y; a = ang;
  for (let i = 0; i < n; i++) {
    const q = i / n; a += curva / n; px += cos(a) * 3.1; py += sin(a) * 3.1;
    for (const s of [-1, 1]) {
      if (capa === 2 && r() < .42) continue;
      const na = a + s * (.5 + r() * .38) * (1 - q * .45), nl = (15 + r() * 9) * escala * (1 - q * .32);
      const arriba = sin(na) < 0 ? 1 : .55;
      let H, S, B;
      if (capa === 0) { H = 164; S = 44; B = 6 + r() * 4; }
      else if (capa === 1) { H = 150 + r() * 16; S = 42 + r() * 10; B = (13 + r() * 10) * (.72 + q * .4); }
      else { H = 138 + r() * 24; S = 34 + r() * 16; B = (22 + r() * 18) * arriba * (.6 + q * .6); }
      g.strokeStyle = `hsl(${H},${S}%,${B}%)`; g.lineWidth = capa === 0 ? 2.6 : capa === 1 ? 1.9 : 1.25;
      g.beginPath(); g.moveTo(px, py); g.quadraticCurveTo(px + cos(na) * nl * .5, py + sin(na) * nl * .5 - 1, px + cos(na + .06 * s) * nl, py + sin(na + .06 * s) * nl + 1.5); g.stroke();
    }
  }
  if (capa === 2) { g.strokeStyle = 'rgba(120,186,140,.42)'; g.lineWidth = 1.1; for (let i = 0; i < 5; i++) { const na = a + (r() - .5) * .9; g.beginPath(); g.moveTo(px, py); g.lineTo(px + cos(na) * 13 * escala, py + sin(na) * 13 * escala); g.stroke(); } }
}
function pintarRama(g, r) {
  const ramitas = [], tallo = k => [14 + k * 440, 92 + 58 * pow(k, 1.5)];
  for (let i = 0; i < 25; i++) {
    const k = .05 + .92 * i / 25, s = i % 2 ? 1 : -1, p = tallo(k);
    ramitas.push([p[0], p[1], .18 * k + s * (1.02 - .42 * k) + (r() - .5) * .12, (112 * pow(1 - k, .62) + 30) * (.82 + r() * .3) * (s > 0 ? 1 : .72), s > 0 ? -.35 : .5]);
  }
  ramitas.push([...tallo(.9), .24, 84, .12]);
  for (let capa = 0; capa < 3; capa++) for (const q of ramitas) agujas(g, r, ...q, capa);
  g.strokeStyle = 'rgba(66,42,30,.8)'; g.lineWidth = 3; g.beginPath(); for (let k = 0; k < 1; k += .05) g.lineTo(...tallo(k)); g.stroke();
}
function pintarRamaFrente(g, r) {
  const ramitas = [];
  for (let i = 0; i < 13; i++) { const k = i / 12, a = lerp(.12, PI - .12, k); ramitas.push([128, 46, a, (84 + 44 * sin(k * PI)) * (.85 + r() * .25), (a > PI / 2 ? -1 : 1) * .5]); }
  ramitas.sort(() => r() - .5);
  for (let capa = 0; capa < 3; capa++) for (const q of ramitas) agujas(g, r, ...q, capa, .95);
}

/* ── Adornos ── */
const ORO = (g, x0, y0, x1, y1) => lineal(g, x0, y0, x1, y1, [[0, '#6b4210'], [.22, '#e8b553'], [.42, '#fff3c4'], [.6, '#d69a36'], [.82, '#8a5615'], [1, '#f2c566']]);

function pintarCasquillo(g) {
  g.strokeStyle = ORO(g, 100, 0, 156, 90); g.lineWidth = 7; g.beginPath(); g.ellipse(128, 92, 19, 25, 0, 0, TAU); g.stroke();
  g.fillStyle = ORO(g, 82, 0, 174, 0);
  g.beginPath(); g.moveTo(92, 130); g.quadraticCurveTo(128, 104, 164, 130); g.lineTo(172, 190);
  for (let i = 0; i <= 8; i++) { const x = 172 - i * 11; g.quadraticCurveTo(x - 1, 206, x - 5.5, 194); }
  g.lineTo(84, 190); g.closePath(); g.fill();
  g.strokeStyle = 'rgba(80,44,8,.65)'; g.lineWidth = 2.5; for (let i = 0; i < 9; i++) { const x = 96 + i * 8; g.beginPath(); g.moveTo(x, 128); g.lineTo(x - 5 + i * 1.3, 188); g.stroke(); }
  g.strokeStyle = 'rgba(255,248,214,.9)'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(92, 134); g.quadraticCurveTo(128, 110, 164, 134); g.stroke();
}
function pintarLazo(g, c = ['#2b0a5e', '#6d2fd0', '#b98aff']) {
  const forma = d => { const p = new Path2D(d); g.fillStyle = lineal(g, 40, 40, 216, 190, [[0, c[2]], [.35, c[1]], [.62, c[0]], [1, c[1]]]); g.fill(p); g.strokeStyle = '#f1c469'; g.lineWidth = 3; g.stroke(p); };
  forma('M120,118 C104,150 78,196 56,238 L84,226 L98,246 C112,206 128,160 134,124 Z');
  forma('M136,118 C152,150 178,196 200,238 L172,226 L158,246 C144,206 128,160 122,124 Z');
  forma('M128,112 C96,60 34,42 22,74 C12,106 30,146 60,144 C92,142 114,126 128,112 Z');
  forma('M128,112 C160,60 222,42 234,74 C244,106 226,146 196,144 C164,142 142,126 128,112 Z');
  g.strokeStyle = 'rgba(20,4,50,.55)'; g.lineWidth = 3;
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(128 + s * 14, 110); g.quadraticCurveTo(128 + s * 50, 92 + i * 14, 128 + s * (78 - i * 6), 84 + i * 20); g.stroke(); }
  g.fillStyle = ORO(g, 108, 92, 148, 134); circulo(g, 128, 113, 17); g.fill(); flor(g, 128, 113, 12, 5, 0, 'rgba(255,244,200,.6)', '#8a5615', '#6d2fd0');
}
function pintarMedallon(g) {
  g.save(); g.translate(128, 138); brillo(g, 8, 'rgba(255,190,80,.8)');
  g.strokeStyle = '#f7cf78'; g.fillStyle = '#ffe9b0'; g.lineWidth = 2.6;
  for (const R of [98, 91, 54]) { circulo(g, 0, 0, R); g.stroke(); }
  for (let i = 0; i < 8; i++) {
    g.save(); g.rotate(i * PI / 4);
    g.beginPath(); g.moveTo(0, -20); g.lineTo(0, -91); g.stroke();
    rizo(g, 0, -58, -.35, 14, 1); rizo(g, 0, -58, PI + .35, 14, -1);
    hoja(g, 0, -60, -PI / 2, 30, .3); circulo(g, 0, -98, 5); g.fill();
    g.rotate(PI / 8); circulo(g, 0, -74, 4.5); g.fill(); g.restore();
  }
  flor(g, 0, 0, 46, 8, 0, 'rgba(110,50,210,.85)', '#ffe2a0', '#fff6da');
  sinBrillo(g); g.restore();
  g.strokeStyle = '#d9a648'; g.lineWidth = 4; circulo(g, 128, 26, 9); g.stroke();
}
function pintarGota(g) {
  const p = new Path2D('M128,44 C140,92 186,128 186,176 C186,214 160,240 128,240 C96,240 70,214 70,176 C70,128 116,92 128,44 Z');
  g.fillStyle = lineal(g, 70, 60, 190, 230, [[0, '#e9dcff'], [.3, '#8f68e6'], [.6, '#2c1270'], [.85, '#6f4fe0'], [1, '#dcd0ff']]); g.fill(p);
  g.save(); g.clip(p); g.lineWidth = 1.8;
  const caras = [[128, 44, 128, 240], [128, 92, 70, 176], [128, 92, 186, 176], [70, 176, 128, 208], [186, 176, 128, 208], [70, 176, 128, 140], [186, 176, 128, 140]];
  g.fillStyle = 'rgba(255,255,255,.26)'; g.beginPath(); g.moveTo(128, 140); g.lineTo(70, 176); g.lineTo(128, 92); g.fill();
  g.fillStyle = 'rgba(170,200,255,.34)'; g.beginPath(); g.moveTo(128, 208); g.lineTo(186, 176); g.lineTo(150, 240); g.lineTo(128, 240); g.fill();
  g.strokeStyle = 'rgba(255,255,255,.75)'; caras.forEach(c => { g.beginPath(); g.moveTo(c[0], c[1]); g.lineTo(c[2], c[3]); g.stroke(); });
  g.restore(); g.strokeStyle = '#f2ecff'; g.lineWidth = 2; g.stroke(p);
  g.fillStyle = ORO(g, 112, 0, 144, 0); g.beginPath(); g.moveTo(114, 70); g.lineTo(120, 36); g.lineTo(136, 36); g.lineTo(142, 70); g.quadraticCurveTo(128, 80, 114, 70); g.fill();
  g.strokeStyle = '#d9a648'; g.lineWidth = 4; circulo(g, 128, 25, 9); g.stroke();
}
function pintarRegalo(g, c, cinta, r) {
  const x0 = 34, x1 = 198, y0 = 104, y1 = 240, dx = 26, dy = 34;
  g.fillStyle = lineal(g, x1, 0, x1 + dx, 0, [[0, c[0]], [1, '#07030f']]); g.beginPath(); g.moveTo(x1, y0); g.lineTo(x1 + dx, y0 - dy); g.lineTo(x1 + dx, y1 - dy * .6); g.lineTo(x1, y1); g.fill();
  g.fillStyle = lineal(g, x0, y0, x1, y1, [[0, c[2]], [.4, c[1]], [1, c[0]]]); g.fillRect(x0, y0, x1 - x0, y1 - y0);
  g.save(); g.beginPath(); g.rect(x0, y0, x1 - x0, y1 - y0); g.clip(); g.strokeStyle = g.fillStyle = cinta[1]; g.globalAlpha = .34; g.lineWidth = 1.4;
  for (let y = y0 + 16; y < y1; y += 32) for (let x = x0 + 14 + (floor(y / 32) % 2) * 16; x < x1; x += 32) { flor(g, x, y, 8, 5, r(), null, cinta[1], cinta[1]); }
  g.restore(); g.globalAlpha = 1;
  g.fillStyle = lineal(g, 0, y0 - dy, 0, y0, [[0, c[1]], [1, c[2]]]); g.beginPath(); g.moveTo(x0 - 4, y0); g.lineTo(x0 + dx - 2, y0 - dy); g.lineTo(x1 + dx + 3, y0 - dy); g.lineTo(x1 + 4, y0); g.fill();
  g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(x0, y0, x1 - x0, 7);
  const oro = lineal(g, 104, 0, 130, 0, [[0, cinta[0]], [.45, cinta[2]], [1, cinta[0]]]);
  g.fillStyle = oro; g.fillRect(104, y0, 26, y1 - y0); g.beginPath(); g.moveTo(104, y0); g.lineTo(104 + dx, y0 - dy); g.lineTo(130 + dx, y0 - dy); g.lineTo(130, y0); g.fill();
  g.save(); g.translate(66, 8); g.scale(.55, .42); g.translate(0, 20);
  const forma = d => { const p = new Path2D(d); g.fillStyle = lineal(g, 40, 40, 216, 190, [[0, cinta[2]], [.45, cinta[1]], [1, cinta[0]]]); g.fill(p); g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = 3; g.stroke(p); };
  forma('M128,140 C90,30 20,30 18,84 C16,140 80,170 128,140 Z'); forma('M128,140 C166,30 236,30 238,84 C240,140 176,170 128,140 Z');
  forma('M128,140 C110,60 80,14 104,6 C132,-4 140,70 128,140 Z'); g.fillStyle = cinta[2]; circulo(g, 128, 138, 20); g.fill(); g.restore();
}
function pintarMaceta(g) {
  g.fillStyle = lineal(g, 100, 0, 156, 0, [[0, '#120a0c'], [.4, '#4a2f22'], [1, '#0d0709']]); g.fillRect(104, 0, 48, 120);
  g.strokeStyle = 'rgba(0,0,0,.5)'; g.lineWidth = 2; for (let i = 0; i < 9; i++) { g.beginPath(); g.moveTo(106 + i * 5.4, 0); g.bezierCurveTo(100 + i * 6, 40, 112 + i * 5, 80, 106 + i * 5.4, 120); g.stroke(); }
  const p = new Path2D('M44,104 L212,104 L206,128 C214,168 198,206 170,226 L176,248 L80,248 L86,226 C58,206 42,168 50,128 Z');
  g.fillStyle = lineal(g, 44, 0, 212, 0, [[0, '#0f0622'], [.3, '#4a2790'], [.44, '#8d66dc'], [.7, '#251050'], [1, '#0b0418']]); g.fill(p);
  g.save(); g.clip(p); g.fillStyle = ORO(g, 44, 0, 212, 0); g.fillRect(40, 104, 180, 20); g.fillRect(40, 222, 180, 8); g.fillRect(40, 240, 180, 10);
  g.strokeStyle = g.fillStyle = '#f3cb74'; g.lineWidth = 2.4;
  for (let i = 0; i < 5; i++) { const x = 60 + i * 34; rizo(g, x, 172, -1.2, 16, 1); rizo(g, x, 172, PI + 1.2, 16, -1); hoja(g, x, 172, PI / 2, 28); }
  g.restore();
}
/* Banda ornamental dorada que envuelve las esferas (se repite en horizontal). */
function pintarPatron(g) {
  g.strokeStyle = g.fillStyle = '#ffffff'; g.lineWidth = 2.6;
  for (const y of [70, 78, 178, 186]) { g.beginPath(); g.moveTo(0, y); g.lineTo(512, y); g.lineWidth = y === 78 || y === 178 ? 1.5 : 3.4; g.stroke(); }
  g.lineWidth = 2.4;
  for (let i = 0; i < 4; i++) {
    const x = 64 + i * 128;
    flor(g, x, 128, 30, 8, 0, 'rgba(255,255,255,.35)', '#fff', '#fff');
    for (const s of [-1, 1]) { rizo(g, x + s * 34, 128, s > 0 ? -.7 : PI + .7, 17, s); rizo(g, x + s * 34, 128, s > 0 ? .7 : PI - .7, 17, -s); hoja(g, x + s * 34, 128, s > 0 ? 0 : PI, 26); }
    for (let k = 0; k < 8; k++) { circulo(g, i * 128 + 8 + k * 16, 60, 3); g.fill(); circulo(g, i * 128 + 8 + k * 16, 196, 3); g.fill(); }
    for (const s of [-1, 1]) { hoja(g, x, 128 + s * 74, s * PI / 2, 26, .4); rizo(g, x, 128 + s * 74, s * .5, 12, s); rizo(g, x, 128 + s * 74, PI - s * .5, 12, -s); }
  }
}

/* Atlas principal 2048 × 2048. `A` guarda las coordenadas de cada celda. */
const uv = (x, y, w, h, W = 2048, H = 2048) => [x / W, y / H, w / W, h / H];
const A = {
  ala: i => uv((i % 4) * 512, floor(i / 4) * 512, 512, 512),
  rama: i => uv((i % 4) * 512, 1024 + floor(i / 4) * 256, 512, 256),
  frente: i => uv(i * 256, 1536, 256, 256),
  cuerpo: uv(768, 1536, 256, 256), casquillo: uv(1024, 1536, 256, 256), lazo: uv(1280, 1536, 256, 256),
  medallon: uv(1536, 1536, 256, 256), gota: uv(1792, 1536, 256, 256),
  regalo: i => uv(i * 256, 1792, 256, 256), maceta: uv(1024, 1792, 256, 256), patron: uv(1280, 1792, 512, 256),
  nada: [0, 0, 0, 0]
};
async function pintarAtlas() {
  const [c, g] = lienzo(2048, 2048), r = azar(77);
  for (let i = 0; i < 8; i++) { celda(g, (i % 4) * 512, floor(i / 4) * 512, 512, 512, g => pintarAla(g, PALETAS_ALA[i], r)); await respiro(); }
  for (let i = 0; i < 8; i++) { celda(g, (i % 4) * 512, 1024 + floor(i / 4) * 256, 512, 256, g => pintarRama(g, r)); await respiro(); }
  for (let i = 0; i < 3; i++) celda(g, i * 256, 1536, 256, 256, g => pintarRamaFrente(g, r));
  await respiro();
  [pintarCuerpo, pintarCasquillo, pintarLazo, pintarMedallon, pintarGota].forEach((f, i) => celda(g, 768 + i * 256, 1536, 256, 256, g => f(g)));
  const oro = ['#8a5a18', '#e0ab4a', '#fff0bf'], violeta = ['#3a1280', '#8a4ee8', '#d9bcff'];
  celda(g, 0, 1792, 256, 256, g => pintarRegalo(g, ['#160638', '#3e1a8c', '#6d3fd0'], oro, r));
  celda(g, 256, 1792, 256, 256, g => pintarRegalo(g, ['#5b3a0e', '#b98431', '#f0cd80'], violeta, r));
  celda(g, 512, 1792, 256, 256, g => pintarRegalo(g, ['#050d2e', '#14307a', '#3a63c4'], oro, r));
  celda(g, 768, 1792, 256, 256, g => pintarRegalo(g, ['#2e0410', '#7a1026', '#b8323f'], oro, r));
  celda(g, 1024, 1792, 256, 256, pintarMaceta);
  g.save(); g.translate(1280, 1792); g.beginPath(); g.rect(0, 0, 512, 256); g.clip(); pintarPatron(g); g.restore();
  return c;
}


/* ═══════════════ 4. ARTE · HABITACIÓN NAVIDEÑA ═══════════════ */

/* La pared mide 22 × 12 unidades del mundo; 128 px por unidad. */
const PARED = { w: 22, h: 12, z: -3.5, u: 128 };
const VENTANAS = [{ x: -2.05, w: 1.95, y0: 2.3, y1: 9.7 }, { x: 2.05, w: 1.95, y0: 2.3, y1: 9.7 }, { x: -9.6, w: 1.7, y0: 2.3, y1: 9.2 }, { x: 9.6, w: 1.7, y0: 2.3, y1: 9.2 }];

/* Arco ojival gótico. */
const ojiva = (x0, x1, yBase, yPunta) => {
  const w = x1 - x0, s = yPunta + w * .86, p = new Path2D(), m = (x0 + x1) / 2;
  p.moveTo(x0, yBase); p.lineTo(x0, s); p.bezierCurveTo(x0, s - w * .42, m - w * .2, yPunta + w * .14, m, yPunta);
  p.bezierCurveTo(m + w * .2, yPunta + w * .14, x1, s - w * .42, x1, s); p.lineTo(x1, yBase); p.closePath(); return p;
};

async function pintarPared(atlas) {
  const U = PARED.u, W = 22 * U, H = 12 * U, [c, g] = lienzo(W, H), r = azar(5);
  const X = x => (x + 11) * U, Y = y => (12 - y) * U;
  g.fillStyle = lineal(g, 0, 0, 0, H, [[0, '#150b28'], [.5, '#22123c'], [1, '#170b24']]); g.fillRect(0, 0, W, H);

  /* papel tapiz damasco */
  g.strokeStyle = g.fillStyle = 'rgba(150,104,220,.20)'; g.lineWidth = 2;
  for (let j = 0; j < 9; j++) for (let i = 0; i < 24; i++) {
    const x = i * 124 + (j % 2) * 62, y = 60 + j * 142;
    for (const s of [-1, 1]) { rizo(g, x, y, s > 0 ? -.9 : PI + .9, 22, s); rizo(g, x, y + 12, s > 0 ? .8 : PI - .8, 17, -s); hoja(g, x + s * 6, y - 8, -PI / 2 + s * .5, 40); }
    hoja(g, x, y + 20, PI / 2, 44, .22); hoja(g, x, y - 14, -PI / 2, 52, .2); flor(g, x, y, 13, 6, 0, null, 'rgba(178,132,240,.26)', 'rgba(230,180,110,.35)');
    g.strokeStyle = g.fillStyle = 'rgba(150,104,220,.20)';
  }
  await respiro();

  /* zócalo de madera */
  g.fillStyle = lineal(g, 0, Y(1.75), 0, Y(0), [[0, '#2a1626'], [1, '#0e0711']]); g.fillRect(0, Y(1.75), W, 1.75 * U);
  for (let i = 0; i < 20; i++) {
    const x = i * 141 + 14, y = Y(1.5);
    g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(x, y, 113, 158);
    g.strokeStyle = 'rgba(214,160,82,.42)'; g.lineWidth = 2; g.strokeRect(x + 9, y + 9, 95, 140);
    g.strokeStyle = 'rgba(255,210,150,.12)'; g.strokeRect(x, y, 113, 158);
  }
  const moldura = (y, h) => { g.fillStyle = lineal(g, 0, y, 0, y + h, [[0, '#6f4a35'], [.25, '#c9954f'], [.45, '#4b2c2e'], [1, '#170b18']]); g.fillRect(0, y, W, h); };
  moldura(Y(1.82), 14); moldura(Y(.12), 16); moldura(Y(11.5), 26);
  g.fillStyle = '#0d0716'; g.fillRect(0, 0, W, Y(11.5));

  /* pilastras góticas */
  for (const px of [-7.95, -3.85, 3.85, 7.95]) {
    const x = X(px), w = 62;
    g.fillStyle = lineal(g, x - w / 2, 0, x + w / 2, 0, [[0, '#0c0617'], [.3, '#3a2456'], [.5, '#4d3270'], [.75, '#1f1036'], [1, '#0a0512']]); g.fillRect(x - w / 2, Y(11.5), w, 11.5 * U);
    g.strokeStyle = 'rgba(224,172,92,.4)'; g.lineWidth = 2; for (const k of [-14, 0, 14]) { g.beginPath(); g.moveTo(x + k, Y(10.7)); g.lineTo(x + k, Y(2.1)); g.stroke(); }
    for (const y of [Y(11.3), Y(1.95), Y(.6)]) { g.fillStyle = ORO(g, x - 46, 0, x + 46, 0); g.globalAlpha = .6; g.fillRect(x - 44, y, 88, 12); g.fillRect(x - 36, y + 18, 72, 6); g.globalAlpha = 1; }
  }

  /* cortinas de terciopelo */
  const cortina = (x0, x1, yT, yB, lado) => {
    const n = 6, pl = [0, .13, .34, .48, .70, .86, 1];
    for (let i = 0; i < n; i++) {
      const a = lerp(x0, x1, pl[i]), b = lerp(x0, x1, pl[i + 1]), nudo = lado > 0 ? x1 : x0;
      g.fillStyle = lineal(g, a, 0, b, 0, [[0, '#12042a'], [.34, '#3d1a7c'], [.52, '#6334b4'], [.7, '#38176f'], [1, '#0f0326']]);
      g.beginPath(); g.moveTo(a, yT); g.bezierCurveTo(a, lerp(yT, yB, .4), lerp(a, nudo, .55), lerp(yT, yB, .55), lerp(a, nudo, .6), lerp(yT, yB, .66));
      g.bezierCurveTo(lerp(a, nudo, .5), lerp(yT, yB, .78), lerp(a, nudo, .15), lerp(yT, yB, .85), a, yB); g.lineTo(b + 1, yB);
      g.bezierCurveTo(lerp(b, nudo, .15), lerp(yT, yB, .85), lerp(b, nudo, .5), lerp(yT, yB, .78), lerp(b, nudo, .6) + 1, lerp(yT, yB, .66));
      g.bezierCurveTo(lerp(b, nudo, .55) + 1, lerp(yT, yB, .55), b + 1, lerp(yT, yB, .4), b + 1, yT); g.fill();
    }
    const nx = lado > 0 ? x1 : x0, ny = lerp(yT, yB, .66), w = abs(x1 - x0) * .44;
    g.fillStyle = ORO(g, 0, ny - 12, 0, ny + 12); g.beginPath(); g.ellipse(nx - lado * w * .5, ny, w * .62, 11, 0, 0, TAU); g.fill();
    g.strokeStyle = '#d9a648'; g.lineWidth = 2; for (let i = 0; i < 9; i++) { g.beginPath(); g.moveTo(nx - lado * w * .5 - 8 + i * 2, ny + 10); g.lineTo(nx - lado * w * .5 - 11 + i * 2.7, ny + 58); g.stroke(); }
    g.fillStyle = 'rgba(224,172,92,.75)'; g.fillRect(min(x0, x1), yB - 8, abs(x1 - x0), 5);
  };

  /* ventanas ojivales, huecas: detrás hay cielo, luna y nieve reales */
  for (const v of VENTANAS) {
    const x0 = X(v.x - v.w / 2), x1 = X(v.x + v.w / 2), yb = Y(v.y0), yt = Y(v.y1), w = x1 - x0, m = (x0 + x1) / 2, s = yt + w * .86;
    g.strokeStyle = '#0b0616'; g.lineWidth = 54; g.stroke(ojiva(x0, x1, yb, yt));
    g.strokeStyle = lineal(g, x0, 0, x1, 0, [[0, '#5b4382'], [.5, '#8a6fb8'], [1, '#332250']]); g.lineWidth = 38; g.stroke(ojiva(x0, x1, yb, yt));
    g.strokeStyle = 'rgba(231,180,98,.75)'; g.lineWidth = 3.5; g.stroke(ojiva(x0 - 19, x1 + 19, yb + 8, yt - 24)); g.stroke(ojiva(x0 - 9, x1 + 9, yb + 4, yt - 11));
    g.globalCompositeOperation = 'destination-out'; g.fill(ojiva(x0, x1, yb, yt)); g.globalCompositeOperation = 'source-over';
    g.save(); g.clip(ojiva(x0, x1, yb, yt));
    g.fillStyle = lineal(g, 0, yt, 0, yb, [[0, 'rgba(120,130,255,.05)'], [1, 'rgba(150,150,255,.16)']]); g.fillRect(x0, yt, w, yb - yt);
    const barra = f => { g.strokeStyle = '#0a0514'; g.lineWidth = 13; f(); g.stroke(); g.strokeStyle = 'rgba(158,150,240,.6)'; g.lineWidth = 2.5; g.save(); g.translate(-4, -2); f(); g.stroke(); g.restore(); };
    barra(() => { g.beginPath(); g.moveTo(m, yb); g.lineTo(m, s - w * .1); });
    for (let i = 1; i < 6; i++) barra(() => { const y = lerp(yb, s, i / 6); g.beginPath(); g.moveTo(x0, y); g.lineTo(x1, y); });
    /* tracería */
    barra(() => { g.beginPath(); g.moveTo(x0, s + 10); g.bezierCurveTo(x0, s - w * .3, m - 8, s - w * .32, m, s - w * .04); g.bezierCurveTo(m + 8, s - w * .32, x1, s - w * .3, x1, s + 10); });
    barra(() => { g.beginPath(); g.arc(m, s - w * .43, w * .17, 0, TAU); });
    for (let i = 0; i < 6; i++) barra(() => { const a = i * PI / 3; g.beginPath(); g.moveTo(m, s - w * .43); g.lineTo(m + cos(a) * w * .17, s - w * .43 + sin(a) * w * .17); });
    /* escarcha en las esquinas */
    for (let i = 0; i < 120; i++) { const e = pow(r(), 2), izq = r() < .5; g.fillStyle = `rgba(216,226,255,${.30 * (1 - e)})`; circulo(g, izq ? x0 + e * 60 : x1 - e * 60, yb - pow(r(), 2.2) * 210, 1 + r() * 4); g.fill(); }
    g.restore();
    /* alféizar nevado de luz */
    g.fillStyle = lineal(g, 0, yb, 0, yb + 30, [[0, '#a99ae0'], [.2, '#5a4584'], [1, '#1a0f2e']]); g.fillRect(x0 - 40, yb + 2, w + 80, 30);
    cortina(x0 - 100, x0 - 14, yt + 20, Y(.15), -1); cortina(x1 + 14, x1 + 100, yt + 20, Y(.15), 1);
    g.fillStyle = ORO(g, 0, yt - 4, 0, yt + 14); g.fillRect(x0 - 112, yt + 8, 112, 9); g.fillRect(x1, yt + 8, 112, 9);
    await respiro();
  }

  /* chimenea de piedra */
  {
    const x = X(5.95), y = Y(0), w = 3.1 * U;
    g.fillStyle = lineal(g, x - w / 2, 0, x + w / 2, 0, [[0, '#1c1230'], [.5, '#4a3868'], [1, '#160c26']]); g.fillRect(x - w / 2, Y(3.5), w, 3.5 * U);
    g.fillStyle = 'rgba(10,4,20,.35)'; for (let j = 0; j < 9; j++) for (let i = 0; i < 6; i++) if (r() < .5) g.fillRect(x - w / 2 + i * 68 + (j % 2) * 24, Y(3.4) + j * 48, 62, 43);
    g.strokeStyle = 'rgba(8,3,18,.6)'; g.lineWidth = 3; for (let j = 0; j < 10; j++) { const yy = Y(3.5) + j * 48; g.beginPath(); g.moveTo(x - w / 2, yy); g.lineTo(x + w / 2, yy); g.stroke(); for (let i = 0; i < 7; i++) { const xx = x - w / 2 + i * 68 + (j % 2) * 24; g.beginPath(); g.moveTo(xx, yy); g.lineTo(xx, yy + 48); g.stroke(); } }
    const boca = ojiva(x - 132, x + 132, y - 20, Y(2.55));
    g.strokeStyle = '#6a5290'; g.lineWidth = 26; g.stroke(boca); g.strokeStyle = 'rgba(240,190,110,.7)'; g.lineWidth = 3; g.stroke(boca);
    g.fillStyle = radial(g, x, y - 60, 300, [[0, '#ffb347'], [.25, '#d4571a'], [.6, '#4a1410'], [1, '#0b0308']]); g.fill(boca);
    for (let i = 0; i < 4; i++) { g.save(); g.translate(x - 60 + i * 40, y - 42 - (i % 2) * 16); g.rotate(-.2 + i * .13); g.fillStyle = '#1e0c0a'; g.fillRect(-70, -13, 140, 26); g.strokeStyle = '#ff8c3a'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(-66, -12); g.lineTo(66, -12); g.stroke(); g.restore(); }
    for (let i = 0; i < 26; i++) { const fx = x + (r() - .5) * 170, h = 60 + r() * 110 * (1 - abs(fx - x) / 130); g.fillStyle = `hsla(${22 + r() * 24},100%,${55 + r() * 22}%,.34)`; g.globalCompositeOperation = 'lighter'; g.beginPath(); g.moveTo(fx - 18, y - 48); g.bezierCurveTo(fx - 22, y - 48 - h * .5, fx + 6, y - 48 - h * .6, fx + (r() - .5) * 20, y - 48 - h); g.bezierCurveTo(fx + 16, y - 48 - h * .5, fx + 22, y - 48 - h * .3, fx + 18, y - 48); g.fill(); g.globalCompositeOperation = 'source-over'; }
    g.fillStyle = lineal(g, 0, Y(3.75), 0, Y(3.45), [[0, '#a07a5e'], [.3, '#5b3f5c'], [1, '#1b0f24']]); g.fillRect(x - w / 2 - 34, Y(3.75), w + 68, 38);
    /* guirnalda real de abeto sobre la repisa */
    const S = atlas.width / 2048;
    for (let i = 0; i < 20; i++) { const k = i / 19, gx = x - w / 2 - 20 + k * (w + 40), gy = Y(3.62) + sin(k * PI * 3) * 9 + 14; g.save(); g.translate(gx, gy); g.rotate((k - .5) * 1.4 + (i % 2 ? .3 : PI - .3)); g.drawImage(atlas, (i % 4) * 512 * S, 1024 * S, 512 * S, 256 * S, -10, -32, 128, 64); g.restore(); }
    for (let i = 0; i < 15; i++) { const k = i / 14, gx = x - w / 2 + k * w; luz(g, gx, Y(3.6) + sin(k * PI * 3) * 9 + 16, 22, i % 3 ? 'rgba(255,196,110,.95)' : 'rgba(190,120,255,.95)'); }
    /* velas y cuadro lunar */
    for (const [vx, vh] of [[-1.35, 62], [-1.12, 92], [1.12, 78], [1.36, 50]]) { const a = x + vx * U; g.fillStyle = lineal(g, a - 10, 0, a + 10, 0, [[0, '#b89a86'], [.5, '#fff1d6'], [1, '#7d6070']]); g.fillRect(a - 10, Y(3.75) - vh, 20, vh); luz(g, a, Y(3.75) - vh - 16, 62, 'rgba(255,180,90,.85)'); g.fillStyle = '#fff6d8'; g.beginPath(); g.ellipse(a, Y(3.75) - vh - 13, 4.5, 12, 0, 0, TAU); g.fill(); }
    g.fillStyle = ORO(g, x - 125, Y(7.2), x + 125, Y(4.4)); g.beginPath(); g.ellipse(x, Y(5.75), 134, 176, 0, 0, TAU); g.fill();
    g.save(); g.beginPath(); g.ellipse(x, Y(5.75), 112, 154, 0, 0, TAU); g.clip(); g.fillStyle = lineal(g, 0, Y(7), 0, Y(4.5), [[0, '#0b1140'], [.6, '#4b2c94'], [1, '#160a34']]); g.fillRect(x - 140, Y(7.3), 280, 380);
    luz(g, x + 24, Y(6.1), 110, 'rgba(210,200,255,.8)'); g.fillStyle = '#efeaff'; circulo(g, x + 24, Y(6.1), 34); g.fill();
    g.globalAlpha = .9; g.drawImage(atlas, 0, 0, 512 * S, 512 * S, x - 14, Y(5.65), 92, 92); g.save(); g.scale(-1, 1); g.drawImage(atlas, 0, 0, 512 * S, 512 * S, -x + 14, Y(5.65), 92, 92); g.restore(); g.globalAlpha = 1; g.restore();
  }
  /* biblioteca */
  {
    const x0 = X(-7.45), x1 = X(-4.35), yT = Y(7.4), tonos = ['#3b1d78', '#5a2fae', '#1b2f74', '#234a8a', '#1d4a40', '#2c1048', '#7a5320', '#6e1a2c', '#2a2060'];
    g.fillStyle = '#0c0613'; g.fillRect(x0 - 16, yT - 20, x1 - x0 + 32, 7.55 * U);
    for (let f = 0; f < 6; f++) {
      const y = yT + (f + 1) * 150; let x = x0 + 6;
      while (x < x1 - 22) {
        if (r() < .1) { if (x < x1 - 60) { if (r() < .5) { luz(g, x + 25, y - 50, 80, 'rgba(255,176,90,.6)'); g.fillStyle = '#f6dfba'; g.fillRect(x + 17, y - 34, 16, 34); g.fillStyle = '#fff3cd'; g.beginPath(); g.ellipse(x + 25, y - 45, 4, 9, 0, 0, TAU); g.fill(); } else { g.fillStyle = ORO(g, x + 8, y - 60, x + 48, y); circulo(g, x + 26, y - 24, 20); g.fill(); } } x += 56; continue; }
        const w = 13 + r() * 17, h = 84 + r() * 44, t = tonos[floor(r() * tonos.length)];
        g.fillStyle = t; g.fillRect(x, y - h, w, h); g.fillStyle = 'rgba(255,255,255,.10)'; g.fillRect(x + 1, y - h, 3, h); g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(x + w - 4, y - h, 4, h);
        g.fillStyle = 'rgba(240,196,110,.75)'; g.fillRect(x + 3, y - h + 12, w - 6, 2.5); g.fillRect(x + 3, y - 20, w - 6, 2.5); if (r() < .4) { circulo(g, x + w / 2, y - h * .55, 3); g.fill(); }
        x += w + 1.5;
      }
      g.fillStyle = lineal(g, 0, y, 0, y + 14, [[0, '#7a5545'], [1, '#1c0e1c']]); g.fillRect(x0 - 8, y, x1 - x0 + 16, 14);
    }
    for (const x of [x0 - 18, x1 + 4]) { g.fillStyle = lineal(g, x, 0, x + 16, 0, [[0, '#2a1830'], [.5, '#6b4a55'], [1, '#140a1a']]); g.fillRect(x, yT - 20, 16, 7.55 * U); }
    g.fillStyle = ORO(g, 0, yT - 40, 0, yT - 14); g.globalAlpha = .7; g.fillRect(x0 - 28, yT - 38, x1 - x0 + 56, 18); g.globalAlpha = 1;
  }
  await respiro();

  /* iluminación cinematográfica: penumbra + luz cálida + luna */
  g.globalCompositeOperation = 'source-atop';
  g.fillStyle = radial(g, W / 2, H * .62, W * .52, [[0, 'rgba(8,3,20,.12)'], [.5, 'rgba(8,3,20,.38)'], [1, 'rgba(5,2,14,.86)']]); g.fillRect(0, 0, W, H);
  g.fillStyle = lineal(g, 0, 0, 0, H * .5, [[0, 'rgba(5,2,14,.78)'], [1, 'rgba(5,2,14,0)']]); g.fillRect(0, 0, W, H * .5);
  g.globalCompositeOperation = 'source-over';
  const cal = (x, y, r, a) => { g.save(); g.globalCompositeOperation = 'source-atop'; g.fillStyle = radial(g, x, y, r, [[0, `rgba(255,150,64,${a})`], [.5, `rgba(255,120,60,${a * .3})`], [1, 'rgba(255,110,60,0)']]); g.fillRect(x - r, y - r, 2 * r, 2 * r); g.restore(); };
  cal(X(0), Y(3.2), 5.2 * U, .17); cal(X(5.95), Y(1.2), 3.6 * U, .3); cal(X(-5.9), Y(4), 2.8 * U, .1);
  return c;
}

/* Paisaje nocturno tras las ventanas. */
function pintarCielo() {
  const W = 1024, H = 640, [c, g] = lienzo(W, H), r = azar(9);
  g.fillStyle = lineal(g, 0, 0, 0, H, [[0, '#080a2e'], [.45, '#1f1d66'], [.72, '#553a9e'], [.86, '#8a5ab8'], [1, '#2a2360']]); g.fillRect(0, 0, W, H);
  for (let i = 0; i < 420; i++) { g.fillStyle = `rgba(${220 + r() * 35},${215 + r() * 30},255,${pow(r(), 2) * .95})`; circulo(g, r() * W, r() * H * .7, .5 + pow(r(), 6) * 1.9); g.fill(); }
  for (let i = 0; i < 46; i++) luz(g, r() * W, H * (.38 + r() * .34), 60 + r() * 120, i % 2 ? 'rgba(130,90,220,.16)' : 'rgba(90,110,230,.14)', 'screen', .3);
  const mx = 616, my = 214; luz(g, mx, my, 250, 'rgba(190,180,255,.55)'); luz(g, mx, my, 90, 'rgba(235,228,255,.9)');
  g.fillStyle = radial(g, mx - 8, my - 8, 34, [[0, '#ffffff'], [.8, '#e6e0ff'], [1, '#c6bcf6']]); circulo(g, mx, my, 32); g.fill();
  g.fillStyle = 'rgba(150,140,214,.30)'; for (const q of [[-9, -6, 8], [8, 7, 6], [4, -13, 4], [-5, 13, 5]]) { circulo(g, mx + q[0], my + q[1], q[2]); g.fill(); }
  const cerro = (y, amp, color, f, s) => { g.fillStyle = color; g.beginPath(); g.moveTo(0, H); for (let x = 0; x <= W; x += 6) g.lineTo(x, y + sin(x * f + s) * amp + sin(x * f * 2.7 + s) * amp * .4 + sin(x * f * 7 + s) * amp * .1); g.lineTo(W, H); g.fill(); };
  cerro(438, 30, '#4b3a92', .009, 1); cerro(474, 22, '#35287a', .012, 3);
  for (let i = 0; i < 90; i++) { const x = r() * W, y = 484 + r() * 34; luz(g, x, y, 8, 'rgba(255,190,110,.9)'); g.fillStyle = '#ffe3a8'; g.fillRect(x - 1, y - 1, 2, 2); }
  cerro(524, 14, '#1d1754', .014, 5);
  for (let i = 0; i < 130; i++) { const x = r() * W, y = 545 + r() * 60, h = 26 + r() * 46; g.fillStyle = i % 3 ? '#120e3c' : '#1a1650'; for (let k = 0; k < 4; k++) { g.beginPath(); g.moveTo(x, y - h + k * h * .2); g.lineTo(x - h * (.10 + k * .06), y - h * .62 + k * h * .22); g.lineTo(x + h * (.10 + k * .06), y - h * .62 + k * h * .22); g.fill(); } }
  return c;
}

/* Suelo de madera pulida con alfombra ornamental. */
function pintarSuelo(tono) {
  const W = 1408, H = 768, [c, g] = lienzo(W, H), r = azar(21), azul = tono === 'galeria';
  for (let i = 0; i < 62; i++) {
    const x = i * W / 62, w = W / 62; let y = -r() * 200;
    while (y < H) {
      const h = 180 + r() * 260, l = (azul ? 15 : 12) + r() * 8, th = azul ? 24 + r() * 10 : 338 + r() * 22;
      g.fillStyle = `hsl(${th},${azul ? 34 : 30}%,${l}%)`; g.fillRect(x, y, w - .8, h - 1);
      g.strokeStyle = 'rgba(0,0,0,.16)'; g.lineWidth = 1; for (let k = 0; k < 5; k++) { const a = x + r() * w; g.beginPath(); g.moveTo(a, y); g.bezierCurveTo(a + 3, y + h * .3, a - 3, y + h * .6, a + 1, y + h); g.stroke(); }
      g.fillStyle = 'rgba(255,214,190,.05)'; g.fillRect(x, y, 2, h); y += h;
    }
  }
  const cx = W / 2, cy = 330, c1 = azul ? ['#07323a', '#0d5a62', '#6fd0c2', '#e2b866'] : ['#1e0b48', '#47209a', '#b68cff', '#e8b85e'];
  const elipse = (rx, f, trazo, lw) => { g.beginPath(); g.ellipse(cx, cy, rx, rx * .72, 0, 0, TAU); if (f) { g.fillStyle = f; g.fill(); } if (trazo) { g.strokeStyle = trazo; g.lineWidth = lw; g.stroke(); } };
  brillo(g, 26, 'rgba(0,0,0,.8)'); elipse(270, c1[0]); sinBrillo(g);
  for (let i = 0; i < 180; i++) { const a = i / 180 * TAU; g.strokeStyle = c1[3]; g.globalAlpha = .6; g.lineWidth = 1.5; g.beginPath(); g.moveTo(cx + cos(a) * 270, cy + sin(a) * 194); g.lineTo(cx + cos(a) * 281, cy + sin(a) * 203); g.stroke(); } g.globalAlpha = 1;
  elipse(256, null, c1[3], 3); elipse(248, c1[1]); elipse(214, null, c1[3], 2.4); elipse(206, c1[0]); elipse(120, c1[1], c1[3], 2.4);
  g.save(); g.translate(cx, cy); g.scale(1, .72); g.lineWidth = 2; g.globalAlpha = .85;
  for (let i = 0; i < 20; i++) { g.save(); g.rotate(i / 20 * TAU); flor(g, 231, 0, 13, 6, 0, null, c1[2], c1[3]); g.strokeStyle = g.fillStyle = c1[2]; rizo(g, 176, 0, .5, 19, 1); rizo(g, 176, 0, -.5, 19, -1); hoja(g, 130, 0, 0, 42, .3); g.restore(); }
  flor(g, 0, 0, 98, 12, 0, 'rgba(190,140,255,.16)', c1[3], c1[3]); g.restore(); g.globalAlpha = 1;
  if (!azul) for (const s of [-1, 1]) { /* luz de luna que entra por las ventanas */
    g.save(); g.globalCompositeOperation = 'screen'; g.fillStyle = lineal(g, 0, 0, 0, 330, [[0, 'rgba(120,120,255,.34)'], [1, 'rgba(120,110,255,0)']]);
    for (let j = 0; j < 5; j++) for (const m of [-1, 1]) { const y0 = 8 + j * 58, y1 = y0 + 50, X = y => cx + s * (131 + y * .35) + m * (4 + 30); g.beginPath(); g.moveTo(X(y0) - 26, y0); g.lineTo(X(y0) + 26, y0); g.lineTo(X(y1) + 27, y1); g.lineTo(X(y1) - 27, y1); g.fill(); } g.restore();
  }
  luz(g, cx, cy, 460, azul ? 'rgba(255,170,90,.24)' : 'rgba(255,150,80,.32)', 'lighter', .7);
  g.fillStyle = radial(g, cx, cy, W * .56, [[0, 'rgba(6,2,16,0)'], [.5, 'rgba(6,2,16,.35)'], [1, 'rgba(5,2,12,.92)']]); g.fillRect(0, 0, W, H);
  return c;
}

/* Entorno que se refleja en las esferas (panorama equirectangular). */
function pintarEntorno() {
  const W = 1024, H = 512, [c, g] = lienzo(W, H), r = azar(31);
  g.fillStyle = lineal(g, 0, 0, 0, H, [[0, '#0a0620'], [.45, '#24134a'], [.56, '#1c0c2c'], [1, '#3a1c16']]); g.fillRect(0, 0, W, H);
  for (const [x, w] of [[250, 58], [350, 58], [820, 74]]) { luz(g, x + w / 2, 200, 170, 'rgba(110,110,255,.5)', 'screen'); g.fillStyle = lineal(g, 0, 90, 0, 300, [[0, '#8f9cff'], [1, '#d5d0ff']]); g.fill(ojiva(x, x + w, 300, 84)); g.fillStyle = '#1a1038'; g.fillRect(x + w / 2 - 3, 90, 6, 210); for (let i = 1; i < 5; i++) g.fillRect(x, 90 + i * 44, w, 4); }
  luz(g, 610, 330, 210, 'rgba(255,130,50,.8)'); luz(g, 610, 340, 80, 'rgba(255,210,130,1)');
  luz(g, 512, 470, 420, 'rgba(190,96,50,.45)', 'lighter', .3);
  for (let i = 0; i < 150; i++) { const x = r() * W, y = 90 + r() * 330; luz(g, x, y, 5 + r() * 12, i % 4 ? 'rgba(255,200,120,.95)' : 'rgba(200,140,255,.95)'); }
  /* cierre sin costura */
  g.save(); g.globalAlpha = .5; g.fillStyle = lineal(g, 0, 0, 40, 0, [[0, '#1c0f38'], [1, 'rgba(28,15,56,0)']]); g.fillRect(0, 0, 40, H); g.fillStyle = lineal(g, W, 0, W - 40, 0, [[0, '#1c0f38'], [1, 'rgba(28,15,56,0)']]); g.fillRect(W - 40, 0, 40, H); g.restore();
  return c;
}


/* ═══════════════ 5. ARTE · EL RECUERDO ═══════════════
   Cuatro capas de 1024 × 1024 (cielo, terraza, él, ella) que la cámara
   separa en profundidad dentro de la esfera. */

const TINTA = '#1a0d2e';
const forma = (g, d, relleno, lw = 3, linea = TINTA) => {
  const p = typeof d === 'string' ? new Path2D(d) : d;
  if (relleno) { g.fillStyle = relleno; g.fill(p); }
  if (lw) { g.strokeStyle = linea; g.lineWidth = lw; g.stroke(p); }
  return p;
};
const dentro = (g, p, f) => { g.save(); g.clip(p); f(); g.restore(); };
const linea = (g, d, color, lw) => { g.strokeStyle = color; g.lineWidth = lw; g.stroke(new Path2D(d)); };
/* Luz de contorno: trazo claro recortado al interior de la forma. */
const contraluz = (g, p, color, lw, dx, dy) => dentro(g, p, () => { g.globalCompositeOperation = 'screen'; g.translate(dx, dy); g.strokeStyle = color; g.lineWidth = lw; g.stroke(p); });

const LUNA = { x: 556, y: 400, r: 172 };

function pintarCieloRecuerdo(g) {
  const r = azar(41);
  g.fillStyle = lineal(g, 0, 0, 0, 1024, [[0, '#0d0b38'], [.32, '#2a1f78'], [.56, '#6a3fb4'], [.72, '#b468c4'], [.84, '#f0a0b0'], [1, '#ffcf9e']]); g.fillRect(0, 0, 1024, 1024);
  for (let i = 0; i < 380; i++) { g.fillStyle = `rgba(255,${235 + r() * 20},255,${pow(r(), 1.6)})`; circulo(g, r() * 1024, r() * 620, .6 + pow(r(), 6) * 2.4); g.fill(); }
  for (let i = 0; i < 9; i++) { const x = r() * 1024, y = r() * 380, l = 7 + r() * 9; g.fillStyle = '#fff'; g.beginPath(); for (let k = 0; k < 8; k++) { const a = k * PI / 4, q = k % 2 ? l * .14 : l; g.lineTo(x + cos(a) * q, y + sin(a) * q); } g.fill(); }
  luz(g, LUNA.x, LUNA.y, 520, 'rgba(214,190,255,.6)');
  g.fillStyle = radial(g, LUNA.x - 40, LUNA.y - 50, LUNA.r * 1.3, [[0, '#fffdf4'], [.6, '#f3e6ff'], [1, '#cbb2f4']]); circulo(g, LUNA.x, LUNA.y, LUNA.r); g.fill();
  g.save(); circulo(g, LUNA.x, LUNA.y, LUNA.r); g.clip(); for (let i = 0; i < 16; i++) { const a = r() * TAU, q = r() * LUNA.r * .9, s = 18 + r() * 56; g.fillStyle = 'rgba(176,150,226,.15)'; g.beginPath(); g.ellipse(LUNA.x + cos(a) * q, LUNA.y + sin(a) * q, s, s * .72, r(), 0, TAU); g.fill(); } g.restore();
  /* nubes de anime: cúmulos con base iluminada */
  const nube = (x, y, s, t) => { for (let c = 0; c < 3; c++) { g.fillStyle = [`rgba(70,44,140,${t})`, `rgba(150,96,196,${t * .8})`, `rgba(255,196,214,${t * .7})`][c]; g.beginPath(); const q = azar(floor(x + y)); for (let i = 0; i < 15; i++) { const k = i / 14, px = x + (k - .5) * s * 3.4, rad = s * (.24 + .42 * sin(k * PI)) * (.7 + q() * .5); g.moveTo(px + rad, y - c * -7 - rad * .4); g.arc(px, y + c * 7 - rad * .4, rad * (1 - c * .12), 0, TAU); } g.fill(); } };
  nube(120, 560, 90, .6); nube(930, 520, 100, .55); nube(790, 640, 70, .5); nube(300, 660, 80, .5);
  g.fillStyle = lineal(g, 0, 640, 0, 760, [[0, 'rgba(255,170,190,0)'], [1, 'rgba(255,190,190,.55)']]); g.fillRect(0, 640, 1024, 384);
  /* ciudad lejana */
  for (let c = 0; c < 2; c++) { let x = -10; const q = azar(60 + c); while (x < 1024) { const w = 26 + q() * 54, h = 60 + q() * (c ? 90 : 150), y = 800 - h + c * 26; g.fillStyle = c ? '#33206c' : '#6b48a6'; g.fillRect(x, y, w, 400); if (q() < .3) g.fillRect(x + w / 2 - 2, y - 26, 4, 28); for (let j = 0; j < h / 13; j++) for (let i = 0; i < w / 10 - 1; i++) if (q() < .34) { g.fillStyle = q() < .75 ? 'rgba(255,214,140,.95)' : 'rgba(210,180,255,.9)'; g.fillRect(x + 5 + i * 10, y + 8 + j * 13, 4, 6); } x += w + 2; } }
  g.fillStyle = lineal(g, 0, 780, 0, 1024, [[0, 'rgba(38,20,84,0)'], [1, 'rgba(26,12,62,.95)']]); g.fillRect(0, 780, 1024, 244);
}

function pintarTerraza(g) {
  const r = azar(52);
  /* árboles desnudos con lucecitas */
  const rama = (x, y, a, l, w, n) => {
    const x1 = x + cos(a) * l, y1 = y + sin(a) * l;
    g.strokeStyle = '#1c1046'; g.lineWidth = w; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + cos(a + .2) * l * .5, y + sin(a + .2) * l * .5, x1, y1); g.stroke();
    if (n < 5 && r() < .42) { const k = r(); luz(g, lerp(x, x1, k), lerp(y, y1, k), 13, r() < .7 ? 'rgba(255,206,130,.95)' : 'rgba(206,150,255,.95)'); g.fillStyle = '#fff4d6'; circulo(g, lerp(x, x1, k), lerp(y, y1, k), 2); g.fill(); }
    if (n) for (let i = 0; i < (n > 4 ? 3 : 2); i++) rama(x1, y1, a + (r() - .5) * 1.25, l * (.68 + r() * .16), w * .64, n - 1);
  };
  rama(70, 1010, -1.45, 190, 24, 7); rama(985, 1010, -1.72, 170, 21, 7);
  /* faroles */
  for (const [x, y] of [[196, 400], [890, 452]]) {
    g.fillStyle = '#150b33'; g.fillRect(x - 5, y + 40, 10, 620); g.fillRect(x - 11, y + 330, 22, 9); g.fillRect(x - 18, y + 38, 36, 8);
    luz(g, x, y, 190, 'rgba(255,184,96,.62)'); g.fillStyle = '#ffe9b8'; g.beginPath(); g.moveTo(x - 13, y - 26); g.lineTo(x + 13, y - 26); g.lineTo(x + 18, y + 36); g.lineTo(x - 18, y + 36); g.fill();
    g.strokeStyle = '#150b33'; g.lineWidth = 4; g.stroke(); g.beginPath(); g.moveTo(x, y - 26); g.lineTo(x, y + 36); g.stroke(); g.fillStyle = '#150b33'; g.beginPath(); g.moveTo(x - 24, y - 26); g.lineTo(x, y - 54); g.lineTo(x + 24, y - 26); g.fill(); luz(g, x, y + 4, 52, 'rgba(255,240,190,.9)');
  }
  /* balaustrada nevada */
  g.fillStyle = lineal(g, 0, 770, 0, 1024, [[0, '#3c2878'], [1, '#170b3c']]); g.fillRect(0, 806, 1024, 20); g.fillRect(0, 985, 1024, 40);
  for (let x = 20; x < 1024; x += 62) { const p = new Path2D(`M${x - 12},826 L${x + 12},826 C${x + 8},850 ${x + 6},866 ${x + 10},884 C${x + 24},910 ${x + 22},948 ${x + 9},966 L${x + 14},986 L${x - 14},986 L${x - 9},966 C${x - 22},948 ${x - 24},910 ${x - 10},884 C${x - 6},866 ${x - 8},850 ${x - 12},826 Z`); g.fillStyle = lineal(g, x - 20, 0, x + 20, 0, [[0, '#1a0e44'], [.45, '#5b44a4'], [1, '#170b3c']]); g.fill(p); }
  g.fillStyle = '#e8dcff'; g.beginPath(); g.moveTo(0, 808); for (let x = 0; x <= 1024; x += 32) g.quadraticCurveTo(x + 16, 782 + r() * 8, x + 32, 797 + r() * 6); g.lineTo(1024, 810); for (let x = 1024; x >= 0; x -= 32) g.quadraticCurveTo(x - 16, 816 + r() * 10, x - 32, 808); g.fill();
  g.fillStyle = 'rgba(150,110,220,.45)'; g.fillRect(0, 806, 1024, 5);
  /* guirnalda de bombillos cálidos */
  g.strokeStyle = '#1a0d2e'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(-10, 40); g.quadraticCurveTo(250, 176, 520, 56); g.quadraticCurveTo(780, 176, 1034, 30); g.stroke();
  for (let i = 0; i < 17; i++) { const k = (i % 8.5) / 8.5, s = i < 8.5 ? 0 : 1, q = 1 - k, x = s ? q * q * 520 + 2 * q * k * 780 + k * k * 1034 : q * q * -10 + 2 * q * k * 250 + k * k * 520, y = (s ? q * q * 56 + 2 * q * k * 176 + k * k * 30 : q * q * 40 + 2 * q * k * 176 + k * k * 56) + 12; luz(g, x, y, 46, 'rgba(255,190,100,.85)'); g.fillStyle = '#fff1c8'; g.beginPath(); g.ellipse(x, y, 5.5, 8, 0, 0, TAU); g.fill(); }
}

/* Rostro de perfil mirando a la derecha; (0,0) es el centro de la cabeza. */
const PERFIL = 'M-10,-66 C25,-68 47,-46 47,-21 C47,-12 43,-7 45,0 C48,8 56,13 59,18 C61,22 55,25 50,26 C50,29 54,31 53,35 C52,37 49,37 49,38 C52,40 51,44 48,46 C46,49 49,53 46,58 C42,67 32,68 22,64 C6,58 -8,50 -16,38 L-34,6 C-50,-40 -35,-66 -10,-66 Z';
function rostro(g, piel, sombra, chica) {
  const p = forma(g, PERFIL, piel, 2.4, '#5a2c4e');
  dentro(g, p, () => {
    g.fillStyle = sombra; g.fill(new Path2D('M-60,-70 L60,-70 L60,-30 C44,-22 30,-30 18,-20 C6,-10 4,10 -2,26 C4,46 20,58 40,62 L20,90 L-70,80 Z'));
    g.fillStyle = chica ? 'rgba(255,96,120,.42)' : 'rgba(240,110,120,.15)'; g.beginPath(); g.ellipse(28, 23, 12, 6.5, -.1, 0, TAU); g.fill();
    if (chica) { g.strokeStyle = 'rgba(214,70,104,.55)'; g.lineWidth = 1.3; for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(22 + i * 5, 25); g.lineTo(25 + i * 5, 20); g.stroke(); } }
  });
  /* ojo */
  const ojo = chica ? new Path2D('M21,2 C24,-9 33,-13 41,-9 C42,-2 41,6 38,12 C31,15 24,12 21,2 Z') : new Path2D('M20,0 C25,-6 33,-8 41,-4 C41,1 40,5 37,8 C31,10 24,8 20,0 Z');
  g.fillStyle = '#fbf5ff'; g.fill(ojo);
  dentro(g, ojo, () => {
    const ey = chica ? 0 : 2, ry = chica ? 12 : 8.5; g.fillStyle = lineal(g, 0, ey - ry, 0, ey + ry, chica ? [[0, '#2c1036'], [.5, '#7b3b8e'], [1, '#e3a6e8']] : [[0, '#0e0d2c'], [.5, '#34418e'], [1, '#8fb0f0']]);
    g.beginPath(); g.ellipse(35, ey, 6.4, ry, 0, 0, TAU); g.fill(); g.fillStyle = '#0d0618'; g.beginPath(); g.ellipse(35.6, ey, 2.8, ry * .5, 0, 0, TAU); g.fill();
    g.fillStyle = 'rgba(40,14,60,.35)'; g.fillRect(16, -14, 30, chica ? 7 : 8); g.fillStyle = '#fff'; circulo(g, 33.4, ey - 4, chica ? 2.9 : 2); g.fill(); circulo(g, 37, ey + 5, 1.2); g.fill();
  });
  if (chica) { forma(g, 'M17,3 C20,-10 32,-17 43,-10 C34,-13 25,-8 22,2 L15,-2 Z', '#24102e', 1, '#24102e'); linea(g, 'M20,-5 L13,-9 M22,-9 L17,-14', '#24102e', 1.8); linea(g, 'M25,13 Q31,16 37,13', 'rgba(90,40,80,.7)', 1.5); linea(g, 'M21,-25 Q31,-31 42,-24', '#4a2540', 2.3); }
  else { forma(g, 'M17,1 C23,-9 33,-11 43,-5 C34,-8 25,-6 20,2 Z', '#120b24', 1, '#120b24'); linea(g, 'M26,9 Q32,11 37,8', 'rgba(70,34,70,.65)', 1.4); linea(g, 'M16,-17 Q29,-24 44,-14', '#191230', 3.6); }
  /* sonrisa y nariz */
  linea(g, chica ? 'M49,38 Q42,43 35,36' : 'M49,38 Q41,42 33,37', '#8a3350', 2.1); linea(g, 'M51,25 Q48,26 47,23', 'rgba(140,60,90,.8)', 1.5);
  if (chica) { g.fillStyle = 'rgba(220,80,110,.5)'; g.fill(new Path2D('M49,38 Q54,35 50,31 Q46,34 44,38 Z')); }
}

const PIEL = '#ffe3d6', PIEL_S = 'rgba(196,130,190,.42)';

function pintarEl(g) {
  /* bufanda al viento, detrás */
  let p = forma(g, 'M352,322 C306,330 268,352 226,350 C196,350 176,372 142,372 C166,392 186,390 204,396 C192,404 184,410 168,418 C210,430 262,414 300,388 C330,372 360,362 372,350 Z', lineal(g, 150, 350, 370, 350, [[0, '#6e1026'], [.6, '#a81d36'], [1, '#7a1229']]));
  dentro(g, p, () => { g.fillStyle = 'rgba(48,4,30,.45)'; g.fill(new Path2D('M372,350 C330,372 262,414 168,418 L380,430 Z')); linea(g, 'M340,340 C290,356 250,372 200,376', 'rgba(70,6,30,.7)', 3); });
  contraluz(g, p, 'rgba(255,170,190,.8)', 5, 0, 1);
  /* cuello */
  g.fillStyle = '#dba6b4'; g.fill(new Path2D('M364,240 L432,262 L434,330 L356,330 Z'));
  /* abrigo largo */
  const abrigo = new Path2D('M352,318 C326,330 300,344 288,370 C272,408 274,470 280,540 C284,620 270,720 258,820 C250,900 236,980 230,1030 L556,1030 C552,940 534,840 522,750 C514,690 520,600 518,530 C518,460 512,400 494,370 C480,346 456,332 438,322 Z');
  g.fillStyle = lineal(g, 250, 0, 540, 0, [[0, '#15112e'], [.35, '#2b2553'], [.7, '#39316b'], [1, '#231d49']]); g.fill(abrigo);
  dentro(g, abrigo, () => {
    g.fillStyle = 'rgba(8,5,24,.55)';
    g.fill(new Path2D('M280,360 C300,470 306,600 300,720 C296,840 300,940 320,1030 L200,1030 L240,360 Z'));
    g.fill(new Path2D('M452,700 C470,800 470,920 462,1030 L520,1030 C524,900 500,780 470,690 Z'));
    g.fill(new Path2D('M360,740 C356,850 372,940 392,1030 L360,1030 C338,920 338,820 344,740 Z'));
    linea(g, 'M462,360 C474,460 474,560 468,690 C478,800 488,920 492,1030', '#0d0920', 3.4);
    for (let i = 0; i < 4; i++) for (const s of [0, 28]) { g.fillStyle = '#f0c670'; circulo(g, 450 + s + i * 1.5, 446 + i * 62, 5.6); g.fill(); g.strokeStyle = '#6b4210'; g.lineWidth = 1.5; g.stroke(); }
    g.fillStyle = '#120d28'; g.fill(new Path2D('M270,668 C350,690 440,690 530,668 L530,700 C440,722 350,722 266,700 Z')); g.strokeStyle = '#e2b35c'; g.lineWidth = 3; g.strokeRect(446, 676, 32, 34);
  });
  g.strokeStyle = TINTA; g.lineWidth = 3.4; g.stroke(abrigo);
  /* solapa y cuello alto */
  p = forma(g, 'M438,322 C470,344 486,372 492,410 L462,452 C452,410 430,370 398,340 Z', '#443a80'); contraluz(g, p, 'rgba(210,190,255,.7)', 4, -1, 1);
  p = forma(g, 'M352,318 C348,298 350,282 344,268 C330,284 320,306 322,334 C340,352 372,360 398,356 Z', '#2f2860');
  /* brazo con la mano en el bolsillo */
  p = forma(g, 'M318,362 C290,378 284,430 284,490 C284,560 292,612 306,652 C322,690 372,716 420,716 C434,712 436,694 428,682 C396,672 372,650 364,612 C360,560 372,500 374,440 C374,400 352,356 318,362 Z', lineal(g, 280, 0, 380, 0, [[0, '#1b1639'], [.5, '#3a3270'], [1, '#262050']]));
  dentro(g, p, () => { g.fillStyle = 'rgba(8,5,24,.5)'; g.fill(new Path2D('M280,560 C300,590 330,600 364,590 L364,614 C330,626 300,616 282,594 Z')); g.fill(new Path2D('M300,660 C340,700 390,712 430,706 L430,730 L290,730 Z')); linea(g, 'M304,470 C318,484 340,486 360,478 M298,520 C316,536 340,538 362,528', 'rgba(8,5,24,.7)', 3); });
  linea(g, 'M404,730 C426,728 448,716 454,696', '#0d0920', 4); contraluz(g, p, 'rgba(190,170,255,.55)', 5, 2, 1);
  contraluz(g, abrigo, 'rgba(180,160,250,.5)', 6, 0, 0);
  /* bufanda al cuello */
  p = forma(g, 'M340,300 C360,286 420,292 450,308 C466,320 462,344 446,354 C410,366 366,360 342,344 C326,332 326,312 340,300 Z', lineal(g, 330, 290, 460, 360, [[0, '#7a1229'], [.5, '#c22a44'], [1, '#8b1730']]));
  dentro(g, p, () => { linea(g, 'M336,322 C370,336 420,340 458,326 M346,304 C376,318 420,320 452,312', 'rgba(80,6,32,.75)', 3); }); contraluz(g, p, 'rgba(255,180,196,.7)', 4, 0, 1);

  /* cabeza, inclinada hacia ella */
  g.save(); g.translate(404, 214); g.rotate(.19); g.scale(1.08, 1.08);
  forma(g, 'M-40,40 C-80,30 -92,-10 -84,-44 C-74,-86 -30,-104 10,-98 L20,-20 L-10,40 Z', '#130f2b', 2.4);
  rostro(g, PIEL, PIEL_S, false);
  forma(g, 'M-12,-4 C-24,-10 -30,0 -26,12 C-24,22 -16,28 -10,24 Z', PIEL, 2.2, '#5a2c4e'); linea(g, 'M-14,2 C-22,2 -22,12 -16,16', '#a0607a', 1.8);
  const pelo = forma(g, 'M-34,58 C-38,46 -40,40 -44,32 C-48,42 -56,46 -64,46 C-58,36 -62,24 -68,14 C-76,20 -86,20 -92,16 C-84,6 -92,-8 -90,-24 C-98,-22 -104,-26 -108,-32 C-96,-36 -92,-52 -82,-64 C-88,-68 -90,-74 -90,-80 C-78,-78 -70,-84 -58,-92 C-60,-98 -58,-104 -54,-110 C-44,-102 -30,-108 -14,-108 C-10,-114 -2,-118 6,-118 C4,-110 14,-106 26,-102 C46,-96 62,-80 64,-58 C68,-46 64,-30 58,-12 C56,-22 52,-30 46,-36 C48,-24 46,-10 38,0 C38,-14 34,-26 26,-34 C26,-20 22,-6 12,4 C14,-12 10,-24 4,-32 C2,-18 -2,-8 -4,4 C-6,14 -8,22 -8,30 C-14,22 -14,8 -14,-6 C-26,-10 -34,2 -28,18 C-26,30 -28,44 -34,58 Z', lineal(g, -90, -100, 60, 40, [[0, '#3a3170'], [.4, '#1f1940'], [1, '#141029']]), 2.8, '#0b0718');
  dentro(g, pelo, () => {
    g.strokeStyle = 'rgba(134,116,220,.75)'; for (const [d, w] of [['M-70,-58 C-40,-84 10,-88 50,-60', 9], ['M-66,-46 C-40,-70 0,-74 34,-54', 3]]) { g.lineWidth = w; g.setLineDash([22, 7, 40, 5, 12, 8]); g.stroke(new Path2D(d)); } g.setLineDash([]);
    for (const d of ['M-10,-104 C-30,-80 -52,-40 -52,20', 'M4,-104 C-6,-80 -4,-60 6,-36', 'M10,-104 C24,-84 38,-60 46,-36', 'M-30,-100 C-56,-76 -74,-44 -72,6', 'M-4,-100 C-24,-70 -34,-40 -32,0']) linea(g, d, 'rgba(8,4,22,.65)', 2.2);
  });
  contraluz(g, pelo, 'rgba(216,196,255,.95)', 6, 0, 1);
  g.restore();
}

function pintarElla(g) {
  /* melena larga por detrás, movida por el viento */
  let p = forma(g, 'M640,352 C700,330 752,372 758,440 C766,510 800,560 806,640 C812,700 846,730 890,742 C862,756 838,752 820,744 C830,776 858,800 884,806 C846,820 808,806 792,780 C790,812 800,836 816,850 C776,850 744,816 738,770 C722,700 700,620 690,540 Z', lineal(g, 660, 360, 850, 800, [[0, '#2f1230'], [.45, '#5a2450'], [1, '#8b3f78']]), 3, '#1c0a1e');
  dentro(g, p, () => { for (const d of ['M720,400 C740,520 760,640 830,750', 'M700,420 C716,560 742,680 800,800', 'M742,430 C756,540 786,640 850,738', 'M690,470 C706,600 726,720 770,836']) linea(g, d, 'rgba(24,6,26,.6)', 3); linea(g, 'M738,470 C752,560 776,640 800,700', 'rgba(230,140,206,.55)', 6); linea(g, 'M716,520 C730,610 750,690 776,760', 'rgba(230,140,206,.35)', 5); });
  contraluz(g, p, 'rgba(255,206,244,.85)', 7, -1, 0);
  /* abrigo claro */
  const abrigo = new Path2D('M622,524 C594,534 578,556 574,590 C568,640 572,690 570,724 C556,820 528,930 508,1030 L842,1030 C832,930 796,820 770,724 C772,680 772,620 758,578 C746,548 720,530 694,524 Z');
  g.fillStyle = lineal(g, 520, 0, 830, 0, [[0, '#f4e6ff'], [.45, '#d9c2f6'], [1, '#9a7ccc']]); g.fill(abrigo);
  dentro(g, abrigo, () => {
    g.fillStyle = 'rgba(96,58,160,.38)';
    g.fill(new Path2D('M700,520 C716,640 716,700 712,740 C736,840 762,940 780,1030 L880,1030 L790,540 Z'));
    g.fill(new Path2D('M640,740 C636,840 622,940 612,1030 L652,1030 C662,930 664,830 660,740 Z'));
    g.fill(new Path2D('M592,740 C580,840 556,940 540,1030 L560,1030 C580,930 600,830 604,740 Z'));
    g.fillStyle = '#5b2aa0'; g.fill(new Path2D('M560,706 C630,730 710,730 780,706 L782,734 C710,758 630,758 558,734 Z')); g.fillStyle = 'rgba(255,255,255,.18)'; g.fill(new Path2D('M560,706 C630,730 710,730 780,706 L780,713 C710,737 630,737 560,713 Z'));
    linea(g, 'M622,560 C616,620 616,670 618,720 C606,820 584,930 566,1030', 'rgba(70,36,120,.7)', 3); for (let i = 0; i < 3; i++) { g.fillStyle = '#e9b85f'; circulo(g, 606 - i * .5, 604 + i * 42, 5); g.fill(); }
    g.strokeStyle = 'rgba(233,184,95,.9)'; g.lineWidth = 3; g.beginPath(); g.moveTo(500, 1006); g.quadraticCurveTo(670, 1024, 850, 1006); g.stroke();
  });
  g.strokeStyle = TINTA; g.lineWidth = 3.2; g.stroke(abrigo); contraluz(g, abrigo, 'rgba(255,240,255,.9)', 7, 0, 0);
  /* taza caliente, brazo y mitones */
  forma(g, 'M536,612 L586,612 L582,668 C576,676 546,676 540,668 Z', lineal(g, 536, 0, 588, 0, [[0, '#8f1c34'], [.4, '#d44458'], [1, '#6e1026']]), 2.6); forma(g, 'M536,612 C540,604 582,604 586,612 C582,620 540,620 536,612 Z', '#4a2018', 2); linea(g, 'M541,634 L584,634', 'rgba(255,220,190,.8)', 3);
  p = forma(g, 'M570,642 C584,630 606,632 614,644 C622,660 612,678 594,680 C576,680 562,666 570,642 Z', '#7a45c4');
  p = forma(g, 'M724,556 C752,560 768,600 766,648 C764,694 742,716 706,714 C668,712 632,696 602,682 L612,640 C644,650 672,656 694,654 C696,630 694,600 700,576 C704,562 712,554 724,556 Z', lineal(g, 610, 0, 770, 0, [[0, '#f1e2ff'], [.6, '#c9aeee'], [1, '#8f70c4']]));
  dentro(g, p, () => { g.fillStyle = 'rgba(96,58,160,.36)'; g.fill(new Path2D('M600,684 C660,710 730,712 770,650 L780,740 L600,740 Z')); linea(g, 'M694,654 C708,656 720,650 728,640 M698,612 C712,622 730,622 742,612', 'rgba(70,36,120,.65)', 2.6); }); contraluz(g, p, 'rgba(255,240,255,.8)', 4, -1, 1);
  p = forma(g, 'M612,634 C594,630 574,634 562,646 C552,656 558,674 572,678 C588,684 602,686 608,684 Z', '#8f58dc'); contraluz(g, p, 'rgba(240,214,255,.9)', 4, 0, 1); linea(g, 'M566,658 C576,654 586,656 592,662', 'rgba(50,16,100,.7)', 2.4);
  for (let i = 0; i < 6; i++) { g.strokeStyle = i % 2 ? '#fff' : '#e0ccff'; g.lineWidth = 3; g.beginPath(); g.moveTo(610 + i * 1.6, 636); g.lineTo(604 + i * 1.6, 684); g.stroke(); }
  /* cuello y bufanda */
  g.fillStyle = '#e2abba'; g.fill(new Path2D('M628,470 L688,456 L694,540 L626,540 Z'));
  p = forma(g, 'M690,520 C730,530 772,520 812,536 C840,546 866,540 888,546 C870,560 858,560 846,566 C856,572 864,578 876,588 C832,594 770,580 724,560 C704,554 690,546 684,540 Z', lineal(g, 690, 0, 880, 0, [[0, '#6a35ba'], [1, '#a273ec']])); contraluz(g, p, 'rgba(244,224,255,.8)', 4, 0, 1); linea(g, 'M704,536 C760,556 810,560 852,560', 'rgba(50,16,100,.6)', 2.6);
  p = forma(g, 'M612,508 C636,496 690,494 712,510 C726,522 722,544 706,552 C672,564 634,562 612,548 C598,538 598,518 612,508 Z', lineal(g, 600, 500, 720, 560, [[0, '#b48af4'], [.6, '#7b45cc'], [1, '#56269e']])); dentro(g, p, () => linea(g, 'M604,526 C640,542 690,540 720,524', 'rgba(50,16,100,.65)', 3)); contraluz(g, p, 'rgba(248,232,255,.85)', 4, 0, 1);

  /* cabeza, mirándolo hacia arriba */
  g.save(); g.translate(660, 428); g.scale(-1, 1); g.rotate(-.24); g.scale(.98, .98);
  forma(g, 'M-20,70 C-70,60 -92,10 -84,-40 C-74,-86 -30,-100 10,-96 L20,-20 L-4,50 Z', '#34142f', 2.4, '#1c0a1e');
  rostro(g, PIEL, 'rgba(214,130,190,.34)', true);
  const pelo = forma(g, 'M-40,96 C-60,70 -88,40 -92,0 C-98,-54 -66,-100 -8,-104 C40,-106 66,-72 62,-34 C61,-24 58,-16 55,-10 C54,-24 50,-36 42,-44 C44,-32 42,-20 36,-12 C34,-26 28,-38 18,-46 C20,-32 16,-18 8,-8 C6,-20 2,-30 -4,-36 C-6,-10 -2,20 2,48 C6,76 2,104 -10,128 C-12,110 -18,92 -22,76 C-26,90 -32,96 -40,96 Z', lineal(g, -80, -90, 50, 90, [[0, '#7a3a6c'], [.35, '#4d1f46'], [1, '#3a1636']]), 2.8, '#1c0a1e');
  dentro(g, pelo, () => {
    g.setLineDash([26, 6, 44, 5, 14, 7]); g.strokeStyle = 'rgba(244,160,220,.7)'; g.lineWidth = 9; g.stroke(new Path2D('M-78,-34 C-54,-74 -6,-84 48,-56')); g.lineWidth = 3; g.stroke(new Path2D('M-72,-20 C-50,-58 -10,-68 34,-46')); g.setLineDash([]);
    for (const d of ['M-6,-102 C-26,-70 -30,-20 -18,60', 'M0,-102 C-2,-80 -2,-60 -4,-36', 'M4,-102 C20,-86 34,-66 42,-44', 'M-14,-100 C-50,-70 -66,-20 -48,60', 'M2,-102 C10,-80 16,-64 18,-46']) linea(g, d, 'rgba(26,6,26,.6)', 2.2);
  });
  contraluz(g, pelo, 'rgba(255,214,246,.95)', 6, 0, 1);
  /* broche de mariposa */
  g.save(); g.translate(-26, -40); g.rotate(-.5); brillo(g, 12, '#c48aff');
  for (const s of [-1, 1]) { g.save(); g.scale(s, 1); forma(g, 'M0,0 C6,-18 24,-24 30,-16 C32,-6 18,2 0,2 Z', '#b27cff', 1.6, '#fff0c8'); forma(g, 'M0,2 C14,2 22,10 18,18 C10,22 2,12 0,2 Z', '#7f45e0', 1.6, '#fff0c8'); g.restore(); } g.fillStyle = '#ffe3a0'; g.fillRect(-1.6, -7, 3.2, 17); g.restore();
  g.restore();
}

async function pintarRecuerdo() {
  const [c, g] = lienzo(2048, 2048);
  g.save(); g.beginPath(); g.rect(0, 0, 1024, 1024); g.clip(); pintarCieloRecuerdo(g); g.restore(); await respiro();
  celda(g, 1024, 0, 1024, 1024, pintarTerraza); await respiro();
  celda(g, 0, 1024, 1024, 1030, pintarEl); await respiro();
  celda(g, 1024, 1024, 1024, 1030, pintarElla);
  return c;
}
const AR = { cielo: uv(4, 4, 1016, 1016), terraza: uv(1024, 0, 1024, 1024), el: uv(0, 1024, 1024, 1024), ella: uv(1024, 1024, 1024, 1024) };


/* â•â•â•â•â•â•â•â•â•â•â•â•â•â•â• 6. ARTE Â· LA HABITACIÃ“N DE LOS CUADROS â•â•â•â•â•â•â•â•â•â•â•â•â•â•â• */

/* Pincelada con cuerpo: varias cerdas paralelas con ligera variaciÃ³n. */
const pincel = (g, x, y, a, l, w, h, s, b, r, curva = 0) => {
  for (let i = 0; i < 3; i++) {
    const o = (i - 1) * w * .32, bx = x - sin(a) * o, by = y + cos(a) * o;
    g.strokeStyle = `hsl(${h + (r() - .5) * 8},${s}%,${clamp(b + (r() - .5) * 13, 3, 96)}%)`; g.lineWidth = w * .5;
    g.beginPath(); g.moveTo(bx, by); g.quadraticCurveTo(bx + cos(a) * l * .5 - sin(a) * curva, by + sin(a) * l * .5 + cos(a) * curva, bx + cos(a) * l, by + sin(a) * l); g.stroke();
  }
};
const fondo = (g, w, h, ...c) => { g.fillStyle = lineal(g, 0, 0, 0, h, c.map((x, i) => [i / (c.length - 1 || 1), x])); g.fillRect(0, 0, w, h); };

const OBRAS = [
  /* 0 Â· noche de remolinos */
  (g, w, h, r) => {
    fondo(g, w, h, '#071a4a', '#0f4a86'); const vs = [[.3, .3, 1], [.68, .42, -1], [.84, .16, 1]], luces = [[.12, .14], [.5, .12], [.92, .3], [.3, .3], [.84, .16], [.15, .52]];
    for (let i = 0; i < 2300; i++) { const x = r() * w, y = r() * h * .84; let ax = 1, ay = .15; vs.forEach(v => { const dx = x - v[0] * w, dy = y - v[1] * h, d = Math.hypot(dx, dy) + 8, f = 90 / d * exp(-d / 120) * 3; ax += -dy / d * f * v[2]; ay += dx / d * f * v[2]; }); let l = 0; luces.forEach(p => { l = max(l, exp(-Math.hypot(x - p[0] * w, y - p[1] * h) / 26)); }); const a = atan2(ay, ax); pincel(g, x, y, a, 15 + r() * 10, 5, lerp(212 - r() * 34, 66, l * 1.15 > .5 ? 1 : 0), 72, 24 + r() * 34 + l * 44, r, 2); }
    for (let i = 0; i < 420; i++) { const x = r() * w; pincel(g, x, h * (.80 + sin(x * .02) * .05) + r() * h * .2, -.4 + sin(x * .02), 20, 6, 150 + r() * 30, 60, 11 + r() * 16, r); }
    for (let k = 0; k < 5; k++) for (let i = 0; i < 40; i++) { const q = i / 40; pincel(g, w * (.1 + k * .012) + sin(q * 9 + k) * 5 * (1 - q), h * (1 - q * .62), -PI / 2 + sin(q * 6) * .3, 18, 5, 160, 50, 9 + r() * 10, r); }
  },
  /* 1 Â· mar profundo */
  (g, w, h, r) => { fondo(g, w, h, '#a8e4dc', '#3f9fc0', '#0b3a78'); luz(g, w * .7, h * .2, 90, 'rgba(255,255,230,.8)'); for (let i = 0; i < 15; i++) { const y = h * (.26 + i * .054), q = i / 14; g.fillStyle = `hsl(${188 + q * 30},${68 + q * 10}%,${48 - q * 34}%)`; g.beginPath(); g.moveTo(0, h); for (let x = 0; x <= w; x += 5) g.lineTo(x, y + sin(x * .021 + i * 1.9) * (7 + i) + sin(x * .05 + i) * 4); g.lineTo(w, h); g.fill(); g.strokeStyle = `rgba(230,255,250,${.75 - q * .5})`; g.lineWidth = 2.4 - q; g.beginPath(); for (let x = 0; x <= w; x += 5) g.lineTo(x, y + sin(x * .021 + i * 1.9) * (7 + i) + sin(x * .05 + i) * 4); g.stroke(); for (let k = 0; k < 26; k++) pincel(g, r() * w, y + 10 + r() * 24, .1, 24, 2.4, 184 + r() * 30, 65, 56 - q * 34, r); } },
  /* 2 Â· cordillera con sol rojo */
  (g, w, h, r) => { fondo(g, w, h, '#0d3a5c', '#3f8f9c', '#cfe9d2'); g.fillStyle = '#d8362f'; circulo(g, w * .64, h * .36, w * .1); g.fill(); for (let i = 0; i < 7; i++) { const q = i / 6; g.fillStyle = `hsl(${190 - q * 32},${42 + q * 20}%,${58 - q * 49}%)`; g.beginPath(); g.moveTo(0, h); let y = h * (.42 + q * .42); for (let x = 0; x <= w; x += 9) { y = h * (.42 + q * .44) - abs(sin(x * .012 * (1 + q) + i * 2.1)) * h * .17 * (1 - q * .4) - r() * 5; g.lineTo(x, y); } g.lineTo(w, h); g.fill(); g.fillStyle = `rgba(214,240,226,${.17 * (1 - q)})`; g.fillRect(0, h * (.5 + q * .42), w, h * .07); } },
  /* 3 Â· composiciÃ³n con cÃ­rculos */
  (g, w, h, r) => { fondo(g, w, h, '#0b2c4e', '#0a4a4c'); luz(g, w * .3, h * .3, 180, 'rgba(60,190,200,.4)'); const cs = ['#0fa3a3', '#1c5fd0', '#7be0b0', '#0b1f4c', '#dff3e4', '#2a8f5a']; for (let i = 0; i < 11; i++) { const x = r() * w, y = r() * h, R = 18 + r() * 60; for (let k = 4; k > 0; k--) { g.globalAlpha = .82; g.fillStyle = cs[floor(r() * 6)]; circulo(g, x, y, R * k / 4); g.fill(); } g.globalAlpha = 1; g.strokeStyle = '#06142a'; g.lineWidth = 2; circulo(g, x, y, R); g.stroke(); } g.fillStyle = '#d63a34'; circulo(g, w * .62, h * .34, 23); g.fill(); g.beginPath(); g.moveTo(w * .2, h * .84); g.lineTo(w * .34, h * .62); g.lineTo(w * .4, h * .88); g.fill(); g.strokeStyle = '#eef7ea'; for (let i = 0; i < 12; i++) { g.lineWidth = 1 + r() * 4; g.beginPath(); g.moveTo(r() * w, r() * h); g.lineTo(r() * w, r() * h); g.stroke(); } g.lineWidth = 3; for (let i = 0; i < 4; i++) { g.beginPath(); g.arc(w * .5, h * .55, 60 + i * 13, .3, 2.2); g.stroke(); } },
  /* 4 Â· campos de color */
  (g, w, h, r) => { fondo(g, w, h, '#072a3c', '#06202c'); const b = [[.05, .30, 204, 80, 34], [.37, .20, 172, 70, 36], [.60, .34, 222, 72, 22]]; b.forEach(q => { for (let i = 0; i < 700; i++) { const y = h * (q[0] + r() * q[1]), m = 16 + r() * 12; pincel(g, m + r() * (w - 2 * m - 30), y, (r() - .5) * .16, 34, 9, q[2] + r() * 10, q[3], q[4] + r() * 9, r); } }); g.fillStyle = 'rgba(220,60,50,.85)'; g.fillRect(w * .1, h * .572, w * .8, 7); },
  /* 5 Â· bosque de niebla */
  (g, w, h, r) => { fondo(g, w, h, '#dff5dc', '#6fbf9e', '#0c4a48'); luz(g, w * .5, h * .3, 170, 'rgba(255,255,220,.8)'); for (let c = 0; c < 5; c++) { const q = c / 4; for (let i = 0; i < 9; i++) { const x = r() * w, t = 4 + q * 15 * (.5 + r()); g.fillStyle = `hsl(${165 + r() * 14},${40 + q * 25}%,${46 - q * 39}%)`; g.beginPath(); g.moveTo(x - t * .4, 0); g.lineTo(x + t * .4, 0); g.quadraticCurveTo(x + t * .5, h * .7, x + t, h); g.lineTo(x - t, h); g.quadraticCurveTo(x - t * .5, h * .7, x - t * .4, 0); g.fill(); for (let k = 0; k < 5; k++) { g.strokeStyle = g.fillStyle; g.lineWidth = t * .2; const y = r() * h * .7; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + (r() - .5) * 60, y - 10, x + (r() - .5) * 130, y - 40 * r()); g.stroke(); } } g.fillStyle = `rgba(200,240,220,${.20 * (1 - q)})`; g.fillRect(0, h * .4, w, h * .6); } for (let i = 0; i < 180; i++) { g.fillStyle = `hsla(${120 + r() * 60},60%,${40 + r() * 40}%,.7)`; circulo(g, r() * w, h * (.75 + r() * .25), 1 + r() * 3); g.fill(); } },
  /* 6 Â· discos simultÃ¡neos */
  (g, w, h, r) => { fondo(g, w, h, '#06283e', '#083a3a'); const cs = ['#0b3d91', '#1f78d1', '#45b8c9', '#0f7a63', '#7fd6a6', '#dff4dc', '#092650', '#14a08c']; [[.34, .36, .33], [.72, .68, .27], [.76, .2, .16], [.22, .82, .17]].forEach(d => { for (let k = 6; k > 0; k--) for (let s = 0; s < 4; s++) { g.fillStyle = k === 2 && s === 1 && d[2] > .3 ? '#d83c36' : cs[floor(r() * 8)]; g.beginPath(); g.moveTo(d[0] * w, d[1] * h); g.arc(d[0] * w, d[1] * h, d[2] * w * k / 6, s * PI / 2 + d[2], (s + 1) * PI / 2 + d[2] + .01); g.fill(); } }); },
  /* 7 Â· corrientes esmeralda */
  (g, w, h, r) => { fondo(g, w, h, '#04211f', '#052c3a'); for (let i = 0; i < 520; i++) { let x = r() * w, y = r() * h; g.strokeStyle = `hsla(${145 + r() * 62},75%,${32 + r() * 42}%,.72)`; g.lineWidth = .7 + r() * 2.2; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 40; k++) { const a = sin(x * .011) * 1.8 + cos(y * .013) * 1.8 + sin((x + y) * .006) * 1.4; x += cos(a) * 5; y += sin(a) * 5; g.lineTo(x, y); } g.stroke(); } },
  /* 8 Â· estallido experimental */
  (g, w, h, r) => { fondo(g, w, h, '#eef4ee', '#d9ebe8'); for (let i = 0; i < 60; i++) { const a = r() * TAU, d = r() * w * .3; pincel(g, w / 2 + cos(a) * d, h / 2 + sin(a) * d, r() * TAU, 90 + r() * 70, 17, 172 + r() * 55, 78, 22 + r() * 34, r, 26); } for (let i = 0; i < 700; i++) { const a = r() * TAU, d = pow(r(), .6) * w * .68; g.fillStyle = i % 41 ? `hsl(${165 + r() * 60},80%,${14 + r() * 40}%)` : '#cf3030'; circulo(g, w / 2 + cos(a) * d, h / 2 + sin(a) * d, pow(r(), 4) * 9 + .8); g.fill(); } for (let i = 0; i < 9; i++) { const x = w * (.2 + r() * .6), y = h * (.4 + r() * .2); g.strokeStyle = '#0c3c70'; g.lineWidth = 1.5 + r() * 2; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 2, y + 60 + r() * 130); g.stroke(); } },
  /* 9 Â· cristal azul */
  (g, w, h, r) => { const n = 7, m = Math.round(n * h / w), P = []; for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) P.push([i / n * w + (i % n ? (r() - .5) * 38 : 0), j / m * h + (j % m ? (r() - .5) * 38 : 0)]); const T3 = (a, b, c) => { const cx = (a[0] + b[0] + c[0]) / 3 / w, cy = (a[1] + b[1] + c[1]) / 3 / h, q = Math.hypot(cx - .6, cy - .35); g.fillStyle = `hsl(${168 + cx * 55},${66 + r() * 16}%,${clamp(74 - q * 78 + r() * 13, 9, 88)}%)`; g.beginPath(); g.moveTo(...a); g.lineTo(...b); g.lineTo(...c); g.closePath(); g.fill(); g.strokeStyle = 'rgba(230,255,250,.28)'; g.lineWidth = 1; g.stroke(); }; for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const a = P[j * (n + 1) + i], b = P[j * (n + 1) + i + 1], c = P[(j + 1) * (n + 1) + i], d = P[(j + 1) * (n + 1) + i + 1]; if ((i + j) % 2) { T3(a, b, c); T3(b, d, c); } else { T3(a, b, d); T3(a, d, c); } } },
  /* 10 Â· retÃ­cula con un rojo */
  (g, w, h) => { fondo(g, w, h, '#eaf2ea', '#e2eee8'); const R = [[0, 0, .3, .24, '#0c4aa0'], [.3, 0, .42, .24, '#e6f0e8'], [.72, 0, .28, .4, '#127a5c'], [0, .24, .3, .4, '#dcebe4'], [.3, .24, .42, .4, '#0a7f92'], [.72, .4, .28, .24, '#cf2f2c'], [0, .64, .52, .36, '#0f5e4a'], [.52, .64, .2, .36, '#e6f0e8'], [.72, .64, .28, .36, '#0a2f6c']]; R.forEach(q => { g.fillStyle = q[4]; g.fillRect(q[0] * w, q[1] * h, q[2] * w, q[3] * h); g.strokeStyle = '#0a1220'; g.lineWidth = 9; g.strokeRect(q[0] * w, q[1] * h, q[2] * w, q[3] * h); }); },
  /* 11 Â· lago con aurora */
  (g, w, h, r) => { fondo(g, w, h, '#04102e', '#0a3a5e', '#1a7f80'); for (let i = 0; i < 90; i++) { g.fillStyle = `rgba(255,255,255,${r()})`; circulo(g, r() * w, r() * h * .5, r() * 1.4); g.fill(); } g.globalCompositeOperation = 'lighter'; for (let i = 0; i < 260; i++) { const x = i / 260 * w, y = h * (.30 + sin(i * .035) * .08 + sin(i * .09) * .03), l = h * (.16 + r() * .16); g.fillStyle = lineal(g, 0, y - l, 0, y, [[0, 'rgba(40,120,255,0)'], [.7, 'rgba(50,230,170,.34)'], [1, 'rgba(180,255,210,.5)']]); g.fillRect(x, y - l, 3, l); } g.globalCompositeOperation = 'source-over'; for (let c = 0; c < 2; c++) { g.fillStyle = ['#0a3350', '#051a2c'][c]; g.beginPath(); g.moveTo(0, h * .62); for (let x = 0; x <= w; x += 7) g.lineTo(x, h * (.54 + c * .05) - abs(sin(x * .018 + c * 2)) * h * .13 - r() * 5); g.lineTo(w, h * .62); g.fill(); } g.fillStyle = lineal(g, 0, h * .62, 0, h, [[0, '#1b9a8c'], [1, '#062238']]); g.fillRect(0, h * .62, w, h * .38); for (let i = 0; i < 300; i++) { const y = h * (.63 + pow(r(), 1.4) * .37); pincel(g, r() * w, y, 0, 14 + (y / h - .6) * 90, 2, 160 + r() * 50, 70, 18 + r() * 40, r); } }
];

const OBRITAS = [
  (g, s, r, at) => { fondo(g, s, s, '#dcefe6', '#bfe2dc'); const S = at.width / 2048; for (const q of [-1, 1]) { g.save(); g.translate(s / 2, s * .16); g.scale(q, 1); g.filter = 'hue-rotate(-60deg)'; g.drawImage(at, 1024 * S, 0, 512 * S, 512 * S, 1, 0, s * .44, s * .66); g.filter = 'none'; g.restore(); } g.fillStyle = '#06263a'; g.beginPath(); g.ellipse(s / 2, s * .5, 3.5, s * .17, 0, 0, TAU); g.fill(); },
  (g, s, r) => { fondo(g, s, s, '#0a3b46', '#06262e'); g.fillStyle = '#2f9e6a'; for (let i = 0; i < 7; i++) for (const q of [-1, 1]) hoja(g, s / 2, s * (.86 - i * .1), -PI / 2 + q * (1.25 - i * .13), s * (.42 - i * .034), .22); linea(g, `M${s / 2},${s * .96} L${s / 2},${s * .14}`, '#9fe6b8', 3); },
  (g, s) => { fondo(g, s, s, '#061b3c', '#0a2f58'); for (let i = 0; i < 5; i++) { const x = s * (.14 + i * .18), y = s * (.5 - sin(i / 4 * PI) * .2); g.fillStyle = '#e8f4ff'; circulo(g, x, y, s * .072); g.fill(); g.fillStyle = '#082448'; circulo(g, x + (i - 2) * s * .05, y, i === 2 ? 0 : s * .072); g.fill(); } },
  (g, s) => { fondo(g, s, s, '#0a4a7a', '#0a4a7a'); for (let j = 9; j >= 0; j--) for (let i = -1; i < 7; i++) { const x = (i + (j % 2) / 2) * s / 5.5, y = s - (9 - j) * s / 10 + s * .02; for (let k = 4; k > 0; k--) { g.fillStyle = k % 2 ? '#dff3ee' : ['#0a4a7a', '#11837e'][(i + j) & 1]; g.beginPath(); g.arc(x, y - s * .9 + (9 - j) * s * .2, s * .1 * k / 4 * 1.05, PI, TAU); g.fill(); } } },
  (g, s) => { fondo(g, s, s, '#e4efe4', '#d6e8e0'); ['#0c3f7a', '#1b8f86', '#7fc9a0', '#0a5a52', '#cf4038'].forEach((c, i) => { g.strokeStyle = c; g.lineWidth = s * .064; g.beginPath(); g.arc(s / 2, s * .74, s * (.40 - i * .078), PI, TAU); g.stroke(); }); },
  (g, s, r) => { for (let i = 0; i < 16; i++) { g.fillStyle = `hsl(${165 + r() * 55},${60 + r() * 25}%,${15 + r() * 45}%)`; g.fillRect(i * s / 16, 0, s / 16 + 1, s); } },
  (g, s, r) => { fondo(g, s, s, '#0b2550', '#0b2550'); for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) { g.fillStyle = i === 5 && j === 2 ? '#e0423a' : `hsl(${160 + i * 6},65%,${34 + j * 5}%)`; circulo(g, (i + .5) * s / 8, (j + .5) * s / 8, s * (.022 + .034 * abs(sin(i * .8 + j * .6)))); g.fill(); } },
  (g, s) => { fondo(g, s, s, '#063c40', '#05262e'); g.strokeStyle = '#7ce3cb'; g.lineWidth = 4; g.beginPath(); for (let i = 0; i < 420; i++) { const a = i * .09, d = i / 420 * s * .42; g.lineTo(s / 2 + cos(a) * d, s / 2 + sin(a) * d); } g.stroke(); },
  (g, s, r) => { fondo(g, s, s, '#03122c', '#0c4f5e'); g.globalCompositeOperation = 'lighter'; for (let i = 0; i < 120; i++) { const x = i / 120 * s, y = s * (.6 + sin(i * .08) * .12); g.fillStyle = lineal(g, 0, y - s * .45, 0, y, [[0, 'rgba(40,90,255,0)'], [1, 'rgba(60,240,170,.55)']]); g.fillRect(x, y - s * .45, 3, s * .45); } g.globalCompositeOperation = 'source-over'; g.fillStyle = '#021018'; g.beginPath(); g.moveTo(0, s); for (let x = 0; x <= s; x += 6) g.lineTo(x, s * .84 - abs(sin(x * .05)) * s * .09); g.lineTo(s, s); g.fill(); },
  (g, s, r) => { fondo(g, s, s, '#0a5a66', '#073844'); for (let i = 0; i < 6; i++) { g.strokeStyle = 'rgba(180,240,230,.35)'; g.lineWidth = 2; circulo(g, s * .5, s * .5, s * (.1 + i * .08)); g.stroke(); } for (const q of [1, -1]) { g.save(); g.translate(s / 2, s / 2); g.scale(q, q); g.fillStyle = q > 0 ? '#d8402f' : '#eaf6f0'; g.beginPath(); g.moveTo(-s * .06, -s * .3); g.bezierCurveTo(s * .16, -s * .3, s * .26, -s * .06, s * .1, s * .14); g.bezierCurveTo(s * .14, -s * .04, s * .04, -s * .14, -s * .06, -s * .3); g.fill(); g.restore(); } },
  (g, s, r) => { fondo(g, s, s, '#bfe6df', '#5fb0bd'); for (let i = 0; i < 4; i++) { g.fillStyle = ['#3a8aa8', '#1b5f8a', '#0e4a56', '#062a36'][i]; g.beginPath(); g.moveTo(0, s); g.lineTo(0, s * (.55 + i * .1)); g.lineTo(s * (.25 + i * .12), s * (.28 + i * .13)); g.lineTo(s * (.55 + i * .06), s * (.6 + i * .08)); g.lineTo(s * .82, s * (.38 + i * .13)); g.lineTo(s, s * (.6 + i * .08)); g.lineTo(s, s); g.fill(); } },
  (g, s, r) => { fondo(g, s, s, '#e9f3ea', '#cfe6da'); g.fillStyle = '#0f6a50'; for (const [x, y, a] of [[.3, .95, -1.3], [.55, .98, -1.62], [.78, .95, -1.95]]) for (let i = 0; i < 13; i++) for (const q of [-1, 1]) { const d = s * (.12 + i * .058); hoja(g, s * x + cos(a) * d, s * y + sin(a) * d, a + q * .95, s * .15 * (1 - i / 15), .2); } },
  (g, s) => { fondo(g, s, s, '#dbeee9', '#dbeee9'); g.globalCompositeOperation = 'multiply';[['#1f6fd0', .4, .38], ['#17a58a', .6, .38], ['#0b4a7a', .5, .58]].forEach(q => { g.fillStyle = q[0]; circulo(g, q[1] * s, q[2] * s, s * .22); g.fill(); }); g.globalCompositeOperation = 'source-over'; },
  (g, s, r) => { fondo(g, s, s, '#eef4ee', '#e0ece8'); for (let i = 0; i < 90; i++) { const a = -.6 + i / 90 * 5.5; pincel(g, s / 2 + cos(a) * s * .3, s / 2 + sin(a) * s * .3, a + PI / 2, 22, s * .1 * (1 - i / 130), 214, 70, 22 + r() * 16, r); } },
  (g, s, r) => { fondo(g, s, s, '#04142e', '#0a2c50'); const p = []; for (let i = 0; i < 9; i++) p.push([s * (.12 + r() * .76), s * (.12 + r() * .76)]); g.strokeStyle = 'rgba(150,230,230,.6)'; g.lineWidth = 1.6; g.beginPath(); p.forEach(q => g.lineTo(...q)); g.stroke(); p.forEach(q => { luz(g, ...q, 18, 'rgba(160,240,255,.9)'); g.fillStyle = '#fff'; circulo(g, ...q, 3); g.fill(); }); },
  (g, s, r) => { for (let j = 0; j < 6; j++) for (let i = 0; i < 6; i++) { const x = i * s / 6, y = j * s / 6, d = s / 6; g.fillStyle = `hsl(${168 + r() * 48},65%,${14 + r() * 20}%)`; g.fillRect(x, y, d + 1, d + 1); g.fillStyle = r() < .06 ? '#d8423a' : `hsl(${160 + r() * 50},60%,${46 + r() * 32}%)`; g.beginPath(); g.moveTo(x, y); g.lineTo(x + d, y); g.lineTo((i + j) % 2 ? x : x + d, y + d); g.fill(); } }
];

/* Proporciones de los cuadros grandes dentro de su celda de 512. */
const FORMATOS = [[500, 390], [380, 500], [500, 330], [500, 420], [350, 500], [410, 500], [470, 470], [500, 400], [450, 470], [390, 500], [430, 500], [500, 360]];
const MARCOS = [['#5a3a10', '#e8bf66', '#8a5a1c'], ['#0c0a10', '#3c3846', '#17141c'], ['#2a1812', '#7a4e34', '#3c2318'], ['#8b8578', '#f2ecdc', '#b6ae9e'], ['#062a2e', '#2c8a86', '#0c4348']];

function enmarcar(g, w, h, m, marco, r, pintar) {
  const c = MARCOS[marco];
  g.fillStyle = lineal(g, 0, 0, w, h, [[0, c[1]], [.5, c[2]], [1, c[0]]]); g.fillRect(0, 0, w, h);
  g.fillStyle = 'rgba(255,255,255,.22)'; g.beginPath(); g.moveTo(0, 0); g.lineTo(w, 0); g.lineTo(w - m, m); g.lineTo(m, m); g.fill();
  g.fillStyle = 'rgba(0,0,0,.34)'; g.beginPath(); g.moveTo(w, h); g.lineTo(0, h); g.lineTo(m, h - m); g.lineTo(w - m, h - m); g.fill();
  g.strokeStyle = c[1]; g.lineWidth = 2; g.strokeRect(m * .35, m * .35, w - m * .7, h - m * .7); g.strokeStyle = 'rgba(0,0,0,.6)'; g.lineWidth = 3; g.strokeRect(m - 1, m - 1, w - 2 * m + 2, h - 2 * m + 2);
  if (marco === 0) { g.fillStyle = '#fbe3a4'; for (let x = m / 2; x < w; x += 11) { circulo(g, x, m * .68, 2.2); g.fill(); circulo(g, x, h - m * .68, 2.2); g.fill(); } for (let y = m / 2; y < h; y += 11) { circulo(g, m * .68, y, 2.2); g.fill(); circulo(g, w - m * .68, y, 2.2); g.fill(); } }
  const iw = w - 2 * m, ih = h - 2 * m;
  g.save(); g.translate(m, m); g.beginPath(); g.rect(0, 0, iw, ih); g.clip(); g.save(); pintar(g, iw, ih); g.restore();
  g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; sinBrillo(g);
  /* trama del lienzo, sombra interior y barniz */
  g.fillStyle = 'rgba(255,255,255,.045)'; for (let y = 0; y < ih; y += 3) g.fillRect(0, y, iw, 1); g.fillStyle = 'rgba(0,0,0,.06)'; for (let x = 0; x < iw; x += 3) g.fillRect(x, 0, 1, ih);
  g.fillStyle = lineal(g, 0, 0, 0, 16, [[0, 'rgba(0,0,0,.6)'], [1, 'rgba(0,0,0,0)']]); g.fillRect(0, 0, iw, 16); g.fillStyle = lineal(g, 0, 0, 12, 0, [[0, 'rgba(0,0,0,.5)'], [1, 'rgba(0,0,0,0)']]); g.fillRect(0, 0, 12, ih);
  g.fillStyle = lineal(g, 0, 0, iw, ih, [[0, 'rgba(255,240,214,.16)'], [.35, 'rgba(255,240,214,.02)'], [1, 'rgba(0,0,20,.22)']]); g.fillRect(0, 0, iw, ih);
  g.restore();
}
async function pintarCuadros(atlas) {
  const [c, g] = lienzo(2048, 2048), r = azar(88);
  for (let i = 0; i < 12; i++) {
    const [w, h] = FORMATOS[i]; g.save(); g.translate((i % 4) * 512 + (512 - w) / 2, floor(i / 4) * 512 + (512 - h) / 2);
    enmarcar(g, w, h, 24, [0, 1, 2, 0, 3, 1, 4, 2, 1, 0, 1, 0][i], r, (g, w, h) => OBRAS[i](g, w, h, r)); g.restore(); await respiro();
  }
  for (let i = 0; i < 16; i++) { g.save(); g.translate((i % 8) * 256 + 8, 1536 + floor(i / 8) * 256 + 8); enmarcar(g, 240, 240, 17, (i * 3 + 1) % 5, r, (g, w) => OBRITAS[i](g, w, r, atlas)); g.restore(); }
  return c;
}
const uvCuadro = i => i < 12 ? uv((i % 4) * 512 + (512 - FORMATOS[i][0]) / 2, floor(i / 4) * 512 + (512 - FORMATOS[i][1]) / 2, ...FORMATOS[i]) : uv(((i - 12) % 8) * 256 + 8, 1536 + floor((i - 12) / 8) * 256 + 8, 240, 240);

/* Pared de estuco verde azulado: 18 Ã— 8 unidades. */
function pintarParedGaleria() {
  const W = 1800, H = 800, [c, g] = lienzo(W, H), r = azar(14);
  fondo(g, W, H, '#0c2a33', '#124650', '#0e3a42');
  for (let i = 0; i < 2600; i++) { g.strokeStyle = r() < .5 ? `rgba(110,200,200,${r() * .055})` : `rgba(0,10,20,${r() * .10})`; g.lineWidth = 4 + r() * 18; const x = r() * W, y = r() * H, a = r() * TAU; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + cos(a) * 30, y + sin(a) * 30, x + cos(a + .8) * 70, y + sin(a + .8) * 70); g.stroke(); }
  g.fillStyle = lineal(g, 0, 690, 0, 800, [[0, '#3a2318'], [.12, '#6b432c'], [.2, '#2c1812'], [1, '#120909']]); g.fillRect(0, 690, W, 110);
  g.fillStyle = 'rgba(0,0,0,.35)'; for (let x = 0; x < W; x += 120) g.fillRect(x, 706, 3, 94);
  g.fillStyle = lineal(g, 0, 0, 0, 40, [[0, '#0d0707'], [1, '#3a2318']]); g.fillRect(0, 0, W, 34);
  for (const x of [230, 640, 1060, 1500]) { g.save(); g.globalCompositeOperation = 'screen'; g.fillStyle = radial(g, x, 120, 460, [[0, 'rgba(255,186,104,.42)'], [.4, 'rgba(255,160,90,.15)'], [1, 'rgba(255,150,80,0)']]); g.fillRect(x - 460, 0, 920, 640); g.restore(); }
  g.fillStyle = radial(g, W / 2, H * .5, W * .56, [[0, 'rgba(2,8,14,0)'], [.7, 'rgba(2,8,14,.3)'], [1, 'rgba(2,6,12,.88)']]); g.fillRect(0, 0, W, H);
  return c;
}

/* Muebles y objetos: atlas 2048 Ã— 1024. */
const AO = { sillon: uv(0, 0, 640, 700, 2048, 1024), lampara: uv(640, 0, 256, 900, 2048, 1024), caballete: uv(896, 0, 512, 900, 2048, 1024), planta: uv(1408, 0, 640, 640, 2048, 1024), mesa: uv(1408, 640, 512, 384, 2048, 1024) };
function pintarObjetos(cuadros) {
  const [c, g] = lienzo(2048, 1024), r = azar(66);
  /* sillÃ³n de terciopelo esmeralda */
  celda(g, 0, 0, 640, 700, g => {
    for (const x of [110, 500]) { g.fillStyle = '#2a1610'; g.beginPath(); g.moveTo(x, 590); g.lineTo(x + 40, 590); g.lineTo(x + 26, 690); g.lineTo(x + 12, 690); g.fill(); }
    const tela = (x0, x1) => lineal(g, x0, 0, x1, 0, [[0, '#04251f'], [.3, '#12614f'], [.5, '#1d8a6e'], [.75, '#0d4a3d'], [1, '#031c18']]);
    let p = new Path2D('M120,420 C100,300 110,130 170,80 C230,34 410,34 470,80 C530,130 540,300 520,420 Z'); g.fillStyle = tela(110, 530); g.fill(p);
    dentro(g, p, () => { for (let j = 0; j < 4; j++) for (let i = 0; i < 6; i++) { const x = 160 + i * 64 + (j % 2) * 32, y = 120 + j * 66; g.strokeStyle = 'rgba(2,20,16,.6)'; g.lineWidth = 3; g.beginPath(); g.moveTo(x - 32, y - 33); g.quadraticCurveTo(x - 10, y - 14, x, y); g.quadraticCurveTo(x + 10, y - 14, x + 32, y - 33); g.stroke(); luz(g, x, y - 34, 26, 'rgba(90,220,180,.20)'); g.fillStyle = '#e0b45c'; circulo(g, x, y, 4.5); g.fill(); } });
    g.fillStyle = tela(140, 500); g.beginPath(); g.moveTo(130, 420); g.quadraticCurveTo(320, 380, 510, 420); g.lineTo(516, 520); g.quadraticCurveTo(320, 540, 124, 520); g.fill(); g.fillStyle = 'rgba(2,20,16,.5)'; g.fillRect(100, 516, 440, 84);
    for (const s of [-1, 1]) { g.save(); g.translate(320, 0); g.scale(s, 1); g.fillStyle = lineal(g, 170, 0, 270, 0, [[0, '#0d4a3d'], [.45, '#23947a'], [1, '#04251f']]); g.beginPath(); g.moveTo(180, 350); g.bezierCurveTo(180, 300, 262, 300, 266, 356); g.lineTo(256, 600); g.lineTo(190, 600); g.fill(); g.restore(); }
    /* manta y cojÃ­n */
    p = new Path2D('M420,70 C470,90 520,150 528,260 L548,420 C520,430 500,416 478,430 C466,300 450,180 400,90 Z'); g.fillStyle = lineal(g, 400, 0, 550, 0, [[0, '#b9aee0'], [.5, '#efe8ff'], [1, '#8f80c4']]); g.fill(p); dentro(g, p, () => { g.strokeStyle = 'rgba(90,60,150,.5)'; g.lineWidth = 5; for (let y = 90; y < 430; y += 34) { g.beginPath(); g.moveTo(390, y); g.lineTo(560, y + 22); g.stroke(); } });
    g.save(); g.translate(240, 400); g.rotate(-.2); g.fillStyle = lineal(g, -70, -70, 70, 70, [[0, '#3b6fd6'], [1, '#0c2560']]); g.beginPath(); g.moveTo(-74, -70); g.quadraticCurveTo(0, -56, 74, -70); g.quadraticCurveTo(60, 0, 74, 70); g.quadraticCurveTo(0, 56, -74, 70); g.quadraticCurveTo(-60, 0, -74, -70); g.fill(); g.lineWidth = 2.5; flor(g, 0, 0, 40, 8, 0, 'rgba(140,190,255,.3)', '#bcd4ff', '#ffe0a0'); g.restore();
  });
  /* lÃ¡mpara de pie */
  celda(g, 640, 0, 256, 900, g => { g.fillStyle = ORO(g, 120, 0, 136, 0); g.fillRect(123, 200, 10, 660); g.beginPath(); g.ellipse(128, 866, 62, 15, 0, 0, TAU); g.fill(); luz(g, 128, 150, 128, 'rgba(255,190,100,.55)'); const p = new Path2D('M78,60 L178,60 L226,230 Q128,254 30,230 Z'); g.fillStyle = lineal(g, 0, 50, 0, 240, [[0, '#ffcf86'], [.6, '#fff0c4'], [1, '#ffb45a']]); g.fill(p); g.strokeStyle = 'rgba(150,80,30,.5)'; g.lineWidth = 2; for (let i = 0; i < 11; i++) { g.beginPath(); g.moveTo(82 + i * 9.4, 60); g.lineTo(36 + i * 18.6, 234); g.stroke(); } });
  /* caballete con lienzo */
  celda(g, 896, 0, 512, 900, g => { const palo = (a, b, x, y, w) => { g.strokeStyle = lineal(g, a - 8, 0, a + 14, 0, [[0, '#3a2114'], [.5, '#a06a40'], [1, '#2c170d']]); g.lineWidth = w; g.beginPath(); g.moveTo(a, b); g.lineTo(x, y); g.stroke(); }; palo(256, 30, 256, 860, 12); palo(236, 40, 90, 880, 15); palo(276, 40, 422, 880, 15); const S = cuadros.width / 2048; g.fillStyle = '#efe9dc'; g.fillRect(96, 170, 320, 410); g.drawImage(cuadros, (3 * 512 + 40) * S, (1 * 512 + 90) * S, 330 * S, 340 * S, 106, 180, 300, 390); g.fillStyle = 'rgba(240,235,222,.92)'; g.fill(new Path2D('M300,180 L406,180 L406,570 L330,570 C350,480 290,420 330,340 C350,290 290,240 300,180 Z')); palo(70, 592, 442, 592, 22); g.fillStyle = '#8a5a36'; g.fillRect(238, 142, 36, 34); for (let i = 0; i < 5; i++) { g.fillStyle = ['#1f6fd0', '#17a58a', '#d8423a', '#0b4a7a', '#7fd6a6'][i]; g.fillRect(120 + i * 56, 560, 22, 26); } });
  /* planta de grandes hojas */
  celda(g, 1408, 0, 640, 640, g => { for (let i = 0; i < 17; i++) { const a = -PI / 2 + (i / 16 - .5) * 2.7, l = 150 + r() * 85, x = 320 + cos(a) * l, y = 560 + sin(a) * l * 1.35; g.strokeStyle = '#0c4a34'; g.lineWidth = 6; g.beginPath(); g.moveTo(320, 600); g.quadraticCurveTo(320 + cos(a) * l * .3, 560 + sin(a) * l, x, y); g.stroke(); g.save(); g.translate(x, y); g.rotate(a + (r() - .5) * .8); g.fillStyle = lineal(g, 0, -50, 0, 50, [[0, '#2aa070'], [.5, '#0f6a4a'], [1, '#06382a']]); const R = 62 + r() * 24; g.beginPath(); g.moveTo(-R * .5, 0); g.bezierCurveTo(-R * .5, -R * .9, R * .5, -R * .8, R * 1.1, 0); g.bezierCurveTo(R * .5, R * .8, -R * .5, R * .9, -R * .5, 0); g.fill(); g.globalCompositeOperation = 'destination-out'; for (let k = 0; k < 4; k++) for (const s of [-1, 1]) { g.save(); g.translate(-R * .1 + k * R * .24, s * R * .66); g.rotate(-s * .9); g.beginPath(); g.ellipse(0, 0, R * .28, R * .055, 0, 0, TAU); g.fill(); g.restore(); } g.globalCompositeOperation = 'source-over'; g.strokeStyle = 'rgba(160,240,190,.55)'; g.lineWidth = 3; g.beginPath(); g.moveTo(-R * .5, 0); g.lineTo(R, 0); g.stroke(); g.restore(); } });
  /* mesita con libros, velas y pinceles */
  celda(g, 1408, 640, 512, 384, g => { g.fillStyle = lineal(g, 0, 200, 0, 232, [[0, '#a06a44'], [1, '#3a2014']]); g.fillRect(30, 204, 452, 24); for (const x of [60, 430]) { g.fillStyle = '#3a2014'; g.fillRect(x, 228, 20, 156); }['#0f5e6a', '#1b3f8a', '#8a2030', '#0c4a3a'].forEach((t, i) => { g.fillStyle = t; g.fillRect(70 + i * 7, 184 - i * 21, 150 - i * 12, 20); g.fillStyle = '#efe6d2'; g.fillRect(74 + i * 7, 188 - i * 21, 140 - i * 12, 3); g.fillStyle = 'rgba(240,200,120,.9)'; g.fillRect(90 + i * 7, 192 - i * 21, 40, 3); }); g.fillStyle = lineal(g, 260, 0, 330, 0, [[0, '#0c4a52'], [.4, '#3fb0ac'], [1, '#062a30']]); g.beginPath(); g.moveTo(262, 130); g.lineTo(326, 130); g.lineTo(318, 204); g.lineTo(270, 204); g.fill(); for (let i = 0; i < 8; i++) { const a = -PI / 2 + (i - 3.5) * .13; g.strokeStyle = ['#a06a40', '#d9b070'][i % 2]; g.lineWidth = 4; g.beginPath(); g.moveTo(294, 134); g.lineTo(294 + cos(a) * 88, 134 + sin(a) * 88); g.stroke(); g.fillStyle = ['#1f6fd0', '#17a58a', '#d8423a', '#efe6d2'][i % 4]; g.save(); g.translate(294 + cos(a) * 94, 134 + sin(a) * 94); g.rotate(a); g.beginPath(); g.ellipse(0, 0, 13, 5, 0, 0, TAU); g.fill(); g.restore(); } for (const [x, h] of [[380, 78], [424, 50]]) { g.fillStyle = lineal(g, x - 15, 0, x + 15, 0, [[0, '#c0a08a'], [.5, '#fff3da'], [1, '#8a6a60']]); g.fillRect(x - 15, 204 - h, 30, h); luz(g, x, 188 - h, 70, 'rgba(255,184,90,.9)'); g.fillStyle = '#fffbe2'; g.beginPath(); g.ellipse(x, 190 - h, 5, 13, 0, 0, TAU); g.fill(); } });
  return c;
}


/* ═══════════════ 7. MOTOR GRÁFICO ═══════════════
   Todo lo visible es una lista de "láminas" 3D (centro + dos ejes) que se
   dibuja con una sola llamada por textura. El tipo decide el sombreado. */

const TIPO = { IMAGEN: 0, ESFERA: 1, PORTAL: 2, LUZ: 3, ESTRELLA: 4, ANILLO: 5, SOMBRA: 6, RAYOS: 7 };
const PASO = 21;                       // números por lámina

class Camara {
  constructor() { this.p = [0, 0, 5]; this.R = [1, 0, 0]; this.U = [0, 1, 0]; this.F = [0, 0, -1]; this.foco = 5; this.ap = 0; this.tan = .384; this.asp = 1; }
  mira(p, o, giro = 0) {
    this.p = p; this.F = V.uni(V.resta(o, p)); let R = V.uni(V.cruz(this.F, [0, 1, 0])), U = V.cruz(R, this.F);
    if (giro) { const c = cos(giro), s = sin(giro), R2 = [0, 1, 2].map(i => R[i] * c + U[i] * s); U = [0, 1, 2].map(i => U[i] * c - R[i] * s); R = R2; }
    this.R = R; this.U = U; return this;
  }
  /* proyecta un punto a coordenadas de pantalla 0..1 */
  proyecta(q) { const d = V.resta(q, this.p), z = V.punto(d, this.F); return [.5 + .5 * V.punto(d, this.R) / (z * this.tan * this.asp), .5 - .5 * V.punto(d, this.U) / (z * this.tan), z]; }
}

class Lote {
  constructor(n) { this.d = new Float32Array(n * PASO); this.n = 0; this.max = n; this.cam = null; }
  limpia(cam) { this.n = 0; this.cam = cam; return this; }
  lamina(cx, cy, cz, ux, uy, uz, vx, vy, vz, q, r, g, b, a, tipo = 0, p1 = 0, p2 = 0, p3 = 0) {
    if (this.n >= this.max || a <= .002 && tipo !== TIPO.PORTAL) return;
    const d = this.d; let i = this.n++ * PASO;
    d[i++] = cx; d[i++] = cy; d[i++] = cz; d[i++] = ux; d[i++] = uy; d[i++] = uz; d[i++] = vx; d[i++] = vy; d[i++] = vz;
    d[i++] = q[0]; d[i++] = q[1]; d[i++] = q[2]; d[i++] = q[3]; d[i++] = r; d[i++] = g; d[i++] = b; d[i++] = a; d[i++] = tipo; d[i++] = p1; d[i++] = p2; d[i] = p3;
  }
  /* lámina que siempre mira a la cámara */
  cartel(x, y, z, w, h, giro, q, r, g, b, a, tipo, p1, p2, p3) {
    const R = this.cam.R, U = this.cam.U, c = cos(giro), s = sin(giro);
    this.lamina(x, y, z, (R[0] * c + U[0] * s) * w, (R[1] * c + U[1] * s) * w, (R[2] * c + U[2] * s) * w, (U[0] * c - R[0] * s) * h, (U[1] * c - R[1] * s) * h, (U[2] * c - R[2] * s) * h, q, r, g, b, a, tipo, p1, p2, p3);
  }
  luz(x, y, z, radio, r, g, b, a, nucleo = 0) { this.cartel(x, y, z, radio, radio, 0, A.nada, r, g, b, a, TIPO.LUZ, 0, nucleo, 0); }
  esfera(x, y, z, radio, r, g, b, patron, giro, tipo = TIPO.ESFERA, q = A.patron, a = 1) {
    const p = this.cam.p, d = Math.hypot(x - p[0], y - p[1], z - p[2]), k = d > radio * 1.01 ? d / sqrt(d * d - radio * radio) : 7;
    this.cartel(x, y, z, radio * k, radio * k, 0, q, r, g, b, a, tipo, 0, patron, giro);
  }
  plano(x, y, z, w, h, q, r = 1, g = r, b = r, a = 1) { this.lamina(x, y, z, w / 2, 0, 0, 0, h / 2, 0, q, r, g, b, a); }
}
const TODO = [0, 0, 1, 1];

/* ── Sombreadores ── */
const VS = `#version 300 es
precision highp float;
layout(location=0) in vec2 a_q; layout(location=1) in vec3 i_c; layout(location=2) in vec3 i_u; layout(location=3) in vec3 i_v;
layout(location=4) in vec4 i_uv; layout(location=5) in vec4 i_col; layout(location=6) in vec4 i_p;
uniform vec3 u_cam,u_R,u_U,u_F; uniform vec2 u_f,u_tam; uniform float u_foco,u_ap,u_n; uniform highp int u_pase;
out vec2 v_uv,v_q; out vec3 v_w; flat out vec4 v_col,v_p,v_r; flat out float v_lod,v_boke;
void main(){
  vec3 u=i_u,v=i_v; float k=i_p.x, lu=length(u), zc=dot(i_c-u_cam,u_F);
  float coc=min(u_ap*abs(zc-u_foco)/max(u_foco,.1),.9);
  v_lod=0.; v_boke=0.; v_col=i_col; v_p=i_p; v_r=i_uv; float esc=1.;
  if(k<.5) v_lod=log2(max(coc*i_uv.z*u_tam.x/(2.*lu)*1.15,1.)); if(i_p.z>0.) v_lod=min(v_lod,2.7);
  else if(k>2.5&&k<3.5){ esc=(lu+coc)/lu; v_boke=smoothstep(.12,.7,coc/(lu+coc)); v_col.a*=pow(esc,-1.55); }
  else if(k<2.5){ v_boke=min(coc/lu,.6); esc=1.+v_boke*.6; }
  u*=esc; v*=esc;
  vec3 p=i_c+u*a_q.x+v*a_q.y;
  if(i_p.y!=0.){ float b=a_q.x*.5+.5; p+=normalize(cross(u,v))*lu*i_p.y*b*b; }
  v_q=a_q*esc; if(k>2.5) v_q=a_q;
  v_uv=i_uv.xy+vec2(a_q.x*.5+.5,.5-a_q.y*.5)*i_uv.zw; v_w=p;
  vec3 r=p-u_cam; float z=dot(r,u_F);
  gl_Position=vec4(dot(r,u_R)*u_f.x,dot(r,u_U)*u_f.y,z-.08,z);
  if(u_pase>0){ float o=(float(gl_InstanceID)+.5)/u_n; if(u_pase==1) o=1.-o; gl_Position.z=(1.-2.*o)*z; if(zc<.12||(u_pase==1&&k>2.5&&k<3.5)||(u_pase==1&&k>4.5)) gl_Position=vec4(2.,2.,2.,1.); }
}`;
const FS = `#version 300 es
precision highp float;
in vec2 v_uv,v_q; in vec3 v_w; flat in vec4 v_col,v_p,v_r; flat in float v_lod,v_boke;
uniform sampler2D u_tex,u_env,u_portal; uniform vec3 u_cam,u_R,u_U,u_F,u_luz; uniform vec2 u_tam,u_res; uniform float u_t,u_asp,u_dim; uniform highp int u_pase;
out vec4 o;
const float PI=3.14159265;
vec3 entorno(vec3 d,float l){ return textureLod(u_env,vec2(atan(d.x,d.z)/(2.*PI)+.5,acos(clamp(d.y,-1.,1.))/PI),l).rgb; }
vec4 imagen(float l){
  if(v_lod>1.){ vec2 e=exp2(v_lod)*.55/u_tam; return .25*(textureLod(u_tex,v_uv+e,l)+textureLod(u_tex,v_uv-e,l)+textureLod(u_tex,v_uv+vec2(e.x,-e.y),l)+textureLod(u_tex,v_uv+vec2(-e.x,e.y),l)); }
  return textureLod(u_tex,v_uv,l);
}
void main(){
  float k=v_p.x; vec2 tx=v_uv*u_tam, dx=dFdx(tx), dy=dFdy(tx);
  float la=.5*log2(max(dot(dx,dx),dot(dy,dy))+1e-6)-.3, r=length(v_q), fr=fwidth(r);
  if(k<.5){
    vec4 t=imagen(max(la,v_lod));
    if(v_p.z>0.){ float i=.5+.5*sin(v_uv.x*95.+v_uv.y*60.+v_p.w); t.rgb+=t.rgb*v_p.z*(vec3(.40,.22,.85)*i+max(t.r+t.g+t.b-2.2,0.)*.8); }
    if(v_lod>.8&&v_r.z<.4){ vec2 l=(v_uv-v_r.xy)/v_r.zw, b=min(l,1.-l); float f=min(.03*exp2(v_lod*.75),.24); t*=smoothstep(0.,f,b.x)*smoothstep(0.,f,b.y); }
    o=vec4(t.rgb*v_col.rgb*u_dim,t.a)*v_col.a;
    if(u_pase==1){ if(o.a<mix(.97,.62,clamp((v_lod-1.)*.6,0.,1.))) discard; o/=o.a; } return;
  }
  if(k<2.5){
    if(r>1.+v_boke) discard;
    float borde=max(fr*1.4,v_boke), al=1.-smoothstep(1.-borde,1.+v_boke*.5,r); vec2 d=v_q*min(1.,.999/max(r,1e-4)); if(r<.999) d=v_q;
    vec3 n=vec3(d,sqrt(max(0.,1.-dot(d,d)))), N=u_R*n.x+u_U*n.y-u_F*n.z, W=normalize(v_w-u_cam), Rf=reflect(W,N);
    float fres=pow(1.-n.z,3.), lo=v_boke*4.;
    vec3 L1=normalize(vec3(.45,.75,.6)), L2=normalize(vec3(-.8,.35,.25));
    float dif=max(dot(N,L1),0.), dif2=max(dot(N,L2),0.), sp=pow(max(dot(Rf,L1),0.),70.), sp2=pow(max(dot(Rf,L2),0.),40.);
    vec3 env=entorno(Rf,1.+lo), c;
    if(k<1.5){
      vec3 b=v_col.rgb;
      c=b*(.10+.62*dif*vec3(1.,.86,.72)+.28*dif2*vec3(.6,.6,1.)); c+=env*mix(b*1.5+.05,vec3(1.),fres*.8)*(.55+.6*fres);
      if(v_p.z>.5){
        float lon=atan(N.x,N.z)/(2.*PI)+v_p.w, lat=asin(clamp(N.y,-1.,1.))/PI*1.5+.5;
        float l2=log2(max(fr*u_tam.x*v_r.z*.55,1.))+lo; float m=0.;
        if(lat>.02&&lat<.98) m=textureLod(u_tex,v_r.xy+vec2(fract(lon*2.),1.-lat)*v_r.zw,l2).a;
        vec3 oro=v_p.z<1.5?vec3(1.,.74,.32):vec3(.86,.78,1.);
        c=mix(c,oro*(.16+.75*dif+.35*dif2+env*1.5),m*.92);
      }
      c+=sp*vec3(1.5,1.3,1.)+sp2*vec3(.35,.35,.7)+fres*vec3(.24,.14,.44);
      c*=.55+.45*smoothstep(-1.,.3,N.y);
    } else {
      /* esfera espejo: el recuerdo vive en su interior con óptica de lente */
      float e=v_p.w, m=v_p.z, rr=min(r,1.);
      vec2 dl=d*(asin(rr)/(PI*.5))/max(rr,1e-3), asp=u_asp<1.?vec2(1.,u_asp):vec2(1./u_asp,1.);
      vec2 uvp=mix(.5+.5*dl*asp*.985,gl_FragCoord.xy/u_res,e);
      vec2 ca=d*rr*rr*.006*(1.-e);
      vec3 por=vec3(textureLod(u_portal,uvp+ca,0.).r,textureLod(u_portal,uvp,0.).g,textureLod(u_portal,uvp-ca,0.).b);
      vec3 b=v_col.rgb, esp=b*(.10+.55*dif+.25*dif2)+env*mix(b*1.6+.06,vec3(1.),fres)*(.7+.5*fres);
      vec2 g=d-vec2(-.36,.5); float gl=exp(-dot(g*vec2(1.5,2.6),g*vec2(1.5,2.6))*9.);
      vec3 mag=por*(1.-.72*fres)+env*(.025+.75*fres)+fres*vec3(.55,.34,.95)*.8+gl*vec3(.20,.18,.27);
      float ap=smoothstep(0.,1.,m*1.7-.7*rr);
      c=mix(esp+(sp*vec3(1.6,1.4,1.1)+sp2*vec3(.4,.4,.8)),mag+sp*.35,ap); c+=(1.-ap)*ap*4.*vec3(.45,.25,.8)*.35;
      c=mix(c,por,e); al=mix(al,1.,step(.999,e));
    }
    o=vec4(c*u_dim,1.)*al*v_col.a; if(u_pase==1&&o.a<.99) discard; return;
  }
  if(k<3.5){
    float q=r*r, g=exp(-q*5.2)*(1.-smoothstep(.75,1.,r)), ds=smoothstep(1.,.86,r)*(.62+.38*q), I=mix(g,ds*.62,v_boke);
    o=vec4((v_col.rgb*I+v_p.z*exp(-q*90.)*(1.-v_boke)*vec3(1.,.95,.86))*v_col.a,0.); return;
  }
  if(k<4.5){
    /* estrella tallada con facetas */
    vec3 col=vec3(0.); float al=0.;
    for(int i=0;i<2;i++){
      float R=i==0?.62:1., ir=i==0?.40:.42, gi=i==0?PI/5.:0., s=2.*PI/5.; vec2 p=v_q/R;
      float a=atan(p.x,p.y)+gi, sec=floor(a/s+.5); a-=sec*s; float lado=sign(a); a=abs(a); float l=length(p); vec2 q=l*vec2(sin(a),cos(a));
      vec2 A=vec2(0.,1.), B=ir*vec2(sin(s*.5),cos(s*.5)), e=B-A; float ds=((q.y-A.y)*e.x-(q.x-A.x)*e.y)/length(e);
      float m=smoothstep(fr*1.3/R,0.,ds); float h=clamp(-ds/.3,0.,1.);
      float an=sec*s-gi+lado*.62; vec3 n=normalize(vec3(sin(an)*.8,cos(an)*.8,.75));
      vec3 L=normalize(vec3(sin(u_t*.5)*.6-.2,.55,.7)); float df=max(dot(n,L),0.), sp=pow(max(dot(reflect(vec3(0.,0.,-1.),n),L),0.),14.);
      vec3 c=mix(vec3(.62,.30,.05),vec3(1.05,.72,.26),df)*(.7+.5*h)+sp*vec3(1.1,.95,.6)+pow(1.-l,3.)*vec3(.9,.7,.35);
      c+=smoothstep(.03,0.,abs(ds+.035))*vec3(.9,.7,.35)*.7+smoothstep(.02,0.,abs(q.x))*.35*vec3(1.,.85,.5);
      if(i==0) c*=.72; col=mix(col,c,m); al=max(al,m);
    }
    o=vec4(col*v_col.rgb,1.)*al*v_col.a; if(u_pase==1) discard; return;
  }
  if(k<5.5){ float g=exp(-pow((r-.86)/v_p.z,2.))*(1.-smoothstep(.94,1.,r)); o=vec4(v_col.rgb*g*v_col.a,0.); return; }
  if(k<6.5){ vec2 q=abs(v_q); float s=(1.-smoothstep(v_p.z,1.,q.x))*(1.-smoothstep(v_p.w,1.,q.y)); o=vec4(0.,0.,0.,s*s*v_col.a); return; }
  { float a=atan(v_q.y,v_q.x), I=pow(max(1.-r,0.),2.2)*(.35+.65*pow(.5+.5*sin(a*7.+u_t*.13+sin(a*3.-u_t*.2)*1.4),3.)+.5*pow(.5+.5*sin(a*13.-u_t*.21),5.)); I*=smoothstep(0.,.10,r); o=vec4(v_col.rgb*I*v_col.a,0.); }
}`;
const VS_P = `#version 300 es
precision highp float; out vec2 u; void main(){ vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2); u=p; gl_Position=vec4(p*2.-1.,0.,1.); }`;
const FS_NEB = `#version 300 es
precision highp float; in vec2 u; out vec4 o; uniform float u_t,u_asp; uniform vec3 u_a,u_b,u_c;
float h(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y); }
float fb(vec2 p){ float s=0.,a=.5; for(int i=0;i<5;i++){ s+=a*n(p); p=mat2(1.6,1.2,-1.2,1.6)*p+7.; a*=.5; } return s; }
void main(){ vec2 p=(u-.5)*vec2(min(u_asp,1.6),1.)*2.4; float t=u_t*.045; vec2 q=vec2(fb(p+t),fb(p+vec2(5.2,1.3)-t)); float f=fb(p+2.2*q+t*.6);
  vec3 c=mix(u_a,u_b,smoothstep(.30,.68,f)); c=mix(c,u_c,smoothstep(.42,.80,f)*min(q.y*1.5,1.)); c*=.55+.9*exp(-dot(p,p)*.55); o=vec4(c,1.); }`;
const FS_COPIA = `#version 300 es
precision highp float; in vec2 u; out vec4 o; uniform sampler2D u_tex; uniform float u_i; void main(){ o=vec4(texture(u_tex,u).rgb*u_i,1.); }`;
const FS_BAJA = `#version 300 es
precision highp float; in vec2 u; out vec4 o; uniform sampler2D u_tex; uniform vec2 u_px; uniform float u_umbral;
void main(){ vec3 c=(texture(u_tex,u+u_px*vec2(1,1)).rgb+texture(u_tex,u+u_px*vec2(-1,1)).rgb+texture(u_tex,u+u_px*vec2(1,-1)).rgb+texture(u_tex,u-u_px).rgb)*.25;
  if(u_umbral>0.){ c=min(c,vec3(6.)); float l=max(c.r,max(c.g,c.b)); c*=max(l-u_umbral,0.)/max(l,1e-3); } o=vec4(c,1.); }`;
const FS_SUBE = `#version 300 es
precision highp float; in vec2 u; out vec4 o; uniform sampler2D u_tex; uniform vec2 u_px; uniform float u_i;
void main(){ vec4 d=u_px.xyxy*vec4(1,1,-1,0); vec3 s=texture(u_tex,u-d.xy).rgb+texture(u_tex,u-d.wy).rgb*2.+texture(u_tex,u-d.zy).rgb+texture(u_tex,u+d.zw).rgb*2.+texture(u_tex,u).rgb*4.+texture(u_tex,u+d.xw).rgb*2.+texture(u_tex,u+d.zy).rgb+texture(u_tex,u+d.wy).rgb*2.+texture(u_tex,u+d.xy).rgb; o=vec4(s/16.*u_i,1.); }`;
const FS_FIN = `#version 300 es
precision highp float; in vec2 u; out vec4 o; uniform sampler2D u_tex,u_bloom; uniform float u_t,u_asp,u_luz,u_vin,u_brillo; uniform vec3 u_baño;
float h(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
void main(){ vec2 d=u-.5; float r2=dot(d*vec2(min(u_asp,1.),min(1./u_asp,1.)),d); vec2 ca=d*r2*.010;
  vec3 c=vec3(texture(u_tex,u-ca).r,texture(u_tex,u).g,texture(u_tex,u+ca).b); c+=texture(u_bloom,u).rgb*u_brillo+u_baño;
  c*=1.-u_vin*smoothstep(.10,.62,dot(d,d)*1.5);
  c=mix(c,c*c*(3.-2.*min(c,1.)),.18); c=mix(vec3(dot(c,vec3(.3,.55,.15))),c,1.07); c+=vec3(.010,.004,.022);
  vec3 s=.72+.28*(1.-exp(-(c-.72)/.28)); c=mix(c,s,step(.72,c));
  c*=u_luz; float g=h(gl_FragCoord.xy+floor(fract(u_t*.37)*977.))-.5; c+=g*(.018+.012*(1.-c.g)); o=vec4(c,1.); }`.replace(/u_baño/g, 'u_bano');

class MotorGL {
  static crea(lienzoDOM) {
    const gl = lienzoDOM.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance', preserveDrawingBuffer: false });
    return gl ? new MotorGL(lienzoDOM, gl) : null;
  }
  constructor(c, gl) { this.c = c; this.gl = gl; this.nombre = 'webgl2'; this.w = this.h = 0; this.prepara(); }
  prepara() {
    const gl = this.gl;
    this.hdr = !!(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float')); gl.getExtension('OES_texture_float_linear');
    this.P = { esc: this.programa(VS, FS), neb: this.programa(VS_P, FS_NEB), copia: this.programa(VS_P, FS_COPIA), baja: this.programa(VS_P, FS_BAJA), sube: this.programa(VS_P, FS_SUBE), fin: this.programa(VS_P, FS_FIN) };
    this.vacio = gl.createVertexArray(); this.vao = gl.createVertexArray(); gl.bindVertexArray(this.vao);
    const N = 7, m = []; for (let i = 0; i < N; i++) m.push(i / (N - 1) * 2 - 1, -1, i / (N - 1) * 2 - 1, 1); this.vertices = N * 2;
    const vb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(m), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    this.ib = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, this.ib); let o = 0;
    [3, 3, 3, 4, 4, 4].forEach((n, i) => { gl.enableVertexAttribArray(i + 1); gl.vertexAttribPointer(i + 1, n, gl.FLOAT, false, PASO * 4, o * 4); gl.vertexAttribDivisor(i + 1, 1); o += n; });
    gl.bindVertexArray(null); gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE);
    this.objetivos = {}; this.neb = this.fbo(192, 192); this.w = this.h = 0;
  }
  programa(v, f) {
    const gl = this.gl, p = gl.createProgram();
    for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const x = gl.createShader(t); gl.shaderSource(x, s.replace(/\/\*[^]*?\*\//g, '')); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error('Sombreador: ' + gl.getShaderInfoLog(x)); gl.attachShader(p, x); gl.deleteShader(x); }
    gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error('Programa: ' + gl.getProgramInfoLog(p));
    const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i); u[a.name] = gl.getUniformLocation(p, a.name); }
    return { p, u };
  }
  textura(c) {
    const gl = this.gl, t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c); gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    const r = { t, w: c.width, h: c.height }; c.width = c.height = 1; return r;      // libera la memoria del lienzo
  }
  fbo(w, h, prof) {
    const gl = this.gl, t = gl.createTexture(), f = gl.createFramebuffer(); gl.bindTexture(gl.TEXTURE_2D, t);
    if (this.hdr) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null); else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    for (const [a, b] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, a, b);
    gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE && this.hdr) { this.hdr = false; gl.deleteTexture(t); gl.deleteFramebuffer(f); return this.fbo(w, h, prof); }
    let z = null; if (prof) { z = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, z); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, z); }
    return { t, f, w, h, z };
  }
  libera(o) { if (o) { if (o.z) this.gl.deleteRenderbuffer(o.z); this.gl.deleteTexture(o.t); this.gl.deleteFramebuffer(o.f); } }
  tamano(w, h) {
    if (w === this.w && h === this.h) return;
    this.w = w; this.h = h; this.c.width = w; this.c.height = h;
    Object.values(this.objetivos).forEach(o => this.libera(o)); (this.cadena || []).forEach(o => this.libera(o));
    this.objetivos = { escena: this.fbo(w, h, true) }; this.cadena = []; let a = w >> 1, b = h >> 1; for (let i = 0; i < 6 && min(a, b) > 6; i++) { this.cadena.push(this.fbo(a, b)); a >>= 1; b >>= 1; }
  }
  objetivo(nombre, w, h) { let o = this.objetivos[nombre]; if (!o || o.w !== w || o.h !== h) { this.libera(o); o = this.objetivos[nombre] = this.fbo(w, h, true); } return o; }
  inicio(nombre, w = this.w, h = this.h) { const gl = this.gl, o = this.objetivo(nombre, w, h); this.act = o; gl.bindFramebuffer(gl.FRAMEBUFFER, o.f); gl.viewport(0, 0, w, h); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT); }
  une(i, t) { const gl = this.gl; gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); }
  dibuja(l, tex, cam, op = {}) {
    if (!l.n) return; const gl = this.gl, { p, u } = this.P.esc, o = this.act;
    gl.useProgram(p); gl.bindVertexArray(this.vao); gl.bindBuffer(gl.ARRAY_BUFFER, this.ib);
    this.une(0, tex.t); this.une(1, this.env.t); this.une(2, op.portal ? this.objetivos[op.portal].t : this.neb.t); gl.uniform1i(u.u_tex, 0); gl.uniform1i(u.u_env, 1); gl.uniform1i(u.u_portal, 2);
    gl.uniform3fv(u.u_cam, cam.p); gl.uniform3fv(u.u_R, cam.R); gl.uniform3fv(u.u_U, cam.U); gl.uniform3fv(u.u_F, cam.F); gl.uniform2f(u.u_f, 1 / (cam.tan * cam.asp), 1 / cam.tan); gl.uniform2f(u.u_tam, tex.w, tex.h); gl.uniform2f(u.u_res, o.w, o.h);
    gl.uniform1f(u.u_foco, cam.foco); gl.uniform1f(u.u_ap, cam.ap); gl.uniform1f(u.u_t, op.t || 0); gl.uniform1f(u.u_dim, op.dim ?? 1); if (op.portal) { const q = this.objetivos[op.portal]; gl.uniform1f(u.u_asp, q.w / q.h); }
    const datos = l.d.subarray(0, l.n * PASO); gl.uniform1f(u.u_n, l.n);
    if (op.denso) {
      /* Prepase: lo opaco se pinta de delante hacia atrás con profundidad = orden;
         así las capas tapadas (ramas, alas) se descartan sin sombrearse. */
      const inv = this.inv || (this.inv = new Float32Array(l.d.length)); for (let i = 0, j = (l.n - 1) * PASO; j >= 0; i += PASO, j -= PASO) for (let k = 0; k < PASO; k++) inv[i + k] = l.d[j + k];
      gl.bufferData(gl.ARRAY_BUFFER, inv.subarray(0, l.n * PASO), gl.DYNAMIC_DRAW); gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LESS); gl.depthMask(true); gl.clearDepth(1); gl.clear(gl.DEPTH_BUFFER_BIT);
      gl.uniform1i(u.u_pase, 1); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, this.vertices, l.n); gl.depthMask(false);
    }
    gl.uniform1i(u.u_pase, op.denso ? 2 : 0); gl.bufferData(gl.ARRAY_BUFFER, datos, gl.DYNAMIC_DRAW);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, this.vertices, l.n); if (op.denso) { gl.disable(gl.DEPTH_TEST); gl.depthMask(true); }
  }
  pase(P, o, f) { const gl = this.gl; gl.useProgram(P.p); gl.bindVertexArray(this.vacio); gl.bindFramebuffer(gl.FRAMEBUFFER, o ? o.f : null); gl.viewport(0, 0, o ? o.w : this.w, o ? o.h : this.h); f(P.u); gl.drawArrays(gl.TRIANGLES, 0, 3); }
  nebulosa(t, a, b, c, i) {
    if (i <= .002) return; const gl = this.gl, o = this.act; gl.disable(gl.BLEND);
    this.pase(this.P.neb, this.neb, u => { gl.uniform1f(u.u_t, t); gl.uniform1f(u.u_asp, o.w / o.h); gl.uniform3fv(u.u_a, a); gl.uniform3fv(u.u_b, b); gl.uniform3fv(u.u_c, c); });
    this.une(0, this.neb.t); this.pase(this.P.copia, o, u => { gl.uniform1i(u.u_tex, 0); gl.uniform1f(u.u_i, i); });
  }
  fin(op) {
    const gl = this.gl, C = this.cadena; gl.disable(gl.BLEND); let src = this.objetivos.escena;
    C.forEach((o, i) => { this.une(0, src.t); this.pase(this.P.baja, o, u => { gl.uniform1i(u.u_tex, 0); gl.uniform2f(u.u_px, 1 / src.w, 1 / src.h); gl.uniform1f(u.u_umbral, i ? 0 : op.umbral); }); src = o; });
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
    for (let i = C.length - 1; i > 0; i--) { this.une(0, C[i].t); this.pase(this.P.sube, C[i - 1], u => { gl.uniform1i(u.u_tex, 0); gl.uniform2f(u.u_px, 1 / C[i].w, 1 / C[i].h); gl.uniform1f(u.u_i, .82); }); }
    gl.disable(gl.BLEND); this.une(0, this.objetivos.escena.t); this.une(1, C[0].t);
    this.pase(this.P.fin, null, u => { gl.uniform1i(u.u_tex, 0); gl.uniform1i(u.u_bloom, 1); gl.uniform1f(u.u_t, op.t); gl.uniform1f(u.u_asp, this.w / this.h); gl.uniform1f(u.u_luz, op.luz); gl.uniform1f(u.u_vin, op.vin); gl.uniform1f(u.u_brillo, op.brillo); gl.uniform3fv(u.u_bano, op.tinte); });
  }
}

/* ── Alternativa sin WebGL2: misma película, dibujada con Canvas 2D ── */
class Motor2D {
  constructor(c) { this.c = c; this.g = c.getContext('2d', { alpha: false }); this.nombre = 'canvas2d'; this.objetivos = {}; this.cache = new Map(); this.w = this.h = 0; this.neb = {}; }
  textura(c) { return { t: c, w: c.width, h: c.height, id: this.ids = (this.ids || 0) + 1 }; }
  tamano(w, h) { if (w === this.w && h === this.h) return; this.w = w; this.h = h; this.c.width = w; this.c.height = h; }
  inicio(nombre, w = this.w, h = this.h) {
    let o = this.objetivos[nombre]; if (!o) { const c = document.createElement('canvas'); o = this.objetivos[nombre] = { c, g: c.getContext('2d') }; }
    if (o.w !== w || o.h !== h) { o.c.width = o.w = w; o.c.height = o.h = h; } this.act = o; o.g.setTransform(1, 0, 0, 1, 0, 0); o.g.globalAlpha = 1; o.g.globalCompositeOperation = 'source-over'; o.g.fillStyle = '#000'; o.g.fillRect(0, 0, w, h);
  }
  sprite(clave, n, pinta) { let c = this.cache.get(clave); if (!c) { c = document.createElement('canvas'); c.width = c.height = n; pinta(c.getContext('2d'), n); if (this.cache.size > 420) this.cache.delete(this.cache.keys().next().value); this.cache.set(clave, c); } return c; }
  halo(r, g, b) { const m = max(r, g, b, .01), q = x => Math.round(clamp(x / m) * 6) * 42; const k = `${q(r)},${q(g)},${q(b)}`; return this.sprite('h' + k, 64, (x, n) => { x.fillStyle = radial(x, 32, 32, 32, [[0, `rgba(${k},1)`], [.2, `rgba(${k},.75)`], [.5, `rgba(${k},.24)`], [1, `rgba(${k},0)`]]); x.fillRect(0, 0, n, n); }); }
  tenida(tex, q, l) { const n = Math.round(l * 5) / 5; if (n >= 1) return null; const w = max(1, Math.round(q[2] * tex.w)), h = max(1, Math.round(q[3] * tex.h)); if (w > 600) return null; return this.sprite(`t${tex.id},${q[0].toFixed(4)},${q[1].toFixed(4)},${n}`, 1, x => { x.canvas.width = w; x.canvas.height = h; x.drawImage(tex.t, q[0] * tex.w, q[1] * tex.h, w, h, 0, 0, w, h); x.globalCompositeOperation = 'source-atop'; x.fillStyle = `rgba(6,2,16,${1 - n})`; x.fillRect(0, 0, w, h); }); }
  dibuja(l, tex, cam, op = {}) {
    const { g, w, h } = this.act, d = l.d, fx = w / 2 / (cam.tan * cam.asp), fy = h / 2 / cam.tan, dim = op.dim ?? 1;
    const P = (x, y, z) => { const a = x - cam.p[0], b = y - cam.p[1], c = z - cam.p[2], k = max(a * cam.F[0] + b * cam.F[1] + c * cam.F[2], .06); return [w / 2 + (a * cam.R[0] + b * cam.R[1] + c * cam.R[2]) / k * fx, h / 2 - (a * cam.U[0] + b * cam.U[1] + c * cam.U[2]) / k * fy, k]; };
    for (let n = 0; n < l.n; n++) {
      const i = n * PASO, c = [d[i], d[i + 1], d[i + 2]], u = [d[i + 3], d[i + 4], d[i + 5]], v = [d[i + 6], d[i + 7], d[i + 8]], q = [d[i + 9], d[i + 10], d[i + 11], d[i + 12]], r = d[i + 13], gg = d[i + 14], b = d[i + 15], a = d[i + 16], t = d[i + 17], p2 = d[i + 19], p3 = d[i + 20];
      const o = P(...c); if (o[2] <= .07) continue; const eu = P(c[0] + u[0], c[1] + u[1], c[2] + u[2]), ev = P(c[0] + v[0], c[1] + v[1], c[2] + v[2]); const R = Math.hypot(eu[0] - o[0], eu[1] - o[1]);
      if (o[0] + R * 2 + abs(ev[0] - o[0]) < 0 || o[0] - R * 2 - abs(ev[0] - o[0]) > w && t) continue;
      g.globalAlpha = clamp(a); g.globalCompositeOperation = 'source-over'; g.setTransform(1, 0, 0, 1, 0, 0);
      if (t === 0) {
        const lum = clamp(max(r, gg, b)) * dim;
        if (abs(v[2]) > abs(v[1]) * 3) { /* suelo: franjas en perspectiva */ for (let s = 0; s < 26; s++) { const k0 = 1 - s / 13, k1 = 1 - (s + 1) / 13, A0 = P(c[0] - u[0] + v[0] * k0, c[1] + v[1] * k0, c[2] + v[2] * k0), B0 = P(c[0] + u[0] + v[0] * k0, c[1] + v[1] * k0, c[2] + v[2] * k0), A1 = P(c[0], c[1] + v[1] * k1, c[2] + v[2] * k1); if (A0[2] < .1) continue; g.drawImage(tex.t, 0, s / 26 * tex.h, tex.w, tex.h / 26, A0[0], A0[1], B0[0] - A0[0], A1[1] - A0[1] + 1); } if (lum < 1) { g.globalAlpha = 1 - lum; g.fillStyle = '#04010a'; g.fillRect(0, P(c[0], c[1], c[2] + v[2])[1], w, h); } continue; }
        const tn = this.tenida(tex, q, lum); if (!tn && lum < 1) g.globalAlpha = clamp(a) * lum;
        g.setTransform(eu[0] - o[0], eu[1] - o[1], ev[0] - o[0], ev[1] - o[1], o[0], o[1]);
        g.scale(1, -1); if (tn) g.drawImage(tn, -1, -1, 2, 2); else g.drawImage(tex.t, q[0] * tex.w, q[1] * tex.h, q[2] * tex.w, q[3] * tex.h, -1, -1, 2, 2);
        continue;
      }
      if (t === 3 || t === 7) { g.globalCompositeOperation = 'lighter'; g.globalAlpha = clamp(a * max(r, gg, b) * (t === 7 ? .3 : 1)); const L = Math.hypot(ev[0] - o[0], ev[1] - o[1]); g.drawImage(this.halo(r, gg, b), o[0] - R, o[1] - L, R * 2, L * 2); if (p2 > 0 && R > 2) { g.globalAlpha = clamp(a); g.drawImage(this.halo(1, .95, .86), o[0] - R * .25, o[1] - R * .25, R * .5, R * .5); } continue; }
      if (t === 1 || t === 2) {
        const col = x => Math.round(clamp(x) * 8) * 31, k = `${col(r)},${col(gg)},${col(b)}`;
        const bola = this.sprite('e' + k + (p2 > .5 && t === 1 ? 'p' : ''), 160, x => { x.fillStyle = radial(x, 62, 52, 110, [[0, `rgb(${k})`], [.45, `rgb(${k.split(',').map(z => z * .5 | 0)})`], [1, '#08030f']]); circulo(x, 80, 80, 79); x.fill(); if (p2 > .5 && t === 1) { x.save(); circulo(x, 80, 80, 79); x.clip(); x.strokeStyle = '#f0c46a'; x.fillStyle = '#f0c46a'; for (const y of [52, 58, 96, 102]) { x.lineWidth = 1.6; x.beginPath(); x.ellipse(80, y - 12, 80, 14, 0, 0, PI); x.stroke(); } for (let j = 0; j < 7; j++) { x.lineWidth = 1; flor(x, 14 + j * 22, 86 + 6 * sin(j / 6 * PI), 9, 6, 0, null, '#f0c46a', '#fff0c4'); } x.restore(); } luz(x, 56, 44, 46, 'rgba(255,240,255,.75)'); luz(x, 122, 118, 46, 'rgba(120,100,255,.45)'); });
        g.drawImage(bola, o[0] - R, o[1] - R, R * 2, R * 2);
        if (t === 2 && p2 > 0 && op.portal) { const q2 = this.objetivos[op.portal], m = max(w / q2.w, h / q2.h), kk = lerp(R / min(q2.w, q2.h) * 2, m, p3), dw = q2.w * kk, dh = q2.h * kk, cx = lerp(o[0], w / 2, p3), cy = lerp(o[1], h / 2, p3); g.save(); circulo(g, o[0], o[1], R * .985); g.clip(); g.globalAlpha = clamp(p2); g.drawImage(q2.c, cx - dw / 2, cy - dh / 2, dw, dh); g.restore(); g.globalAlpha = clamp(p2) * (1 - p3); g.fillStyle = radial(g, o[0], o[1], R, [[0, 'rgba(170,120,255,0)'], [.8, 'rgba(150,100,240,.16)'], [1, 'rgba(210,180,255,.75)']]); circulo(g, o[0], o[1], R); g.fill(); }
        if (dim < 1) { g.globalAlpha = 1 - dim; g.fillStyle = '#04010a'; circulo(g, o[0], o[1], R); g.fill(); }
        continue;
      }
      if (t === 4) { g.translate(o[0], o[1]); g.rotate(atan2(eu[1] - o[1], eu[0] - o[0])); for (let j = 0; j < 10; j++) { const a0 = j * PI / 5 - PI / 2, a1 = a0 + PI / 5, r0 = j % 2 ? .42 : 1, r1 = j % 2 ? 1 : .42; g.fillStyle = j % 2 ? '#fff0b8' : '#d08a26'; g.beginPath(); g.moveTo(0, 0); g.lineTo(cos(a0) * r0 * R, sin(a0) * r0 * R); g.lineTo(cos(a1) * r1 * R, sin(a1) * r1 * R); g.fill(); } continue; }
      if (t === 5) { g.globalCompositeOperation = 'lighter'; g.globalAlpha = clamp(a * .4); g.strokeStyle = `rgb(${r * 255 | 0},${gg * 255 | 0},${b * 255 | 0})`; g.lineWidth = R * p2; circulo(g, o[0], o[1], R * .86); g.stroke(); continue; }
      if (t === 6) { g.globalAlpha = clamp(a) * .5; g.fillStyle = '#000'; const L = abs(ev[1] - o[1]); g.fillRect(o[0] - R * .9, o[1] - L * .9, R * 1.8, L * 1.8); }
    }
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
  }
  nebulosa(t, a, b, c, i) { const { g, w, h } = this.act, s = (x, k = 1) => `rgba(${x.map(q => clamp(q * i) * 255 | 0)},${k})`; g.fillStyle = s(a); g.fillRect(0, 0, w, h); g.globalCompositeOperation = 'screen'; for (let j = 0; j < 5; j++) { const x = w * (.5 + .4 * sin(t * .05 + j * 2)), y = h * (.5 + .36 * cos(t * .04 + j * 3)), R = max(w, h) * .5; g.fillStyle = radial(g, x, y, R, [[0, s(j % 2 ? b : c, .5)], [1, s(b, 0)]]); g.fillRect(0, 0, w, h); } g.globalCompositeOperation = 'source-over'; }
  fin(op) { const g = this.g, { w, h } = this; g.globalAlpha = 1; g.drawImage(this.objetivos.escena.c, 0, 0); g.fillStyle = radial(g, w / 2, h / 2, Math.hypot(w, h) * .56, [[.35, 'rgba(4,1,12,0)'], [1, `rgba(4,1,12,${op.vin})`]]); g.fillRect(0, 0, w, h); if (op.tinte[0] > .004) { g.globalCompositeOperation = 'lighter'; g.fillStyle = `rgb(${op.tinte.map(x => clamp(x) * 255 | 0)})`; g.fillRect(0, 0, w, h); g.globalCompositeOperation = 'source-over'; } if (op.luz < 1) { g.globalAlpha = 1 - op.luz; g.fillStyle = '#000'; g.fillRect(0, 0, w, h); g.globalAlpha = 1; } }
}


/* ═══════════════ 8. GUION, CÁMARA Y ESCENAS ═══════════════
   Todo es función del tiempo `t`: no se acumula estado, no hay saltos y la
   película puede repetirse infinitas veces sin gastar más memoria. */

const TAN = .384;                                     // campo de visión vertical ≈ 42°
let M = null, X = {};                                 // motor y texturas
let W = 1, H = 1, ASP = 1, CALIDAD = 1;
const L = new Lote(3600), cam = new Camara(), camP = new Camara(), CERO = new Camara();
CERO.mira([0, 0, 0], [0, 0, -1]);

/* Curva suave sin rebotes (Hermite monótona) para los fotogramas clave. */
function curva(claves, t, campo) {
  const n = claves.length; if (t <= claves[0].t) return claves[0][campo]; if (t >= claves[n - 1].t) return claves[n - 1][campo];
  let i = 0; while (claves[i + 1].t < t) i++;
  const v = j => claves[j][campo], esc = typeof v(0) === 'number', N = esc ? 1 : v(0).length, out = [];
  const h = claves[i + 1].t - claves[i].t, s = (t - claves[i].t) / h;
  for (let c = 0; c < N; c++) {
    const y = j => esc ? v(j) : v(j)[c], D = j => (y(j + 1) - y(j)) / (claves[j + 1].t - claves[j].t);
    const m = j => { if (j <= 0 || j >= n - 1) return 0; const a = D(j - 1), b = D(j); return a * b <= 0 ? 0 : 2 * a * b / (a + b); };
    const s2 = s * s, s3 = s2 * s; out.push((2 * s3 - 3 * s2 + 1) * y(i) + (s3 - 2 * s2 + s) * h * m(i) + (-2 * s3 + 3 * s2) * y(i + 1) + (s3 - s2) * h * m(i + 1));
  }
  return esc ? out[0] : out;
}

/* ── Mariposa: dos alas articuladas y flexibles + cuerpo ── */
function mariposa(l, x, y, z, rumbo, ix, iy, s, aleteo, flexion, ala, tono, a) {
  if (a <= .003) return;
  const n = V.uni([ix, iy, 1]); let f = [cos(rumbo), sin(rumbo), 0]; const k = V.punto(f, n); f = V.uni([f[0] - n[0] * k, f[1] - n[1] * k, f[2] - n[2] * k]);
  const r = V.cruz(f, n), q = A.ala(ala);
  for (const lado of [1, -1]) {
    const an = aleteo * (lado > 0 ? 1 : .97), c = cos(an) * lado * s, e = sin(an) * s, u0 = r[0] * c + n[0] * e, u1 = r[1] * c + n[1] * e, u2 = r[2] * c + n[2] * e, som = tono * (.72 + .28 * abs(cos(an + lado * ix * .6)));
    l.lamina(x + u0, y + u1, z + u2, u0, u1, u2, f[0] * s, f[1] * s, f[2] * s, q, som, som * .93, som, a, 0, flexion * lado, .34, rumbo * 3 + aleteo * 4 + lado);
  }
  const b = s * .46; l.lamina(x, y, z + .004, r[0] * b, r[1] * b, r[2] * b, f[0] * b, f[1] * b, f[2] * b, A.cuerpo, tono, tono, tono, a);
}
/* Aleteo natural: ráfagas de batido con pequeños planeos. */
const batir = (t, vel, fase) => { const w = t * vel + fase, planeo = paso(.35, .8, sin(t * .7 + fase * 3)), s = sin(w); return [lerp(.42 + .72 * s, .16 + .10 * sin(w * .3), planeo * .8), -cos(w) * .30 * (1 - planeo * .7)]; };

/* ── Polvo luminoso ambiental ── */
function polvo(l, n, t, caja, semilla, color, tam, alfa) {
  for (let i = 0; i < n; i++) {
    const a = hash(i + semilla), b = hash(i * 1.7 + semilla + 9), c = hash(i * 2.3 + semilla + 31), v = .02 + a * .05;
    const x = caja[0] + ((a + sin(t * .11 + i) * .03) % 1) * caja[3], y = caja[1] + ((b + t * v * .35) % 1) * caja[4], z = caja[2] + c * caja[5];
    const tw = .35 + .65 * pow(.5 + .5 * sin(t * (.8 + a * 1.8) + i * 2.1), 2), q = color(a, i), borde = sin(((b + t * v * .35) % 1) * PI);
    l.luz(x + vaiven(t * .6, i) * .16, y, z, tam * (.5 + c), q[0], q[1], q[2], alfa * tw * borde, .5);
  }
}
const VIOLETA = (a, i) => i % 5 === 0 ? [1, .78, .42] : i % 3 ? [.62, .34, 1] : [.42, .42, 1];
const DORADO = (a, i) => i % 4 === 0 ? [.66, .42, 1] : [1, .74, .40];

/* ═══ ESCENA 1 · El vuelo de las mariposas (espacio de cámara) ═══ */
const ENJAMBRE = [], MURO = []; let muroAsp = 0;
{
  const r = azar(2024);
  for (let i = 0; i < 170; i++) {
    const cerca = r() < .13, z = cerca ? 1.1 + r() * .9 : 2.4 + pow(r(), .8) * 11, a = r() * TAU;
    ENJAMBRE.push({ z, t0: 3 + pow(i / 170, .62) * 12.4, d: (cerca ? 3.6 : 5) + r() * 3.4, a, b: a + PI + (r() - .5) * 1.3, c: (r() - .5) * 1.5, s: (cerca ? .20 : .17) + r() * .13, v: 9 + r() * 7, f: r() * 20, ala: floor(r() * 8), ix: (r() - .5) * 1.1, iy: (r() - .5) * .9 });
  }
  ENJAMBRE.sort((a, b) => b.z - a.z);
}
/* Muro de alas: se recalcula solo si cambia la proporción de la pantalla. */
function prepararMuro() {
  if (abs(muroAsp - ASP) < .01) return; muroAsp = ASP; MURO.length = 0; const r = azar(808), c = ASP > 1 ? .40 : .29;
  for (let capa = 0; capa < 3; capa++) {
    const z = 4.6 - capa * 1.15, nx = Math.ceil(2 * ASP / c) + 1, ny = Math.ceil(2 / c) + 1;
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      if (capa === 2 && r() < .45) continue;
      const x = -ASP + (i + (j % 2) * .5 + (r() - .5) * .6) * c, y = -1 + (j + (r() - .5) * .6) * c, d = Math.hypot(x / max(ASP, .7), y), a = atan2(y, x) + (r() - .5) * .8, e = r() * TAU;
      MURO.push({ x, y, z, d, a, e, s: c * TAN * z * (1.02 + r() * .42) * (capa === 2 ? 1.2 : 1), t0: 10.6 + r() * 2.9, sale: T.abre + d * 1.25 + r() * .7 - capa * .2, v: 5 + r() * 4, f: r() * 20, rumbo: PI / 2 + (r() - .5) * 2.4, ala: floor(r() * 8), ix: (r() - .5) * .7, iy: (r() - .5) * .6, giro: (r() - .5) * 2 });
    }
  }
}
function vueloMariposas(t) {
  prepararMuro(); L.limpia(CERO); CERO.asp = ASP; CERO.tan = TAN; CERO.foco = 3.3; CERO.ap = .016;
  const ap = max(1, ASP * 1.05), n = CALIDAD < .7 ? 110 : 170;
  for (const m of ENJAMBRE) {
    if (m.f / 20 * 170 > n) continue; const k = (t - m.t0) / m.d; if (k <= 0 || k >= 1) continue;
    const h = TAN * m.z, R = 1.35 + m.s / h * 1.6, q = 1 - k, e = V2(m, R, k, q, h), e2 = V2(m, R, k + .02, q - .02, h), [an, fl] = batir(t, m.v, m.f);
    const niebla = clamp(1.15 - m.z / 16, .25, 1);
    mariposa(L, e[0], e[1] + sin(t * m.v + m.f) * m.s * -.10, -m.z, atan2(e2[1] - e[1], e2[0] - e[0]), m.ix, m.iy, m.s, an, fl, m.ala, niebla * .84, paso(0, .08, k) * paso(0, .08, q));
    if (m.z < 8) for (let j = 1; j < 4; j++) { const kk = k - j * .022; if (kk > 0) { const p = V2(m, R, kk, 1 - kk, h); L.luz(p[0] + hash(j + m.f) * .05, p[1], -m.z, .035, .66, .38, 1, .42 / j, .5); } }
  }
  for (const m of MURO) {
    const llega = paso(m.t0, m.t0 + 3.1, t); if (llega <= 0) continue; const k = clamp((t - m.sale) / 2.9); if (k >= 1) continue;
    const h = TAN * m.z, le = 1 - llega, s = k * k * (1.6 - .6 * k), fuera = 2.5 * max(1, ASP);
    const x = m.x + cos(m.e + le * 2.6) * le * fuera + cos(m.a + s * m.giro) * s * fuera + vaiven(t * 1.1, m.f) * .03, y = m.y + sin(m.e + le * 2.6) * le * fuera + sin(m.a + s * m.giro) * s * fuera + vaiven(t * .9, m.f + 4) * .03;
    const z = m.z - s * 1.3, volando = max(paso(.15, .7, le), paso(0, .25, k)); let [an, fl] = batir(t, lerp(m.v, 13, volando), m.f); an = lerp(.10 + .24 * abs(sin(t * 1.7 + m.f)), an, volando); fl *= volando;
    const rumbo = lerp(m.rumbo, k > 0 ? m.a : m.e + PI, 0) + (k > 0 ? ang(m.a - m.rumbo) * paso(0, .4, k) : ang(m.e + PI - m.rumbo) * paso(.1, .7, le));
    mariposa(L, x * h, y * h, -z, rumbo, m.ix, m.iy, m.s, an, fl, m.ala, .42 + .42 * (1 - (m.z - 2.3) / 2.6) + .08 * sin(t * 1.3 + m.f), 1 - paso(.8, 1, k));
  }
  /* destellos */
  const fade = paso(1.2, 5, t) * (1 - paso(T.abre + 2, T.abre + 5, t)), N = CALIDAD < .7 ? 130 : 220;
  for (let i = 0; i < N; i++) {
    const a = hash(i), b = hash(i + 300), c = hash(i + 700), z = 1.2 + ((c * 10 - t * (.35 + paso(6, 14, t) * .9)) % 10 + 10) % 10, h = TAN * z, an = a * TAU + t * .05 * (1 + b), R = (.1 + b * 1.25) * max(1, ASP), q = VIOLETA(a, i);
    L.luz(cos(an) * R * h, sin(an) * R * h, -z, .018 + .03 * c, q[0], q[1], q[2], fade * paso(1.2, 2, z) * (.3 + .9 * pow(.5 + .5 * sin(t * (1 + a * 2) + i), 3)) * paso(0, 1, t - 1.2 - a * 4), 1);
  }
  M.dibuja(L, X.atlas, CERO, { t, denso: true });
}
const V2 = (m, R, k, q, h) => { const x0 = cos(m.a) * R * max(ASP, .75), y0 = sin(m.a) * R, x1 = cos(m.b) * R * max(ASP, .75), y1 = sin(m.b) * R, cx = cos(m.a + PI / 2) * m.c, cy = sin(m.a + PI / 2) * m.c; return [(q * q * x0 + 2 * q * k * cx + k * k * x1) * h, (q * q * y0 + 2 * q * k * cy + k * k * y1 + sin(k * 9 + m.f) * .05) * h]; };
const ang = a => atan2(sin(a), cos(a));

/* ═══ ESCENA 2 · El árbol ═══ */
const radioArbol = h => 2.0 * pow(clamp(1 - (h - .55) / 5.5), .88) + .05;
const ESTRELLA = [0, 6.33, .14];
const heroe = (h, f, r, color) => { const R = radioArbol(h) + .20; return { p: [sin(f) * R, h, cos(f) * R], r, f, color }; };
const HEROES = { recuerdo: heroe(2.45, -.58, .30, [.42, .16, .85]), mensaje: heroe(3.55, .62, .27, [.10, .14, .72]), cuadros: heroe(1.62, .16, .31, [.02, .36, .36]) };
const ARBOL = [];
{
  const r = azar(1225), HS = Object.values(HEROES), tapa = (x, y, z, m) => HS.some(q => Math.hypot(x - q.p[0], y - q.p[1]) < q.r + m && z > q.p[2] - .28);
  const orden = (h, z, o) => z + h * .78 + o;
  for (let i = 0; i < 27; i++) {
    const h = .88 + 5.02 * pow(i / 26, .96), R0 = radioArbol(h), n = Math.round(5 + R0 * 8);
    for (let c = 0; c < 2; c++) for (let j = 0; j < n; j++) {
      const f = -2.05 + 4.1 * (j + (i % 2) * .5 + r() * .5) / n, R = R0 * (c ? .90 + r() * .24 : .62), frente = abs(sin(f)) < .40;
      const cae = .15 + .13 * R0, tx = sin(f) * R, tz = cos(f) * R, ty = h - cae - r() * .05, luzB = c ? 1 : .34, lado = sin(f);
      const l = luzB * (.50 + .50 * max(cos(f), 0)) * (.78 + r() * .44), tinte = [l * (1.04 + .22 * r() + max(-lado, 0) * .25), l * (1.0 - abs(lado) * .08), l * (.86 + abs(lado) * .85)];
      if (frente) {
        const s = (.20 + .17 * R0) * (.9 + r() * .3); if (tapa(tx, ty - s * .2, tz, s * .55)) continue;
        ARBOL.push({ k: orden(h, tz, 0), g: 0, x: tx * .97, y: ty - s * .22, z: tz * .92, u: [s, (r() - .5) * .14 * s, 0], v: [0, s, 0], q: A.frente(floor(r() * 3)), c: tinte, f: r() * 9, h });
      } else {
        const bx = lado * R * .16, dx = tx - bx, dy = ty - h - .05 - .16 * max(cos(f), 0) * R0, len = max(Math.hypot(dx, dy), .34) * .56, a = atan2(dy, dx), s = dx < 0 ? -1 : 1, w = len * .56;
        const cx = bx + dx * .56, cy = h + dy * .5; if (tapa(cx, cy, tz * .8, len * .42)) continue;
        ARBOL.push({ k: orden(h, tz, 0), g: 0, x: cx, y: cy, z: tz * .78, u: [cos(a) * len, sin(a) * len, 0], v: [-sin(a) * w * s, cos(a) * w * s, 0], q: A.rama(floor(r() * 8)), c: tinte, f: r() * 9, h });
      }
    }
  }
  /* copa: brotes finos que abrazan la base de la estrella */
  for (let i = 0; i < 9; i++) { const a = (i / 8 - .5) * 1.5, l = .30 - abs(a) * .07, x = sin(a) * l * .8, y = 5.84 + cos(a) * l * .8, w = l * .42, s = a < 0 ? -1 : 1, b = .78 + r() * .3; ARBOL.push({ k: orden(5.95, .05 - abs(a) * .02, .02), g: 0, x, y, z: .05, u: [sin(a) * l, cos(a) * l, 0], v: [-cos(a) * w * s, sin(a) * w * s, 0], q: A.rama(i % 8), c: [b, b, b * .95], f: i, h: 5.9 }); }
  for (const [x, y, s] of [[-.10, 5.80, .19], [.10, 5.79, .19], [0, 5.90, .17]]) ARBOL.push({ k: orden(5.95, .12, .05), g: 0, x, y, z: .11, u: [s, 0, 0], v: [0, s, 0], q: A.frente(1), c: [1.02, 1, .92], f: 1, h: 5.9 });
  /* esferas y adornos */
  const COL = [[.34, .08, .74], [.94, .70, .32], [.12, .14, .66], [.56, .22, .95], [.80, .06, .10], [.90, .66, .30], [.22, .04, .46], [.70, .56, .98]], puestos = HS.map(q => [...q.p, q.r + .16]);
  for (let i = 0, puestosN = 0; i < 900 && puestosN < 62; i++) {
    const h = .95 + 4.7 * pow(r(), 1.25), f = (r() - .5) * 2.7, R = radioArbol(h) + .03, rad = (.070 + r() * .062) * (1.12 - (h - .9) * .09), x = sin(f) * R, z = cos(f) * R, y = h - .27 - .07 * R;
    if (puestos.some(p => Math.hypot(p[0] - x, p[1] - y, p[2] - z) < p[3] + rad + .10)) continue; puestos.push([x, y, z, rad]); puestosN++;
    const tipo = puestosN % 9 === 4 ? 'medallon' : puestosN % 9 === 7 ? 'lazo' : puestosN % 9 === 1 ? 'gota' : 0;
    ARBOL.push({ k: orden(h, z, .16), g: tipo ? 2 : 1, x, y, z, r: rad, c: COL[puestosN % COL.length], patron: [1, 0, 2, 1][puestosN % 4], q: tipo && A[tipo], f: r() * 9, h });
  }
  for (const n in HEROES) { const q = HEROES[n]; ARBOL.push({ k: orden(q.p[1], q.p[2], 1.3), g: 3, x: q.p[0], y: q.p[1], z: q.p[2], r: q.r, c: q.color, n, f: r() * 9, h: q.p[1] }); }
  /* guirnalda de luces y collar de perlas doradas */
  for (let i = 0; i < 230; i++) { const k = i / 229, f = k * TAU * 7.5, h = .82 + 4.95 * k; if (cos(f) < -.3) continue; const R = radioArbol(h) + .05; ARBOL.push({ k: orden(h, cos(f) * R, .13), g: 4, x: sin(f) * R, y: h - .14 - .05 * sin(i * 1.3), z: cos(f) * R, c: [[1, .70, .32], [1, .78, .45], [1, .66, .28], [.70, .40, 1]][i % 4], f: r() * 20, h, d: .34 + .66 * min(1, R / 1.25) }); }
  for (let i = 0; i < 420; i++) { const k = i / 419, f = 1.4 - k * TAU * 5, h = .95 + 4.7 * k; if (cos(f) < -.05) continue; const R = radioArbol(h) + .055, y = h - .17 - .075 * abs(sin(i * .21)); if (tapa(sin(f) * R, y, 9, .03)) continue; ARBOL.push({ k: orden(h, cos(f) * R, .15), g: 5, x: sin(f) * R, y, z: cos(f) * R, r: .021, c: [1, .68, .24], f: 0, h }); }
  ARBOL.sort((a, b) => a.k - b.k);
}
const RONDA = Array.from({ length: 11 }, (_, i) => ({ R: 1.5 + hash(i) * 1.5, h: 1.6 + hash(i + 5) * 4.4, v: (.10 + hash(i + 9) * .12) * (i % 2 ? 1 : -1), f: hash(i + 13) * TAU, s: .10 + hash(i + 20) * .06, ala: i % 8 }));

function escenaArbol(t, dim, portal) {
  const enc = paso(T.abre - .4, T.arbol, t), luzG = lerp(.25, 1, dim) * enc, op = { t, dim: dim * lerp(.10, 1, enc) };
  /* cielo, nieve, pared y suelo */
  L.limpia(cam).plano(1.0, 6.2, -10, 30, 18.75, TODO, .74, .74, .80); M.dibuja(L, X.cielo, cam, op);
  L.limpia(cam); for (let i = 0; i < 150; i++) { const a = hash(i + 50), b = hash(i + 250), z = -4.3 - hash(i + 90) * 4.5; L.luz(-6 + a * 12 + sin(t * .5 + i) * .25, 10.4 - ((b * 9 + t * (.32 + a * .3)) % 9), z, .035 + b * .03, .86, .88, 1, .75 * op.dim); } M.dibuja(L, X.atlas, cam, op);
  L.limpia(cam).plano(0, 6, PARED.z, 22, 12, TODO, 1.18, 1.12, 1.2); M.dibuja(L, X.pared, cam, op);
  L.limpia(cam).lamina(0, 0, 2.5, 11, 0, 0, 0, 0, -6, TODO, 1.15, 1.1, 1.15, 1); M.dibuja(L, X.suelo, cam, op);

  L.limpia(cam);
  /* rayos de luna y fuego vivo */
  for (const [x, s] of [[-2.05, 1], [2.05, -1], [-9.6, 1], [9.6, -1]]) for (let j = 0; j < 3; j++) { const a = -1.12 * s, w = .34 + j * .16; L.lamina(x + s * (.9 + j * .15), 3.6 - j * .3, -2.6, cos(a) * w, sin(a) * w * .2, 0, -s * 1.5, 3.5, 0, A.nada, .30, .30, .85, (.085 + .025 * sin(t * .3 + j * 2)) * op.dim, TIPO.LUZ); }
  const fg = 1 + .22 * vaiven(t * 6, 1); L.luz(5.95, .95, -3.3, 2.7, 1, .42, .12, .42 * fg * luzG); L.luz(5.95, .8, -3.3, .95, 1, .62, .22, .75 * fg * luzG);
  for (let i = 0; i < 26; i++) { const k = (hash(i) + t * (.16 + hash(i + 3) * .2)) % 1; L.luz(5.95 + (hash(i + 7) - .5) * 1.1 + sin(t + i) * .1, .5 + k * 2.4, -3.2, .035, 1, .5, .14, (1 - k) * luzG, .6); }
  for (const x of [4.6, 4.83, 7.07, 7.31]) L.luz(x, 4.4, -3.35, .34, 1, .6, .25, (.5 + .15 * vaiven(t * 5, x)) * luzG, .5);
  for (const [x, y] of [[-5.2, 6.5], [-5.6, 5.3], [-5.7, 2.9], [-6, 1.8], [-4.1, .6]]) L.luz(x, y, -3.35, .4, 1, .56, .22, .28 * luzG);
  /* resplandor del árbol sobre la habitación */
  L.luz(0, 2.9, -2.4, 4.6, 1, .46, .22, .17 * luzG); L.luz(0, 4.6, -2, 2.6, .60, .30, 1, .15 * luzG);
  L.lamina(0, .02, .6, 2.5, 0, 0, 0, 0, -1.9, A.nada, 0, 0, 0, .85, TIPO.SOMBRA, 0, .1, .1);
  L.lamina(0, .03, 1.4, 4.4, 0, 0, 0, 0, -3.4, A.nada, 1, .5, .24, .13 * luzG, TIPO.LUZ);
  L.plano(0, .46, 0, 1.15, 1.15, A.maceta, 1.1);

  /* el árbol, de atrás hacia delante */
  const ola = curva(OLA, t, 'v');
  for (const e of ARBOL) {
    const on = paso(T.abre + e.h * .55, T.abre + 1.4 + e.h * .55, t), sw = sin(t * .8 + e.h * 1.6 + e.f * .2) * .006 * e.h;
    if (e.g === 0) { const b = .42 + .62 * on, ex = 1 + sw * 1.5; L.lamina(e.x + sw, e.y, e.z, e.u[0] * ex, e.u[1] + sw * .6, e.u[2], e.v[0], e.v[1], e.v[2], e.q, e.c[0] * b, e.c[1] * b, e.c[2] * b, 1); }
    else if (e.g === 4) {
      const tw = .62 + .38 * sin(t * (1.1 + (e.f % 1)) + e.f * 3), o = exp(-pow((e.h - ola) / .42, 2)) * .85, i = on * luzG * min(tw + o, 1.25) * e.d;
      L.luz(e.x + sw, e.y, e.z + .05, .115 + .05 * o, e.c[0], e.c[1], e.c[2], .70 * i, 1.5); L.luz(e.x + sw, e.y, e.z + .06, .36, e.c[0], e.c[1] * .85, e.c[2] * .8, .10 * i);
    }
    else if (e.g === 5) L.esfera(e.x + sw, e.y, e.z, e.r, .92, .74, .40, 0, 0);
    else {
      const g = sin(t * .9 + e.f) * .05, x = e.x + sw + (e.g === 3 ? 0 : g * .10);
      if (e.g === 1) { L.cartel(x, e.y + e.r * 1.16, e.z, e.r * .62, e.r * .62, g, A.casquillo, 1, 1, 1, 1); L.esfera(x, e.y, e.z, e.r, e.c[0], e.c[1], e.c[2], e.patron, e.f + g * .4); }
      else if (e.g === 2) { const s = e.r * (e.q === A.gota ? 2.1 : 1.9); L.cartel(x, e.y, e.z, s, s, g, e.q, 1.15, 1.15, 1.15, 1); }
      else {
        const m = portal.n === e.n ? portal.m : 0, en = portal.n === e.n ? portal.e : 0, pul = .5 + .5 * sin(t * 1.4 + e.f), re = e.r * 1.0;
        L.luz(e.x, e.y, e.z - .02, e.r * (2.3 + .2 * pul), .60, .34, 1, (.32 + .2 * pul + m * .3) * luzG * (1 - en));
        L.cartel(e.x, e.y + e.r * 1.13, e.z, e.r * .5, e.r * .5, 0, A.casquillo, 1.1, 1.1, 1.1, 1 - paso(.75, .98, en)); L.cartel(e.x, e.y + e.r * 1.42, e.z + .02, e.r * .62, e.r * .62, g * .4, A.lazo, 1.1, 1.1, 1.1, 1 - paso(.6, .9, en));
        L.esfera(e.x, e.y, e.z, re, e.c[0], e.c[1], e.c[2], m, en, TIPO.PORTAL);
      }
    }
  }
  /* regalos */
  for (const [x, z, s, i] of [[-1.45, 1.0, .52, 2], [1.55, .9, .56, 0], [-.62, 1.5, .40, 1], [.72, 1.6, .42, 3], [-2.05, 1.55, .33, 0], [2.15, 1.5, .32, 1]]) { L.lamina(x + .05, .03, z, s * 1.0, 0, 0, 0, 0, -s * .5, A.nada, 0, 0, 0, .7, TIPO.SOMBRA, 0, .3, .2); L.plano(x, s * .92, z, s * 2, s * 2, A.regalo(i), .88, .84, .94); }
  M.dibuja(L, X.atlas, cam, { ...op, denso: true, portal: portal.m > .001 || portal.e > 0 ? 'portal' : null });

  /* mariposas que se quedaron a vivir en el árbol + polvo dorado */
  L.limpia(cam); const vis = paso(T.abre + 2, T.arbol + 2, t) * (portal.e > 0 ? 1 - paso(0, .5, portal.e) : 1) * paso(.25, .6, dim);
  for (const m of RONDA) { const f = m.f + t * m.v * 2, x = sin(f) * m.R, z = cos(f) * m.R * .8 + .9, y = m.h + sin(t * .5 + m.f) * .35, [an, fl] = batir(t, 10, m.f * 3); if (z < .2 && abs(x) < radioArbol(y)) continue; const dc = Math.hypot(x - cam.p[0], y - cam.p[1], z - cam.p[2]); mariposa(L, x, y, z, atan2(cos(t * .5 + m.f) * .3, cos(f) * m.v * 5), sin(f) * .5, .4, m.s, an, fl, m.ala, 1.15, vis * paso(.7, 1.6, dc)); }
  polvo(L, CALIDAD < .7 ? 60 : 110, t, [-4, .2, -1.5, 8, 7.4, 5.5], 3, DORADO, .030, .75 * luzG * (1 - portal.e));
  M.dibuja(L, X.atlas, cam, { t });
}
/* Ola de luz que sube por la guirnalda delante de la cámara. */
const OLA = [{ t: T.arbol, v: -2 }, { t: T.sube - .5, v: -1 }, { t: T.sube + 1.5, v: 1.2 }, { t: T.estrella - 1.5, v: 6.6 }, { t: T.estrella + 2, v: 9 }];

/* La estrella de la punta. */
function estrella(t, foco) {
  const on = paso(T.abre + 3.4, T.arbol + 1, t), brillo2 = 1 + .10 * vaiven(t * 2.2, 3), [x, y, z] = ESTRELLA, f = foco, te = t - T.teAmo, gol = te > 0 ? exp(-te * .55) : 0;
  L.limpia(cam);
  L.luz(x, y, z - .1, 1.9 + f * .5, 1, .60, .20, (.20 + .08 * f + gol * .4) * on * brillo2); L.luz(x, y, z - .1, .85, 1, .76, .36, (.30 + .2 * gol) * on * brillo2);
  L.cartel(x, y, z - .05, 1.55 + f * .7 + gol, 1.55 + f * .7 + gol, 0, A.nada, 1, .70, .36, (.30 + .06 * f + gol * .45) * on, TIPO.RAYOS);
  L.cartel(x, y, z, .42, .42, sin(t * .4) * .03, A.nada, .35 + .75 * on + gol * .4, .35 + .75 * on + gol * .4, .35 + .75 * on + gol * .3, 1, TIPO.ESTRELLA);
  L.luz(x, y, z + .04, .30, 1, .9, .62, (.10 + gol * .4) * on * brillo2);
  for (let i = 0; i < 90; i++) { const a = hash(i) * TAU + t * (.12 + hash(i + 40) * .22) * (i % 2 ? 1 : -1), R = .42 + hash(i + 80) * 1.35 + .08 * sin(t + i), q = i % 3 ? [1, .76, .36] : [.68, .40, 1]; L.luz(x + cos(a) * R, y + sin(a) * R * .92, z + (hash(i + 7) - .5) * .9, .017 + .026 * hash(i + 21), q[0], q[1], q[2], on * (.35 + .65 * f) * pow(.5 + .5 * sin(t * (1.2 + hash(i + 3) * 2) + i), 2), 1.3); }
  M.dibuja(L, X.atlas, cam, { t });
}

/* ═══ ESCENA 3 · El recuerdo (se dibuja dentro de la esfera) ═══ */
function escenaRecuerdo(t) {
  const n = Math.round(min(W, H) * .96); M.inicio('portal', n, n); const s = 2.08, D = lerp(6.3, 5.2, paso(T.recuerdoVa, T.recuerdoFin, t));
  camP.asp = 1; camP.tan = TAN; camP.foco = D; camP.ap = .022; const px = .34 * sin((t - T.recuerdoLlega) * .22), py = .50 + .07 * sin(t * .31);
  camP.mira([px, py, D], [px * .35, py * .4 + .34, 0]);
  L.limpia(camP); const e1 = 2 * s * (D + 6) / D * 1.10, e2 = 2 * s * (D + 2.1) / D * 1.05;
  L.plano(-.1, .55, -6, e1 * 1.22, e1 * 1.22, AR.cielo, .84, .80, .90); L.plano(0, .12, -2.1, e2 * 1.12, e2 * 1.12, AR.terraza, .86, .84, .92);
  const re = sin(t * 1.25) * .006, ri = sin(t * 1.15 + 1.4) * .007;
  L.lamina(re, re * .8, 0, s, re * .5, 0, re * 2.2, s * (1 + re * .5), 0, AR.el, .92, .84, .90, 1); L.lamina(-ri, ri * .9, .10, s, -ri * .5, 0, -ri * 2.4, s * (1 + ri * .5), 0, AR.ella, .86, .78, .85, 1);
  M.dibuja(L, X.recuerdo, camP, { t });
  L.limpia(camP);
  for (let i = 0; i < 9; i++) { const k = (i / 9 + t * .13) % 1; L.luz(.22 + sin(k * 7 + i) * .05 * (1 + k), -.36 + k * .62, .14, .05 + k * .11, .9, .84, 1, .16 * sin(k * PI)); }
  for (let i = 0; i < 95; i++) { const a = hash(i + 11), b = hash(i + 111), z = -3 + hash(i + 71) * 6; L.luz(-3 + a * 6 + sin(t * .6 + i) * .2, 2.6 - ((b * 5.4 + t * (.22 + a * .2)) % 5.4), z, .018 + .02 * b, .96, .92, 1, .8); }
  for (let i = 0; i < 3; i++) { const f = t * (.32 + i * .07) + i * 2.1, [an, fl] = batir(t, 9, i * 4); mariposa(L, .62 + sin(f) * (.42 + i * .20), 1.12 + cos(f * 1.3) * .28 + i * .12, .3 + cos(f) * .5, f + (cos(f) > 0 ? 0 : PI), .4, .5, .085 + i * .012, an, fl, [4, 1, 5][i], 1.25, 1); }
  for (const [x, y, a, q] of [[-1.55, 1.30, -.5, 0], [-1.7, 1.02, -.15, 3], [1.62, -1.12, 2.7, 5], [1.55, 1.34, 3.6, 1]]) L.cartel(x, y, 1.7, .72, .36, a, A.rama(q), .62, .60, .95, 1);
  for (let i = 0; i < 7; i++) L.luz(-1.35 + i * .45, 1.18 - .12 * cos(i), 1.8, .06, i % 2 ? 1 : .7, i % 2 ? .7 : .42, i % 2 ? .35 : 1, .75, .3);
  M.dibuja(L, X.atlas, camP, { t });
}

/* ═══ ESCENA 4 · El lienzo del mensaje ═══ */
function escenaMensaje(t, destino) {
  M.inicio(destino); M.nebulosa(t + 40, [.005, .008, .052], [.045, .036, .235], [.33, .13, .56], 1.0);
  CERO.asp = ASP; CERO.tan = TAN; CERO.foco = 5.5; CERO.ap = .035; L.limpia(CERO); const hy = TAN * 4;
  L.luz(0, 0, -5, hy * 1.25, .34, .24, .92, .16);
  for (let i = 0; i < 90; i++) { const a = hash(i + 1), b = hash(i + 201), c = hash(i + 401), z = 1.6 + c * 7, h = TAN * z, x = (a * 2 - 1) * ASP * 1.15, y = ((b + t * (.008 + a * .012)) % 1) * 2.3 - 1.15, borde = paso(.35, 1, max(abs(x) / ASP, abs(y))), q = i % 4 ? [.62, .42, 1] : [1, .78, .44]; L.luz(x * h, y * h, -z, .02 + .03 * a, q[0], q[1], q[2], (.18 + .75 * borde) * (.35 + .65 * pow(.5 + .5 * sin(t * (.7 + a) + i * 2), 2)), .8); }
  for (let i = 0; i < 6; i++) { const f = t * .17 + i * 2.2, z = 5 + (i % 3) * 1.4, h = TAN * z, [an, fl] = batir(t, 8 + i, i * 3), x = sin(f) * ASP * .86, y = (i % 2 ? 1 : -1) * (.80 + .07 * sin(t * .4 + i * 2)), r = PI / 2 - clamp(cos(f) * 2.2, -1, 1) * 1.05; mariposa(L, x * h, y * h, -z, r, .4 * cos(f), .4, .15 + .03 * (i % 3), an, fl, [4, 2, 5, 7, 0, 6][i], .92, .9); }
  M.dibuja(L, X.atlas, CERO, { t });
}

/* ═══ ESCENA 5 · La habitación de los cuadros ═══ */
const COLGADOS = [];
{
  const r = azar(404), alto = i => i < 12 ? FORMATOS[i][1] * .0032 : .78, ancho = i => i < 12 ? FORMATOS[i][0] * .0032 : .78; let s = 12;
  const pon = (i, x, y) => { const w = ancho(i), h = alto(i); COLGADOS.push({ i, x: x + (r() - .5) * .06, y, w, h, z: .07 + r() * .16, g: (r() - .5) * .022 }); };
  [[1, 'p', 0, 'p'], [2, 5, 'p', 3], ['p', 6, 4, 'p'], [7, 'p', 9, 11], [10, 'p', 8, 'p']].forEach((col, c) => {
    const x = (c - 2) * 1.75; let y = 1.42 + [0, .24, .06, .16, .05][c];
    col.forEach(e => { if (e === 'p') { pon(s++, x - .43, y + .39 + r() * .03); pon(s++, x + .43, y + .39 + r() * .03); y += .92; } else { const h = alto(e); pon(e, x, y + h / 2); y += h + .15; } });
  });
}
const RUTA_CUADROS = [
  { t: T.cuadrosEntra - 3, p: [-2.6, 3.9, 9.2], o: [-1.6, 3.9, 0] }, { t: T.cuadrosDentro + 1, p: [-3.3, 3.0, 7.7], o: [-2.9, 3.0, 0] }, { t: 114, p: [-2.6, 4.5, 4.9], o: [-1.8, 4.7, 0] },
  { t: 119.5, p: [-.2, 3.0, 4.7], o: [.4, 2.95, 0] }, { t: 125, p: [2.5, 4.2, 5.2], o: [2.8, 4.3, 0] }, { t: T.cuadrosSale - .2, p: [.9, 3.3, 9.6], o: [.4, 3.3, 0] }, { t: T.cuadrosFin, p: [.2, 3.6, 11.0], o: [0, 3.8, 0] }
];
function escenaCuadros(t, destino) {
  M.inicio(destino); const p = curva(RUTA_CUADROS, t, 'p'), o = curva(RUTA_CUADROS, t, 'o'); if (ASP > 1) p[2] *= .92;
  camP.asp = ASP; camP.tan = TAN; camP.mira([p[0] + vaiven(t * .7, 2) * .04, p[1] + vaiven(t * .6, 5) * .04, p[2]], o, vaiven(t * .4, 7) * .006); camP.foco = p[2]; camP.ap = .034;
  L.limpia(camP).plano(0, 4, 0, 20, 8.9, TODO, 1.1); M.dibuja(L, X.galeria, camP, { t });
  L.limpia(camP).lamina(0, 0, 4, 10, 0, 0, 0, 0, -4, TODO, 1.2, 1.1, 1, 1); M.dibuja(L, X.suelo2, camP, { t });
  L.limpia(camP); for (const c of COLGADOS) { L.plano(c.x + .07, c.y - .10, .02, c.w * 1.22, c.h * 1.2, A.nada, 0, 0, 0, .78); const q = (L.n - 1) * PASO; L.d[q + 17] = TIPO.SOMBRA; L.d[q + 19] = .72; L.d[q + 20] = .72; } M.dibuja(L, X.atlas, camP, { t });
  L.limpia(camP); for (const c of COLGADOS) { const l = .64 + .22 * exp(-pow((c.x - o[0]) / 2.2, 2)), a = cos(c.g), b = sin(c.g); L.lamina(c.x, c.y, c.z, a * c.w / 2, b * c.w / 2, 0, -b * c.h / 2, a * c.h / 2, 0, uvCuadro(c.i), l * 1.03, l, l * .97, 1); } M.dibuja(L, X.cuadros, camP, { t });
  L.limpia(camP);
  /* guirnalda de bombillos, lámpara y velas */
  for (let i = 0; i < 40; i++) { const x = -8 + i * .41, y = 7.02 - .42 * abs(sin(i * .314)), a = .75 + .25 * sin(t * 1.3 + i * 1.7); L.luz(x, y, .4, .10, 1, .72, .36, a, 1.5); L.luz(x, y, .35, .5, 1, .55, .24, .13 * a); }
  L.luz(-5.35, 2.7, .9, 2.6, 1, .58, .26, .42); L.luz(5.4, 5, .3, 2.6, .2, .7, .8, .10); L.luz(0, 3.4, .3, 4.2, 1, .62, .34, .07);
  M.dibuja(L, X.atlas, camP, { t });
  L.limpia(camP); const mueble = (q, x, z, w, h, l = 1) => { L.plano(x, h / 2, z, w, h, q, l * 1.05, l, l * .95); };
  mueble(AO.lampara, -5.35, .95, .92, 3.25, 1.15); mueble(AO.mesa, -.35, 1.0, 1.45, 1.09, .95); mueble(AO.sillon, -3.75, 1.5, 1.9, 2.05, .95); mueble(AO.caballete, 4.35, 1.5, 1.5, 2.64, .9); mueble(AO.planta, 5.9, 1.1, 2.3, 2.3, .75);
  mueble(AO.planta, -1.55, 2.7, 1.7, 1.7, .5); mueble(AO.planta, 2.3, 2.6, 1.9, 1.9, .5); M.dibuja(L, X.objetos, camP, { t });
  L.limpia(camP); L.luz(-.0, 1.0, 1.05, .55, 1, .6, .26, .5 + .1 * vaiven(t * 5, 3), .4); L.luz(-5.35, 2.7, 1.05, .8, 1, .74, .42, .38);
  polvo(L, 80, t, [-6, .4, .3, 12, 6.6, 3.6], 77, (a, i) => i % 3 ? [1, .78, .46] : [.35, .85, 1], .022, .8);
  for (let i = 0; i < 4; i++) { const f = t * (.26 + i * .05) + i * 1.7, [an, fl] = batir(t, 9, i * 5), cx = o[0] + sin(f) * (.75 + i * .2); mariposa(L, cx, o[1] + .3 + cos(f * 1.4) * .7, 1.1 + cos(f) * .5, (cos(f) > 0 ? .5 : PI - .5), .4 * cos(f), .5, .085, an, fl, [2, 6, 4, 0][i], 1.1, 1); }
  M.dibuja(L, X.atlas, camP, { t });
}

/* ═══ ESCENA 6 · Destellos del mensaje final (espacio de cámara) ═══ */
const posPalabras = PALABRAS.map(() => [.5, .6, .2]);
function destellosFinales(t) {
  if (t < T_PALABRA[0] - .5) return; CERO.asp = ASP; CERO.tan = TAN; CERO.foco = 3; CERO.ap = .02; L.limpia(CERO); const z = 3, hy = TAN * z, hx = hy * ASP;
  PALABRAS.forEach((_, i) => {
    const e = t - T_PALABRA[i] + .35, ult = i === PALABRAS.length - 1; if (e < 0) return; const [px, py, pw] = posPalabras[i], x = (px * 2 - 1) * hx, y = (1 - py * 2) * hy, w = pw * hx;
    L.cartel(x, y, -z - .1, w * 1.5 + .22, .20 + (ult ? .12 : 0), 0, A.nada, .80, .48, 1, ventana(0, .5, 1.0, 3.2, e) * .42 + (ult ? .16 * paso(0, 1, e) : .05 * paso(0, 1, e)), TIPO.LUZ);
    if (e < 3.4) for (let j = 0; j < 30; j++) { const a = hash(i * 60 + j), b = hash(i * 60 + j + 500), k = clamp(e / (1.7 + b * 1.5)), an = a * TAU, d = (.05 + b * .30) * (1 - pow(1 - k, 3)), q = j % 2 ? [1, .78, .42] : [.68, .42, 1]; L.luz(x + (a * 2 - 1) * w + cos(an) * d, y + sin(an) * d * .8 + k * .07, -z, .012 + .014 * b, q[0], q[1], q[2], sin(k * PI) * 1.0, 1.4); }
  });
  const e = t - T.teAmo; if (e > -.2) {
    const [px, py] = posPalabras[PALABRAS.length - 1], x = (px * 2 - 1) * hx, y = (1 - py * 2) * hy, R = max(hx, hy), ex = max(e, 0);
    L.luz(x, y, -z - .2, R * (.35 + 1.5 * (1 - exp(-ex * 1.1))), 1, .62, .24, .42 * exp(-ex * .8) * paso(-.2, .25, e) + .07);
    for (let j = 0; j < 3; j++) { const k = clamp((e - j * .34) / (2.7 + j * .4)); if (k > 0 && k < 1) { const r = R * 2.1 * (1 - pow(1 - k, 2.4)) + .05, c = j === 1 ? [.70, .40, 1] : [1, .74, .34]; L.cartel(x, y, -z, r, r, 0, A.nada, c[0], c[1], c[2], pow(1 - k, 1.6) * .75, TIPO.ANILLO, 0, .06 + .05 * k, 0); } }
    const N = CALIDAD < .7 ? 190 : 320;
    for (let j = 0; j < N; j++) { const a = hash(j + 900), b = hash(j + 1900), c = hash(j + 2900), v = 3.4 + c * 9, k = (ex - b * .5) / v; if (k <= 0 || k >= 1) continue; const an = a * TAU + k * .8 * (j % 2 ? 1 : -1), d = R * 1.7 * pow(b, .6) * (1 - pow(1 - k, 3.4)), q = j % 5 === 0 ? [1, .78, .40] : j % 2 ? [.62, .30, 1] : [.82, .58, 1]; L.luz(x + cos(an) * d, y + sin(an) * d + sin(ex + j) * .02 - k * k * .16, -z + (c - .5) * 1.3, .014 + .024 * c, q[0], q[1], q[2], sin(pow(k, .45) * PI) * (.55 + .45 * sin(ex * 5 + j)), 1.3); }
    for (let j = 0; j < 14; j++) { const c = hash(j + 60), f = j / 14 * TAU + e * (.24 + c * .10), g = 1 - exp(-ex * .75), rx = hx * (.92 + .1 * c) * g, ry = hy * (.80 + .16 * c) * g, [an, fl] = batir(t, 9 + c * 3, j * 2.7), zz = z + .4 + c; mariposa(L, (x * (1 - g) + cos(f) * rx) * zz / z, (y * (1 - g) + sin(f) * ry) * zz / z, -zz, f + PI / 2, .4 * cos(f), .4, (.055 + .04 * c) * (ASP > 1 ? 1.5 : 1.1), an, fl, j % 8, 1.1, paso(.1, 1.2, e)); }
  }
  M.dibuja(L, X.atlas, CERO, { t });
}

/* ═══ Cámara del árbol ═══ */
let CLAVES = [], clavesAsp = 0;
function prepararCamara() {
  if (abs(clavesAsp - ASP) < .004) return; clavesAsp = ASP; const mn = TAN * min(ASP, 1), dg = TAN * Math.hypot(1, ASP);
  const D = max(2.45 / (TAN * ASP), 3.75 / TAN), cy = ASP < 1 ? 3.35 : 3.5;
  const ancho = (t, x, k, y = 0, ap = .02) => ({ t, p: [x, cy + .25 + y, D * k], o: [x * .12, cy + y * .5, 0], foco: D * k - 1, ap });
  const esfera = (t, n, k, ap = .055) => { const h = HEROES[n], d = h.r * sqrt(1 + 1 / pow(k * mn, 2)), dir = V.uni([sin(h.f) * .8, .07, 1]); return { t, p: V.suma(h.p, dir, d), o: h.p.slice(), foco: d, ap }; };
  const dentroE = (t, n) => { const h = HEROES[n], d = h.r * sqrt(1 + 1 / pow(1.35 * dg, 2)), dir = V.uni([sin(h.f) * .8, .07, 1]); return { t, p: V.suma(h.p, dir, d), o: h.p.slice(), foco: d, ap: .055 }; };
  const E = ESTRELLA, ds = .42 / ((ASP < 1 ? .66 : .36) * mn), baja = TAN * ds * 1.12 * (ASP < 1 ? .50 : .54);
  CLAVES = [
    ancho(T.cubre, .5, 1.22), ancho(T.arbol, .25, 1.07), ancho(T.recuerdoVa, -.35, .96),
    esfera(T.recuerdoLlega, 'recuerdo', .90), esfera(T.recuerdoSale, 'recuerdo', .99), ancho(T.recuerdoFin, -.5, .84, .1), ancho(T.mensajeVa, .3, .84, .15),
    esfera(T.mensajeEntra, 'mensaje', 1.0), dentroE(T.mensajeDentro, 'mensaje'), dentroE(T.mensajeSale, 'mensaje'), esfera(T.mensajeFuera, 'mensaje', 1.0), ancho(T.mensajeFin, .5, .86), ancho(T.cuadrosVa, .3, .86, -.1),
    esfera(T.cuadrosEntra, 'cuadros', 1.0), dentroE(T.cuadrosDentro, 'cuadros'), dentroE(T.cuadrosSale, 'cuadros'), esfera(T.cuadrosFuera, 'cuadros', 1.0), ancho(T.cuadrosFin, -.3, .72, -.6, .03), ancho(T.sube, -.2, .70, -.8, .03),
    { t: 143, p: [-.75, 2.5, D * .42], o: [0, 2.5, 0], foco: D * .42 - 1.3, ap: .04 }, { t: 147, p: [.45, 4.7, D * .36], o: [0, 4.7, 0], foco: D * .36 - .5, ap: .04 },
    { t: T.estrella, p: [.12, E[1] + .02, ds * 1.35], o: E, foco: ds * 1.35, ap: .035 }, { t: T.palabras - 1.8, p: [0, E[1], ds], o: E, foco: ds, ap: .04 },
    { t: T.palabras + 3.4, p: [0, E[1] - baja, ds * 1.12], o: [0, E[1] - baja, 0], foco: ds * 1.12, ap: .04 }, { t: T.fin + 12, p: [0, E[1] - baja * 1.02, ds * 1.05], o: [0, E[1] - baja * 1.02, 0], foco: ds * 1.05, ap: .04 }
  ];
}
function moverCamara(t) {
  prepararCamara(); const p = curva(CLAVES, t, 'p'), o = curva(CLAVES, t, 'o'), d = V.largo(V.resta(p, o)), m = .0035 * d;
  cam.asp = ASP; cam.tan = TAN; cam.foco = curva(CLAVES, t, 'foco'); cam.ap = curva(CLAVES, t, 'ap');
  cam.mira([p[0] + vaiven(t * .8, 1) * m, p[1] + vaiven(t * .7, 4) * m, p[2]], [o[0] + vaiven(t * .5, 8) * m * .4, o[1] + vaiven(t * .55, 11) * m * .4, o[2]], vaiven(t * .35, 6) * .005);
}

/* Qué esfera está activa, cuánta magia muestra (m) y cuánto se ha entrado (e). */
function estadoPortal(t) {
  if (t > T.recuerdoVa && t < T.recuerdoFin) return { n: 'recuerdo', m: ventana(T.recuerdoLlega - 3.6, T.recuerdoLlega + .3, T.recuerdoSale + .6, T.recuerdoFin - 1, t), e: 0 };
  if (t > T.mensajeVa && t < T.mensajeFin) return { n: 'mensaje', m: ventana(T.mensajeEntra - 3.2, T.mensajeEntra, T.mensajeFuera, T.mensajeFin - 1.2, t), e: ventana(T.mensajeEntra - .4, T.mensajeDentro, T.mensajeSale, T.mensajeFuera + .2, t) };
  if (t > T.cuadrosVa && t < T.cuadrosFin) return { n: 'cuadros', m: ventana(T.cuadrosEntra - 3.2, T.cuadrosEntra, T.cuadrosFuera, T.cuadrosFin - 1.2, t), e: ventana(T.cuadrosEntra - .4, T.cuadrosDentro, T.cuadrosSale, T.cuadrosFuera + .2, t) };
  return { n: null, m: 0, e: 0 };
}

/* ═══ Un fotograma completo ═══ */
function fotograma(t, telon) {
  let vin = .55, brillo3 = .50, tinte = [0, 0, 0];
  if (t < T.cubre + .9) {                                        // vacío y mariposas
    M.inicio('escena'); M.nebulosa(t, [.004, .002, .014], [.030, .010, .085], [.085, .030, .20], paso(1.5, 9, t) * .95); vueloMariposas(t); brillo3 = .42;
  } else {
    const p = estadoPortal(t), dentroP = p.e >= .999;
    if (dentroP) { p.n === 'mensaje' ? escenaMensaje(t, 'escena') : escenaCuadros(t, 'escena'); vin = p.n === 'mensaje' ? .45 : .6; }
    else {
      if (p.m > .001 || p.e > 0) p.n === 'recuerdo' ? escenaRecuerdo(t) : p.n === 'mensaje' ? escenaMensaje(t, 'portal') : escenaCuadros(t, 'portal');
      moverCamara(t); const osc = paso(T.oscurece, T.palabras + 1, t); M.inicio('escena'); escenaArbol(t, 1 - osc * .90, p); estrella(t, paso(T.estrella - 4, T.oscurece, t));
      if (t < T.abre + 6) { vueloMariposas(t); brillo3 = lerp(.42, .50, paso(T.abre, T.abre + 6, t)); } else if (t > T.palabras - 2) destellosFinales(t);
      vin = lerp(.55, .75, osc);
    }
    const g = t - T.teAmo; if (g > 0) { const k = exp(-g * 1.3) * paso(0, .3, g) * .06; tinte = [k, k * .62, k * .30]; }
  }
  M.fin({ t, luz: telon, vin, brillo: brillo3, umbral: t < T.abre ? .8 : lerp(.8, .72, paso(T.abre, T.arbol, t)), tinte });
}

async function prepararTexturas() {
  const atlas = await pintarAtlas(); await respiro();
  const pared = await pintarPared(atlas); X.pared = M.textura(pared); await respiro();
  X.cielo = M.textura(pintarCielo()); X.env = M.env = M.textura(pintarEntorno()); await respiro();
  X.suelo = M.textura(pintarSuelo()); X.suelo2 = M.textura(pintarSuelo('galeria')); await respiro();
  const cuadros = await pintarCuadros(atlas); X.objetos = M.textura(pintarObjetos(cuadros)); X.cuadros = M.textura(cuadros); await respiro();
  X.galeria = M.textura(pintarParedGaleria()); X.recuerdo = M.textura(await pintarRecuerdo()); await respiro();
  X.atlas = M.textura(atlas);
}


/* ═══════════════ 9. MÚSICA Y SONIDO ═══════════════
   · Reproduce musica.mp3 (o la canción incrustada en la versión de un solo archivo).
   · Si no hay canción, toca una cajita de música original para no quedar en silencio.
   · Efectos mágicos sintetizados: campanillas, alas y brisa. */

const NIVEL = [[0, 0], [3.5, .78], [15, .90], [T.arbol, .72], [T.recuerdoLlega, .60], [T.recuerdoSale, .60], [T.mensajeVa, .70], [T.escribe, .40], [T.mensajeSale - 1, .42], [T.mensajeFin, .70], [T.cuadrosDentro + 1, .66], [T.sube, .74], [T.estrella, .88], [T.palabras, .52], [T.teAmo - .6, .48], [T.teAmo + 2.5, .92], [T.fin, .82], [T.fin + 14, .62]].map(([t, v]) => ({ t, v }));

class Sonido {
  constructor() {
    this.volumen = .85; this.mudo = false; this.caja = false; this.sig = 0; this.nota = 0; this.suelta = null;
    this.a = new Audio(); this.a.preload = 'auto'; this.a.loop = true; this.a.playsInline = true;
    this.a.volume = .5; this.volumenLibre = abs(this.a.volume - .5) < .01; this.a.volume = 0;   // iOS ignora audio.volume
    const inc = document.getElementById('musica-incrustada'), b64 = inc && inc.textContent.trim();
    if (b64) { this.lista = [this.desdeBase64(b64)]; inc.textContent = ''; } else this.lista = MUSICA.slice();
    this.i = 0; this.a.addEventListener('error', () => { if (this.a.src && this.i < this.lista.length - 1) { this.a.src = this.lista[++this.i]; if (this.sonando) this.a.play().catch(() => 0); } else { this.falta = true; if (this.sonando) this.caja = true; } });
    this.a.src = this.lista[0];
  }
  desdeBase64(s) { const m = /^data:([^;]+);base64,/.exec(s), b = atob(m ? s.slice(m[0].length) : s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return URL.createObjectURL(new Blob([u], { type: m ? m[1] : 'audio/mpeg' })); }
  /* Debe llamarse dentro del toque en «Comenzar». */
  comienza() {
    this.sonando = true; const AC = window.AudioContext || window.webkitAudioContext;
    if (AC && !this.x) {
      try {
        const x = this.x = new AC(); this.fx = x.createGain(); this.fx.gain.value = 0; this.mus = x.createGain(); this.mus.gain.value = 0; this.fx.connect(x.destination); this.mus.connect(x.destination);
        const n = x.sampleRate * 2.6 | 0, ir = x.createBuffer(2, n, x.sampleRate), rz = azar(3); for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < n; i++) d[i] = (rz() * 2 - 1) * pow(1 - i / n, 2.8); }
        this.eco = x.createConvolver(); this.eco.buffer = ir; const ge = x.createGain(); ge.gain.value = .5; this.eco.connect(ge); ge.connect(this.fx); this.eco2 = x.createConvolver(); this.eco2.buffer = ir; const g2 = x.createGain(); g2.gain.value = .45; this.eco2.connect(g2); g2.connect(this.mus);
        const r = this.ruido = x.createBuffer(1, x.sampleRate * 3, x.sampleRate), d = r.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = rz() * 2 - 1;
        /* En iPhone el volumen solo puede controlarse a través de Web Audio. */
        if (!this.volumenLibre && (location.protocol.startsWith('http') || this.lista[0].startsWith('blob:'))) { this.can = x.createGain(); this.can.gain.value = 0; x.createMediaElementSource(this.a).connect(this.can); this.can.connect(x.destination); }
      } catch (e) { this.x = null; }
    }
    if (this.x && this.x.state !== 'running') this.x.resume().catch(() => 0);
    if (this.falta) this.caja = true; else { try { this.a.currentTime = 0; } catch (e) { } const p = this.a.play(); if (p) p.catch(e => { if (e.name !== 'AbortError' && (this.falta || e.name === 'NotAllowedError' || this.i >= this.lista.length - 1)) this.caja = true; }); }
    this.sig = 0; this.nota = 0;
  }
  usa(archivo) { this.lista = [URL.createObjectURL(archivo)]; this.i = 0; this.falta = this.caja = false; this.a.src = this.lista[0]; if (this.sonando) this.a.play().catch(() => 0); }
  pausa(si) { if (!this.sonando) return; if (si) { this.a.pause(); this.x && this.x.suspend().catch(() => 0); } else { this.x && this.x.resume().catch(() => 0); if (!this.caja) this.a.play().catch(() => 0); } }
  cuadro(t, telon) {
    if (!this.sonando) return; const v = this.mudo ? 0 : this.volumen, n = curva(NIVEL, t, 'v') * (.25 + .75 * telon) * v;
    this.suave = lerp(this.suave || 0, n, .07); if (this.volumenLibre) this.a.volume = clamp(this.suave); if (this.can) this.can.gain.value = this.suave; else if (!this.volumenLibre) this.a.muted = this.mudo;
    if (this.x) { this.mus.gain.value = this.suave * .55; this.fx.gain.value = lerp(this.fx.gain.value, v * .34 * telon, .1); if (this.caja) this.cajita(); }
  }
  campana(f, t, g, d = 1.8, destino) {
    const x = this.x; if (!x) return; const e = x.createGain(); e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(g, t + .006); e.gain.exponentialRampToValueAtTime(.0004, t + d); e.connect(destino ? this.mus : this.fx); e.connect(destino ? this.eco2 : this.eco);
    for (const [m, a] of [[1, 1], [2.76, .22], [5.4, .07]]) { const o = x.createOscillator(), h = x.createGain(); o.frequency.value = f * m; h.gain.value = a; o.connect(h); h.connect(e); o.start(t); o.stop(t + d); }
  }
  /* Vals original de cajita de música. */
  cajita() {
    const x = this.x, P = .30, ac = [[146.8, 220, 293.7, 370], [123.5, 185, 246.9, 293.7], [98, 196, 246.9, 293.7], [110, 220, 277.2, 329.6]], mel = [587.3, 740, 880, 740, 659.3, 587.3, 494, 587.3, 740, 659.3, 587.3, 494, 440, 494, 554.4, 659.3];
    if (this.sig < x.currentTime) this.sig = x.currentTime + .1;
    while (this.sig < x.currentTime + .5) { const n = this.nota++, c = ac[floor(n / 12) % 4], q = n % 6; this.campana(c[[0, 2, 3, 1, 3, 2][q]] * (q ? 1 : 1), this.sig, q ? .10 : .20, 2.4, true); if (n % 3 === 0 && hash(n) < .8) this.campana(mel[floor(n / 3) % 16] * (floor(n / 96) % 2 ? 1 : 1), this.sig + .008, .17, 2.8, true); this.sig += P; }
  }
  magia(n = 9, g = .10) { if (!this.x) return; const t = this.x.currentTime, e = [1174.7, 1318.5, 1480, 1760, 1975.5, 2349.3, 2637, 2960, 3520]; for (let i = 0; i < n; i++) this.campana(e[i % 9] * (i > 8 ? 1.5 : 1), t + i * .075 + Math.random() * .03, g * (1 - i / n * .5), 1.5); }
  soplo(d, g, f0, f1, tremolo = 0) {
    const x = this.x; if (!x) return; const t = x.currentTime, s = x.createBufferSource(), f = x.createBiquadFilter(), e = x.createGain(); s.buffer = this.ruido; s.loop = true; f.type = 'bandpass'; f.Q.value = .8; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + d * .5); f.frequency.exponentialRampToValueAtTime(f0, t + d);
    e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(g, t + d * .45); e.gain.linearRampToValueAtTime(0, t + d); s.connect(f); let fin = f;
    if (tremolo) { const am = x.createGain(), o = x.createOscillator(), p = x.createGain(); am.gain.value = .5; o.frequency.setValueAtTime(tremolo, t); o.frequency.linearRampToValueAtTime(tremolo * 1.4, t + d * .5); o.frequency.linearRampToValueAtTime(tremolo * .8, t + d); p.gain.value = .5; o.connect(p); p.connect(am.gain); f.connect(am); fin = am; o.start(t); o.stop(t + d); }
    fin.connect(e); e.connect(this.fx); s.start(t); s.stop(t + d);
  }
  alas(d, g) { this.soplo(d, g, 700, 1700, 11); this.soplo(d * .9, g * .6, 1200, 2600, 15.5); }
  brisa(d = 4, g = .20) { this.soplo(d, g, 180, 620); }
}
/* Señales sonoras sincronizadas con el guion. */
const SENALES = [
  [1.4, s => s.magia(5, .05)], [4.5, s => s.alas(4, .10)], [8, s => s.alas(5, .18)], [11.5, s => s.alas(6.5, .40)], [T.abre, s => { s.magia(9, .09); s.alas(4.5, .30); s.brisa(5, .22); }],
  [T.recuerdoVa + 2, s => s.brisa()], [T.recuerdoLlega - 1.4, s => s.magia(7, .07)], [T.recuerdoSale, s => s.brisa(4.5, .15)], [T.mensajeVa + 1.5, s => s.brisa()], [T.mensajeEntra, s => s.magia(9, .08)], [T.mensajeSale, s => s.brisa()],
  [T.cuadrosVa + 1.5, s => s.brisa()], [T.cuadrosEntra, s => s.magia(9, .07)], [T.cuadrosSale, s => s.brisa()], [T.sube, s => s.brisa(6, .16)], [T.estrella - 1, s => s.magia(9, .08)],
  ...T_PALABRA.slice(0, 7).map((t, i) => [t, s => s.x && s.campana([587.3, 659.3, 740, 740, 880, 987.8, 1174.7][i], s.x.currentTime, .26, 3)]),
  [T.teAmo, s => { if (!s.x) return; const t = s.x.currentTime;[293.7, 440, 587.3, 740, 880, 1174.7].forEach((f, i) => s.campana(f, t + i * .06, .24, 4.5)); s.magia(9, .09); s.brisa(5, .2); s.alas(5, .14); }]
];


/* ═══════════════ 10. TEXTOS, INTERFAZ Y ARRANQUE ═══════════════ */

const $ = id => document.getElementById(id);
const Texto = {
  letras: [], tiempos: [], mostradas: 0, palabras: [],
  prepara() {
    /* mensaje: cada letra es un <span>; las palabras no se cortan entre líneas */
    const p = $('carta'); let t = T.escribe; p.setAttribute('aria-label', MENSAJE);
    MENSAJE.split(' ').forEach((pal, i) => {
      if (i) { p.append(' '); t += RITMO_LETRA; } const w = document.createElement('span'); w.className = 'pal'; w.setAttribute('aria-hidden', 'true');
      for (const c of pal) { const s = document.createElement('span'); s.className = 'le'; s.textContent = c; w.append(s); this.letras.push(s); this.tiempos.push(t); t += RITMO_LETRA + (c === ',' ? .45 : 0); } p.append(w);
    });
    /* mensaje final: una palabra a la vez */
    const f = $('final'); let n = 0;
    [1, 1, 4, 1, 1].forEach(k => { const l = document.createElement('div'); l.className = 'linea'; for (let j = 0; j < k; j++) { const s = document.createElement('span'); s.className = 'w w' + (n + 1); s.textContent = PALABRAS[n++]; l.append(s, ' '); this.palabras.push(s); } f.append(l); });
  },
  mide() { this.palabras.forEach((s, i) => { const r = s.getBoundingClientRect(); if (r.width) posPalabras[i] = [(r.left + r.width / 2) / innerWidth, (r.top + r.height / 2) / innerHeight, r.width / innerWidth]; }); },
  cuadro(t) {
    const dentro = t > T.mensajeDentro - .4 && t < T.mensajeSale - .5; if (dentro !== this.dentro) { this.dentro = dentro; $('mensaje').classList.toggle('ver', dentro); }
    if (t < T.escribe && this.mostradas) { this.letras.forEach(s => s.classList.remove('on')); this.mostradas = 0; }
    while (this.mostradas < this.letras.length && t >= this.tiempos[this.mostradas]) this.letras[this.mostradas++].classList.add('on');
    this.palabras.forEach((s, i) => { const v = t >= T_PALABRA[i]; if (s.v !== v) { s.v = v; s.classList.toggle('ver', v); } });
    const fin = t > T.fin; if (fin !== this.fin) { this.fin = fin; $('otra').classList.toggle('ver', fin); $('otra').tabIndex = fin ? 0 : -1; }
  }
};

const Cine = {
  t: 0, estado: 'carga', telon: 0, reloj: 0, listo: false, ms: 16, muestras: 0, senal: 0, transicion: null,
  async arranca() {
    let c = $('cine');
    try { M = MotorGL.crea(c); } catch (e) { console.warn('WebGL2 no disponible, se usa Canvas 2D:', e.message); M = null; }
    if (!M) { const n = c.cloneNode(); c.replaceWith(n); c = n; Q = .5; CALIDAD = .55; M = new Motor2D(c); }
    c.addEventListener('webglcontextlost', e => { e.preventDefault(); this.listo = false; });
    c.addEventListener('webglcontextrestored', async () => { M.prepara(); X = {}; this.tamano(); await prepararTexturas(); this.listo = true; });
    Texto.prepara(); this.sonido = new Sonido(); this.interfaz(); this.tamano();
    await prepararTexturas();
    /* precalienta cada escena para que no haya tirones durante la película */
    if (M.nombre === 'webgl2') for (const t of [14, 20, 40, 64.5, 107, 178]) { fotograma(t, 0); await respiro(); }
    this.listo = true; this.estado = 'espera'; document.body.classList.add('lista'); requestAnimationFrame(x => this.bucle(x));
  },
  tamano() {
    W = innerWidth || 1; H = innerHeight || 1; ASP = clamp(W / H, .36, 2.6);
    const tope = (ES_MOVIL ? 1.2e6 : 2.2e6), d = min(devicePixelRatio || 1, 2, sqrt(tope / (W * H))) * (CALIDAD >= 1 ? 1 : CALIDAD); W = max(2, Math.round(W * d)); H = max(2, Math.round(H * d));
    M.tamano(W, H); Texto.mide();
  },
  interfaz() {
    let rt; addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => this.tamano(), 120); }); if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => Texto.mide());
    $('comenzar').addEventListener('click', () => this.comienza()); $('otra').addEventListener('click', () => this.repite());
    const s = this.sonido, m = $('mudo'), v = $('volumen'), caja = $('sonido'); let oc; const muestra = () => { caja.classList.add('activa'); clearTimeout(oc); oc = setTimeout(() => caja.classList.remove('activa'), 3200); };
    const pinta = () => { const q = s.mudo || s.volumen === 0; caja.classList.toggle('mudo', q); m.setAttribute('aria-pressed', q); m.setAttribute('aria-label', q ? 'Activar sonido' : 'Silenciar'); v.style.setProperty('--v', s.volumen * 100 + '%'); };
    m.addEventListener('click', () => { s.mudo = !s.mudo; if (!s.mudo && s.volumen === 0) { s.volumen = .6; v.value = 60; } pinta(); muestra(); }); v.addEventListener('input', () => { s.volumen = v.value / 100; s.mudo = false; pinta(); muestra(); });
    addEventListener('pointermove', muestra, { passive: true }); addEventListener('pointerdown', muestra, { passive: true }); pinta();
    document.addEventListener('visibilitychange', () => { s.pausa(document.hidden); this.reloj = 0; if (!document.hidden) this.vigilia(); });
    /* también se puede soltar un MP3 sobre la ventana */
    addEventListener('dragover', e => e.preventDefault()); addEventListener('drop', e => { e.preventDefault(); const f = e.dataTransfer.files[0]; if (f && /audio|mp3/.test(f.type + f.name)) s.usa(f); });
  },
  async vigilia() { try { if (this.estado === 'pelicula' && navigator.wakeLock) this.cerrojo = await navigator.wakeLock.request('screen'); } catch (e) { } },
  comienza() { if (this.estado !== 'espera') return; this.sonido.comienza(); document.body.classList.add('viendo'); this.estado = 'saliendo'; this.vigilia(); },
  repite() { if (this.estado !== 'pelicula') return; $('otra').classList.remove('ver'); this.estado = 'saliendo'; this.vigilia(); },
  bucle(x) {
    requestAnimationFrame(y => this.bucle(y)); if (document.hidden || !this.listo) { this.reloj = 0; return; }
    const cruda = this.reloj ? (x - this.reloj) / 1000 : .016, dt = min(cruda, .1); this.reloj = x; if (this.fija != null) { fotograma(this.fija, 1); Texto.cuadro(this.fija); return; }
    this.rendimiento(cruda * 1000);
    if (this.estado === 'espera') { this.telon = min(1, this.telon + dt / 2.5); this.t += dt; this.espera(this.t); return; }
    if (this.estado === 'saliendo') { /* telón a negro y principio de la película */
      this.telon = max(0, this.telon - dt / 1.1); const era = this.t; this.t += dt; document.body.classList.contains('empezo') ? fotograma(era, this.telon) : this.espera(this.t); this.sonido.cuadro(0, this.telon);
      if (this.telon <= 0) { this.t = 0; this.senal = 0; this.estado = 'pelicula'; if (document.body.classList.contains('empezo')) this.sonido.comienza(); document.body.classList.add('empezo'); Texto.cuadro(0); } return;
    }
    this.t += dt; this.telon = min(1, this.telon + dt / 1.5); const t = this.t;
    fotograma(t, this.telon); Texto.cuadro(t); this.sonido.cuadro(t, 1);
    while (this.senal < SENALES.length && t >= SENALES[this.senal][0]) SENALES[this.senal++][1](this.sonido);
  },
  /* fondo vivo y discreto de la pantalla inicial */
  espera(t) {
    M.inicio('escena'); M.nebulosa(t, [.004, .002, .014], [.024, .009, .070], [.06, .022, .15], .8); CERO.asp = ASP; CERO.tan = TAN; CERO.foco = 4; CERO.ap = .05; L.limpia(CERO);
    for (let i = 0; i < 70; i++) { const a = hash(i), b = hash(i + 300), z = 2 + hash(i + 70) * 7, h = TAN * z, q = VIOLETA(a, i); L.luz((a * 2 - 1) * ASP * 1.1 * h, (((b + t * (.006 + a * .012)) % 1) * 2.2 - 1.1) * h, -z, .02 + .02 * b, q[0], q[1], q[2], .55 * pow(.5 + .5 * sin(t * (.6 + a) + i * 2), 2), .8); }
    M.dibuja(L, X.atlas, CERO, { t }); M.fin({ t, luz: this.telon, vin: .7, brillo: .6, umbral: .7, tinte: [0, 0, 0] });
  },
  /* si el dispositivo no alcanza la fluidez deseada, baja la resolución por pasos */
  rendimiento(ms) {
    if (this.tope || ++this.muestras < 6) return; this.ms = lerp(this.ms, min(ms, 120), .08); if (this.muestras < 45) return;
    if (this.ms <= 23) return; const antes = this.ms; this.base = this.base || antes;
    /* si bajar no ayudó (p. ej. ahorro de batería a 30 fps), recupera la nitidez */
    if (CALIDAD < .7 && antes > this.base * .88 && antes < 40) { CALIDAD = .84; this.tope = true; }
    else if (CALIDAD <= .5) { this.tope = true; return; } else CALIDAD = max(.5, CALIDAD - (antes > 40 ? .25 : .16));
    this.tamano(); this.muestras = 0; this.ms = 16;
  }
};
Cine.arranca().catch(e => { console.error(e); document.body.classList.add('lista', 'error'); });
})();
