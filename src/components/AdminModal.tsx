import { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Coins,
  LogOut,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Wifi,
  WifiOff,
  X,
  XCircle,
} from 'lucide-react';
import {
  type AdminDashboardSnapshot,
  type AuthUser,
  PURCHASE_STATUS_META,
  REQUEST_STATUS_META,
} from '../game/cashCatalog';
import { type RealtimeStatus, getCashEndpointInfo } from '../game/cashApi';

type AdminTab = 'pending' | 'all' | 'purchases';

interface AdminModalProps {
  open: boolean;
  user: AuthUser | null;
  dashboard: AdminDashboardSnapshot | null;
  realtimeStatus: RealtimeStatus;
  onClose: () => void;
  onRefreshDashboard: () => Promise<void>;
  onLogout: () => Promise<void>;
  onDecideRequest: (requestId: string, decision: 'approve' | 'reject', note: string) => Promise<void>;
  onRefund: (input: { requestId?: string; purchaseId?: string; note: string }) => Promise<void>;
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

export function AdminModal({
  open,
  user,
  dashboard,
  realtimeStatus,
  onClose,
  onRefreshDashboard,
  onLogout,
  onDecideRequest,
  onRefund,
  onUiClick,
}: AdminModalProps) {
  const [tab, setTab] = useState<AdminTab>('pending');
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [confirmRefundId, setConfirmRefundId] = useState<string | null>(null);
  const [actionBusyId, setActionBusyId] = useState<string | null>(null);
  const [panelFeedback, setPanelFeedback] = useState<{ kind: 'ok' | 'err'; text: string } | null>(
    null
  );

  useEffect(() => {
    if (open && user?.role === 'admin') {
      setPanelFeedback(null);
      setConfirmRefundId(null);
      void onRefreshDashboard().catch(() => {
        // Ignore transient fetch error; WS init may populate shortly
      });
    }
  }, [open, user?.role, onRefreshDashboard]);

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

  const requests = dashboard?.requests ?? [];
  const purchases = dashboard?.purchases ?? [];
  const pendingRequests = useMemo(() => requests.filter((r) => r.status === 'pending'), [requests]);
  const approvedCouponsTotal = useMemo(
    () =>
      requests
        .filter((r) => r.status === 'approved')
        .reduce((sum, r) => sum + r.totalCoupons, 0),
    [requests]
  );

  // Strictly require server-assigned role === 'admin'
  if (!open || user?.role !== 'admin') return null;

  const wsOnline = realtimeStatus === 'connected';
  const endpointInfo = getCashEndpointInfo();

  const handleDecide = async (requestId: string, decision: 'approve' | 'reject') => {
    if (actionBusyId) return;
    setActionBusyId(requestId);
    setPanelFeedback(null);
    try {
      await onDecideRequest(requestId, decision, (notes[requestId] ?? '').trim());
      onUiClick?.();
      setPanelFeedback({
        kind: 'ok',
        text: decision === 'approve' ? 'อนุมัติคำขอและเพิ่มคูปองให้ผู้เล่นแล้ว' : 'ปฏิเสธคำขอแล้ว',
      });
    } catch (err) {
      setPanelFeedback({
        kind: 'err',
        text: err instanceof Error ? err.message : 'ดำเนินการไม่สำเร็จ',
      });
    } finally {
      setActionBusyId(null);
    }
  };

  const handleRefundAction = async (target: { requestId?: string; purchaseId?: string }) => {
    const key = target.requestId ?? target.purchaseId ?? '';
    if (!key || actionBusyId) return;
    setActionBusyId(key);
    setPanelFeedback(null);
    try {
      await onRefund({ ...target, note: (notes[key] ?? '').trim() });
      onUiClick?.();
      setConfirmRefundId(null);
      setPanelFeedback({ kind: 'ok', text: 'ดำเนินการคืนเงินและซิงก์ยอดให้ผู้เล่นเรียลไทม์แล้ว' });
    } catch (err) {
      setPanelFeedback({
        kind: 'err',
        text: err instanceof Error ? err.message : 'คืนเงินไม่สำเร็จ',
      });
    } finally {
      setActionBusyId(null);
    }
  };

  const visibleRequests = tab === 'pending' ? pendingRequests : requests;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-950/75"
      role="dialog"
      aria-modal="true"
      aria-label="แผงอนุมัติคำขอแอดมิน"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="h-full w-full max-w-2xl flex flex-col border-l border-amber-500/35 overflow-hidden shadow-2xl"
        style={{
          background: 'linear-gradient(165deg, rgba(10,18,38,0.99) 0%, rgba(4,9,22,0.99) 100%)',
        }}
      >
        {/* Header */}
        <div className="shrink-0 flex flex-col gap-2 px-4 sm:px-5 py-3.5 border-b border-amber-500/20 bg-slate-950/70">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-rose-500/20 border border-rose-400/45 flex items-center justify-center text-rose-300 shrink-0">
                <ShieldCheck className="w-4.5 h-4.5" />
              </div>
              <div className="min-w-0">
                <h2 className="font-display text-lg font-bold text-amber-50 leading-tight truncate">
                  แผงอนุมัติแอดมิน (Realtime)
                </h2>
                <div className="flex items-center gap-2 text-[11px] text-slate-400 mt-0.5 flex-wrap">
                  <span className="text-emerald-300 font-medium truncate">{user.username}</span>
                  <span aria-hidden="true">·</span>
                  <span className="text-rose-300 font-medium">role: admin</span>
                  <span aria-hidden="true">·</span>
                  <span className="text-sky-300/90 font-medium">Bearer Auth</span>
                  <span aria-hidden="true">·</span>
                  <span
                    className={`inline-flex items-center gap-1 ${
                      wsOnline ? 'text-emerald-400' : 'text-amber-300'
                    }`}
                  >
                    {wsOnline ? <Wifi className="w-3 h-3" /> : <WifiOff className="w-3 h-3" />}
                    {wsOnline ? 'เชื่อมต่อสด' : 'กำลังเชื่อม'}
                  </span>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => void onRefreshDashboard()}
                aria-label="รีเฟรชข้อมูลแอดมิน"
                className="p-2 rounded-xl border border-slate-700/80 text-slate-300 hover:text-white hover:border-sky-400/50 transition-colors cursor-pointer"
              >
                <RefreshCw className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => void onLogout()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-rose-500/40 bg-rose-500/12 text-rose-200 hover:bg-rose-500/20 text-xs font-semibold transition-colors cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">ออกจากระบบ</span>
              </button>
              <button
                type="button"
                onClick={onClose}
                aria-label="ปิดหน้าต่างแอดมิน"
                className="p-2 rounded-xl border border-slate-700/80 text-slate-300 hover:text-white hover:border-amber-400/50 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
          <div className="text-[10px] font-mono text-slate-500 truncate">
            API: {endpointInfo.apiLabel} · WS: {endpointInfo.wsLabel}
          </div>
        </div>

