// v10 真人试玩版（2026-12-03）：等距地图 + 美术、三条命、撤销、试玩记录。
// 界面只调 ./game 的规则函数，数值全在 ./data；地图绘制在 ./map；记录在 ./telemetry。设计见 docs/playtest-design.md
import './ui.css';
import { CORE_LEVELS, ERAS, FAMILY, RES_INFO, RULES, rowOf, type Row } from './data';
import {
  apPerTurn, buyPlot, buyablePlots, byId, coreUpgradeBlock, economy, endTurn, fits, groupOf, mergeCap, move, moveCost,
  nameOfB, newGame, ownedCount, planMerge, plotAp, plotQuota, pressCoreUpgrade, previewMove, redResources, resourceLights,
  resourceSupply, rotate, rowOfB, sellBuilding, sellWarehouse,
  type Building, type MergeStep, type State,
} from './game';
import { View, drawMap, hitBuilding, hitPlot, preloadArt, setArtLoaded, RES_ICON, type Ghost } from './map';
import { Recorder, download, BUILD, type Rec } from './telemetry';

RULES.manualCoreUp = true; // 村庄中心满足条件时提示，玩家按一下升级

// ---------- 存档 ----------
const SAVE_KEY = 'merge-civ-v10-save';
const REC_KEY = 'merge-civ-v10-rec';
const RECS_KEY = 'merge-civ-v10-recs'; // 最近几局打完的记录
const PLAYER_KEY = 'merge-civ-player';
const lsGet = (k: string) => { try { return localStorage.getItem(k); } catch { return null; } };
const lsSet = (k: string, v: string) => { try { localStorage.setItem(k, v); return true; } catch { return false; } };

function loadState(): State | null {
  try {
    const raw = lsGet(SAVE_KEY);
    const x = raw ? (JSON.parse(raw) as State) : null;
    if (!x || !Array.isArray(x.buildings) || typeof x.rs !== 'number') return null;
    x.lives ??= RULES.lives;
    return x;
  } catch { return null; }
}
function loadRec(seed: number): Rec | undefined {
  try { const r = JSON.parse(lsGet(REC_KEY) ?? 'null') as Rec | null; return r && r.seed === seed ? r : undefined; } catch { return undefined; }
}
const oldRecs = (): Rec[] => { try { return JSON.parse(lsGet(RECS_KEY) ?? '[]') as Rec[]; } catch { return []; } };

let player = lsGet(PLAYER_KEY) ?? '';
let s: State = loadState() ?? newGame();
let rec = new Recorder(s, player, loadRec(s.seed));
let undo: string[] = [];
let sel: number | null = null;
let toast = '';
let toastT = 0;

function persist() {
  lsSet(SAVE_KEY, JSON.stringify(s));
  if (!lsSet(REC_KEY, JSON.stringify(rec.rec))) say('浏览器存储满了，记得导出试玩记录');
}
function archive() {
  const list = [rec.rec, ...oldRecs().filter((r) => r.startedAt !== rec.rec.startedAt)];
  while (list.length && !lsSet(RECS_KEY, JSON.stringify(list))) list.pop();
}
const say = (t: string) => { toast = t; toastT = Date.now(); };

// ---------- 小工具 ----------
const NAMES: Record<string, string> = { housing: '住房', food: '粮食', happy: '幸福', goods: '生活用品', ...Object.fromEntries(Object.entries(RES_INFO).map(([k, v]) => [k, v.name])) };
const roundNo = () => Math.floor((s.turn - 1) / RULES.turnsPerRound) + 1;
const fmt = (v: number) => (Math.abs(v) >= 10000 ? `${(v / 1000).toFixed(0)}k` : Math.abs(v) >= 1000 ? `${(v / 1000).toFixed(1)}k` : Math.abs(v) >= 10 ? v.toFixed(0) : v.toFixed(1));
const rowText = (r: Row) => Object.entries(r).filter(([, v]) => v).map(([k, v]) => `${RES_ICON[k] ?? k}${v! > 0 ? '+' : ''}${fmt(v!)}`).join(' ');
const famIcon = (fam: string) => (fam === 'core' ? '🏛️' : FAMILY[fam]?.icon ?? '?');
const esc = (t: string) => t.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

