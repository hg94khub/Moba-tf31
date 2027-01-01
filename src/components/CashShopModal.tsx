import { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Clock,
  Coins,
  History,
  Lock,
  ShoppingBag,
  Sparkles,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import {
  CASH_SKIN_CATALOG,
  COUPON_PACKS,
  PURCHASE_STATUS_META,
  REQUEST_STATUS_META,
  type CashTopUpRequest,
  type SkinPurchaseRecord,
  isSkinOwned,
} from '../game/cashCatalog';
import { type RealtimeStatus, getCashEndpointInfo } from '../game/cashApi';
import { RARITY_META } from '../game/skins';
import type { HeroId } from '../game/types';

export type CashShopTab = 'topup' | 'skins' | 'history';

interface CashShopModalProps {
  open: boolean;
  initialTab?: CashShopTab;
  playerId: string;
  defaultPlayerLabel?: string;
  isGuest?: boolean;
  couponBalance: number;
  ownedSkins: string[];
  requests: CashTopUpRequest[];
  purchases: SkinPurchaseRecord[];
  realtimeStatus: RealtimeStatus;
  onClose: () => void;
  onSubmitTopUp: (input: { packId: string; playerLabel: string; paymentRef: string }) => Promise<void>;
  onPurchaseSkin: (heroId: HeroId, skinId: string) => Promise<void>;
  onEquipSkin: (heroId: HeroId, skinId: string) => void;
  onUiClick?: () => void;
}

function formatTimeTH(iso: string): string {
  try {
    return new Date(iso).toLocaleString('th-TH', {
      hour: '2-digit',
      minute: '2-digit',
      day: '2-digit',
      month: 'short',
    });
  } catch {
    return iso;
  }
}

export function CashShopModal({
  open,
  initialTab = 'topup',
  playerId,
  defaultPlayerLabel = 'นักรบป้อมปราการ',
  isGuest = false,
  couponBalance,
  ownedSkins,
  requests,
  purchases,
  realtimeStatus,
  onClose,
  onSubmitTopUp,
  onPurchaseSkin,
  onEquipSkin,
  onUiClick,
}: CashShopModalProps) {
  const [tab, setTab] = useState<CashShopTab>(initialTab);
  const [selectedPackId, setSelectedPackId] = useState<string>(COUPON_PACKS[1].id);
  const [playerLabel, setPlayerLabel] = useState(defaultPlayerLabel);
  const [paymentRef, setPaymentRef] = useState('');
  const [heroFilter, setHeroFilter] = useState<HeroId | 'all'>('all');
  const [submitting, setSubmitting] = useState(false);
  const [buyingKey, setBuyingKey] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  useEffect(() => {
    if (open) {
      setTab(initialTab);
      setFeedback(null);
      setPlayerLabel(defaultPlayerLabel);
    }
  }, [open, initialTab, defaultPlayerLabel]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const filteredSkins = useMemo(() => {
    if (heroFilter === 'all') return CASH_SKIN_CATALOG;
    return CASH_SKIN_CATALOG.filter((s) => s.heroId === heroFilter);
  }, [heroFilter]);

  const pendingCount = useMemo(
    () => requests.filter((r) => r.status === 'pending').length,
    [requests]
  );

  if (!open) return null;

  const selectedPack = COUPON_PACKS.find((p) => p.id === selectedPackId) ?? COUPON_PACKS[0];

  const handleSubmitTopUp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isGuest) {
      setFeedback({
        kind: 'err',
        text: 'โหมดแขก (Guest) เป็นตัวอย่างชั่วคราว ไม่สามารถส่งคำขอเติมคูปองไปยังเซิร์ฟเวอร์ได้ กรุณาเข้าสู่ระบบก่อน',
      });
      return;
    }
    if (submitting) return;
    setSubmitting(true);
    setFeedback(null);
    try {
      await onSubmitTopUp({
        packId: selectedPack.id,
        playerLabel: playerLabel.trim() || defaultPlayerLabel,
        paymentRef: paymentRef.trim() || `SLIP-${Date.now().toString().slice(-6)}`,
      });
      onUiClick?.();
      setPaymentRef('');
      setFeedback({
        kind: 'ok',
        text: `ส่งคำขอเติม ${selectedPack.totalCoupons.toLocaleString()} คูปองแล้ว กำลังรอแอดมินอนุมัติแบบเรียลไทม์`,
      });
      setTab('history');
    } catch (err) {
      setFeedback({
        kind: 'err',
        text: err instanceof Error ? err.message : 'ไม่สามารถส่งคำขอได้',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleBuySkin = async (heroId: HeroId, skinId: string, skinNameTH: string) => {
    if (isGuest) {
      setFeedback({
        kind: 'err',
        text: 'โหมดแขก (Guest) ไม่สามารถซื้อสกินได้ กรุณาเข้าสู่ระบบหรือสมัครสมาชิกเพื่อบันทึกสกินบนเซิร์ฟเวอร์',
      });
      return;
    }
    const key = `${heroId}:${skinId}`;
    if (buyingKey) return;
    setBuyingKey(key);
    setFeedback(null);
    try {
      await onPurchaseSkin(heroId, skinId);
      onUiClick?.();
      setFeedback({ kind: 'ok', text: `ปลดล็อกสกิน "${skinNameTH}" สำเร็จและสวมใส่พร้อมใช้งานแล้ว` });
    } catch (err) {
      setFeedback({
        kind: 'err',
        text: err instanceof Error ? err.message : 'ซื้อสกินไม่สำเร็จ',
      });
    } finally {
      setBuyingKey(null);
    }
  };

  const wsOnline = realtimeStatus === 'connected';
  const endpointInfo = getCashEndpointInfo();

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-slate-950/82"
      role="dialog"
      aria-modal="true"
      aria-label="ร้านค้าคูปองและสกิน"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="w-full max-w-4xl max-h-[90dvh] flex flex-col rounded-2xl border border-amber-500/35 overflow-hidden shadow-2xl"
        style={{
          background: 'linear-gradient(165deg, rgba(10,18,38,0.98) 0%, rgba(4,9,22,0.98) 100%)',
        }}
      >
        {/* Header */}
        <div className="shrink-0 flex items-center justify-between gap-3 px-4 sm:px-5 py-3.5 border-b border-amber-500/20 bg-slate-950/60">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-amber-400/20 border border-amber-400/45 flex items-center justify-center text-amber-300 shrink-0">
              <ShoppingBag className="w-4.5 h-4.5" />
            </div>
            <div className="min-w-0">
              <h2 className="font-display text-lg font-bold text-amber-50 leading-tight truncate">
                ร้านค้าคูปอง &amp; สกิน (Cash Shop)
              </h2>
              <div className="flex items-center gap-2 text-[11px] text-slate-400 mt-0.5">
                {isGuest ? (
                  <span className="text-sky-300 font-medium">
                    โหมดแขก (ตัวอย่างชั่วคราว · ไม่บันทึกบนเซิร์ฟเวอร์)
                  </span>
                ) : (
                  <>
                    <span className="truncate font-mono">ID: {playerId}</span>
                    <span aria-hidden="true">·</span>
                    <span
                      className={`inline-flex items-center gap-1 ${
                        wsOnline ? 'text-emerald-400' : 'text-amber-300'
                      }`}
                    >
                      {wsOnline ? <Wifi className="w-3 h-3" /> : <WifiOff className="w-3 h-3" />}
                      {wsOnline ? 'ซิงก์เรียลไทม์' : realtimeStatus === 'reconnecting' ? 'กำลังเชื่อมต่อใหม่...' : 'ออฟไลน์'}
                    </span>
                  </>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-amber-400/40 bg-amber-500/12 text-amber-200 font-display font-bold text-sm tabular-nums">
              <Coins className="w-4 h-4 text-amber-300" />
              <span>{couponBalance.toLocaleString()}</span>
              <span className="text-[11px] font-normal text-amber-200/80 hidden sm:inline">คูปอง</span>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="ปิดร้านค้า"
              className="p-2 rounded-xl border border-slate-700/80 text-slate-300 hover:text-white hover:border-amber-400/50 transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div
          className="shrink-0 flex items-center gap-1.5 px-4 sm:px-5 py-2.5 border-b border-slate-800/80 bg-slate-900/45 overflow-x-auto"
          role="tablist"
          aria-label="หมวดร้านค้า"
        >
          {(
            [
              { id: 'topup', label: 'เติมคูปอง', icon: Coins },
              { id: 'skins', label: 'ร้านค้าสกิน (10)', icon: Sparkles },
              {
                id: 'history',
                label: pendingCount > 0 ? `ประวัติและคำขอ (${pendingCount} รอ)` : 'ประวัติและคำขอ',
                icon: History,
              },
            ] as const
          ).map((item) => {
            const active = tab === item.id;
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => {
                  setTab(item.id);
                  setFeedback(null);
                  onUiClick?.();
                }}
                className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap border ${
                  active
                    ? 'bg-amber-400 text-slate-950 border-amber-300'
                    : 'bg-slate-900/70 text-slate-300 border-slate-700/70 hover:text-white hover:border-slate-500'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>

        {isGuest && (
          <div
            role="note"
            className="shrink-0 mx-4 sm:mx-5 mt-3 px-3.5 py-2.5 rounded-xl border border-sky-400/40 bg-sky-500/12 text-sky-100 text-xs font-medium"
          >
            คุณกำลังเปิดดูร้านค้าในโหมดแขก (Guest) — ข้อมูลเป็นตัวอย่างชั่วคราวในเครื่อง ไม่สามารถส่งคำขอเติมเงินหรือซื้อสกินได้ กรุณาออกจากโหมดแขกแล้วเข้าสู่ระบบหรือสมัครสมาชิก
          </div>
        )}

        {/* Feedback Banner */}
        {feedback && (
          <div
            role="status"
            className={`shrink-0 mx-4 sm:mx-5 mt-3 px-3.5 py-2.5 rounded-xl border text-xs font-medium ${
              feedback.kind === 'ok'
                ? 'border-emerald-500/45 bg-emerald-500/12 text-emerald-200'
                : 'border-rose-500/45 bg-rose-500/12 text-rose-200'
            }`}
          >
            {feedback.text}
          </div>
        )}

        {/* Body */}
        <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-5">
          {tab === 'topup' && (
            <form onSubmit={handleSubmitTopUp} className="flex flex-col gap-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                {COUPON_PACKS.map((pack) => {
                  const selected = pack.id === selectedPackId;
                  return (
                    <button
                      key={pack.id}
                      type="button"
                      onClick={() => {
                        setSelectedPackId(pack.id);
                        onUiClick?.();
                      }}
                      aria-pressed={selected}
                      className={`relative flex flex-col justify-between gap-3 p-3.5 rounded-2xl border text-left transition-all cursor-pointer ${
                        selected
                          ? 'border-amber-400 bg-amber-500/14 shadow-lg'
                          : 'border-slate-700/75 bg-slate-900/70 hover:border-slate-500'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span className="font-display font-bold text-sm text-white">
                          {pack.labelTH}
                        </span>
                        {pack.badgeTH && (
                          <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-amber-400/20 text-amber-300 border border-amber-400/40 whitespace-nowrap">
                            {pack.badgeTH}
                          </span>
                        )}
                      </div>

                      <div>
                        <div className="flex items-baseline gap-1.5 text-amber-300 font-display font-bold text-2xl tabular-nums">
                          <span>{pack.totalCoupons.toLocaleString()}</span>
                          <span className="text-xs font-medium text-amber-200/80">คูปอง</span>
                        </div>
                        {pack.bonusCoupons > 0 && (
                          <div className="text-[11px] text-emerald-300 mt-0.5 tabular-nums">
                            {pack.coupons.toLocaleString()} + โบนัส {pack.bonusCoupons.toLocaleString()}
                          </div>
                        )}
                      </div>

                      <div className="pt-2 border-t border-slate-700/60 flex items-center justify-between text-xs">
                        <span className="text-slate-400">ราคาชำระ</span>
                        <span className="font-display font-bold text-white tabular-nums">
                          ฿{pack.priceTHB}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>

              <div className="rounded-2xl border border-slate-700/75 bg-slate-900/65 p-4 flex flex-col gap-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="flex flex-col gap-1 text-xs text-slate-300">
                    <span>ชื่อผู้เล่น (แสดงให้แอดมินตรวจสอบ)</span>
                    <input
                      type="text"
                      value={playerLabel}
                      onChange={(e) => setPlayerLabel(e.target.value)}
                      maxLength={40}
                      placeholder="เช่น นักแม่นปืนสายซิ่ง"
                      className="rounded-xl border border-slate-700 bg-slate-950/90 px-3 py-2 text-sm text-white focus:outline-2 focus:outline-amber-400"
                    />
                  </label>
                  <label className="flex flex-col gap-1 text-xs text-slate-300">
                    <span>เลขอ้างอิงการชำระเงิน / สลิป</span>
                    <input
                      type="text"
                      value={paymentRef}
                      onChange={(e) => setPaymentRef(e.target.value)}
                      maxLength={64}
                      placeholder="เช่น SLIP-20261230-01"
                      className="rounded-xl border border-slate-700 bg-slate-950/90 px-3 py-2 text-sm text-white focus:outline-2 focus:outline-amber-400"
                    />
                  </label>
                </div>

                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
                  <p className="text-xs text-slate-400">
                    {isGuest
                      ? 'กรุณาออกจากโหมดแขกแล้วเข้าสู่ระบบหรือสมัครสมาชิก เพื่อส่งคำขอเติมคูปองและบันทึกข้อมูล'
                      : 'คำขอจะถูกส่งไปยังเซิร์ฟเวอร์แบบเรียลไทม์ คูปองจะเข้าบัญชีทันทีเมื่อแอดมินกดอนุมัติ'}
                  </p>
                  <button
                    type="submit"
                    disabled={submitting || isGuest}
                    className="shrink-0 inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl border border-amber-300 bg-gradient-to-r from-amber-500 to-orange-500 text-slate-950 font-display font-bold text-sm hover:brightness-110 transition-all disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer"
                  >
                    <Coins className="w-4 h-4" />
                    <span>
                      {isGuest
                        ? 'ต้องเข้าสู่ระบบก่อนเติมคูปอง'
                        : submitting
                        ? 'กำลังส่งคำขอ...'
                        : `ส่งคำขอเติม ${selectedPack.totalCoupons.toLocaleString()} คูปอง (฿${selectedPack.priceTHB})`}
                    </span>
                  </button>
                </div>
              </div>
            </form>
          )}

          {tab === 'skins' && (
            <div className="flex flex-col gap-3.5">
              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    { id: 'all', label: 'ทั้งหมด' },
                    { id: 'gunner', label: 'นักแม่นปืน' },
                    { id: 'mage', label: 'นักเวทย์' },
                    { id: 'tank', label: 'แทงค์' },
                    { id: 'wisp', label: 'แพทย์เงา' },
                    { id: 'blade', label: 'นักดาบ' },
                  ] as const
                ).map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => {
                      setHeroFilter(f.id);
                      onUiClick?.();
                    }}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                      heroFilter === f.id
                        ? 'bg-sky-500/20 border-sky-400 text-sky-200'
                        : 'bg-slate-900/60 border-slate-700/70 text-slate-300 hover:text-white'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {filteredSkins.map((skin) => {
                  const owned = isSkinOwned(skin.heroId, skin.skinId, ownedSkins);
                  const rMeta = RARITY_META[skin.rarity];
                  const affordable = couponBalance >= skin.price;
                  const isBuying = buyingKey === skin.key;
                  return (
                    <div
                      key={skin.key}
                      className="rounded-2xl border border-slate-700/75 bg-slate-900/70 p-3.5 flex items-center gap-3.5"
                    >
                      <div
                        className="w-14 h-14 rounded-2xl shrink-0 border-2 border-white/25 shadow-inner"
                        style={{
                          background: `linear-gradient(135deg, ${skin.primary} 0%, ${skin.secondary} 52%, ${skin.accent} 100%)`,
                        }}
                        aria-hidden="true"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <span className="font-display font-bold text-sm text-white truncate">
                            {skin.nameTH}
                          </span>
                          <span
                            className="text-[10px] font-semibold px-1.5 py-0.5 rounded shrink-0"
                            style={{
                              color: rMeta.color,
                              border: `1px solid ${rMeta.border}`,
                              backgroundColor: 'rgba(15,23,42,0.8)',
                            }}
                          >
                            {rMeta.labelTH}
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-400 truncate mt-0.5">
                          {skin.heroTitleTH} · {skin.nameEN}
                        </div>
                        <div className="flex items-center justify-between gap-2 mt-2.5">
                          <span className="inline-flex items-center gap-1 text-xs font-display font-bold text-amber-300 tabular-nums">
                            <Coins className="w-3.5 h-3.5" />
                            {skin.price.toLocaleString()} คูปอง
                          </span>

                          {owned ? (
                            <button
                              type="button"
                              onClick={() => {
                                onEquipSkin(skin.heroId, skin.skinId);
                                onUiClick?.();
                                onClose();
                              }}
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-500/20 border border-emerald-400/50 text-emerald-200 text-xs font-semibold hover:bg-emerald-500/30 cursor-pointer"
                            >
                              <Check className="w-3.5 h-3.5" />
                              <span>เป็นเจ้าของ · สวมใส่</span>
                            </button>
                          ) : (
                            <button
                              type="button"
                              disabled={!affordable || Boolean(buyingKey)}
                              onClick={() => handleBuySkin(skin.heroId, skin.skinId, skin.nameTH)}
                              className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                                affordable
                                  ? 'bg-amber-400 border-amber-300 text-slate-950 hover:bg-amber-300 cursor-pointer'
                                  : 'bg-slate-800/80 border-slate-700 text-slate-400 cursor-not-allowed'
                              }`}
                            >
                              <Lock className="w-3.5 h-3.5" />
                              <span>
                                {isBuying ? 'กำลังซื้อ...' : affordable ? 'ซื้อปลดล็อก' : 'คูปองไม่พอ'}
                              </span>
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {tab === 'history' && (
            <div className="flex flex-col gap-5">
              {/* Top-Up Requests */}
              <section className="flex flex-col gap-2">
                <div className="flex items-center justify-between">
                  <h3 className="font-display font-bold text-sm text-amber-200">
                    คำขอเติมคูปอง ({requests.length})
                  </h3>
                  <span className="text-[11px] text-slate-400">อัปเดตสถานะอัตโนมัติ</span>
                </div>
                {requests.length === 0 ? (
                  <div className="rounded-xl border border-slate-800 bg-slate-900/40 p-5 text-center text-xs text-slate-400">
                    ยังไม่มีคำขอเติมคูปอง
                  </div>
                ) : (
                  <div className="flex flex-col gap-2">
                    {requests.map((r) => {
                      const meta = REQUEST_STATUS_META[r.status];
                      return (
                        <div
                          key={r.id}
                          className="rounded-xl border border-slate-700/75 bg-slate-900/70 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="font-display font-bold text-sm text-white">
                                {r.packLabel} (+{r.totalCoupons.toLocaleString()} คูปอง)
                              </span>
                              <span
                                className="text-[11px] font-semibold px-2 py-0.5 rounded-md"
                                style={{ color: meta.color, backgroundColor: meta.bg }}
                              >
                                {meta.labelTH}
                              </span>
                            </div>
                            <div className="text-[11px] text-slate-400 mt-1 flex items-center gap-2 flex-wrap">
                              <span className="inline-flex items-center gap-1">
                                <Clock className="w-3 h-3" />
                                {formatTimeTH(r.createdAt)}
                              </span>
                              <span>อ้างอิง: {r.paymentRef}</span>
                              <span>฿{r.priceTHB}</span>
                            </div>
                            {r.refundedCoupons !== undefined && r.status === 'refunded' && (
                              <div className="text-[11px] text-purple-300 mt-1 tabular-nums">
                                หักคืนแล้ว: {r.refundedCoupons.toLocaleString()} คูปอง
                              </div>
                            )}
                            {r.adminNote && (
                              <div className="text-[11px] text-sky-300 mt-1">
                                หมายเหตุแอดมิน: {r.adminNote}
                              </div>
                            )}
                          </div>
                          <div className="text-right font-mono text-[10px] text-slate-500 shrink-0">
                            {r.id}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>

              {/* Skin Purchase History */}
              <section className="flex flex-col gap-2">
                <h3 className="font-display font-bold text-sm text-sky-200">
                  ประวัติการซื้อสกิน ({purchases.length})
                </h3>
                {purchases.length === 0 ? (
                  <div className="rounded-xl border border-slate-800 bg-slate-900/40 p-5 text-center text-xs text-slate-400">
                    ยังไม่มีประวัติการซื้อสกิน
                  </div>
                ) : (
                  <div className="flex flex-col gap-2">
                    {purchases.map((p) => {
                      const meta = PURCHASE_STATUS_META[p.status];
                      return (
                        <div
                          key={p.id}
                          className="rounded-xl border border-slate-700/75 bg-slate-900/70 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="font-display font-bold text-sm text-white">
                                {p.skinNameTH} ({p.skinNameEN})
                              </span>
                              <span
                                className="text-[11px] font-semibold px-2 py-0.5 rounded-md"
                                style={{ color: meta.color, backgroundColor: meta.bg }}
                              >
                                {meta.labelTH}
                              </span>
                            </div>
                            <div className="text-[11px] text-slate-400 mt-1">
                              {formatTimeTH(p.createdAt)} · ราคา {p.price.toLocaleString()} คูปอง
                            </div>
                            {p.adminNote && (
                              <div className="text-[11px] text-purple-300 mt-1">
                                หมายเหตุ: {p.adminNote}
                              </div>
                            )}
                          </div>
                          <div className="text-right font-mono text-[10px] text-slate-500 shrink-0">
                            {p.id}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            </div>
          )}
        </div>

        {/* Footer endpoint strip */}
        <div className="shrink-0 px-4 sm:px-5 py-2 border-t border-slate-800/80 bg-slate-950/75 flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-[10px] font-mono text-slate-500">
          <span className="truncate">API: {endpointInfo.apiLabel}</span>
          <span className="truncate">WS: {endpointInfo.wsLabel}</span>
        </div>
      </div>
    </div>
  );
}
