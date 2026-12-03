// 按试玩记录重放一局：用记录里的规则快照和随机种子开局，按顺序重做每个成功的操作，
// 每个大回合结束时和记录里的摘要核对（人口、行动力、命），最后打印每个大回合的局面。
// 用法：npx tsx scripts/replay.ts 记录.json [--quiet]
import { readFileSync } from 'node:fs';
import { CORE, MERGE, RULES } from '../src/v10/data';
import { buyPlot, endTurn, move, newGame, pressCoreUpgrade, rotate, sellBuilding, sellWarehouse, byId, type State } from '../src/v10/game';
import type { Rec } from '../src/v10/telemetry';

const [file, flag] = process.argv.slice(2);
if (!file) { console.log('用法：npx tsx scripts/replay.ts 记录.json'); process.exit(1); }
const rec = JSON.parse(readFileSync(file, 'utf8')) as Rec;
const deepAssign = (dst: Record<string, unknown>, src: Record<string, unknown>) => {
  for (const [k, v] of Object.entries(src)) {
    if (v && typeof v === 'object' && !Array.isArray(v) && dst[k] && typeof dst[k] === 'object') deepAssign(dst[k] as Record<string, unknown>, v as Record<string, unknown>);
    else dst[k] = v;
  }
};
const R = rec.rules as { RULES: Record<string, unknown>; MERGE: Record<string, unknown>; CORE: Record<string, unknown> };
deepAssign(RULES as unknown as Record<string, unknown>, R.RULES);
deepAssign(MERGE as unknown as Record<string, unknown>, R.MERGE);
deepAssign(CORE as unknown as Record<string, unknown>, R.CORE);

let s: State = newGame({ seed: rec.seed });
const undo: string[] = [];
let bad = 0, n = 0, ri = 0;
const quiet = flag === '--quiet';
for (const e of rec.events) {
  const a = e as Record<string, unknown>;
  if (a.ok === false) continue;
  const snap = JSON.stringify(s);
  let did = true;
  switch (e.type) {
    case 'move': move(s, a.id as number, a.x as number, a.y as number, a.rot as boolean); break;
    case 'rotate': rotate(s, a.id as number); break;
    case 'mergeHere': { const b = byId(s, a.id as number); if (b) move(s, b.id, b.x, b.y); break; }
    case 'buyPlot': buyPlot(s, a.i as number); break;
    case 'sellWh': sellWarehouse(s, a.idx as number); break;
    case 'sellB': sellBuilding(s, a.id as number); break;
    case 'coreUp': pressCoreUpgrade(s); break;
    case 'undo': { const u = undo.pop(); if (u) s = JSON.parse(u); did = false; break; }
    case 'endTurn': {
      const sum = rec.rounds[ri++];
      const pop = Math.round(s.pop * 10) / 10;
      const ok = sum && Math.abs(sum.pop - pop) < 0.11 && sum.apLeft === s.ap;
      if (!ok) { bad++; console.log(`✗ 第 ${sum?.round} 大回合对不上：记录 人口 ${sum?.pop} 行动力 ${sum?.apLeft}，重放 人口 ${pop} 行动力 ${s.ap}`); }
      endTurn(s);
      undo.length = 0;
      if (sum && (s.lives ?? 0) !== sum.livesAfter) { bad++; console.log(`✗ 第 ${sum.round} 大回合命数对不上：记录 ${sum.livesAfter}，重放 ${s.lives}`); }
      if (!quiet && sum) console.log(`第 ${String(sum.round).padStart(3)} 大回合  用时 ${(sum.ms / 1000).toFixed(0).padStart(4)}s  操作 ${String(sum.actions).padStart(3)}  撤销 ${sum.undos}  人口 ${sum.pop}  命 ${sum.livesBefore}→${sum.livesAfter}${sum.reds.length ? `  红：${sum.reds.join('、')}` : ''}`);
      did = false;
      break;
    }
    default: did = false;
  }
  if (did) { undo.push(snap); n++; }
}
console.log(`\n${rec.player || '无名'} · 版本 ${rec.build} · 种子 ${rec.seed}：重放 ${n} 个操作、${ri} 个大回合，${bad ? `有 ${bad} 处对不上` : '全部对上'}。局末 第 ${Math.floor((s.turn - 1) / RULES.turnsPerRound) + 1} 大回合，命 ${s.lives}，${s.over ? 'Game Over' : '还没结束'}`);
process.exit(bad ? 1 : 0);