// ---------- 页面骨架 ----------
const app = document.getElementById('app')!;
app.innerHTML = `
  <header id="hdr"></header>
  <div id="res" class="lights"></div>
  <main>
    <div id="mapWrap">
      <canvas id="map"></canvas>
      <div class="mapBtns"><button data-act="buyMode" id="buyBtn" class="buyBtn" title="买地：点了以后地图上显示能买的地块">买地</button><button data-act="zoomIn" title="放大">＋</button><button data-act="zoomOut" title="缩小">－</button><button data-act="fit" title="看全图">⤢</button></div>
      <div class="mapHelp">拖动建筑移动 · R 旋转 · 拖空白处平移 · 滚轮缩放 · Ctrl+Z 撤销</div>
    </div>
    <aside id="side"></aside>
  </main>
  <div id="overlay"></div>
  <div id="toast"></div>`;
const canvas = document.getElementById('map') as HTMLCanvasElement;
const ctx = canvas.getContext('2d')!;
const wrap = document.getElementById('mapWrap')!;
const view = new View();
let cw = 0, ch = 0;
let fitted = false;
let buyMode = false; // 点「买地」按钮才显示能买的地块

function fitView() {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  const mark = (i: number) => { const px = (i % s.wp) * s.plot, py = Math.floor(i / s.wp) * s.plot; x0 = Math.min(x0, px); y0 = Math.min(y0, py); x1 = Math.max(x1, px + s.plot); y1 = Math.max(y1, py + s.plot); };
  s.owned.forEach((o, i) => o && mark(i));
  if (buyMode) buyablePlots(s).forEach(mark); // 买地时把能买的地块也放进来
  view.fit(x0, y0, x1, y1, cw, ch); // 平时只看自家地块，尽量放大
}
function setBuyMode(on: boolean) {
  if (on === buyMode) return;
  buyMode = on;
  rec.event(s, 'buyMode', { on });
  hoverPlot = null;
  fitView(); render();
}
new ResizeObserver(() => {
  const r = wrap.getBoundingClientRect();
  cw = Math.max(100, r.width); ch = Math.max(100, r.height);
  const dpr = window.devicePixelRatio || 1;
  canvas.width = Math.round(cw * dpr); canvas.height = Math.round(ch * dpr);
  canvas.style.width = `${cw}px`; canvas.style.height = `${ch}px`;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  if (!fitted) { fitView(); fitted = true; }
  paint();
}).observe(wrap);

// ---------- 地图绘制 ----------
let ghost: Ghost | null = null;
let hoverPlot: number | null = null;
let painting = false;
function paint() {
  if (painting) return;
  painting = true;
  requestAnimationFrame(() => {
    painting = false;
    const e = economy(s);
    const why = new Map<number, 'cap' | 'go' | 'room'>();
    for (const b of s.buildings) {
      if (b.core || why.has(b.id)) continue;
      const g = groupOf(s, b);
      if (g.length < 3) continue;
      const r = b.lvl + 1 > mergeCap(s) ? 'cap' : planMerge(s, b, 0, false) ? 'go' : 'room';
      for (const x of g) why.set(x.id, r);
    }
    const sb = sel != null ? byId(s, sel) : undefined;
    const grp = new Set(sb && !sb.core ? groupOf(s, sb).map((b) => b.id) : []);
    const full = ownedCount(s) >= plotQuota(s);
    const buyable = !buyMode ? [] : buyablePlots(s).map((i) => ({ i, ok: !full && s.ap >= plotAp(s) && !s.over, label: full ? '村庄中心升级后可买' : `买地 ${plotAp(s)} 点` }));
    const rows = new Map<number, Row>(s.buildings.map((b) => [b.id, rowOfB(b)]));
    drawMap(ctx, cw, ch, s, view, { sel, grp, why, run: e.run, rows, buyable, hoverPlot, ghost, dragging: ghost ? ghost.b.id : null });
  });
}
setArtLoaded(paint);
preloadArt();

