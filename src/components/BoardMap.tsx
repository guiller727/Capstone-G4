import { navigate, type Page } from '../lib/router';
import type { Stats } from '../lib/utils';
import { cx } from '../lib/utils';

const AREA_PAGE: Record<string, Page> = {
  paper: 'paper', hardware: 'hardware', software: 'software', tasks: 'tasks', testing: 'testing', milestones: 'milestones',
};

/**
 * The project drawn as a circuit board: each work area is an IC wired to the
 * centre chip, and each trace carries "signal" in proportion to that area's progress.
 */
export function BoardMap({ stats }: { stats: Stats }) {
  const areas = stats.areas;
  const left = areas.slice(0, 3);
  const right = areas.slice(3, 6);
  const W = 820, H = 330;
  const MW = 214, MH = 72;
  const mcu = { x: 340, y: 95, w: 140, h: 140 };
  const rows = [28, 129, 230];

  const module = (a: (typeof areas)[number], i: number, side: 'l' | 'r') => {
    const x = side === 'l' ? 30 : W - 30 - MW;
    const y = rows[i];
    const ym = y + MH / 2;
    const yt = mcu.y + 35 + i * 35;
    const x0 = side === 'l' ? x + MW : x;
    const x3 = side === 'l' ? mcu.x : mcu.x + mcu.w;
    const dir = side === 'l' ? 1 : -1;
    const x1 = x0 + dir * 28;
    const x2 = x1 + dir * Math.min(Math.abs(yt - ym), 40);
    const d = `M${x0},${ym} H${x1} L${x2},${yt} H${x3}`;
    const ref = `U${areas.indexOf(a) + 1}`;
    const full = a.pct >= 100;
    return (
      <g key={a.key} className="cursor-pointer" onClick={() => navigate(AREA_PAGE[a.key])} role="link" aria-label={`${a.label}: ${a.pct}% complete`}>
        <path d={d} fill="none" stroke="#2B4663" strokeWidth="3" />
        <path d={d} fill="none" stroke="#20C997" strokeWidth="3" pathLength={100} strokeDasharray={`${a.total ? a.pct : 0} 100`}
          className="board-signal" />
        <circle cx={x1} cy={ym} r="4" fill="#101C2C" stroke="#20C997" strokeOpacity="0.6" strokeWidth="2" />
        <circle cx={x2} cy={yt} r="4" fill="#101C2C" stroke="#20C997" strokeOpacity="0.6" strokeWidth="2" />
        {/* pins */}
        {[0, 1, 2, 3, 4].map((p) => (
          <rect key={p} x={x + 22 + p * 38} y={y - 5} width="12" height="5" rx="1" fill="#C9D3DE" opacity="0.55" />
        ))}
        {[0, 1, 2, 3, 4].map((p) => (
          <rect key={`b${p}`} x={x + 22 + p * 38} y={y + MH} width="12" height="5" rx="1" fill="#C9D3DE" opacity="0.55" />
        ))}
        <rect x={x} y={y} width={MW} height={MH} rx="6" fill="#172739" stroke={full ? '#20C997' : '#2B4663'} strokeWidth="1.5"
          className="transition-colors hover:fill-[#1F344C]" />
        <circle cx={x + 10} cy={y + 10} r="2.5" fill="#D9E021" opacity="0.8" />
        <text x={x + 20} y={y + 26} fill="#20C997" fontSize="12" fontFamily="Chakra Petch" fontWeight="600">{ref}</text>
        <text x={x + 44} y={y + 26} fill="#E8EEF5" fontSize="15" fontFamily="Archivo" fontWeight="500">{a.label}</text>
        <text x={x + MW - 14} y={y + 50} fill="#FFFFFF" fontSize="22" fontFamily="Chakra Petch" fontWeight="600" textAnchor="end">{a.total ? `${a.pct}%` : '—'}</text>
        <text x={x + 20} y={y + 50} fill="#8FA3B8" fontSize="12" fontFamily="Archivo">
          {a.key === 'hardware' ? `${stats.procurement.tracked - stats.procurement.needed}/${stats.procurement.tracked} items` : `${a.done}/${a.total}`}
        </text>
        <rect x={x + 20} y={y + 59} width={MW - 40} height="4" rx="2" fill="#2B4663" />
        <rect x={x + 20} y={y + 59} width={((MW - 40) * a.pct) / 100} height="4" rx="2" fill="#20C997" />
      </g>
    );
  };

  return (
    <>
      {/* Desktop / tablet: full board */}
      <div className="bg-circuit relative hidden overflow-hidden rounded-2xl border border-navy-700 md:block">
        <style>{`.board-signal{animation:board-signal 1.4s cubic-bezier(.3,.7,.2,1) both}
          @keyframes board-signal{from{stroke-dasharray:0 100}}
          @media (prefers-reduced-motion: reduce){.board-signal{animation:none}}`}</style>
        <svg viewBox={`0 0 ${W} ${H}`} className="block h-auto w-full" role="img" aria-label={`Overall project completion ${stats.overall}%`}>
          {/* fiducials */}
          {[[14, 14], [W - 14, 14], [14, H - 14], [W - 14, H - 14]].map(([cx_, cy], i) => (
            <g key={i}><circle cx={cx_} cy={cy} r="6" fill="none" stroke="#C9D3DE" strokeOpacity="0.35" /><circle cx={cx_} cy={cy} r="2.5" fill="#C9D3DE" fillOpacity="0.5" /></g>
          ))}
          {left.map((a, i) => module(a, i, 'l'))}
          {right.map((a, i) => module(a, i, 'r'))}
          {/* MCU */}
          {Array.from({ length: 6 }).map((_, i) => (
            <g key={i} fill="#C9D3DE" opacity="0.55">
              <rect x={mcu.x + 18 + i * 19} y={mcu.y - 6} width="9" height="6" rx="1" />
              <rect x={mcu.x + 18 + i * 19} y={mcu.y + mcu.h} width="9" height="6" rx="1" />
            </g>
          ))}
          <rect x={mcu.x} y={mcu.y} width={mcu.w} height={mcu.h} rx="10" fill="#0A121D" stroke="#20C997" strokeOpacity="0.7" strokeWidth="2" />
          <circle cx={mcu.x + 14} cy={mcu.y + 14} r="3" fill="#20C997" />
          <text x={mcu.x + mcu.w / 2} y={mcu.y + 82} textAnchor="middle" fill="#FFFFFF" fontSize="46" fontFamily="Chakra Petch" fontWeight="600">
            {stats.overall}%
          </text>
          <text x={mcu.x + mcu.w / 2} y={mcu.y + 108} textAnchor="middle" fill="#8FA3B8" fontSize="13" fontFamily="Archivo">overall progress</text>
        </svg>
      </div>

      {/* Phone: compact board */}
      <div className="bg-circuit overflow-hidden rounded-2xl border border-navy-700 p-3 md:hidden">
        <div className="mb-3 flex items-center gap-4 rounded-xl border border-pcb-500/60 bg-navy-950 px-4 py-3">
          <span className="font-display text-4xl font-semibold text-white tnum">{stats.overall}%</span>
          <span className="text-sm leading-tight text-slate-400">overall<br />progress</span>
        </div>
        <div className="grid grid-cols-2 gap-2">
          {areas.map((a, i) => (
            <button key={a.key} onClick={() => navigate(AREA_PAGE[a.key])}
              className={cx('rounded-lg border bg-navy-800 p-3 text-left', a.pct >= 100 ? 'border-pcb-500' : 'border-navy-600')}>
              <span className="flex items-baseline justify-between gap-2">
                <span className="font-display text-xs font-semibold text-pcb-400">U{i + 1}</span>
                <span className="font-display text-lg font-semibold text-white tnum">{a.total ? `${a.pct}%` : '—'}</span>
              </span>
              <span className="mt-0.5 block truncate text-[13px] text-slate-200">{a.label}</span>
              <span className="mt-2 block h-1 rounded bg-navy-600"><span className="block h-1 rounded bg-pcb-500" style={{ width: `${a.pct}%` }} /></span>
            </button>
          ))}
        </div>
      </div>
    </>
  );
}