        {/* Authenticated Admin Approval Dashboard */}
        <div className="flex-1 min-h-0 flex flex-col">
          {/* Summary Strip */}
          <div className="shrink-0 grid grid-cols-2 sm:grid-cols-4 gap-2.5 px-4 sm:px-5 pt-3.5">
            <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2">
              <div className="text-[11px] text-amber-200/80">รออนุมัติ</div>
              <div className="font-display font-bold text-xl text-amber-300 tabular-nums">
                {pendingRequests.length}
              </div>
            </div>
            <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-2">
              <div className="text-[11px] text-emerald-200/80">คูปองที่อนุมัติแล้ว</div>
              <div className="font-display font-bold text-xl text-emerald-300 tabular-nums">
                {approvedCouponsTotal.toLocaleString()}
              </div>
            </div>
            <div className="rounded-xl border border-sky-500/30 bg-sky-500/10 px-3 py-2">
              <div className="text-[11px] text-sky-200/80">รายการซื้อสกิน</div>
              <div className="font-display font-bold text-xl text-sky-300 tabular-nums">
                {purchases.length}
              </div>
            </div>
            <div className="rounded-xl border border-slate-700/80 bg-slate-900/70 px-3 py-2">
              <div className="text-[11px] text-slate-400">บัญชีในระบบ</div>
              <div className="font-display font-bold text-xl text-white tabular-nums">
                {dashboard?.players.length ?? 0}
              </div>
            </div>
          </div>