// ---------- 页面其他部分 ----------
function render() {
  const e = economy(s);
  const sd = resourceSupply(s, e);
  const L = resourceLights(s, e);
  const reds = redResources(s, e);
  const next = CORE_LEVELS[s.coreLevel + 1];
  const lives = s.lives ?? 0;
  const bb = document.getElementById('buyBtn')!;
  bb.classList.toggle('on', buyMode);
  bb.textContent = buyMode ? '买完了' : `买地 ${plotAp(s)} 点`;
  const hearts = RULES.lives > 0 ? '♥'.repeat(Math.max(0, lives)) + '♡'.repeat(Math.max(0, RULES.lives - lives)) : '';
  const why = coreUpgradeBlock(s);
  document.getElementById('hdr')!.innerHTML = `
    <div class="era">${ERAS[s.era].name}<small>${CORE_LEVELS[s.coreLevel].name} Lv${s.coreLevel}</small></div>
    <div class="stat"><span>大回合</span><b>${roundNo()}</b></div>
    ${RULES.lives > 0 ? `<div class="stat lives ${lives <= 1 ? 'low' : ''}"><span>命</span><b>${hearts}</b></div>` : ''}
    <div class="stat"><span>行动力</span><b>${s.ap}</b><i>每大回合 +${apPerTurn(s) * RULES.turnsPerRound}</i></div>
    <div class="stat"><span>人口</span><b>${fmt(s.pop)}</b><i>安居 ${fmt(e.settled)}${next ? ` / 升级要 ${fmt(next.settled * (s.coreLevel + 1 >= 3 ? RULES.coreSettledMult : 1))}` : ''}</i></div>
    <div class="stat"><span>地块</span><b>${ownedCount(s)}/${plotQuota(s)}</b><i>最高合到 Lv${mergeCap(s)}</i></div>
    ${next ? `<div class="stat up ${why ? '' : 'ready'}"><span>村庄中心升级</span>${why ? `<i>${why}</i>` : `<button data-act="coreUp" class="primary">升到 Lv${s.coreLevel + 1} ${esc(CORE_LEVELS[s.coreLevel + 1].name)}</button>`}</div>` : ''}
    <div class="btns"><button data-act="newGame" id="newGame">新开一局</button></div>`;
  document.getElementById('res')!.innerHTML = Object.entries(sd).map(([k, v]) => {
    const r = v.sup / v.dem;
    const tip = v.stock != null
      ? `${NAMES[k]}：本回合产出 ${fmt(v.prod ?? 0)} + 库存 ${fmt(v.stock)} ÷ 3 = 供给 ${fmt(v.sup)}，需求 ${fmt(v.dem)}`
      : `${NAMES[k]}：供给 ${fmt(v.sup)}，需求 ${fmt(v.dem)}`;
    return `<div class="light ${L[k]}" title="${tip}"><span>${RES_ICON[k]} ${NAMES[k]}</span><b>${r > 99 ? '99+' : r.toFixed(2)}</b>${v.stock != null ? `<i>存 ${fmt(v.stock)}</i>` : ''}</div>`;
  }).join('');

  const deal = new Map<string, number>();
  for (const it of s.lastDeal ?? []) { const k = `${it.fam}|${it.lvl}`; deal.set(k, (deal.get(k) ?? 0) + 1); }
  const cap = RULES.warehouseSlots + RULES.warehouseSlotsPerEra * (s.era - 1);
  const b = sel != null ? byId(s, sel) : undefined;
  const recs = oldRecs();
  document.getElementById('side')!.innerHTML = `
    <section class="turn">
      <button data-act="end" class="end ${reds.length ? 'danger' : 'primary'}" ${s.over ? 'disabled' : ''}>结束回合 ▶</button>
      ${reds.length && RULES.lives > 0 ? `<p class="warn">现在结束会扣 1 条命：${reds.map((k) => `${RES_ICON[k]}${NAMES[k]}`).join('、')} 红灯</p>` : ''}
      <button data-act="undo" ${undo.length ? '' : 'disabled'}>↶ 撤销${undo.length ? ` (${undo.length})` : ''}</button>
      <small class="dim">只能撤销本大回合内的操作</small>
    </section>
    <section>
      <h3>本大回合发来的建筑</h3>
      <div class="chips">${[...deal].map(([k, n]) => { const [fam, l] = k.split('|'); return `<span class="chip">${famIcon(fam)} ${FAMILY[fam].name} Lv${l} ×${n}</span>`; }).join('') || '<span class="dim">没有</span>'}</div>
    </section>
    <section>
      <h3>仓库 <small>${s.warehouse.length}/${cap} 座 · 有空地会自动落地 · 点一下卖出</small></h3>
      <div class="chips">${s.warehouse.map((it, i) => `<button class="chip" data-act="sellWh" data-i="${i}" title="卖出">${famIcon(it.fam)} ${FAMILY[it.fam].name} Lv${it.lvl} ✕</button>`).join('') || '<span class="dim">空</span>'}</div>
    </section>
    <section><h3>选中</h3>${b ? selPanel(b, e.run[b.id] ?? 1) : '<p class="dim">点一下建筑看详情。建筑左上角是它消耗的资源，右上角是产出；左上角变红 = 原料不够、没满产。</p>'}</section>
    <section class="log"><h3>记录</h3>${s.log.slice(0, 14).map((l) => `<div>${esc(l)}</div>`).join('')}</section>
    <section class="rec">
      <h3>试玩记录 <small>版本 ${BUILD}</small></h3>
      <label>试玩人 <input id="player" value="${esc(player)}" placeholder="填名字" /></label>
      <div><button data-act="export">导出本局记录</button> <small class="dim">${rec.rec.events.length} 条操作 · 种子 ${s.seed}</small></div>
      ${recs.length ? `<div class="small">打完的局：${recs.map((r, i) => `<button class="link" data-act="exportOld" data-i="${i}">${esc(r.player || '无名')} ${r.startedAt.slice(5, 16).replace('T', ' ')}（${(r.summary?.rounds as number) ?? '?'} 回合）</button>`).join(' ')}</div>` : ''}
    </section>`;
  const ov = document.getElementById('overlay')!;
  if (s.over) {
    const sm = rec.rec.summary ?? {};
    ov.innerHTML = `<div class="over"><h2>Game Over</h2>
      <p>坚持到第 <b>${roundNo()}</b> 个大回合 · 最高建筑 Lv${sm.topLevel ?? '?'} · 村庄中心 Lv${s.coreLevel}</p>
      <p class="small">${((sm.livesLost as { round: number; reds: string[] }[]) ?? []).map((x) => `第 ${x.round} 大回合：${x.reds.map((k) => NAMES[k]).join('、')}红`).join('；')}</p>
      <p class="small dim">试玩记录已经自动下载，请发给 Rex。</p>
      <button data-act="export">再下载一次记录</button> <button data-act="restart" class="primary">再来一局</button></div>`;
    ov.className = 'show';
  } else { ov.innerHTML = ''; ov.className = ''; }
  const t = document.getElementById('toast')!;
  t.textContent = toast;
  t.className = toast && Date.now() - toastT < 3000 ? 'show' : '';
  document.getElementById('player')?.addEventListener('change', (ev) => {
    player = (ev.target as HTMLInputElement).value.trim();
    lsSet(PLAYER_KEY, player);
    rec.rec.player = player;
    persist();
  });
  paint();
}

