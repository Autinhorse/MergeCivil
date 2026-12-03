// 汇总试玩记录，口径和 sim10.ts 一样，方便和高手机器人对比。
// 用法：npx tsx scripts/playtest-report.ts 记录1.json 记录2.json ...（或一个装记录的目录）
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import type { Rec } from '../src/v10/telemetry';

const files = process.argv.slice(2).flatMap((p) => (statSync(p).isDirectory() ? readdirSync(p).filter((f) => f.endsWith('.json')).map((f) => join(p, f)) : [p]));
if (!files.length) { console.log('用法：npx tsx scripts/playtest-report.ts 记录.json ...'); process.exit(1); }
const recs = files.map((f) => JSON.parse(readFileSync(f, 'utf8')) as Rec);
const NAMES: Record<string, string> = { housing: '住房', food: '粮食', happy: '幸福', goods: '生活用品', wood: '木', stone: '石', copper: '铜', iron: '铁', coal: '煤', power: '电' };
const pct = (a: number, b: number) => (b ? `${Math.round((a / b) * 100)}%` : '—');
const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : NaN);
const f1 = (x: number) => (Number.isFinite(x) ? x.toFixed(1) : '—');

console.log('| 试玩人 | 版本 | 大回合 | 结束 | 丢命（大回合：红的资源） | 每大回合合并 | 最高等级 | 首次 Lv6 / 8 / 10 | 每大回合用时 | 撤销 |');
console.log('|---|---|---|---|---|---|---|---|---|---|');
for (const r of recs) {
  const sm = (r.summary ?? {}) as Record<string, unknown>;
  const rounds = r.rounds.length;
  const merges = r.rounds.reduce((a, x) => a + (x.stats.merges ?? 0), 0);
  const lost = r.rounds.filter((x) => x.livesAfter < x.livesBefore).map((x) => `${x.round}：${x.reds.map((k) => NAMES[k] ?? k).join('、')}`).join('；') || '—';
  const top = Math.max(0, ...r.rounds.map((x) => Math.max(0, ...Object.keys(x.byLevel).map(Number))));
  console.log(`| ${r.player || '无名'} | ${r.build} | ${rounds} | ${r.endedAt ? (sm.over ? 'Game Over' : '放弃') : '没打完'} | ${lost} | ${f1(merges / Math.max(1, rounds))} | Lv${(sm.topLevel as number) ?? top} | ${sm.firstLv6 ?? '—'} / ${sm.firstLv8 ?? '—'} / ${sm.firstLv10 ?? '—'} | ${f1(avg(r.rounds.map((x) => x.ms / 1000)))}s | ${r.events.filter((e) => e.type === 'undo').length} |`);
}

// 压力曲线：和模拟器一样按大回合分段，看有黄 / 有红 / 两项红的比例
const seg = [[1, 10], [11, 30], [31, 60], [61, 999]] as const;
console.log('\n压力曲线（所有记录合在一起）：');
for (const [a, b] of seg) {
  const xs = recs.flatMap((r) => r.rounds.filter((x) => x.round >= a && x.round <= b));
  if (!xs.length) continue;
  const lights = xs.map((x) => Object.values(x.res).map((v) => v.light));
  const y = lights.filter((l) => l.some((v) => v !== 'g')).length;
  const red = lights.filter((l) => l.includes('r')).length;
  const red2 = lights.filter((l) => l.filter((v) => v === 'r').length >= 2).length;
  console.log(`  大回合 ${a}–${b === 999 ? '' : b}：${xs.length} 个，有黄 ${pct(y, xs.length)}，有红 ${pct(red, xs.length)}，两红 ${pct(red2, xs.length)}`);
}
// 哪些资源最常红
const cnt: Record<string, number> = {};
let tot = 0;
for (const r of recs) for (const x of r.rounds) { tot++; for (const [k, v] of Object.entries(x.res)) if (v.light === 'r') cnt[k] = (cnt[k] ?? 0) + 1; }
console.log(`\n各资源红灯的大回合占比：${Object.entries(cnt).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${NAMES[k] ?? k} ${pct(v, tot)}`).join('，') || '没有'}`);
// 操作分布
const ops: Record<string, number> = {};
for (const r of recs) for (const e of r.events) ops[e.type] = (ops[e.type] ?? 0) + 1;
console.log(`操作次数：${Object.entries(ops).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${v}`).join('，')}`);
const fails: Record<string, number> = {};
for (const r of recs) for (const e of r.events) if ((e as Record<string, unknown>).ok === false) { const k = String((e as Record<string, unknown>).err); fails[k] = (fails[k] ?? 0) + 1; }
if (Object.keys(fails).length) console.log(`失败的操作（原因）：${Object.entries(fails).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${v}`).join('，')}`);