          {/* Filter Tabs */}
          <div className="shrink-0 flex items-center gap-1.5 px-4 sm:px-5 py-3 border-b border-slate-800/80 overflow-x-auto">
            {(
              [
                { id: 'pending', label: `รออนุมัติ (${pendingRequests.length})` },
                { id: 'all', label: `คำขอทั้งหมด (${requests.length})` },
                { id: 'purchases', label: `ประวัติซื้อสกิน (${purchases.length})` },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  setTab(t.id);
                  setPanelFeedback(null);
                  setConfirmRefundId(null);
                  onUiClick?.();
                }}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
                  tab === t.id
                    ? 'bg-amber-400 text-slate-950 border-amber-300'
                    : 'bg-slate-900/70 text-slate-300 border-slate-700/70 hover:text-white'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {panelFeedback && (
            <div
              role="status"
              className={`shrink-0 mx-4 sm:mx-5 mt-3 px-3.5 py-2 rounded-xl border text-xs font-medium ${
                panelFeedback.kind === 'ok'
                  ? 'border-emerald-500/45 bg-emerald-500/12 text-emerald-200'
                  : 'border-rose-500/45 bg-rose-500/12 text-rose-200'
              }`}
            >
              {panelFeedback.text}
            </div>
          )}

          <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-5 flex flex-col gap-2.5">
            {tab !== 'purchases' ? (
              visibleRequests.length === 0 ? (
                <div className="rounded-xl border border-slate-800 bg-slate-900/40 p-8 text-center text-sm text-slate-400">
                  {tab === 'pending' ? 'ไม่มีคำขอที่รออนุมัติในขณะนี้' : 'ยังไม่มีคำขอเติมคูปอง'}
                </div>
              ) : (
                visibleRequests.map((r) => {
                  const meta = REQUEST_STATUS_META[r.status];
                  const busy = actionBusyId === r.id;
                  const confirmingRefund = confirmRefundId === r.id;
                  return (
                    <div
                      key={r.id}
                      className="rounded-2xl border border-slate-700/75 bg-slate-900/75 p-3.5 flex flex-col gap-2.5"
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-display font-bold text-sm text-white">
                              {r.playerLabel}
                            </span>
                            <span className="font-mono text-[10px] text-slate-400">
                              ({r.playerId})
                            </span>
                            <span
                              className="text-[11px] font-semibold px-2 py-0.5 rounded-md"
                              style={{ color: meta.color, backgroundColor: meta.bg }}
                            >
                              {meta.labelTH}
                            </span>
                          </div>
                          <div className="text-xs text-slate-300 mt-1 flex items-center gap-2 flex-wrap">
                            <span className="inline-flex items-center gap-1 text-amber-300 font-semibold">
                              <Coins className="w-3.5 h-3.5" />
                              +{r.totalCoupons.toLocaleString()} คูปอง
                            </span>
                            <span>· ฿{r.priceTHB}</span>
                            <span>· อ้างอิง: {r.paymentRef}</span>
                            <span className="text-slate-400">· {formatTimeTH(r.createdAt)}</span>
                          </div>
                          {r.adminNote && (
                            <div className="text-[11px] text-sky-300 mt-1">
                              หมายเหตุ: {r.adminNote}
                            </div>
                          )}
                          {r.status === 'refunded' && typeof r.refundedCoupons === 'number' && (
                            <div className="text-[11px] text-purple-300 mt-0.5">
                              หักคืนแล้ว: {r.refundedCoupons.toLocaleString()} คูปอง
                            </div>
                          )}
                        </div>
                        <span className="font-mono text-[10px] text-slate-500 shrink-0">
                          {r.id}
                        </span>
                      </div>

                      {(r.status === 'pending' || r.status === 'approved') && (
                        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 pt-2 border-t border-slate-800/80">
                          <input
                            type="text"
                            value={notes[r.id] ?? ''}
                            onChange={(e) =>
                              setNotes((prev) => ({ ...prev, [r.id]: e.target.value }))
                            }
                            maxLength={200}
                            placeholder="หมายเหตุแอดมิน (ไม่บังคับ)"
                            className="flex-1 min-w-0 rounded-lg border border-slate-700 bg-slate-950/90 px-2.5 py-1.5 text-xs text-white focus:outline-2 focus:outline-amber-400"
                          />
                          {r.status === 'pending' ? (
                            <div className="flex items-center gap-1.5 shrink-0">
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => void handleDecide(r.id, 'approve')}
                                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-500/20 border border-emerald-400/60 text-emerald-200 hover:bg-emerald-500/30 text-xs font-semibold cursor-pointer disabled:opacity-50"
                              >
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                <span>อนุมัติ</span>
                              </button>
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => void handleDecide(r.id, 'reject')}
                                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-rose-500/20 border border-rose-400/60 text-rose-200 hover:bg-rose-500/30 text-xs font-semibold cursor-pointer disabled:opacity-50"
                              >
                                <XCircle className="w-3.5 h-3.5" />
                                <span>ปฏิเสธ</span>
                              </button>
                            </div>
                          ) : confirmingRefund ? (
                            <div className="flex items-center gap-1.5 shrink-0">
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => void handleRefundAction({ requestId: r.id })}
                                className="px-3 py-1.5 rounded-lg bg-purple-500 text-white text-xs font-semibold hover:bg-purple-400 cursor-pointer disabled:opacity-50"
                              >
                                ยืนยันคืนเงิน
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmRefundId(null)}
                                className="px-2.5 py-1.5 rounded-lg border border-slate-700 text-slate-300 text-xs cursor-pointer"
                              >
                                ยกเลิก
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => setConfirmRefundId(r.id)}
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-purple-500/20 border border-purple-400/60 text-purple-200 hover:bg-purple-500/30 text-xs font-semibold cursor-pointer shrink-0"
                            >
                              <RotateCcw className="w-3.5 h-3.5" />
                              <span>คืนเงิน</span>
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })
              )
            ) : purchases.length === 0 ? (
              <div className="rounded-xl border border-slate-800 bg-slate-900/40 p-8 text-center text-sm text-slate-400">
                ยังไม่มีประวัติการซื้อสกิน
              </div>
            ) : (
              purchases.map((p) => {
                const meta = PURCHASE_STATUS_META[p.status];
                const busy = actionBusyId === p.id;
                const confirmingRefund = confirmRefundId === p.id;
                return (
                  <div
                    key={p.id}
                    className="rounded-2xl border border-slate-700/75 bg-slate-900/75 p-3.5 flex flex-col gap-2"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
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
                        <div className="text-xs text-slate-300 mt-1 flex items-center gap-2 flex-wrap">
                          <span>ผู้เล่น: {p.playerLabel}</span>
                          <span className="font-mono text-[10px] text-slate-400">({p.playerId})</span>
                          <span className="text-amber-300 font-semibold">
                            · {p.price.toLocaleString()} คูปอง
                          </span>
                          <span className="text-slate-400">· {formatTimeTH(p.createdAt)}</span>
                        </div>
                        {p.adminNote && (
                          <div className="text-[11px] text-sky-300 mt-1">หมายเหตุ: {p.adminNote}</div>
                        )}
                      </div>
                      <span className="font-mono text-[10px] text-slate-500 shrink-0">{p.id}</span>
                    </div>

                    {p.status === 'completed' && (
                      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 pt-2 border-t border-slate-800/80">
                        <input
                          type="text"
                          value={notes[p.id] ?? ''}
                          onChange={(e) =>
                            setNotes((prev) => ({ ...prev, [p.id]: e.target.value }))
                          }
                          maxLength={200}
                          placeholder="เหตุผลคืนเงินสกิน (ไม่บังคับ)"
                          className="flex-1 min-w-0 rounded-lg border border-slate-700 bg-slate-950/90 px-2.5 py-1.5 text-xs text-white focus:outline-2 focus:outline-amber-400"
                        />
                        {confirmingRefund ? (
                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => void handleRefundAction({ purchaseId: p.id })}
                              className="px-3 py-1.5 rounded-lg bg-purple-500 text-white text-xs font-semibold hover:bg-purple-400 cursor-pointer disabled:opacity-50"
                            >
                              ยืนยันคืนเงินสกิน
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmRefundId(null)}
                              className="px-2.5 py-1.5 rounded-lg border border-slate-700 text-slate-300 text-xs cursor-pointer"
                            >
                              ยกเลิก
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => setConfirmRefundId(p.id)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-purple-500/20 border border-purple-400/60 text-purple-200 hover:bg-purple-500/30 text-xs font-semibold cursor-pointer shrink-0"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                            <span>คืนเงินและล็อกสกิน</span>
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