function selPanel(b: Building, run: number) {
  const g = b.core ? [] : groupOf(s, b);
  const row = rowOfB(b);
  const nx = !b.core && b.lvl < mergeCap(s) ? rowOf(b.fam, b.lvl + 1) : null;
  return `<div class="selb"><b>${famIcon(b.core ? 'core' : b.fam)} ${esc(nameOfB(b))}</b> Lv${b.lvl} <span class="dim">${b.w}×${b.h}</span>
    <div>收支：${rowText(row)}${run < 0.999 ? ` <span class="neg">开工 ${(run * 100).toFixed(0)}%</span>` : ''}</div>
    ${nx ? `<div class="dim">合成 Lv${b.lvl + 1}：${rowText(nx)}</div>` : ''}
    ${b.core ? '' : `<div>移动 / 旋转 ${moveCost(b)} 点 · 相连同种同级 ${g.length} 座</div>
    <button data-act="rot">旋转 (R)</button> <button data-act="mergeHere" ${g.length >= 3 ? '' : 'disabled'}>原地合并</button> ${RULES.allowMapSell ? '<button data-act="sellB">卖出</button>' : ''}`}</div>`;
}

// ---------- 操作（每个都记录；成功的可以撤销） ----------
type Result = string | null | undefined | { err: string | null; merges?: MergeStep[] };
function act(type: string, args: Record<string, unknown>, f: () => Result, extra: Record<string, unknown> = {}) {
  if (s.over) return false;
  const snap = JSON.stringify(s);
  const ap0 = s.ap, n0 = s.buildings.length, lv0 = s.coreLevel;
  const r = f();
  const err = typeof r === 'string' ? r : r && typeof r === 'object' ? r.err : null;
  const merges = r && typeof r === 'object' ? r.merges ?? [] : [];
  if (err) {
    rec.event(s, type, { ...args, ...extra, ok: false, err });
    say(err);
    persist(); render();
    return false;
  }
  undo.push(snap);
  if (undo.length > 80) undo.shift();
  rec.event(s, type, {
    ...args, ...extra, ok: true, ap0, ap1: s.ap, dBuildings: s.buildings.length - n0,
    merges: merges.map((m) => ({ fam: m.fam, from: m.from, to: m.to, used: m.used, refund: m.refund, combo: m.combo })),
    ...(s.coreLevel !== lv0 ? { coreLevel: s.coreLevel } : {}),
  });
  if (merges.length) say(merges.map((m) => `合并 ${FAMILY[m.fam]?.name ?? ''} Lv${m.from}→Lv${m.to}${m.refund ? `，返还 ${m.refund} 点` : ''}`).join('；'));
  if (sel != null && !byId(s, sel)) sel = null;
  persist(); render();
  return true;
}
const bInfo = (b: Building) => ({ fam: b.fam, lvl: b.lvl, at: [b.x, b.y, b.w, b.h] });

