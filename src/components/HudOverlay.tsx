import { Coins, Eye, Plus, RotateCcw, Shield, ShoppingBag, SlidersHorizontal, Smartphone, User, Volume2, VolumeX } from 'lucide-react';
import { HEROES, RECALL_DURATION, getItemById } from '../game/constants';
import { HERO_PORTRAITS } from '../game/portraits';
import type { CameraMode, HudSnapshot, SkillKey } from '../game/types';
import { Minimap } from './Minimap';

interface HudOverlayProps {
  snap: HudSnapshot;
  muted: boolean;
  onToggleMute: () => void;
  onSelectCamera: (mode: CameraMode) => void;
  onOpenShop: () => void;
  onOpenScoreboard: () => void;
  onMenu: () => void;
  onUpgradeSkill: (key: SkillKey) => void;
  onCastSkill: (key: SkillKey) => void;
  onRecall: () => void;
  onLockPointer: () => void;
  touchControlsEnabled: boolean;
  onToggleTouchControls: () => void;
  onOpenLayoutEditor: () => void;
}

function formatClock(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function HudOverlay({
  snap,
  muted,
  onToggleMute,
  onSelectCamera,
  onOpenShop,
  onOpenScoreboard,
  onMenu,
  onUpgradeSkill,
  onCastSkill,
  onRecall,
  onLockPointer,
  touchControlsEnabled,
  onToggleTouchControls,
  onOpenLayoutEditor,
}: HudOverlayProps) {
  const hero = HEROES[snap.playerHeroId];
  const hpPct = Math.max(0, Math.min(100, (snap.hp / Math.max(1, snap.maxHp)) * 100));
  const shieldPct = Math.max(0, Math.min(100, (snap.shield / Math.max(1, snap.maxHp)) * 100));
  const manaPct = Math.max(0, Math.min(100, (snap.mana / Math.max(1, snap.maxMana)) * 100));
  const expPct = Math.max(0, Math.min(100, (snap.exp / Math.max(1, snap.expToNext)) * 100));

  return (
    <div className="fixed inset-0 z-10 pointer-events-none overflow-hidden">
      {/* Screen damage / heal edge flashes */}
      {snap.damageFlash > 0.02 && (
        <div
          className="fixed inset-0 pointer-events-none"
          style={{
            boxShadow: `inset 0 0 110px rgba(239, 68, 68, ${snap.damageFlash * 0.65})`,
          }}
        />
      )}
      {snap.healFlash > 0.02 && (
        <div
          className="fixed inset-0 pointer-events-none"
          style={{
            boxShadow: `inset 0 0 90px rgba(16, 185, 129, ${snap.healFlash * 0.45})`,
          }}
        />
      )}
      {snap.cloakedRemaining > 0.05 && (
        <div
          className="fixed inset-0 pointer-events-none"
          style={{
            boxShadow: 'inset 0 0 130px rgba(99, 102, 241, 0.42), inset 0 0 42px rgba(34, 211, 238, 0.25)',
          }}
        />
      )}

      {/* Projected 3D HP bars above entities */}
      {snap.projectedBars.map((bar) => (
        <div
          key={bar.id}
          className="fixed pointer-events-none"
          style={{
            left: `${bar.x}px`,
            top: `${bar.y}px`,
            transform: 'translate(-50%, -100%)',
            width: `${bar.width}px`,
          }}
        >
          {(bar.kind === 'hero' || bar.kind === 'tower' || bar.kind === 'nexus' || bar.kind === 'boss' || bar.kind === 'monster') && bar.label && (
            <div className="flex items-center justify-center gap-1 text-[10px] font-medium text-white drop-shadow mb-0.5 whitespace-nowrap">
              {bar.level && <span className="text-amber-300 font-display">{bar.level}</span>}
              <span>{bar.label}</span>
              {bar.protected && (
                <span className="px-1 py-px rounded bg-cyan-950/90 border border-cyan-300/80 text-[8px] font-bold text-cyan-200 leading-none">
                  ป้องกัน
                </span>
              )}
              {bar.resetting && (
                <span className="px-1 py-px rounded bg-amber-950/95 border border-amber-300/90 text-[8px] font-bold text-amber-200 leading-none">
                  กำลังกลับจุดเกิด
                </span>
              )}
              {bar.stunned && <span className="text-yellow-300 font-bold">สตั๊น!</span>}
              {bar.corroded && <span className="text-teal-300 font-bold">กัดกร่อน</span>}
              {bar.revealed && <span className="text-cyan-300 font-bold">เปิดเผย!</span>}
            </div>
          )}
          <div
            className={`relative w-full rounded-sm bg-slate-950/90 overflow-hidden ${
              bar.resetting
                ? 'h-2.5 border border-amber-300/95'
                : bar.kind === 'boss'
                  ? 'h-2.5 border border-amber-400/85'
                  : bar.protected
                    ? 'h-2 border border-cyan-300/90'
                    : 'h-2 border border-slate-800'
            }`}
          >
            <div
              className={`h-full transition-none ${
                bar.kind === 'boss'
                  ? 'bg-gradient-to-r from-amber-500 to-purple-500'
                  : bar.kind === 'monster'
                    ? 'bg-amber-400'
                    : bar.team === 'blue'
                      ? 'bg-sky-400'
                      : 'bg-rose-500'
              }`}
              style={{ width: `${Math.round(bar.hpRatio * 100)}%` }}
            />
            {bar.shieldRatio > 0 && (
              <div
                className="absolute top-0 right-0 h-full bg-amber-200/80"
                style={{ width: `${Math.round(bar.shieldRatio * 100)}%` }}
              />
            )}
          </div>
        </div>
      ))}

      {/* Floating damage numbers */}
      {snap.floatingDamages.map((fn) => (
        <div
          key={fn.id}
          className="fixed pointer-events-none font-display font-bold animate-float-up tabular-nums drop-shadow"
          style={{
            left: `${fn.x}px`,
            top: `${fn.y}px`,
            color: fn.color,
            fontSize: fn.crit ? '20px' : '15px',
          }}
        >
          {fn.text}
        </div>
      ))}

      {/* Center Crosshair + Hitmarker */}
      {snap.alive && (
        <div className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-none">
          <div className="relative w-7 h-7 flex items-center justify-center">
            <span className={`w-1.5 h-1.5 rounded-full ${snap.towerWarning ? 'bg-rose-500' : 'bg-white'} shadow`} />
            <span className="absolute top-0 left-1/2 -translate-x-1/2 w-[2px] h-2 bg-white/85" />
            <span className="absolute bottom-0 left-1/2 -translate-x-1/2 w-[2px] h-2 bg-white/85" />
            <span className="absolute left-0 top-1/2 -translate-y-1/2 h-[2px] w-2 bg-white/85" />
            <span className="absolute right-0 top-1/2 -translate-y-1/2 h-[2px] w-2 bg-white/85" />
          </div>
          {snap.hitMarkerTick > 0 && (
            <div
              key={snap.hitMarkerTick}
              className="absolute left-1/2 top-1/2 w-5 h-5 pointer-events-none animate-hit-marker"
            >
              <span
                className={`block w-full h-full border-2 rotate-45 ${
                  snap.hitMarkerKill ? 'border-rose-400' : 'border-amber-300'
                }`}
              />
            </div>
          )}
        </div>
      )}

      {/* Subtle Tower Lock Warning */}
      {snap.towerWarning && snap.alive && (
        <div className="fixed left-1/2 top-[38%] -translate-x-1/2 text-xs font-display font-bold text-rose-300 bg-rose-950/85 border border-rose-500/70 px-3 py-1 rounded-md">
          ระวัง! ป้อมศัตรูกำลังเล็งคุณอยู่
        </div>
      )}

      {/* Umbra Cloak / Corrosion / Jungle Buffs / Nearby Ally Revive indicators */}
      {snap.alive &&
        (snap.cloakedRemaining > 0.05 ||
          snap.corrodedRemaining > 0.05 ||
          snap.blueBuffRemaining > 0.05 ||
          snap.redBuffRemaining > 0.05 ||
          snap.dragonBuffRemaining > 0.05 ||
          snap.baronBuffRemaining > 0.05 ||
          snap.nearReviveAllyName) && (
        <div className="fixed left-1/2 bottom-24 -translate-x-1/2 flex flex-wrap items-center justify-center gap-2">
          {snap.blueBuffRemaining > 0.05 && (
            <div className="px-2.5 py-1 rounded-md bg-sky-950/90 border border-sky-400/80 text-[11px] font-display font-semibold text-sky-200 tabular-nums">
              บัฟฟ้า {Math.ceil(snap.blueBuffRemaining)}วิ
            </div>
          )}
          {snap.redBuffRemaining > 0.05 && (
            <div className="px-2.5 py-1 rounded-md bg-orange-950/90 border border-orange-400/80 text-[11px] font-display font-semibold text-orange-200 tabular-nums">
              บัฟแดง {Math.ceil(snap.redBuffRemaining)}วิ
            </div>
          )}
          {snap.dragonBuffRemaining > 0.05 && (
            <div className="px-2.5 py-1 rounded-md bg-amber-950/90 border border-amber-400/80 text-[11px] font-display font-semibold text-amber-200 tabular-nums">
              บัฟมังกร {Math.ceil(snap.dragonBuffRemaining)}วิ
            </div>
          )}
          {snap.baronBuffRemaining > 0.05 && (
            <div className="px-2.5 py-1 rounded-md bg-purple-950/90 border border-purple-400/80 text-[11px] font-display font-semibold text-purple-200 tabular-nums">
              บัฟ Baron {Math.ceil(snap.baronBuffRemaining)}วิ
            </div>
          )}
          {snap.cloakedRemaining > 0.05 && (
            <div className="px-3 py-1 rounded-md bg-indigo-950/90 border border-cyan-400/70 text-[11px] font-display font-semibold text-cyan-200 tabular-nums">
              Umbra Cloak · พรางตัว {snap.cloakedRemaining.toFixed(1)}วิ
            </div>
          )}
          {snap.corrodedRemaining > 0.05 && (
            <div className="px-3 py-1 rounded-md bg-teal-950/90 border border-teal-400/70 text-[11px] font-display font-semibold text-teal-200 tabular-nums">
              ถูกกัดกร่อน {snap.corrodedRemaining.toFixed(1)}วิ
            </div>
          )}
          {snap.nearReviveAllyName && (
            <div className="px-3 py-1 rounded-md bg-emerald-950/90 border border-emerald-400/80 text-[11px] font-display font-semibold text-emerald-200">
              กด R (Umbra Cloak) เพื่อชุบชีวิต {snap.nearReviveAllyName}
            </div>
          )}
        </div>
      )}

      {/* Recall channel progress */}
      {snap.recallRemaining > 0 && (
        <div className="fixed left-1/2 bottom-36 -translate-x-1/2 w-60 bg-slate-950/90 border border-sky-400/70 rounded-lg p-2.5 text-center">
          <div className="text-xs text-sky-300 font-medium mb-1.5 tabular-nums">
            กำลังวาร์ปกลับฐาน ({snap.recallRemaining.toFixed(1)} วิ)
          </div>
          <div className="h-2 rounded bg-slate-800 overflow-hidden">
            <div
              className="h-full bg-sky-400"
              style={{ width: `${Math.round(((RECALL_DURATION - snap.recallRemaining) / RECALL_DURATION) * 100)}%` }}
            />
          </div>
        </div>
      )}

      {/* Event Banner */}
      {snap.eventBanner && (
        <div
          key={snap.eventBanner.id}
          className={`fixed left-1/2 top-24 px-6 py-2.5 rounded-xl border text-center shadow-2xl animate-banner-in ${
            snap.eventBanner.tone === 'blue'
              ? 'bg-sky-950/90 border-sky-400/80 text-sky-100'
              : snap.eventBanner.tone === 'red'
                ? 'bg-rose-950/90 border-rose-400/80 text-rose-100'
                : snap.eventBanner.tone === 'gold'
                  ? 'bg-amber-950/90 border-amber-400/80 text-amber-100'
                  : 'bg-slate-900/92 border-slate-600 text-slate-100'
          }`}
        >
          <div className="font-display font-bold text-lg leading-tight">{snap.eventBanner.title}</div>
          {snap.eventBanner.subtitle && (
            <div className="text-xs opacity-90 mt-0.5">{snap.eventBanner.subtitle}</div>
          )}
        </div>
      )}

      {/* Respawn spectator bar */}
      {!snap.alive && (
        <div className="fixed left-1/2 top-1/2 -translate-x-1/2 translate-y-10 bg-slate-950/90 border border-rose-500/70 rounded-xl px-6 py-3.5 text-center shadow-xl">
          <div className="font-display font-bold text-xl text-rose-400 tabular-nums">
            รอเกิดใหม่ {snap.respawnTimer} วินาที
          </div>
          <div className="text-xs text-slate-300 mt-1">
            {snap.spectatingName
              ? `กำลังดูกล้องเพื่อน: ${snap.spectatingName} · กด Space / ลูกศร เพื่อสลับ`
              : 'กำลังรอเกิดที่ฐาน...'}
          </div>
        </div>
      )}

      {/* Pointer lock click hint (desktop mouse mode only) */}
      {snap.alive && !snap.pointerLocked && !touchControlsEnabled && (
        <button
          onClick={onLockPointer}
          className="pointer-events-auto fixed left-1/2 bottom-28 -translate-x-1/2 px-3.5 py-1.5 rounded-md bg-slate-950/85 border border-slate-600 text-[11px] text-slate-200 hover:border-amber-400 cursor-pointer"
        >
          {snap.cameraMode === 'first'
            ? 'คลิกหน้าจอเพื่อหมุนกล้องมุมมองบุคคลที่ 1 (กด V สลับมุมมอง)'
            : 'คลิกหน้าจอเพื่อหมุนกล้องมุมมองบุคคลที่ 3 (ลูกกลิ้งซูม · กด V สลับมุมมอง)'}
        </button>
      )}

      {/* Top Center Scoreboard Strip */}
      <div
        className={`fixed flex items-center rounded-xl bg-slate-950/88 border border-slate-700/90 shadow-lg ${
          touchControlsEnabled
            ? 'top-2 left-2 sm:left-1/2 sm:-translate-x-1/2 gap-2 px-2.5 py-1'
            : 'top-3 left-1/2 -translate-x-1/2 gap-4 px-5 py-2'
        }`}
      >
        {/* Blue side */}
        <div className="flex items-center gap-1.5 sm:gap-2.5">
          <div className={touchControlsEnabled ? 'w-10 hidden sm:block' : 'w-20'}>
            <div className="flex items-center justify-end gap-0.5 text-[9px] text-sky-300 mb-0.5 tabular-nums whitespace-nowrap">
              {snap.blueNexusProtected && <Shield className="w-2.5 h-2.5 text-cyan-300 shrink-0" />}
              <span>ป้อม {snap.blueTowersLeft}</span>
            </div>
            <div
              className={`h-1.5 bg-slate-800 rounded overflow-hidden ${
                snap.blueNexusProtected ? 'ring-1 ring-cyan-300/70' : ''
              }`}
            >
              <div
                className="h-full bg-sky-400"
                style={{ width: `${Math.round((snap.blueNexusHp / snap.blueNexusMaxHp) * 100)}%` }}
              />
            </div>
          </div>
          <span
            className={`font-display font-bold text-sky-400 tabular-nums ${
              touchControlsEnabled ? 'text-lg' : 'text-2xl'
            }`}
          >
            {snap.blueKills}
          </span>
        </div>

        {/* Clock & wave */}
        <div className="text-center px-1.5 sm:px-2 border-x border-slate-800">
          <div
            className={`font-display font-bold text-white tabular-nums ${
              touchControlsEnabled ? 'text-xs' : 'text-sm'
            }`}
          >
            {formatClock(snap.matchTime)}
          </div>
          <div className="text-[9px] text-slate-400 tabular-nums whitespace-nowrap">
            {touchControlsEnabled ? `${snap.nextWaveIn}วิ` : `มินเนียน ${snap.nextWaveIn}วิ`}
          </div>
        </div>

        {/* Red side */}
        <div className="flex items-center gap-1.5 sm:gap-2.5">
          <span
            className={`font-display font-bold text-rose-400 tabular-nums ${
              touchControlsEnabled ? 'text-lg' : 'text-2xl'
            }`}
          >
            {snap.redKills}
          </span>
          <div className={touchControlsEnabled ? 'w-10 hidden sm:block' : 'w-20'}>
            <div className="flex items-center justify-start gap-0.5 text-[9px] text-rose-300 mb-0.5 tabular-nums whitespace-nowrap">
              <span>ป้อม {snap.redTowersLeft}</span>
              {snap.redNexusProtected && <Shield className="w-2.5 h-2.5 text-amber-300 shrink-0" />}
            </div>
            <div
              className={`h-1.5 bg-slate-800 rounded overflow-hidden ${
                snap.redNexusProtected ? 'ring-1 ring-amber-300/75' : ''
              }`}
            >
              <div
                className="h-full bg-rose-500"
                style={{ width: `${Math.round((snap.redNexusHp / snap.redNexusMaxHp) * 100)}%` }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Top Left Kill Feed (desktop) */}
      <div
        className={`fixed top-3 left-3 flex flex-col gap-1.5 max-w-[260px] ${
          touchControlsEnabled ? 'hidden sm:flex top-[184px] max-w-[180px]' : ''
        }`}
      >
        {snap.killFeed.slice(0, touchControlsEnabled ? 2 : 5).map((k) => (
          <div
            key={k.id}
            className={`px-2.5 py-1 rounded-md text-[11px] font-medium border bg-slate-950/85 ${
              k.team === 'blue' ? 'border-sky-500/60 text-sky-200' : 'border-rose-500/60 text-rose-200'
            }`}
          >
            {k.text}
          </div>
        ))}
      </div>

      {/* Top Right K/D/A + Quick actions */}
      <div className={`fixed flex flex-col items-end gap-1.5 ${touchControlsEnabled ? 'top-2 right-2' : 'top-3 right-3 gap-2'}`}>
        <div
          className={`pointer-events-auto flex items-center gap-1.5 rounded-lg bg-slate-950/88 border border-slate-700/90 tabular-nums ${
            touchControlsEnabled ? 'px-2 py-0.5 text-[10px]' : 'px-3 py-1.5 text-xs gap-2'
          }`}
        >
          <span className="text-white font-display font-semibold">
            {snap.kills} / {snap.deaths} / {snap.assists}
          </span>
          <span className="text-slate-600">·</span>
          <span className="text-slate-300">CS {snap.cs}</span>
        </div>

        <div className="pointer-events-auto flex items-center gap-1">
          {/* 2-mode camera switcher: 1st-Person / 3rd-Person (hotkey V) */}
          <div
            className="flex items-center p-0.5 rounded-md bg-slate-950/88 border border-slate-700"
            role="group"
            aria-label="สลับมุมมองกล้อง (V)"
          >
            <button
              onClick={() => onSelectCamera('first')}
              title="มุมมองบุคคลที่ 1 (กด V เพื่อสลับ)"
              className={`rounded text-[11px] font-medium flex items-center gap-1 cursor-pointer transition-colors whitespace-nowrap ${
                touchControlsEnabled ? 'p-1' : 'px-2 py-1'
              } ${
                snap.cameraMode === 'first'
                  ? 'bg-sky-500 text-slate-950 font-semibold'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <Eye className="w-3.5 h-3.5" />
              {!touchControlsEnabled && <span>บุคคลที่ 1</span>}
            </button>
            <button
              onClick={() => onSelectCamera('third')}
              title="มุมมองบุคคลที่ 3 (กด V เพื่อสลับ)"
              className={`rounded text-[11px] font-medium flex items-center gap-1 cursor-pointer transition-colors whitespace-nowrap ${
                touchControlsEnabled ? 'p-1' : 'px-2 py-1'
              } ${
                snap.cameraMode === 'third'
                  ? 'bg-sky-500 text-slate-950 font-semibold'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <User className="w-3.5 h-3.5" />
              {!touchControlsEnabled && <span>บุคคลที่ 3</span>}
            </button>
          </div>

          <button
            onClick={onOpenShop}
            className={`rounded-md bg-slate-950/88 border border-slate-700 hover:border-amber-400 text-[11px] text-amber-300 cursor-pointer flex items-center gap-1 ${
              touchControlsEnabled ? 'p-1.5' : 'px-2.5 py-1.5'
            }`}
            title="ร้านค้า (P)"
            aria-label="ร้านค้า"
          >
            <ShoppingBag className="w-3.5 h-3.5" />
            {!touchControlsEnabled && <span>ร้านค้า (P)</span>}
          </button>
          <button
            onClick={onOpenScoreboard}
            className={`rounded-md bg-slate-950/88 border border-slate-700 hover:border-slate-500 text-[11px] text-slate-200 cursor-pointer ${
              touchControlsEnabled ? 'px-1.5 py-1 font-display font-bold' : 'px-2.5 py-1.5'
            }`}
            title="คะแนน (Tab)"
          >
            {touchControlsEnabled ? 'TAB' : 'คะแนน (Tab)'}
          </button>
          <button
            onClick={onToggleTouchControls}
            data-touch-toggle="hud"
            className={`p-1.5 rounded-md border cursor-pointer ${
              touchControlsEnabled
                ? 'bg-sky-950/90 border-sky-400 text-sky-200'
                : 'bg-slate-950/88 border-slate-700 hover:border-sky-400 text-slate-300'
            }`}
            title={touchControlsEnabled ? 'ปิดปุ่มสัมผัส' : 'เปิดปุ่มสัมผัส'}
            aria-label="เปิดหรือปิดปุ่มสัมผัส"
            aria-pressed={touchControlsEnabled}
          >
            <Smartphone className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={onOpenLayoutEditor}
            data-open-hud-editor="hud"
            className="p-1.5 rounded-md bg-slate-950/88 border border-amber-500/50 hover:border-amber-300 text-amber-200 cursor-pointer"
            title="ปรับตำแหน่งปุ่ม"
            aria-label="ปรับตำแหน่งปุ่ม"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={onToggleMute}
            className="p-1.5 rounded-md bg-slate-950/88 border border-slate-700 hover:border-slate-500 text-slate-200 cursor-pointer"
            aria-label="เปิดหรือปิดเสียง"
          >
            {muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
          </button>
          <button
            onClick={onMenu}
            className="p-1.5 rounded-md bg-slate-950/88 border border-slate-700 hover:border-rose-400 text-slate-200 cursor-pointer"
            title="กลับเมนูหลัก"
            aria-label="กลับเมนูหลัก"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Bottom Left (desktop) / Top Left compact (touch mode): Hero Portrait / HP / Mana / Level */}
      <div
        className={`fixed rounded-xl bg-slate-950/90 border border-slate-700/90 shadow-lg flex items-center ${
          touchControlsEnabled
            ? 'top-[62px] sm:top-2 left-2 w-[158px] sm:w-[196px] p-1.5 gap-2'
            : 'bottom-3 left-3 w-80 p-3 gap-3'
        }`}
      >
        {/* Cropped circular hero avatar matching attached model sheets */}
        <div
          className={`relative rounded-full border-2 border-amber-400 overflow-hidden shrink-0 ${
            touchControlsEnabled ? 'w-10 h-10' : 'w-14 h-14'
          }`}
          style={{ backgroundColor: HERO_PORTRAITS[snap.playerHeroId].bg }}
        >
          <svg
            viewBox={HERO_PORTRAITS[snap.playerHeroId].viewBox}
            preserveAspectRatio="xMidYMid slice"
            className="w-full h-full block"
            aria-label={hero.title}
          >
            <image
              href={HERO_PORTRAITS[snap.playerHeroId].href}
              width={HERO_PORTRAITS[snap.playerHeroId].width}
              height={HERO_PORTRAITS[snap.playerHeroId].height}
            />
          </svg>
          <span
            className={`absolute bottom-0 right-0 rounded-tl-md bg-amber-400 text-slate-950 font-display font-bold flex items-center justify-center tabular-nums ${
              touchControlsEnabled ? 'w-4 h-4 text-[9px]' : 'w-5 h-5 text-[10px]'
            }`}
          >
            {snap.level}
          </span>
        </div>

        <div className="flex-1 min-w-0">
          <div className={`flex items-center justify-between ${touchControlsEnabled ? 'mb-0.5' : 'mb-1.5'}`}>
            <div className="min-w-0">
              <div
                className={`font-display font-bold text-white leading-tight truncate ${
                  touchControlsEnabled ? 'text-[11px]' : 'text-sm'
                }`}
              >
                {hero.title}
              </div>
              {!touchControlsEnabled && (
                <div className="text-[10px] text-slate-400 truncate">
                  {snap.inBase ? 'กำลังฟื้นฟูที่ฐาน' : `AD ${snap.stats.damage} · เกราะ ${snap.stats.armor}`}
                </div>
              )}
            </div>
          </div>

          {/* HP Bar */}
          <div className="relative h-4 rounded bg-slate-800 border border-slate-700 overflow-hidden mb-1">
            <div className="h-full bg-emerald-500 transition-none" style={{ width: `${hpPct}%` }} />
            {shieldPct > 0 && (
              <div className="absolute top-0 right-0 h-full bg-amber-200/80" style={{ width: `${shieldPct}%` }} />
            )}
            <div className="absolute inset-0 flex items-center justify-center text-[10px] font-display font-bold text-white drop-shadow tabular-nums">
              {snap.hp} / {snap.maxHp} {snap.shield > 0 ? `(+${snap.shield})` : ''}
            </div>
          </div>

          {/* Mana Bar */}
          <div className="relative h-3 rounded bg-slate-800 border border-slate-700 overflow-hidden mb-1">
            <div className="h-full bg-sky-500 transition-none" style={{ width: `${manaPct}%` }} />
            <div className="absolute inset-0 flex items-center justify-center text-[9px] font-display font-semibold text-white drop-shadow tabular-nums">
              {snap.mana} / {snap.maxMana}
            </div>
          </div>

          {/* EXP Bar */}
          <div className="h-1.5 rounded bg-slate-800 overflow-hidden">
            <div className="h-full bg-amber-400" style={{ width: `${expPct}%` }} />
          </div>
        </div>
      </div>

      {/* Bottom Center: Skills Q / E / R + Recall B (hidden in touch mode where draggable buttons are active) */}
      <div
        className={`pointer-events-auto fixed bottom-3 left-1/2 -translate-x-1/2 items-end gap-2 px-3 py-2.5 rounded-xl bg-slate-950/90 border border-slate-700/90 shadow-lg ${
          touchControlsEnabled ? 'hidden' : 'flex'
        }`}
      >
        {/* RMB indicator */}
        <div className="relative w-12 h-14 rounded-lg bg-slate-900 border border-slate-700 flex flex-col items-center justify-center text-center">
          <span className="text-[9px] text-slate-400 font-display">RMB</span>
          <span className="text-[10px] text-slate-200 font-medium leading-tight px-0.5 truncate w-full">
            รอง
          </span>
          {snap.rmbCooldown > 0.05 && (
            <div className="absolute inset-0 rounded-lg bg-slate-950/80 flex items-center justify-center font-display font-bold text-xs text-white tabular-nums">
              {snap.rmbCooldown.toFixed(1)}
            </div>
          )}
        </div>

        {(['q', 'e', 'r'] as SkillKey[]).map((k, idx) => {
          const def = hero.skills[k];
          const st = snap.skills[k];
          const onCd = st.cooldownRemaining > 0.05;
          const noMana = snap.mana < def.manaCost;
          const maxLvl = k === 'r' ? 3 : 5;
          const rReqLevel = st.level === 0 ? 1 : st.level === 1 ? 6 : 11;
          const canUpgrade =
            snap.skillPoints > 0 && st.level < maxLvl && (k !== 'r' || snap.level >= rReqLevel);
          return (
            <div key={k} className="relative flex flex-col items-center">
              {canUpgrade && (
                <button
                  onClick={() => onUpgradeSkill(k)}
                  className="mb-1 w-7 h-5 rounded bg-amber-400 hover:bg-amber-300 text-slate-950 flex items-center justify-center cursor-pointer"
                  title={`อัปเกรดสกิล ${k.toUpperCase()} (กด ${idx + 1})`}
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              )}
              <button
                onClick={() => onCastSkill(k)}
                className={`relative w-14 h-14 rounded-lg border flex flex-col items-center justify-center p-1 cursor-pointer transition-colors overflow-hidden ${
                  k === 'r' ? 'border-amber-400/80' : 'border-slate-600'
                } ${noMana ? 'bg-slate-900 opacity-65' : 'bg-slate-900 hover:bg-slate-800'}`}
                title={`${def.name}: ${def.description}`}
              >
                <span className="absolute top-0.5 left-1 z-20 font-display font-bold text-[10px] text-white uppercase leading-none drop-shadow">
                  {k.toUpperCase()}
                </span>
                <span className="absolute top-0.5 right-1 z-10 text-[9px] text-sky-300 tabular-nums leading-none">
                  {def.manaCost}
                </span>
                <span
                  className="w-3 h-3 rounded-sm mt-1 mb-0.5"
                  style={{ backgroundColor: def.color }}
                />
                <span className="text-[9px] text-slate-200 leading-tight truncate w-full text-center">
                  {def.shortTag}
                </span>
                <span className="absolute bottom-0.5 left-1 z-10 text-[8px] text-amber-300 tabular-nums leading-none">
                  L{st.level}
                </span>

                {onCd && (
                  <div className="absolute inset-0 z-10 bg-slate-950/78 flex items-center justify-center font-display font-bold text-sm text-white tabular-nums">
                    {Math.ceil(st.cooldownRemaining)}
                  </div>
                )}
              </button>
            </div>
          );
        })}

        {/* Recall B */}
        <button
          onClick={onRecall}
          className="relative w-12 h-14 rounded-lg bg-slate-900 border border-sky-500/60 hover:bg-slate-800 flex flex-col items-center justify-center cursor-pointer"
          title="วาร์ปกลับฐาน (B)"
        >
          <span className="font-display font-bold text-xs text-sky-300">B</span>
          <span className="text-[9px] text-slate-300">กลับฐาน</span>
        </button>
      </div>

      {/* Bottom Right (desktop) / Compact top-right corner strip (touch mode): Gold + Items + Minimap */}
      {touchControlsEnabled ? (
        <div className="fixed top-[132px] sm:top-[80px] left-2 flex items-center gap-2 pointer-events-auto">
          <Minimap entities={snap.minimap} visionCircles={snap.minimapVision} size={82} />
          <div className="flex flex-col gap-1">
            <button
              onClick={onOpenShop}
              className="flex items-center gap-1 px-2 py-1 rounded-md bg-slate-950/90 border border-amber-400/70 text-amber-300 font-display font-bold text-xs tabular-nums cursor-pointer"
            >
              <Coins className="w-3.5 h-3.5" />
              <span>{snap.gold}</span>
            </button>
          </div>
        </div>
      ) : (
        <div className="fixed bottom-3 right-3 flex items-end gap-2.5">
          <div className="pointer-events-auto flex flex-col items-end gap-2">
            <button
              onClick={onOpenShop}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-950/90 border border-amber-400/70 text-amber-300 font-display font-bold text-sm tabular-nums hover:bg-slate-900 cursor-pointer"
            >
              <Coins className="w-4 h-4" />
              <span>{snap.gold}</span>
            </button>

            <div className="grid grid-cols-3 gap-1 p-1.5 rounded-lg bg-slate-950/90 border border-slate-700">
              {Array.from({ length: 6 }).map((_, idx) => {
                const it = snap.items[idx] ? getItemById(snap.items[idx]) : undefined;
                return (
                  <div
                    key={idx}
                    title={it?.name ?? 'ช่องว่าง'}
                    className="w-7 h-7 rounded border border-slate-700 flex items-center justify-center text-[10px] font-bold text-slate-950"
                    style={{ backgroundColor: it ? it.color : 'rgba(15,23,42,0.8)' }}
                  >
                    {it ? it.name.slice(0, 1) : ''}
                  </div>
                );
              })}
            </div>
          </div>

          <Minimap entities={snap.minimap} visionCircles={snap.minimapVision} size={152} />
        </div>
      )}
    </div>
  );
}
