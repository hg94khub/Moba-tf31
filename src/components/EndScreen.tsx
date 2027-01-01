import { Trophy, RotateCcw, Home } from 'lucide-react';
import type { HudSnapshot } from '../game/types';

interface EndScreenProps {
  snap: HudSnapshot;
  onReplay: () => void;
  onMenu: () => void;
}

function formatClock(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function EndScreen({ snap, onReplay, onMenu }: EndScreenProps) {
  const win = snap.winner === 'blue';
  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-slate-950/80">
      <div className="w-full max-w-xl rounded-2xl bg-slate-900 border border-slate-700 p-7 text-center shadow-2xl">
        <div
          className={`w-16 h-16 mx-auto rounded-2xl flex items-center justify-center mb-4 ${
            win ? 'bg-amber-400 text-slate-950' : 'bg-rose-500/20 text-rose-400 border border-rose-500/40'
          }`}
        >
          <Trophy className="w-8 h-8" />
        </div>

        <h1 className={`font-display font-bold text-4xl mb-1 ${win ? 'text-amber-300' : 'text-rose-400'}`}>
          {win ? 'ชัยชนะ!' : 'พ่ายแพ้'}
        </h1>
        <p className="text-sm text-slate-300 mb-6">
          {win ? 'ทีมน้ำเงินทำลาย Nexus ฝั่งแดงได้สำเร็จ' : 'Nexus ของทีมน้ำเงินถูกทำลายแล้ว'}
        </p>

        <div className="grid grid-cols-3 gap-3 mb-6 p-4 rounded-xl bg-slate-950/75 border border-slate-800 tabular-nums">
          <div>
            <div className="text-xs text-slate-400 mb-1">สกอร์ทีม</div>
            <div className="font-display font-bold text-xl">
              <span className="text-sky-400">{snap.blueKills}</span>
              <span className="text-slate-600 mx-1">:</span>
              <span className="text-rose-400">{snap.redKills}</span>
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-400 mb-1">ผลงานของคุณ</div>
            <div className="font-display font-bold text-xl text-white">
              {snap.kills}/{snap.deaths}/{snap.assists}
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-400 mb-1">เวลาแข่งขัน</div>
            <div className="font-display font-bold text-xl text-amber-300">{formatClock(snap.matchTime)}</div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-3">
          <button
            onClick={onReplay}
            className="flex items-center gap-2 px-6 py-2.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-display font-bold text-sm cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            <span>เล่นอีกครั้ง</span>
          </button>
          <button
            onClick={onMenu}
            className="flex items-center gap-2 px-6 py-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 font-medium text-sm cursor-pointer"
          >
            <Home className="w-4 h-4" />
            <span>กลับเมนูหลัก</span>
          </button>
        </div>
      </div>
    </div>
  );
}