function doUndo() {
  const snap = undo.pop();
  if (!snap || s.over) return;
  s = JSON.parse(snap) as State;
  rec.event(s, 'undo', {});
  sel = null;
  say('撤销了一步');
  persist(); render();
}

function doEnd() {
  if (s.over) return;
  const sum = rec.snapshot(s);
  rec.event(s, 'endTurn', { reds: sum.reds });
  const lives0 = s.lives ?? 0;
  const lv0 = s.coreLevel;
  endTurn(s);
  undo = [];
  rec.roundEnd(s, sum);
  if ((s.lives ?? 0) < lives0) say(`${sum.reds.map((k) => NAMES[k]).join('、')} 红灯，扣 1 条命${s.over ? '' : `，还剩 ${s.lives}`}`);
  else if (!coreUpgradeBlock(s) && s.coreLevel === lv0) say('村庄中心可以升级了，点上方按钮');
  if (s.over) { rec.finish(s); archive(); download(rec.rec); }
  if (sel != null && !byId(s, sel)) sel = null;
  persist(); render();
}

function restart() {
  if (!rec.rec.endedAt && rec.rec.events.length > 1) { rec.event(s, 'abandon', {}); rec.finish(s); archive(); }
  s = newGame();
  rec = new Recorder(s, player);
  undo = []; sel = null; buyMode = false;
  say('新的一局');
  fitView();
  persist(); render();
}

