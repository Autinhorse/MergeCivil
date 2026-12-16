// 等距视角地图：投影、美术图、绘制、点选。只读 State，不改规则。
// 美术图由 scripts/build-art.py 生成（src/v10/art/），meta.json 里记着每张图地块菱形的位置，用来对齐格子。
import meta from './art/meta.json';
import { FAMILY, RES_INFO, type Row } from './data';
import type { Building, State } from './game';

const urls = import.meta.glob('./art/*.webp', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;

/** 菱形的高宽比：美术图地块边的斜率约 0.78 */
export const K = 0.78;
/** 缩放 1 时一格的半宽（屏幕像素） */
export const BASE_U = 26;

interface ArtMeta { w: number; h: number; iw: number; ih: number; l: number; r: number; b: number }
interface Art { name: string; m: ArtMeta; el: HTMLImageElement; ok: boolean; alpha?: Uint8ClampedArray; box: boolean }
const ART_META = (meta as { u: number; images: Record<string, ArtMeta> }).images;
const cache = new Map<string, Art>();
let onLoad: () => void = () => {};
export const setArtLoaded = (f: () => void) => { onLoad = f; };

function getArt(name: string): Art | null {
  const m = ART_META[name];
  const url = urls[`./art/${name}.webp`];
  if (!m || !url) return null;
  let a = cache.get(name);
  if (!a) {
    const el = new Image();
    a = { name, m, el, ok: false, box: name.startsWith('box_') };
    const art = a;
    el.onload = () => {
      art.ok = true;
      try {
        const c = document.createElement('canvas');
        c.width = el.naturalWidth; c.height = el.naturalHeight;
        const g = c.getContext('2d')!;
        g.drawImage(el, 0, 0);
        const d = g.getImageData(0, 0, c.width, c.height).data;
        const al = new Uint8ClampedArray(c.width * c.height);
        for (let i = 0; i < al.length; i++) al[i] = d[i * 4 + 3];
        art.alpha = al;
      } catch { /* 读不到像素就只按地块点选 */ }
      onLoad();
    };
    el.src = url;
    cache.set(name, a);
  }
  return a;
}
/** 建筑用哪张图：有对应美术用美术，没有就用同尺寸的占位底座 */
export function artOf(b: { fam: string; lvl: number; w: number; h: number; core?: boolean }): Art | null {
  const fam = b.core ? 'core' : b.fam;
  return getArt(`${fam}_${b.lvl}_${b.w}x${b.h}`) ?? getArt(`box_${b.w}x${b.h}`);
}
/** 占位底座原图是纯红的，按种类染成不同颜色（不和红灯撞色），按 (底座, 种类) 缓存 */
const tinted = new Map<string, HTMLCanvasElement>();
const famHue = (fam: string) => { let h = 0; for (const c of fam) h = (h * 31 + c.charCodeAt(0)) % 360; return h; };
function tintedBox(a: Art, fam: string): CanvasImageSource {
  const key = `${a.name}|${fam}`;
  let c = tinted.get(key);
  if (!c) {
    c = document.createElement('canvas');
    c.width = a.el.naturalWidth; c.height = a.el.naturalHeight;
    const g = c.getContext('2d')!;
    g.drawImage(a.el, 0, 0);
    g.globalCompositeOperation = 'source-atop';
    g.fillStyle = fam === 'core' ? 'hsl(45 70% 62%)' : `hsl(${famHue(fam)} 40% 60%)`;
    g.fillRect(0, 0, c.width, c.height);
    tinted.set(key, c);
  }
  return c;
}
const imgOf = (a: Art, b: { fam: string; core?: boolean }): CanvasImageSource => (a.box ? tintedBox(a, b.core ? 'core' : b.fam) : a.el);

/** 预先加载全部美术，免得第一次出现时闪一下 */
export function preloadArt() { for (const k of Object.keys(ART_META)) getArt(k); }

// ---------- 视图 ----------
export class View {
  zoom = 1;
  ox = 0; // 格子原点 (0,0) 在画布上的位置
  oy = 0;
  get u() { return BASE_U * this.zoom; }
  toScreen(gx: number, gy: number): [number, number] {
    return [this.ox + (gx - gy) * this.u, this.oy + (gx + gy) * this.u * K];
  }
  toGrid(sx: number, sy: number): [number, number] {
    const a = (sx - this.ox) / this.u, b = (sy - this.oy) / (this.u * K);
    return [(a + b) / 2, (b - a) / 2];
  }
  /** 让格子范围 [x0,x1)×[y0,y1) 整个放进 w×h 的画布 */
  fit(x0: number, y0: number, x1: number, y1: number, w: number, h: number) {
    const sw = (x1 - x0 + (y1 - y0)) * BASE_U, sh = (x1 - x0 + (y1 - y0)) * BASE_U * K;
    this.zoom = Math.max(0.25, Math.min(2.5, Math.min((w - 40) / sw, (h - 60) / sh)));
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
    this.ox = 0; this.oy = 0;
    const [sx, sy] = this.toScreen(cx, cy);
    this.ox = w / 2 - sx; this.oy = h / 2 - sy + 15; // 上面多留一点给建筑画的高度
  }
  zoomAt(f: number, sx: number, sy: number) {
    const [gx, gy] = this.toGrid(sx, sy);
    this.zoom = Math.max(0.25, Math.min(3, this.zoom * f));
    const [nx, ny] = this.toScreen(gx, gy);
    this.ox += sx - nx; this.oy += sy - ny;
  }
}

// ---------- 绘制 ----------
export const RES_ICON: Record<string, string> = {
  housing: '🏠', food: '🌾', happy: '😊', goods: '🧺',
  ...Object.fromEntries(Object.entries(RES_INFO).map(([k, v]) => [k, v.icon])),
};

export interface Ghost { b: Building; x: number; y: number; w: number; h: number; ok: boolean; label: string }
export interface DrawOpts {
  sel: number | null;
  grp: Set<number>;
  why: Map<number, 'cap' | 'go' | 'room'>;
  run: Record<number, number>;
  rows: Map<number, Row>;
  buyable: { i: number; ok: boolean; label: string }[];
  hoverPlot: number | null;
  ghost: Ghost | null;
  dragging: number | null;
}

/** 画的顺序：从后往前。A 整个在 B 的后面（x 或 y 方向）就先画 A */
export function drawOrder(bs: Building[]): Building[] {
  const n = bs.length;
  const behind = (a: Building, b: Building) => a.x + a.w <= b.x || a.y + a.h <= b.y;
  const indeg = new Array(n).fill(0);
  const out: number[][] = Array.from({ length: n }, () => []);
  for (let i = 0; i < n; i++)
    for (let j = 0; j < n; j++)
      if (i !== j && behind(bs[i], bs[j]) && !behind(bs[j], bs[i])) { out[i].push(j); indeg[j]++; }
  const key = (b: Building) => b.x + b.w + b.y + b.h;
  const ready = bs.map((_, i) => i).filter((i) => !indeg[i]);
  const res: Building[] = [];
  const seen = new Set<number>();
  while (ready.length) {
    ready.sort((a, b) => key(bs[b]) - key(bs[a]));
    const i = ready.pop()!;
    seen.add(i); res.push(bs[i]);
    for (const j of out[i]) if (--indeg[j] === 0) ready.push(j);
  }
  if (res.length < n) for (let i = 0; i < n; i++) if (!seen.has(i)) res.push(bs[i]); // 有环（不该出现）就照原顺序补上
  return res;
}

/** 建筑图在画布上的位置和大小 */
function artRect(v: View, a: Art, x: number, y: number, w: number, h: number) {
  const sc = v.u / (meta as { u: number }).u;
  const [lx] = v.toScreen(x, y + h);
  const [, by] = v.toScreen(x + w, y + h);
  return { x: lx - a.m.l * sc, y: by - a.m.b * sc, w: a.m.iw * sc, h: a.m.ih * sc, sc };
}

function diamondPath(g: CanvasRenderingContext2D, v: View, x: number, y: number, w: number, h: number) {
  const p = [v.toScreen(x, y), v.toScreen(x + w, y), v.toScreen(x + w, y + h), v.toScreen(x, y + h)];
  g.beginPath(); g.moveTo(p[0][0], p[0][1]);
  for (const q of p.slice(1)) g.lineTo(q[0], q[1]);
  g.closePath();
}

function chip(g: CanvasRenderingContext2D, x: number, y: number, size: number, text: string, bg: string) {
  g.fillStyle = bg;
  g.beginPath(); g.roundRect(x, y, size, size, size * 0.25); g.fill();
  g.fillStyle = '#000';
  g.fillText(text, x + size / 2, y + size / 2 + 1);
}

export function drawMap(g: CanvasRenderingContext2D, W: number, H: number, s: State, v: View, o: DrawOpts) {
  g.clearRect(0, 0, W, H);
  g.fillStyle = '#2b2620'; g.fillRect(0, 0, W, H);
  // 地块
  s.owned.forEach((own, i) => {
    if (!own) return;
    const px = (i % s.wp) * s.plot, py = Math.floor(i / s.wp) * s.plot;
    diamondPath(g, v, px, py, s.plot, s.plot);
    g.fillStyle = '#8fae5a'; g.fill();
    g.strokeStyle = 'rgba(40,50,20,.18)'; g.lineWidth = 1;
    g.beginPath();
    for (let k = 0; k <= s.plot; k++) {
      let [a, b] = v.toScreen(px + k, py), [c, d] = v.toScreen(px + k, py + s.plot);
      g.moveTo(a, b); g.lineTo(c, d);
      [a, b] = v.toScreen(px, py + k); [c, d] = v.toScreen(px + s.plot, py + k);
      g.moveTo(a, b); g.lineTo(c, d);
    }
    g.stroke();
  });
  // 可买的地
  g.textAlign = 'center'; g.textBaseline = 'middle';
  for (const p of o.buyable) {
    const px = (p.i % s.wp) * s.plot, py = Math.floor(p.i / s.wp) * s.plot;
    diamondPath(g, v, px, py, s.plot, s.plot);
    g.fillStyle = p.ok ? (o.hoverPlot === p.i ? 'rgba(155,224,138,.32)' : 'rgba(155,224,138,.12)') : 'rgba(0,0,0,.12)';
    g.fill();
    g.setLineDash([6, 5]); g.strokeStyle = p.ok ? '#9be08a' : '#5b4f40'; g.lineWidth = 2; g.stroke(); g.setLineDash([]);
    const [cx, cy] = v.toScreen(px + s.plot / 2, py + s.plot / 2);
    g.fillStyle = p.ok ? '#d6f5cc' : '#8a7d6a';
    g.font = `${Math.max(11, Math.min(18, 14 * v.zoom))}px system-ui, "Microsoft YaHei", sans-serif`;
    g.fillText(p.label, cx, cy);
  }
  // 选中和同组：地块描边
  for (const b of s.buildings) {
    if (b.id === o.sel || o.grp.has(b.id)) {
      diamondPath(g, v, b.x, b.y, b.w, b.h);
      g.fillStyle = b.id === o.sel ? 'rgba(255,255,255,.35)' : 'rgba(255,255,255,.18)';
      g.fill();
    }
  }
  // 拖动落点：先画地块颜色
  if (o.ghost) {
    diamondPath(g, v, o.ghost.x, o.ghost.y, o.ghost.w, o.ghost.h);
    g.fillStyle = o.ghost.ok ? 'rgba(120,220,110,.45)' : 'rgba(240,90,70,.5)'; g.fill();
    g.strokeStyle = o.ghost.ok ? '#9be08a' : '#ef6f5c'; g.lineWidth = 2; g.stroke();
  }
  // 建筑（从后往前）
  const icon = Math.max(11, Math.min(20, v.u * 0.62));
  const labels: (() => void)[] = [];
  for (const b of drawOrder(s.buildings)) {
    const a = artOf(b);
    const idle = (o.run[b.id] ?? 1) < 0.999;
    g.globalAlpha = o.dragging === b.id ? 0.35 : 1;
    let r = { x: 0, y: 0, w: 0, h: 0, sc: 1 };
    if (a?.ok) {
      r = artRect(v, a, b.x, b.y, b.w, b.h);
      if (idle) g.filter = 'grayscale(0.7) brightness(0.85)';
      g.drawImage(imgOf(a, b), r.x, r.y, r.w, r.h);
      g.filter = 'none';
      if (a.box) { diamondPath(g, v, b.x, b.y, b.w, b.h); g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = 1.5; g.stroke(); }
    } else {
      diamondPath(g, v, b.x, b.y, b.w, b.h);
      g.fillStyle = '#c9b48a'; g.fill();
      const [lx, ty] = v.toScreen(b.x, b.y + b.h), [rx] = v.toScreen(b.x + b.w, b.y), [, by] = v.toScreen(b.x + b.w, b.y + b.h), [, tt] = v.toScreen(b.x, b.y);
      r = { x: lx, y: tt, w: rx - lx, h: by - tt, sc: 1 }; void ty;
    }
    g.globalAlpha = 1;
    if (o.dragging === b.id) continue;
    const [cx, cy] = v.toScreen(b.x + b.w / 2, b.y + b.h / 2);
    const [fx, fy] = v.toScreen(b.x + b.w, b.y + b.h);
    const isBox = !a || a.box;
    const row = o.rows.get(b.id) ?? {};
    labels.push(() => {
      g.textAlign = 'center'; g.textBaseline = 'middle';
      // 占位底座：叠上种类图标和名字
      if (isBox) {
        g.font = `${Math.max(14, Math.min(48, v.u * Math.min(b.w, b.h) * 0.9))}px "Segoe UI Emoji", "Apple Color Emoji", sans-serif`;
        g.fillText(b.core ? '🏛️' : FAMILY[b.fam]?.icon ?? '?', cx, cy - v.u * 0.2);
      }
      // 消耗在左上、产出在右上（只放图标）
      g.font = `${Math.round(icon * 0.72)}px "Segoe UI Emoji", "Apple Color Emoji", sans-serif`;
      const ins = Object.entries(row).filter(([, x]) => (x ?? 0) < 0).map(([k]) => k);
      const outs = Object.entries(row).filter(([, x]) => (x ?? 0) > 0).map(([k]) => k);
      // 图标贴着建筑图的上沿，左右各往里收一点，免得飘在空地上
      const top = r.y + 2;
      const inset = r.w * 0.14;
      ins.forEach((k, i) => chip(g, r.x + inset + i * (icon + 2), top, icon, RES_ICON[k] ?? k, idle ? '#ef6f5cee' : '#f3ece0dd'));
      outs.forEach((k, i) => chip(g, r.x + r.w - inset - (i + 1) * (icon + 2) + 2, top, icon, RES_ICON[k] ?? k, '#bfe6a8ee'));
      // 等级：前面的角
      const lr = Math.max(7, Math.min(12, v.u * 0.38));
      g.fillStyle = b.core ? '#e8c35a' : '#2b2620e6';
      g.beginPath(); g.arc(fx, fy - lr * 0.6, lr, 0, Math.PI * 2); g.fill();
      g.fillStyle = b.core ? '#2b2620' : '#f3ece0';
      g.font = `bold ${Math.round(lr * 1.2)}px system-ui, sans-serif`;
      g.fillText(String(b.lvl), fx, fy - lr * 0.6 + 1);
      // 连成 3 座却没合：标原因
      const w = o.why.get(b.id);
      if (w) {
        const t = w === 'go' ? '⇪' : w === 'cap' ? '⏸' : '⛶';
        const bg = w === 'go' ? '#3f8f3a' : w === 'cap' ? '#7a6a55' : '#c0573f';
        g.fillStyle = bg;
        g.beginPath(); g.arc(cx, cy, lr, 0, Math.PI * 2); g.fill();
        g.fillStyle = '#fff'; g.font = `bold ${Math.round(lr * 1.2)}px system-ui, sans-serif`;
        g.fillText(t, cx, cy + 1);
      }
    });
  }
  for (const f of labels) f();
  // 拖动中的建筑画在最上面
  if (o.ghost) {
    const gb = o.ghost.b;
    const a = artOf({ ...gb, w: o.ghost.w, h: o.ghost.h });
    if (a?.ok) {
      const r = artRect(v, a, o.ghost.x, o.ghost.y, o.ghost.w, o.ghost.h);
      g.globalAlpha = 0.75; g.drawImage(imgOf(a, gb), r.x, r.y, r.w, r.h); g.globalAlpha = 1;
    }
    const [cx, cy] = v.toScreen(o.ghost.x + o.ghost.w / 2, o.ghost.y + o.ghost.h / 2);
    g.font = 'bold 13px system-ui, "Microsoft YaHei", sans-serif';
    const tw = g.measureText(o.ghost.label).width + 14;
    const ly = cy - v.u * K * (o.ghost.w + o.ghost.h) * 0.5 - 30;
    g.fillStyle = o.ghost.ok ? '#1f3d1ae6' : '#5a1f17e6';
    g.beginPath(); g.roundRect(cx - tw / 2, ly - 11, tw, 22, 6); g.fill();
    g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(o.ghost.label, cx, ly);
  }
}

/** 点到了哪座建筑：先按图片的不透明像素（从前往后找），找不到再看脚下的格子 */
export function hitBuilding(s: State, v: View, sx: number, sy: number): Building | null {
  const order = drawOrder(s.buildings);
  for (let i = order.length - 1; i >= 0; i--) {
    const b = order[i];
    const a = artOf(b);
    if (!a?.ok || !a.alpha) continue;
    const r = artRect(v, a, b.x, b.y, b.w, b.h);
    const ix = Math.floor((sx - r.x) / r.sc), iy = Math.floor((sy - r.y) / r.sc);
    if (ix < 0 || iy < 0 || ix >= a.m.iw || iy >= a.m.ih) continue;
    const W = a.el.naturalWidth;
    if (a.alpha[iy * W + ix] > 60) return b;
  }
  const [gx, gy] = v.toGrid(sx, sy);
  const x = Math.floor(gx), y = Math.floor(gy);
  return s.buildings.find((b) => x >= b.x && x < b.x + b.w && y >= b.y && y < b.y + b.h) ?? null;
}

/** 点到的是哪块地（地块编号），不在地图上返回 null */
export function hitPlot(s: State, v: View, sx: number, sy: number): number | null {
  const [gx, gy] = v.toGrid(sx, sy);
  if (gx < 0 || gy < 0 || gx >= s.size || gy >= s.size) return null;
  return Math.floor(gy / s.plot) * s.wp + Math.floor(gx / s.plot);
}
