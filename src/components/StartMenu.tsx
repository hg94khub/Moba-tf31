import { useEffect, useRef, useState } from 'react';
import {
  Check,
  Coins,
  Crosshair,
  Lock,
  LogOut,
  Orbit,
  Play,
  RotateCcw,
  Shield,
  ShieldCheck,
  ShoppingBag,
  SlidersHorizontal,
  Smartphone,
  Sparkles,
  Swords,
  Syringe,
  UserCircle2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { type AuthUser, getSkinPrice, isSkinOwned } from '../game/cashCatalog';
import { DIFFICULTY_CONFIG, HERO_LIST, getItemById } from '../game/constants';
import {
  BUILD_PRESETS,
  HERO_DIFFICULTY_META,
  LOBBY_LANES,
  computeHeroStatBars,
  getHeroRecommendedPreset,
  getSkillInspectorItems,
  normalizeHeroIndex,
  type BuildPresetId,
  type InspectSkillKey,
  type LobbyLaneId,
  type PreviewMode,
} from '../game/heroSelect';
import { HERO_PORTRAITS } from '../game/portraits';
import {
  RARITY_META,
  getHeroSkins,
  getSkinById,
} from '../game/skins';
import type { Difficulty, HeroId } from '../game/types';
import { HeroPreviewCanvas } from './HeroPreviewCanvas';

interface StartMenuProps {
  user: AuthUser | null;
  isGuest: boolean;
  selectedHero: HeroId;
  selectedSkinId: string;
  difficulty: Difficulty;
  muted: boolean;
  couponBalance: number;
  ownedSkins: string[];
  pendingRequestCount: number;
  onSelectHero: (h: HeroId) => void;
  onSelectSkin: (heroId: HeroId, skinId: string) => void;
  onSelectDifficulty: (d: Difficulty) => void;
  onToggleMute: () => void;
  onOpenCashShop: (tab?: 'topup' | 'skins' | 'history') => void;
  onOpenAdmin: () => void;
  touchControlsEnabled: boolean;
  onToggleTouchControls: () => void;
  onOpenLayoutEditor: () => void;
  onLogout: () => void;
  onStart: () => void;
  onUiClick?: () => void;
  initialLane?: LobbyLaneId;
  initialBuildPreset?: BuildPresetId;
  onSelectLane?: (lane: LobbyLaneId) => void;
  onSelectBuildPreset?: (preset: BuildPresetId) => void;
}

function heroIcon(id: HeroId, cls = 'w-4 h-4') {
  if (id === 'gunner') return <Crosshair className={cls} />;
  if (id === 'mage') return <Sparkles className={cls} />;
  if (id === 'wisp') return <Syringe className={cls} />;
  if (id === 'blade') return <Swords className={cls} />;
  return <Shield className={cls} />;
}

export function StartMenu({
  user,
  isGuest,
  selectedHero,
  selectedSkinId,
  difficulty,
  muted,
  couponBalance,
  ownedSkins,
  pendingRequestCount,
  onSelectHero,
  onSelectSkin,
  onSelectDifficulty,
  onToggleMute,
  onOpenCashShop,
  onOpenAdmin,
  touchControlsEnabled,
  onToggleTouchControls,
  onOpenLayoutEditor,
  onLogout,
  onStart,
  onUiClick,
  initialLane,
  initialBuildPreset,
  onSelectLane,
  onSelectBuildPreset,
}: StartMenuProps) {
  const isAdmin = user?.role === 'admin';
  const [inspectSkill, setInspectSkill] = useState<InspectSkillKey>('q');
  const [previewMode, setPreviewMode] = useState<PreviewMode>('front');
  const [selectedLane, setSelectedLane] = useState<LobbyLaneId>(initialLane ?? 'mid');
  const [selectedPreset, setSelectedPreset] = useState<BuildPresetId>(
    () => initialBuildPreset ?? getHeroRecommendedPreset(selectedHero)
  );
  const prevHeroRef = useRef<HeroId>(selectedHero);
  const [isDesktop, setIsDesktop] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 1024 : true
  );

  // Track viewport breakpoint so only ONE 3D WebGL HeroPreviewCanvas mounts at a time
  useEffect(() => {
    const mq = window.matchMedia('(min-width: 1024px)');
    const sync = () => setIsDesktop(mq.matches);
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);

  // Sync recommended build preset only when player actively switches hero (preserve saved preset on mount)
  useEffect(() => {
    if (prevHeroRef.current !== selectedHero) {
      prevHeroRef.current = selectedHero;
      const rec = getHeroRecommendedPreset(selectedHero);
      setSelectedPreset(rec);
      onSelectBuildPreset?.(rec);
    }
  }, [selectedHero, onSelectBuildPreset]);

  const activeIdx = Math.max(0, HERO_LIST.findIndex((h) => h.id === selectedHero));
  const activeHero = HERO_LIST[activeIdx] ?? HERO_LIST[0];
  const heroSkins = getHeroSkins(activeHero.id);
  const activeSkin = getSkinById(activeHero.id, selectedSkinId);
  const activeAccent = activeSkin.isDefault ? activeHero.accentColor : activeSkin.palette.accent;
  const activeMeta = HERO_DIFFICULTY_META[activeHero.id];
  const statRows = computeHeroStatBars(activeHero, HERO_LIST);
  const skillItems = getSkillInspectorItems(activeHero);
  const activeSkill = skillItems.find((s) => s.key === inspectSkill) ?? skillItems[1];
  const activePreset = BUILD_PRESETS.find((p) => p.id === selectedPreset) ?? BUILD_PRESETS[0];

  // Keyboard navigation: arrows cycle heroes, Enter/Space starts match
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const inInteractive =
        target?.tagName === 'BUTTON' ||
        target?.tagName === 'INPUT' ||
        target?.tagName === 'SELECT' ||
        target?.tagName === 'TEXTAREA';

      if (e.code === 'ArrowLeft' || e.code === 'ArrowUp') {
        e.preventDefault();
        const nextIdx = normalizeHeroIndex(activeIdx, -1, HERO_LIST.length);
        onSelectHero(HERO_LIST[nextIdx].id);
        onUiClick?.();
      } else if (e.code === 'ArrowRight' || e.code === 'ArrowDown') {
        e.preventDefault();
        const nextIdx = normalizeHeroIndex(activeIdx, 1, HERO_LIST.length);
        onSelectHero(HERO_LIST[nextIdx].id);
        onUiClick?.();
      } else if ((e.code === 'Enter' || e.code === 'Space') && !inInteractive) {
        e.preventDefault();
        onStart();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeIdx, onSelectHero, onStart, onUiClick]);

  const handleSelectHero = (id: HeroId) => {
    if (id !== selectedHero) {
      onSelectHero(id);
      onUiClick?.();
    }
  };

  const handleTogglePreview = (mode: PreviewMode) => {
    if (mode !== previewMode) {
      setPreviewMode(mode);
      onUiClick?.();
    }
  };

  const handleSelectSkill = (key: InspectSkillKey) => {
    if (key !== inspectSkill) {
      setInspectSkill(key);
      onUiClick?.();
    }
  };

  const handleSelectLane = (lane: LobbyLaneId) => {
    if (lane !== selectedLane) {
      setSelectedLane(lane);
      onSelectLane?.(lane);
      onUiClick?.();
    }
  };

  const handleSelectPreset = (preset: BuildPresetId) => {
    if (preset !== selectedPreset) {
      setSelectedPreset(preset);
      onSelectBuildPreset?.(preset);
      onUiClick?.();
    }
  };

  const handleSelectDifficulty = (d: Difficulty) => {
    if (d !== difficulty) {
      onSelectDifficulty(d);
      onUiClick?.();
    }
  };

  return (
    <div className="fixed inset-0 z-20 overflow-y-auto overflow-x-hidden lg:h-[100dvh] lg:overflow-hidden bg-[#040712]">
      {/* Full-bleed dark arena backdrop with vignette & hero rim lighting */}
      <div
        className="pointer-events-none fixed inset-0"
        style={{
          background:
            'radial-gradient(ellipse 90% 80% at 44% 52%, rgba(15,23,42,0.55) 0%, rgba(5,10,24,0.88) 62%, rgba(2,4,10,0.98) 100%)',
        }}
      />
      <div
        className="pointer-events-none fixed inset-0 transition-all duration-300"
        style={{
          background: `radial-gradient(ellipse 48% 58% at 42% 46%, ${activeAccent}2e 0%, transparent 66%), radial-gradient(ellipse 36% 24% at 42% 84%, rgba(245,158,11,0.14) 0%, transparent 72%)`,
        }}
      />
      {/* Subtle arena diagonal rim lines */}
      <div
        className="pointer-events-none fixed inset-0 opacity-30"
        style={{
          backgroundImage:
            'linear-gradient(115deg, transparent 0%, transparent 38%, rgba(245,158,11,0.09) 38.4%, transparent 39%), linear-gradient(65deg, transparent 0%, transparent 56%, rgba(56,189,248,0.08) 56.3%, transparent 57%)',
        }}
      />

      {/* Full-bleed Desktop 3D Hero Showcase Layer (interactive drag-to-orbit anywhere on open stage) */}
      {isDesktop && (
        <div className="fixed inset-0 z-0">
          <HeroPreviewCanvas
            heroId={activeHero.id}
            skinId={activeSkin.id}
            heroTitle={activeHero.title}
            accentColor={activeHero.accentColor}
            previewMode={previewMode}
            offsetForLobby
            onUserOrbit={() => {
              if (previewMode !== 'orbit') setPreviewMode('orbit');
            }}
          />
        </div>
      )}

      {/* Foreground Lobby Chrome */}
      <div className="relative z-10 min-h-[100dvh] lg:h-[100dvh] w-full flex flex-col justify-between pointer-events-none">
        {/* TOP COMPACT BAR */}
        <header
          className="pointer-events-auto shrink-0 h-12 px-4 lg:px-5 flex items-center justify-between gap-4 border-b border-amber-500/20"
          style={{
            background:
              'linear-gradient(180deg, rgba(4,8,20,0.92) 0%, rgba(4,8,20,0.68) 100%)',
          }}
        >
          <div className="flex items-center gap-3 min-w-0">
            <h1 className="font-display text-lg sm:text-xl font-bold text-amber-50 tracking-wide whitespace-nowrap shrink-0">
              ศึกป้อมปราการ FPS
            </h1>
            <span className="hidden sm:inline-block h-4 w-px bg-amber-400/35 shrink-0" aria-hidden="true" />
            <span className="hidden sm:inline-flex items-center text-xs font-display font-semibold text-amber-300/90 tracking-wider whitespace-nowrap shrink-0">
              5v5 MOBA · DRAFT LOBBY
            </span>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {/* Active user or Guest badge */}
            <div
              className={`hidden md:flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs whitespace-nowrap shrink-0 ${
                isGuest
                  ? 'border-sky-400/40 text-sky-200'
                  : isAdmin
                  ? 'border-rose-400/50 text-rose-200'
                  : 'border-slate-700/80 text-slate-200'
              }`}
              style={{ backgroundColor: 'rgba(10,16,32,0.82)' }}
              title={
                isGuest
                  ? 'โหมดทดลองชั่วคราวในเครื่อง ไม่บันทึกข้อมูลบนเซิร์ฟเวอร์'
                  : `${user?.username} (${user?.role})`
              }
            >
              <UserCircle2 className="w-3.5 h-3.5 shrink-0" />
              <span className="max-w-[120px] truncate font-medium">
                {isGuest ? 'แขก (ไม่บันทึก)' : user?.displayName}
              </span>
            </div>

            <span className="hidden xl:inline text-[11px] text-slate-400 tabular-nums font-display">
              {String(activeIdx + 1).padStart(2, '0')} / {String(HERO_LIST.length).padStart(2, '0')}
            </span>
            <button
              type="button"
              onClick={() => {
                onUiClick?.();
                onOpenCashShop('topup');
              }}
              aria-label="เปิดร้านค้าคูปองและสกิน"
              className="relative flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg border border-amber-400/50 text-amber-200 hover:border-amber-300 hover:text-amber-100 transition-colors text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-amber-400"
              style={{ backgroundColor: 'rgba(28,22,10,0.86)' }}
            >
              <Coins className="w-3.5 h-3.5 text-amber-300" />
              <span className="tabular-nums">{couponBalance.toLocaleString()}</span>
              <span className="hidden sm:inline text-amber-300/90">ร้านค้า</span>
              {pendingRequestCount > 0 && (
                <span
                  className="ml-0.5 inline-flex items-center justify-center min-w-4 h-4 px-1 rounded-full bg-amber-400 text-slate-950 text-[10px] font-bold tabular-nums"
                  title={`มี ${pendingRequestCount} คำขอรออนุมัติ`}
                >
                  {pendingRequestCount}
                </span>
              )}
            </button>
            {isAdmin && (
              <button
                type="button"
                onClick={() => {
                  onUiClick?.();
                  onOpenAdmin();
                }}
                aria-label="เปิดแผงอนุมัติแอดมิน"
                className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg border border-emerald-400/60 text-emerald-200 hover:border-emerald-300 transition-colors text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-amber-400"
                style={{ backgroundColor: 'rgba(10,24,20,0.86)' }}
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">แผงแอดมิน</span>
              </button>
            )}
            <button
              type="button"
              data-touch-toggle="lobby"
              onClick={() => {
                onUiClick?.();
                onToggleTouchControls();
              }}
              aria-pressed={touchControlsEnabled}
              title={touchControlsEnabled ? 'ปิดปุ่มสัมผัสมือถือ' : 'เปิดปุ่มสัมผัสมือถือ'}
              className={`flex items-center gap-1.5 px-2 sm:px-2.5 py-1.5 rounded-lg border transition-colors text-xs font-medium cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-amber-400 ${
                touchControlsEnabled
                  ? 'border-sky-400/70 text-sky-200'
                  : 'border-slate-700/80 text-slate-300 hover:border-sky-400/50 hover:text-white'
              }`}
              style={{
                backgroundColor: touchControlsEnabled ? 'rgba(12,42,68,0.88)' : 'rgba(10,16,32,0.82)',
              }}
            >
              <Smartphone className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden xl:inline">{touchControlsEnabled ? 'สัมผัส: เปิด' : 'สัมผัส: ปิด'}</span>
            </button>
            <button
              type="button"
              data-open-hud-editor="lobby"
              onClick={() => {
                onUiClick?.();
                onOpenLayoutEditor();
              }}
              title="ปรับตำแหน่งปุ่มบนหน้าจอ"
              className="flex items-center gap-1.5 px-2 sm:px-2.5 py-1.5 rounded-lg border border-amber-500/40 text-amber-200 hover:border-amber-300 hover:text-white transition-colors text-xs font-medium cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-amber-400"
              style={{ backgroundColor: 'rgba(18,22,38,0.86)' }}
            >
              <SlidersHorizontal className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden md:inline">ปรับปุ่ม</span>
            </button>
            <button
              type="button"
              onClick={onToggleMute}
              aria-label={muted ? 'เปิดเสียง' : 'ปิดเสียง'}
              aria-pressed={muted}
              className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg border border-slate-700/80 text-slate-200 hover:border-amber-400/60 hover:text-amber-200 transition-colors text-xs font-medium cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-amber-400"
              style={{ backgroundColor: 'rgba(10,16,32,0.82)' }}
            >
              {muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
              <span className="hidden lg:inline">{muted ? 'ปิดเสียง' : 'เสียงเปิด'}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                onUiClick?.();
                onLogout();
              }}
              aria-label="ออกจากระบบ"
              className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg border border-rose-500/45 text-rose-200 hover:border-rose-400 hover:text-white transition-colors text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-rose-400"
              style={{ backgroundColor: 'rgba(34,12,18,0.85)' }}
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">ออกจากระบบ</span>
            </button>
          </div>
        </header>

        {/* CENTER LOBBY AREA: Left Roster Rail + Open 3D Stage Controls + Right Glass Inspector */}
        <main className="flex-1 min-h-0 flex flex-col lg:flex-row items-stretch justify-between gap-3 px-3 py-3 lg:px-5 lg:py-3 overflow-visible lg:overflow-hidden">
          {/* Mobile / Narrow Screen 3D Stage Window */}
          <div className="lg:hidden pointer-events-auto relative h-[320px] sm:h-[360px] rounded-2xl border border-amber-500/25 overflow-hidden bg-slate-950/65 shrink-0">
            <div
              className="pointer-events-none absolute inset-0"
              style={{
                background: `radial-gradient(ellipse 68% 62% at 50% 45%, ${activeHero.accentColor}2e 0%, rgba(2,6,23,0.92) 100%)`,
              }}
            />
            <div className="relative z-10 flex items-center justify-between px-3 pt-2.5 pointer-events-none">
              <span className="text-[11px] text-slate-300">ลากเมาส์หมุนดู 3D</span>
              <div
                className="pointer-events-auto flex items-center gap-1 p-0.5 rounded-lg border border-amber-500/30"
                style={{ backgroundColor: 'rgba(4,9,22,0.86)' }}
                role="group"
                aria-label="มุมกล้องตัวอย่าง 3D"
              >
                <button
                  type="button"
                  onClick={() => handleTogglePreview('front')}
                  aria-pressed={previewMode === 'front'}
                  className={`flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium cursor-pointer transition-colors ${
                    previewMode === 'front'
                      ? 'bg-amber-400 text-slate-950 font-semibold'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>มุมหน้า</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleTogglePreview('orbit')}
                  aria-pressed={previewMode === 'orbit'}
                  className={`flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium cursor-pointer transition-colors ${
                    previewMode === 'orbit'
                      ? 'bg-amber-400 text-slate-950 font-semibold'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  <Orbit className="w-3 h-3" />
                  <span>หมุนดู</span>
                </button>
              </div>
            </div>
            <div className="absolute inset-0 pt-6">
              {!isDesktop && (
                <HeroPreviewCanvas
                  heroId={activeHero.id}
                  skinId={activeSkin.id}
                  heroTitle={activeHero.title}
                  accentColor={activeHero.accentColor}
                  previewMode={previewMode}
                  offsetForLobby={false}
                  onUserOrbit={() => {
                    if (previewMode !== 'orbit') setPreviewMode('orbit');
                  }}
                />
              )}
            </div>
          </div>

          {/* Mobile Compact Skin Switcher */}
          <div
            className="lg:hidden pointer-events-auto shrink-0 grid grid-cols-3 gap-1.5"
            role="group"
            aria-label="เลือกสกินฮีโร่"
          >
            {heroSkins.map((skin) => {
              const selected = skin.id === activeSkin.id;
              const owned = isSkinOwned(activeHero.id, skin.id, ownedSkins);
              const price = getSkinPrice(activeHero.id, skin.id);
              const rMeta = RARITY_META[skin.rarity];
              return (
                <button
                  key={skin.id}
                  type="button"
                  onClick={() => {
                    if (!selected) {
                      onSelectSkin(activeHero.id, skin.id);
                      onUiClick?.();
                    }
                  }}
                  aria-pressed={selected}
                  className="flex items-center gap-2 px-2.5 py-2 rounded-xl border text-left transition-all cursor-pointer min-w-0 focus-visible:outline-2 focus-visible:outline-amber-400"
                  style={{
                    backgroundColor: selected ? 'rgba(15,23,42,0.94)' : 'rgba(7,12,24,0.82)',
                    borderColor: selected ? skin.palette.accent : 'rgba(71,85,105,0.6)',
                  }}
                >
                  <span
                    className="w-4 h-4 rounded-full shrink-0 border border-white/30"
                    style={{
                      background: `linear-gradient(135deg, ${skin.palette.primary} 0%, ${skin.palette.accent} 100%)`,
                    }}
                    aria-hidden="true"
                  />
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-1 text-[11px] font-semibold text-white truncate">
                      <span className="truncate">{skin.nameTH}</span>
                      {!owned && <Lock className="w-2.5 h-2.5 text-amber-300 shrink-0" />}
                    </span>
                    <span
                      className="block text-[9px] font-medium truncate"
                      style={{ color: owned ? rMeta.color : '#fbbf24' }}
                    >
                      {owned ? rMeta.labelTH : `${price} คูปอง`}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>

          {/* LEFT COMPACT 5-SLOT ROSTER RAIL */}
          <nav
            aria-label="รายชื่อฮีโร่ 5 ตัว"
            className="pointer-events-auto lg:w-[216px] xl:w-[232px] shrink-0 flex flex-col justify-center min-h-0"
          >
            <div
              className="rounded-2xl border border-amber-500/22 p-2 flex flex-row overflow-x-auto lg:overflow-visible lg:flex-col gap-1.5 shadow-2xl"
              style={{
                background:
                  'linear-gradient(180deg, rgba(8,14,30,0.84) 0%, rgba(5,10,22,0.80) 100%)',
              }}
            >
              <div className="hidden lg:flex items-center justify-between px-2 pt-1 pb-1.5 border-b border-slate-700/60">
                <span className="font-display text-[11px] font-semibold text-amber-300/90 tracking-wider">
                  เลือกฮีโร่ (5)
                </span>
                <span className="text-[10px] text-emerald-400 font-medium">พร้อมเล่น</span>
              </div>

              {HERO_LIST.map((hero, idx) => {
                const active = hero.id === selectedHero;
                const p = HERO_PORTRAITS[hero.id];
                const meta = HERO_DIFFICULTY_META[hero.id];
                return (
                  <button
                    key={hero.id}
                    type="button"
                    onClick={() => handleSelectHero(hero.id)}
                    aria-pressed={active}
                    aria-label={`เลือกฮีโร่ ${hero.title} (${hero.name})`}
                    className={`relative group flex items-center gap-2.5 p-2 rounded-xl border text-left transition-all cursor-pointer shrink-0 w-[144px] lg:w-full focus-visible:outline-2 focus-visible:outline-amber-400 ${
                      active
                        ? 'text-white shadow-lg'
                        : 'border-slate-700/60 text-slate-300 hover:border-amber-400/45 hover:text-white'
                    }`}
                    style={
                      active
                        ? {
                            borderColor: '#f59e0b',
                            background: `linear-gradient(90deg, ${hero.accentColor}2e 0%, rgba(245,158,11,0.16) 55%, rgba(15,23,42,0.92) 100%)`,
                            boxShadow: `0 0 18px ${hero.accentColor}38, inset 0 0 0 1px rgba(251,191,36,0.35)`,
                          }
                        : { backgroundColor: 'rgba(12,20,38,0.64)' }
                    }
                  >
                    {/* Active slot left gold shimmer edge */}
                    {active && (
                      <span
                        aria-hidden="true"
                        className="absolute inset-y-2 left-0 w-1 rounded-r-full bg-amber-400"
                      />
                    )}

                    {/* Portrait frame */}
                    <div
                      className="relative w-11 h-11 rounded-full overflow-hidden shrink-0 border-2 transition-transform duration-150 group-hover:scale-105"
                      style={{
                        backgroundColor: p.bg,
                        borderColor: active ? '#fbbf24' : 'rgba(100,116,139,0.65)',
                      }}
                    >
                      <svg
                        viewBox={p.viewBox}
                        preserveAspectRatio="xMidYMid slice"
                        className="w-full h-full block"
                        aria-hidden="true"
                      >
                        <image href={p.href} width={p.width} height={p.height} />
                      </svg>
                    </div>

                    {/* Name, Role icon & Ready state */}
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-1">
                        <span className="font-display font-bold text-sm leading-tight text-white truncate">
                          {hero.title}
                        </span>
                        {active ? (
                          <span
                            className="inline-flex items-center justify-center w-4 h-4 rounded-full bg-emerald-500 text-slate-950 shrink-0"
                            title="พร้อม"
                          >
                            <Check className="w-2.5 h-2.5 stroke-[3]" />
                          </span>
                        ) : (
                          <span className="hidden lg:inline text-[10px] font-display text-slate-500 tabular-nums shrink-0">
                            0{idx + 1}
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-1 text-[11px] text-slate-300/90 mt-0.5 truncate">
                        <span
                          className="shrink-0"
                          style={{ color: active ? hero.accentColor : '#94a3b8' }}
                        >
                          {heroIcon(hero.id, 'w-3 h-3')}
                        </span>
                        <span className="truncate">{meta.shortRole}</span>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </nav>

          {/* CENTER OPEN STAGE OVERLAY (Desktop floating Front/Orbit toggle + Compact Skin Switcher) */}
          <div className="hidden lg:flex flex-1 min-w-0 flex-col justify-between items-center py-1 px-4 pointer-events-none">
            <div className="flex flex-col items-center gap-1.5">
              <div
                className="pointer-events-auto flex items-center gap-1 p-1 rounded-xl border border-amber-500/30 shadow-lg"
                style={{ backgroundColor: 'rgba(6,11,24,0.78)' }}
                role="group"
                aria-label="มุมกล้องตัวอย่าง 3D"
              >
                <button
                  type="button"
                  onClick={() => handleTogglePreview('front')}
                  aria-pressed={previewMode === 'front'}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-amber-400 ${
                    previewMode === 'front'
                      ? 'bg-amber-400 text-slate-950 font-semibold'
                      : 'text-slate-200 hover:text-white'
                  }`}
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>มุมหน้า</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleTogglePreview('orbit')}
                  aria-pressed={previewMode === 'orbit'}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-amber-400 ${
                    previewMode === 'orbit'
                      ? 'bg-amber-400 text-slate-950 font-semibold'
                      : 'text-slate-200 hover:text-white'
                  }`}
                >
                  <Orbit className="w-3.5 h-3.5" />
                  <span>หมุนดูรอบตัว</span>
                </button>
              </div>
              <div className="text-[11px] text-slate-300/75 tracking-wide">
                ลากบนเวทีเพื่อหมุนฮีโร่ 3D · ↑ ↓ สลับตัวละคร
              </div>
            </div>

            {/* Compact 3-Card Skin Switcher (Default + Skin 1 + Skin 2) */}
            <div className="pointer-events-auto flex flex-col items-center gap-1.5">
              {!isSkinOwned(activeHero.id, activeSkin.id, ownedSkins) && (
                <button
                  type="button"
                  onClick={() => {
                    onUiClick?.();
                    onOpenCashShop('skins');
                  }}
                  className="inline-flex items-center gap-2 px-3 py-1 rounded-xl border border-amber-400/60 bg-slate-950/90 text-amber-200 hover:bg-amber-500/20 text-[11px] font-semibold transition-colors cursor-pointer"
                >
                  <Lock className="w-3 h-3 text-amber-300" />
                  <span>
                    ตัวอย่างสกิน · ปลดล็อกด้วย {getSkinPrice(activeHero.id, activeSkin.id)} คูปอง
                  </span>
                  <ShoppingBag className="w-3 h-3 text-amber-300" />
                </button>
              )}
              <div
                className="flex items-center gap-2 p-1.5 rounded-2xl border border-amber-500/25 shadow-2xl"
                style={{ backgroundColor: 'rgba(5,10,24,0.84)' }}
                role="group"
                aria-label="เลือกสกินฮีโร่"
              >
                {heroSkins.map((skin) => {
                  const selected = skin.id === activeSkin.id;
                  const owned = isSkinOwned(activeHero.id, skin.id, ownedSkins);
                  const price = getSkinPrice(activeHero.id, skin.id);
                  const rMeta = RARITY_META[skin.rarity];
                  return (
                    <button
                      key={skin.id}
                      type="button"
                      onClick={() => {
                        if (!selected) {
                          onSelectSkin(activeHero.id, skin.id);
                          onUiClick?.();
                        }
                      }}
                      aria-pressed={selected}
                      aria-label={`สกิน ${skin.nameTH} (${skin.nameEN})`}
                      className="flex items-center gap-2.5 px-3 py-1.5 rounded-xl border text-left transition-all cursor-pointer min-w-[144px] focus-visible:outline-2 focus-visible:outline-amber-400"
                      style={
                        selected
                          ? {
                              borderColor: skin.palette.accent,
                              background: `linear-gradient(135deg, ${skin.palette.accent}26 0%, rgba(15,23,42,0.95) 100%)`,
                              boxShadow: `0 0 16px ${skin.palette.accent}38`,
                            }
                          : {
                              borderColor: 'rgba(71,85,105,0.55)',
                              backgroundColor: 'rgba(12,19,36,0.72)',
                            }
                      }
                    >
                      <span
                        className="relative w-6 h-6 rounded-full shrink-0 border-2 border-white/30 shadow-inner"
                        style={{
                          background: `linear-gradient(135deg, ${skin.palette.primary} 0%, ${skin.palette.secondary} 52%, ${skin.palette.accent} 100%)`,
                        }}
                        aria-hidden="true"
                      />
                      <span className="min-w-0 flex-1">
                        <span className="flex items-center gap-1 font-display text-xs font-bold text-white leading-tight truncate">
                          <span className="truncate">{skin.nameTH}</span>
                          {!owned && <Lock className="w-3 h-3 text-amber-300 shrink-0" />}
                        </span>
                        <span
                          className="block text-[10px] font-medium leading-tight mt-0.5 truncate"
                          style={{ color: owned ? rMeta.color : '#fbbf24' }}
                        >
                          {owned ? `${rMeta.labelTH} · ${skin.nameEN}` : `${price} คูปอง · ${rMeta.labelTH}`}
                        </span>
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* RIGHT TRANSLUCENT DARK GLASS INSPECTOR PANEL */}
          <aside
            className="pointer-events-auto lg:w-[376px] xl:w-[404px] shrink-0 rounded-2xl border border-amber-500/28 p-4 flex flex-col gap-3.5 min-h-0 shadow-2xl overflow-y-auto lg:overflow-hidden"
            style={{
              background:
                'linear-gradient(165deg, rgba(10,18,38,0.84) 0%, rgba(5,10,22,0.88) 100%)',
              boxShadow: '0 20px 50px rgba(0,0,0,0.55), inset 0 1px 0 rgba(251,191,36,0.18)',
            }}
          >
            {/* Compact Hero Title, Role Badge & Difficulty */}
            <div className="flex flex-col gap-2 shrink-0">
              <div className="flex items-start justify-between gap-2.5">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div
                    className="w-10 h-10 rounded-xl flex items-center justify-center text-slate-950 shrink-0 shadow-md border border-white/25 transition-colors duration-200"
                    style={{ backgroundColor: activeAccent }}
                  >
                    {heroIcon(activeHero.id, 'w-5 h-5')}
                  </div>
                  <div className="min-w-0">
                    <h2 className="font-display text-2xl font-bold text-white leading-none tracking-tight truncate">
                      {activeHero.title}
                    </h2>
                    <div className="flex items-center gap-1.5 text-xs text-amber-200/90 mt-1 truncate">
                      <span className="font-semibold text-white">{activeHero.name}</span>
                      <span aria-hidden="true" className="text-slate-500">
                        ·
                      </span>
                      <span className="truncate">{activeHero.role}</span>
                    </div>
                  </div>
                </div>

                <div
                  className="flex flex-col items-end gap-1 shrink-0 pt-0.5"
                  aria-label={`ความยาก ${activeMeta.label}`}
                >
                  <span
                    className="text-[11px] font-semibold whitespace-nowrap"
                    style={{ color: activeMeta.color }}
                  >
                    ความยาก {activeMeta.label}
                  </span>
                  <div className="flex items-center gap-1" aria-hidden="true">
                    {[1, 2, 3].map((lvl) => (
                      <span
                        key={lvl}
                        className="w-3.5 h-1.5 rounded-sm"
                        style={{
                          backgroundColor:
                            lvl <= activeMeta.level ? activeMeta.color : 'rgba(51,65,85,0.8)',
                        }}
                      />
                    ))}
                  </div>
                </div>
              </div>

              <p className="text-xs text-slate-300 leading-relaxed">{activeHero.summary}</p>
            </div>

            {/* Compact Stat Bars */}
            <div className="border-t border-slate-700/60 pt-3 flex flex-col gap-2 shrink-0">
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-display font-semibold text-amber-200/90 tracking-wide">
                  ค่าสถานะเริ่มต้น
                </span>
                <span className="text-slate-400 tabular-nums">
                  {activeHero.isMelee ? 'ระยะประชิด' : `ระยะยิง ${activeHero.attackRange} ม.`} · AS{' '}
                  {activeHero.attackSpeed.toFixed(2)}
                </span>
              </div>

              <div className="flex flex-col gap-1.5">
                {statRows.map((s) => (
                  <div
                    key={s.id}
                    className="grid grid-cols-[90px_1fr_40px] items-center gap-2 text-xs"
                  >
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className="font-display font-bold text-[10px] text-slate-500 w-7 shrink-0">
                        {s.shortLabel}
                      </span>
                      <span className="text-slate-200 truncate text-[11px]">{s.label}</span>
                    </div>
                    <div className="h-2 rounded-full bg-slate-800/90 overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-200"
                        style={{ width: `${s.pct}%`, backgroundColor: s.color }}
                      />
                    </div>
                    <span className="text-right font-display font-semibold text-white tabular-nums text-[11px]">
                      {s.value}
                    </span>
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-3 gap-1.5 pt-0.5 text-[11px] tabular-nums">
                <div className="rounded-md bg-slate-900/75 border border-slate-700/60 px-2 py-1 flex items-center justify-between">
                  <span className="text-slate-400">HP/Lv</span>
                  <span className="font-display font-semibold text-emerald-400">
                    +{activeHero.hpPerLevel}
                  </span>
                </div>
                <div className="rounded-md bg-slate-900/75 border border-slate-700/60 px-2 py-1 flex items-center justify-between">
                  <span className="text-slate-400">ATK/Lv</span>
                  <span className="font-display font-semibold text-amber-400">
                    +{activeHero.damagePerLevel}
                  </span>
                </div>
                <div className="rounded-md bg-slate-900/75 border border-slate-700/60 px-2 py-1 flex items-center justify-between">
                  <span className="text-slate-400">ARM/Lv</span>
                  <span className="font-display font-semibold text-sky-400">
                    +{activeHero.armorPerLevel}
                  </span>
                </div>
              </div>
            </div>

            {/* Horizontal Skill Bar (RMB, Q, E, R) + Active Tooltip/Detail Box */}
            <div className="border-t border-slate-700/60 pt-3 flex flex-col gap-2 flex-1 min-h-0">
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-display font-semibold text-amber-200/90 tracking-wide">
                  สกิลและท่าเสริม
                </span>
                <span className="text-slate-400">{activeSkill.shortTag}</span>
              </div>

              <div className="grid grid-cols-4 gap-1.5" role="tablist" aria-label="สกิลของฮีโร่">
                {skillItems.map((sk) => {
                  const selected = inspectSkill === sk.key;
                  return (
                    <button
                      key={sk.key}
                      type="button"
                      role="tab"
                      aria-selected={selected}
                      onClick={() => handleSelectSkill(sk.key)}
                      className={`flex flex-col items-center justify-center gap-0.5 py-2 px-1 rounded-xl border transition-all cursor-pointer min-w-0 focus-visible:outline-2 focus-visible:outline-amber-400 ${
                        selected
                          ? 'text-white shadow-md'
                          : 'border-slate-700/70 bg-slate-900/60 text-slate-400 hover:border-slate-500 hover:text-slate-200'
                      }`}
                      style={
                        selected
                          ? {
                              borderColor: sk.color,
                              background: `linear-gradient(180deg, ${sk.color}2e 0%, rgba(15,23,42,0.92) 100%)`,
                            }
                          : undefined
                      }
                    >
                      <span
                        className="font-display font-bold text-sm leading-tight"
                        style={{ color: selected ? sk.color : undefined }}
                      >
                        {sk.keyBadge}
                      </span>
                      <span className="text-[10px] truncate max-w-full">{sk.shortTag}</span>
                    </button>
                  );
                })}
              </div>

              <div
                role="tabpanel"
                className="rounded-xl border border-slate-700/75 p-3 flex-1 min-h-[96px] flex flex-col justify-start gap-1.5 overflow-y-auto"
                style={{ backgroundColor: 'rgba(6,11,24,0.86)' }}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className="px-1.5 py-0.5 rounded text-[10px] font-display font-bold text-slate-950 shrink-0"
                      style={{ backgroundColor: activeSkill.color }}
                    >
                      {activeSkill.keyBadge}
                    </span>
                    <span className="font-display font-bold text-sm text-white truncate">
                      {activeSkill.name}
                    </span>
                  </div>
                  <span className="text-[11px] text-amber-200/80 tabular-nums whitespace-nowrap shrink-0">
                    {activeSkill.cooldown} วิ · มานา {activeSkill.manaCost}
                  </span>
                </div>
                <p className="text-xs text-slate-300 leading-relaxed">{activeSkill.description}</p>
              </div>
            </div>

            {/* Active Build Preset Quick Preview */}
            <div className="border-t border-slate-700/60 pt-2.5 flex items-center justify-between gap-2 text-[11px] shrink-0">
              <span className="text-slate-400 shrink-0">เซ็ตแนะนำ:</span>
              <span className="text-amber-100/90 truncate text-right">
                {activePreset.itemIds
                  .map((id) => getItemById(id)?.name ?? id)
                  .join(' · ')}
              </span>
            </div>
          </aside>
        </main>

        {/* BOTTOM ACTION BAR: Lane/Mode Pill + Quick Build Preset + Bot Difficulty + Gold/Crimson Start CTA */}
        <footer
          className="pointer-events-auto shrink-0 border-t border-amber-500/25 px-3 py-2.5 lg:px-5 lg:py-2.5 flex flex-col lg:flex-row lg:items-center justify-between gap-2.5"
          style={{
            background:
              'linear-gradient(0deg, rgba(3,6,16,0.96) 0%, rgba(7,12,26,0.88) 100%)',
          }}
        >
          {/* Left Controls Cluster */}
          <div className="flex flex-wrap items-center gap-2 sm:gap-3">
            {/* Lane / Mode Selector Pill */}
            <div
              className="flex items-center gap-1 p-1 rounded-xl border border-amber-500/30"
              style={{ backgroundColor: 'rgba(10,16,32,0.88)' }}
              role="group"
              aria-label="เลือกเลนเริ่มต้น"
            >
              <span className="px-2 text-[11px] font-display font-semibold text-amber-300 whitespace-nowrap">
                5v5
              </span>
              <span className="w-px h-4 bg-slate-700" aria-hidden="true" />
              {LOBBY_LANES.map((lane) => (
                <button
                  key={lane.id}
                  type="button"
                  onClick={() => handleSelectLane(lane.id)}
                  aria-pressed={selectedLane === lane.id}
                  className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-2 focus-visible:outline-amber-400 ${
                    selectedLane === lane.id
                      ? 'bg-sky-500/90 text-slate-950 font-semibold'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {lane.shortLabel}
                </button>
              ))}
            </div>

            {/* Quick Build / Preset Selector */}
            <div
              className="flex items-center gap-1 p-1 rounded-xl border border-slate-700/80"
              style={{ backgroundColor: 'rgba(10,16,32,0.88)' }}
              role="group"
              aria-label="เลือกเซ็ตไอเทมแนะนำ"
            >
              <span className="px-2 text-[11px] text-slate-400 whitespace-nowrap hidden sm:inline">
                เซ็ตของ
              </span>
              {BUILD_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => handleSelectPreset(preset.id)}
                  aria-pressed={selectedPreset === preset.id}
                  title={preset.hint}
                  className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-2 focus-visible:outline-amber-400 ${
                    selectedPreset === preset.id
                      ? 'bg-amber-400 text-slate-950 font-semibold'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {preset.label}
                </button>
              ))}
            </div>

            {/* Bot Difficulty Selector */}
            <div
              className="flex items-center gap-1 p-1 rounded-xl border border-slate-700/80"
              style={{ backgroundColor: 'rgba(10,16,32,0.88)' }}
              role="group"
              aria-label="เลือกระดับความยากของบอท"
            >
              <span className="px-2 text-[11px] text-slate-400 whitespace-nowrap hidden sm:inline">
                บอท
              </span>
              {(['easy', 'medium', 'hard'] as Difficulty[]).map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => handleSelectDifficulty(d)}
                  aria-pressed={difficulty === d}
                  className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-2 focus-visible:outline-amber-400 ${
                    difficulty === d
                      ? 'bg-slate-200 text-slate-950 font-semibold'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {DIFFICULTY_CONFIG[d].label}
                </button>
              ))}
            </div>
          </div>

          {/* Right Pinned Prominent Gold / Crimson Start Match CTA */}
          <div className="flex items-center justify-end gap-3 shrink-0">
            <span className="hidden xl:inline text-[11px] text-slate-400 whitespace-nowrap">
              WASD · เมาส์ · Q/E/R · P ร้านค้า
            </span>
            <button
              type="button"
              data-start="true"
              onClick={onStart}
              className="w-full sm:w-auto min-w-[208px] flex items-center justify-center gap-2.5 py-2.5 px-8 rounded-xl border-2 border-amber-300/90 text-amber-50 font-display font-bold text-lg tracking-wider transition-transform duration-150 hover:scale-[1.02] active:scale-[0.98] cursor-pointer whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-300"
              style={{
                background:
                  'linear-gradient(135deg, #7f1d1d 0%, #b91c1c 46%, #d97706 100%)',
                boxShadow:
                  '0 0 24px rgba(217,119,6,0.42), inset 0 1px 0 rgba(254,243,199,0.55)',
              }}
            >
              <Play className="w-5 h-5 fill-amber-200 text-amber-200" />
              <span>เริ่มเกม</span>
            </button>
          </div>
        </footer>
      </div>
    </div>
  );
}