document.addEventListener('click', (ev) => {
  const el = (ev.target as HTMLElement).closest<HTMLElement>('[data-act]');
  if (!el) return;
  const a = el.dataset.act!;
  const b = sel != null ? byId(s, sel) : undefined;
  switch (a) {
    case 'end': doEnd(); break;
    case 'undo': doUndo(); break;
    case 'coreUp': act('coreUp', { to: s.coreLevel + 1 }, () => { const err = pressCoreUpgrade(s); if (!err) say(`村庄中心升到 Lv${s.coreLevel}`); return err; }); break;
    case 'rot': if (b) act('rotate', { id: b.id }, () => rotate(s, b.id), bInfo(b)); break;
    case 'mergeHere': if (b) act('mergeHere', { id: b.id }, () => { const r = move(s, b.id, b.x, b.y); return r.err || r.merges.length ? r : '没有可以合并的'; }, bInfo(b)); break;
    case 'sellB': if (b) { const info = bInfo(b); act('sellB', { id: b.id }, () => sellBuilding(s, b.id), info); } break;
    case 'sellWh': { const i = Number(el.dataset.i); const it = s.warehouse[i]; act('sellWh', { idx: i }, () => sellWarehouse(s, i), it ? { fam: it.fam, lvl: it.lvl } : {}); break; }
    case 'newGame':
      if (s.over || roundNo() <= 1 || el.dataset.sure) restart();
      else { el.dataset.sure = '1'; el.textContent = '再点一次确认放弃本局'; }
      break;
    case 'restart': restart(); break;
    case 'export': rec.event(s, 'export', {}); persist(); download(rec.rec); break;
    case 'exportOld': { const r = oldRecs()[Number(el.dataset.i)]; if (r) download(r); break; }
    case 'zoomIn': view.zoomAt(1.25, cw / 2, ch / 2); paint(); break;
    case 'zoomOut': view.zoomAt(0.8, cw / 2, ch / 2); paint(); break;
    case 'fit': fitView(); paint(); break;
    case 'buyMode': setBuyMode(!buyMode); break;
  }
});

// ---------- 地图上的拖动、点选、平移、缩放 ----------
interface Drag { id: number; sx: number; sy: number; offX: number; offY: number; moved: boolean; rot: boolean; tx: number; ty: number }
interface Pan { sx: number; sy: number; ox: number; oy: number; moved: boolean }
let drag: Drag | null = null;
let pan: Pan | null = null;
const local = (ev: PointerEvent | WheelEvent) => { const r = canvas.getBoundingClientRect(); return [ev.clientX - r.left, ev.clientY - r.top] as [number, number]; };

canvas.addEventListener('pointerdown', (ev) => {
  if (ev.button !== 0) return;
  const [x, y] = local(ev);
  canvas.setPointerCapture(ev.pointerId);
  const b = hitBuilding(s, view, x, y);
  if (b && !b.core && !s.over) {
    const [gx, gy] = view.toGrid(x, y);
    drag = { id: b.id, sx: x, sy: y, offX: gx - b.x, offY: gy - b.y, moved: false, rot: false, tx: b.x, ty: b.y };
  } else {
    pan = { sx: x, sy: y, ox: view.ox, oy: view.oy, moved: false };
    if (b) drag = { id: b.id, sx: x, sy: y, offX: 0, offY: 0, moved: false, rot: false, tx: b.x, ty: b.y }; // 村庄中心：只能点选
  }
});

function updateGhost(x: number, y: number) {
  if (!drag) return;
  const b = byId(s, drag.id)!;
  const w = drag.rot ? b.h : b.w, h = drag.rot ? b.w : b.h;
  const [gx, gy] = view.toGrid(x, y);
  const tx = Math.round(gx - drag.offX), ty = Math.round(gy - drag.offY);
  drag.tx = tx; drag.ty = ty;
  const ok = fits(s, tx, ty, w, h, new Set([b.id]));
  const c = moveCost(b);
  let label = ok ? `${c} 点` : '放不下';
  let good = ok && s.ap >= c;
  if (ok && s.ap < c) label = `行动力不够：要 ${c} 点`;
  else if (ok) {
    const p = previewMove(s, b.id, tx, ty, drag.rot);
    if (p.err) { label = p.err; good = false; }
    else if (p.merges.length) label = `${c} 点 · 合并 → Lv${p.merges[p.merges.length - 1].to}${p.merges.reduce((a, m) => a + m.refund, 0) ? `（返还 ${p.merges.reduce((a, m) => a + m.refund, 0)}）` : ''}`;
    else if (b.lvl + 1 > mergeCap(s) && wouldTouch3(b, tx, ty, w, h)) label = `${c} 点 · 已到合并上限 Lv${mergeCap(s)}，暂不合并`;
  }
  ghost = { b, x: tx, y: ty, w, h, ok: good, label };
  paint();
}
function wouldTouch3(b: Building, x: number, y: number, w: number, h: number) {
  const tmp = { ...b, x, y, w, h };
  const copy = { ...s, buildings: [...s.buildings.filter((o) => o.id !== b.id), tmp] } as State;
  return groupOf(copy, tmp).length >= 3;
}

