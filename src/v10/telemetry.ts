// 试玩记录（2026-12-03 Rex：要，尽量详细；导出 JSON，不传服务器）。
// 每局一份：局信息 + 每个操作（带参数，可用 scripts/replay.ts 按种子重放）+ 每个大回合结束时的局面摘要。
import { CORE, MERGE, RULES } from './data';
import { economy, freeCells, ownedCount, redResources, resourceLights, resourceSupply, type State, type Stats } from './game';

declare const __BUILD__: string;
export const BUILD = typeof __BUILD__ === 'string' ? __BUILD__ : 'dev';

export interface Ev { t: number; rt: number; round: number; type: string; [k: string]: unknown }
export interface RoundSum {
  round: number; ms: number; actions: number; undos: number;
  pop: number; settled: number; coreLevel: number; era: number;
  res: Record<string, { sup: number; dem: number; light: string; stock?: number; prod?: number }>;
  reds: string[]; livesBefore: number; livesAfter: number;
  apLeft: number; warehouse: number; buildings: number; byLevel: Record<number, number>; freeCells: number; plots: number;
  stats: Partial<Record<keyof Stats | string, number>>; // 本大回合的统计增量
  deal?: { fam: string; lvl: number }[]; // 结算后下一大回合发来的建筑
}
export interface Rec {
  v: 1; build: string; player: string; seed: number;
  startedAt: string; endedAt?: string; ua: string; screen: [number, number];
  rules: { RULES: unknown; MERGE: unknown; CORE: unknown };
  events: Ev[]; rounds: RoundSum[];
  summary?: Record<string, unknown>;
}

const r1 = (x: number) => Math.round(x * 10) / 10;
const round = (s: State) => Math.floor((s.turn - 1) / RULES.turnsPerRound) + 1;
const numStats = (st: Stats) => Object.fromEntries(Object.entries(st).filter(([, v]) => typeof v === 'number')) as Record<string, number>;

export class Recorder {
  rec: Rec;
  private t0: number;
  private roundT0: number;
  private roundActions = 0;
  private roundUndos = 0;
  private statsAtRound: Record<string, number>;

  constructor(s: State, player: string, old?: Rec) {
    this.rec = old ?? {
      v: 1, build: BUILD, player, seed: s.seed,
      startedAt: new Date().toISOString(), ua: navigator.userAgent, screen: [window.innerWidth, window.innerHeight],
      rules: JSON.parse(JSON.stringify({ RULES, MERGE, CORE })),
      events: [], rounds: [],
    };
    this.t0 = Date.now() - (old?.events.at(-1)?.t ?? 0);
    this.roundT0 = Date.now();
    this.statsAtRound = numStats(s.stats);
    if (!old) this.event(s, 'start', { deal: s.lastDeal ?? [] });
  }

  event(s: State, type: string, data: Record<string, unknown> = {}) {
    const now = Date.now();
    this.rec.events.push({ t: now - this.t0, rt: now - this.roundT0, round: round(s), type, ...data });
    if (!['start', 'roundEnd', 'gameOver', 'select', 'export'].includes(type)) this.roundActions++;
    if (type === 'undo') this.roundUndos++;
  }

  /** 按“结束回合”之前调用：记下被判定的局面 */
  snapshot(s: State) {
    const e = economy(s);
    const sd = resourceSupply(s, e), L = resourceLights(s, e);
    const res: RoundSum['res'] = {};
    for (const [k, v] of Object.entries(sd)) res[k] = { sup: r1(v.sup), dem: r1(v.dem), light: L[k], ...(v.stock != null ? { stock: r1(v.stock), prod: r1(v.prod ?? 0) } : {}) };
    const byLevel: Record<number, number> = {};
    for (const b of s.buildings) if (!b.core) byLevel[b.lvl] = (byLevel[b.lvl] ?? 0) + 1;
    return {
      round: round(s), ms: Date.now() - this.roundT0, actions: this.roundActions, undos: this.roundUndos,
      pop: r1(s.pop), settled: r1(e.settled), coreLevel: s.coreLevel, era: s.era, res,
      reds: redResources(s, e), livesBefore: s.lives ?? 0, livesAfter: s.lives ?? 0,
      apLeft: s.ap, warehouse: s.warehouse.length, buildings: s.buildings.length - 1, byLevel, freeCells: freeCells(s), plots: ownedCount(s),
      stats: {},
    } as RoundSum;
  }

  /** 结束回合之后调用 */
  roundEnd(s: State, sum: RoundSum) {
    sum.livesAfter = s.lives ?? 0;
    const now = numStats(s.stats);
    for (const [k, v] of Object.entries(now)) { const d = v - (this.statsAtRound[k] ?? 0); if (d) sum.stats[k] = r1(d); }
    sum.deal = (s.lastDeal ?? []).map((it) => ({ fam: it.fam, lvl: it.lvl }));
    this.rec.rounds.push(sum);
    this.event(s, 'roundEnd', { reds: sum.reds, lostLife: sum.livesAfter < sum.livesBefore, lives: sum.livesAfter });
    this.statsAtRound = now;
    this.roundT0 = Date.now();
    this.roundActions = 0;
    this.roundUndos = 0;
  }

  finish(s: State) {
    if (this.rec.endedAt) return;
    this.rec.endedAt = new Date().toISOString();
    const top = s.buildings.reduce((m, b) => (b.core ? m : Math.max(m, b.lvl)), 0);
    const K = RULES.turnsPerRound;
    const lvRound = (L: number) => (s.stats.lvTurn[L] ? Math.ceil((s.stats.lvTurn[L] - 1) / K) || 1 : null);
    this.rec.summary = {
      rounds: round(s), over: s.over, topLevel: top, coreLevel: s.coreLevel, era: s.era, pop: Math.round(s.pop),
      firstLv6: lvRound(6), firstLv8: lvRound(8), firstLv10: lvRound(10),
      livesLost: this.rec.rounds.filter((r) => r.livesAfter < r.livesBefore).map((r) => ({ round: r.round, reds: r.reds })),
      mergesPerRound: r1(s.stats.merges / Math.max(1, round(s) - 1)),
      totalMs: Date.now() - this.t0,
      undos: this.rec.events.filter((e) => e.type === 'undo').length,
      stats: numStats(s.stats),
    };
    this.event(s, 'gameOver', {});
  }
}

export function download(rec: Rec) {
  const name = `mergeciv_${(rec.player || 'anon').replace(/[^\w一-龥-]/g, '')}_${rec.startedAt.slice(0, 16).replace(/[:T]/g, '')}_${rec.seed}.json`;
  const url = URL.createObjectURL(new Blob([JSON.stringify(rec)], { type: 'application/json' }));
  const a = document.createElement('a');
  a.href = url; a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
