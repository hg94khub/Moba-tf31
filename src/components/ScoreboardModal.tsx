import { getItemById } from '../game/constants';
import type { ScoreboardEntry } from '../game/types';

interface ScoreboardModalProps {
  entries: ScoreboardEntry[];
  blueKills: number;
  redKills: number;
  onClose?: () => void;
}

function TeamTable({ title, accent, rows }: { title: string; accent: string; rows: ScoreboardEntry[] }) {
  return (
    <div>
      <div className="flex items-center justify-between mb-2">
        <h3 className={`font-display font-bold text-sm ${accent}`}>{title}</h3>
      </div>
      <div className="overflow-x-auto rounded-lg border border-slate-800">
        <table className="w-full text-xs text-left">
          <thead className="bg-slate-950 text-slate-400">
            <tr>
              <th className="py-2 px-3 font-medium">ผู้เล่น</th>
              <th className="py-2 px-2 font-medium text-center">Lv</th>
              <th className="py-2 px-2 font-medium text-center">K / D / A</th>
              <th className="py-2 px-2 font-medium text-center">CS</th>
              <th className="py-2 px-2 font-medium text-right">ทอง</th>
              <th className="py-2 px-3 font-medium">ไอเทม</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/80">
            {rows.map((r) => (
              <tr
                key={r.id}
                className={r.isPlayer ? 'bg-amber-400/10 text-white' : 'bg-slate-900/70 text-slate-200'}
              >
                <td className="py-2 px-3">
                  <div className="font-semibold flex items-center gap-2">
                    <span>{r.name}</span>
                    {!r.alive && (
                      <span className="text-[11px] text-rose-400 tabular-nums">({r.respawnTimer}วิ)</span>
                    )}
                  </div>
                  <div className="text-[11px] text-slate-400">{r.heroName}</div>
                </td>
                <td className="py-2 px-2 text-center tabular-nums font-semibold">{r.level}</td>
                <td className="py-2 px-2 text-center tabular-nums">
                  {r.kills} / {r.deaths} / {r.assists}
                </td>
                <td className="py-2 px-2 text-center tabular-nums">{r.cs}</td>
                <td className="py-2 px-2 text-right tabular-nums text-amber-300">{r.gold}</td>
                <td className="py-2 px-3">
                  <div className="flex items-center gap-1">
                    {Array.from({ length: 6 }).map((_, idx) => {
                      const it = r.items[idx] ? getItemById(r.items[idx]) : undefined;
                      return (
                        <span
                          key={idx}
                          title={it?.name}
                          className="w-5 h-5 rounded-sm border border-slate-700 inline-flex items-center justify-center text-[9px] font-bold text-slate-950"
                          style={{ backgroundColor: it ? it.color : 'rgba(15,23,42,0.75)' }}
                        >
                          {it ? it.name.slice(0, 1) : ''}
                        </span>
                      );
                    })}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function ScoreboardModal({ entries, blueKills, redKills, onClose }: ScoreboardModalProps) {
  const blue = entries.filter((e) => e.team === 'blue');
  const red = entries.filter((e) => e.team === 'red');

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-slate-950/75" onClick={onClose}>
      <div
        className="w-full max-w-4xl rounded-xl bg-slate-900 border border-slate-700 shadow-2xl p-5 space-y-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <h2 className="font-display font-bold text-lg text-white">ตารางคะแนนการแข่งขัน</h2>
          <div className="font-display font-bold text-lg tabular-nums">
            <span className="text-sky-400">{blueKills}</span>
            <span className="text-slate-500 mx-2">vs</span>
            <span className="text-rose-400">{redKills}</span>
          </div>
        </div>

        <TeamTable title="ทีมน้ำเงิน (ฝ่ายเรา)" accent="text-sky-400" rows={blue} />
        <TeamTable title="ทีมแดง (ศัตรู)" accent="text-rose-400" rows={red} />

        {onClose && (
          <div className="flex justify-end">
            <button
              onClick={onClose}
              className="px-4 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs cursor-pointer"
            >
              ปิด (Tab)
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