let lastPtr: [number, number] = [0, 0];
canvas.addEventListener('pointermove', (ev) => {
  const [x, y] = local(ev);
  lastPtr = [x, y];
  if (drag && !byId(s, drag.id)?.core) {
    if (!drag.moved && Math.hypot(x - drag.sx, y - drag.sy) < 5) return;
    drag.moved = true;
    updateGhost(x, y);
    return;
  }
  if (pan) {
    if (!pan.moved && Math.hypot(x - pan.sx, y - pan.sy) < 5) return;
    pan.moved = true;
    view.ox = pan.ox + x - pan.sx; view.oy = pan.oy + y - pan.sy;
    paint();
    return;
  }
  const p = hitPlot(s, view, x, y);
  const hp = buyMode && p != null && buyablePlots(s).includes(p) ? p : null;
  canvas.style.cursor = hitBuilding(s, view, x, y) ? 'grab' : hp != null ? 'pointer' : 'default';
  if (hp !== hoverPlot) { hoverPlot = hp; paint(); }
});

canvas.addEventListener('pointerup', (ev) => {
  const [x, y] = local(ev);
  const d = drag, p = pan;
  drag = null; pan = null;
  if (d && d.moved) {
    ghost = null;
    const b = byId(s, d.id)!;
    sel = d.id;
    if (d.tx === b.x && d.ty === b.y && !d.rot) { rec.event(s, 'dragCancel', { id: d.id }); render(); return; }
    act('move', { id: d.id, x: d.tx, y: d.ty, rot: d.rot }, () => move(s, d.id, d.tx, d.ty, d.rot), bInfo(b));
    return;
  }
  if (p?.moved) return;
  if (d) { // 点了一下建筑
    sel = sel === d.id ? null : d.id;
    if (sel != null) { const b = byId(s, sel)!; rec.event(s, 'select', { id: sel, fam: b.fam, lvl: b.lvl }); }
    render();
    return;
  }
  const pl = hitPlot(s, view, x, y);
  if (buyMode && pl != null && buyablePlots(s).includes(pl)) {
    act('buyPlot', { i: pl }, () => buyPlot(s, pl), { cost: plotAp(s) });
    if (!buyablePlots(s).length) setBuyMode(false); else { fitView(); paint(); }
    return;
  }
  if (sel != null) { sel = null; render(); }
});
canvas.addEventListener('pointercancel', () => { drag = null; pan = null; ghost = null; paint(); });
canvas.addEventListener('wheel', (ev) => {
  ev.preventDefault();
  const [x, y] = local(ev);
  view.zoomAt(ev.deltaY < 0 ? 1.12 : 1 / 1.12, x, y);
  if (drag?.moved) updateGhost(x, y); else paint();
}, { passive: false });

window.addEventListener('keydown', (ev) => {
  if ((ev.target as HTMLElement).tagName === 'INPUT') return;
  if ((ev.ctrlKey || ev.metaKey) && (ev.key === 'z' || ev.key === 'Z')) { ev.preventDefault(); doUndo(); return; }
  if (ev.key === 'Escape' && drag) { drag = null; ghost = null; paint(); return; }
  if (ev.key === 'Escape' && buyMode) { setBuyMode(false); return; }
  if (ev.key !== 'r' && ev.key !== 'R') return;
  if (drag?.moved) {
    drag.rot = !drag.rot;
    [drag.offX, drag.offY] = [drag.offY, drag.offX];
    updateGhost(...lastPtr);
    return;
  }
  const b = sel != null ? byId(s, sel) : undefined;
  if (b && !b.core) act('rotate', { id: b.id }, () => rotate(s, b.id), bInfo(b));
});
setInterval(() => { const t = document.getElementById('toast'); if (t && Date.now() - toastT > 3000) t.className = ''; }, 500);
window.addEventListener('beforeunload', persist);

// 调试：控制台里 game() 看局面，rec() 看试玩记录
Object.assign(window, { game: () => s, rec: () => rec.rec, view });
persist();
render();
