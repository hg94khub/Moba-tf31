import { useEffect, useRef, useState } from 'react';
import {
  Eye,
  EyeOff,
  KeyRound,
  LogIn,
  Play,
  ShieldCheck,
  Sparkles,
  UserPlus,
  Users,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { type RealtimeStatus, getCashEndpointInfo } from '../game/cashApi';
import {
  AUTH_MIN_PASSWORD_LEN,
  validateAuthPassword,
  validateAuthUsername,
} from '../game/cashCatalog';
import { HERO_LIST } from '../game/constants';
import { HERO_PORTRAITS } from '../game/portraits';

type AuthTab = 'login' | 'register';

interface AuthGateProps {
  checkingSession: boolean;
  adminConfigured: boolean;
  adminSetupEnabled: boolean;
  adminHashInvalid?: boolean;
  realtimeStatus: RealtimeStatus;
  onLogin: (username: string, password: string) => Promise<void>;
  onRegister: (input: {
    username: string;
    password: string;
    displayName?: string;
  }) => Promise<void>;
  onSetupAdmin: (username: string, password: string, setupKey: string) => Promise<void>;
  onEnterGuest: () => void;
  onUiClick?: () => void;
  defaultUsername?: string;
}

export function AuthGate({
  checkingSession,
  adminConfigured,
  adminSetupEnabled,
  adminHashInvalid = false,
  realtimeStatus,
  onLogin,
  onRegister,
  onSetupAdmin,
  onEnterGuest,
  onUiClick,
  defaultUsername = '',
}: AuthGateProps) {
  const [tab, setTab] = useState<AuthTab>('login');
  const [setupMode, setSetupMode] = useState(false);

  const [username, setUsername] = useState(defaultUsername);
  const usernameTouchedRef = useRef(false);
  const [displayName, setDisplayName] = useState('');

  useEffect(() => {
    if (!usernameTouchedRef.current && defaultUsername && !username) {
      setUsername(defaultUsername);
    }
  }, [defaultUsername, username]);
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [setupKey, setSetupKey] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const canClaimAdmin = !adminConfigured && adminSetupEnabled;
  const wsOnline = realtimeStatus === 'connected';
  const endpointInfo = getCashEndpointInfo();

  const switchTab = (next: AuthTab) => {
    setSetupMode(false);
    setTab(next);
    setError(null);
    setConfirmPassword('');
    onUiClick?.();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setError(null);

    const trimmedUser = username.trim();
    if (setupMode || tab === 'register') {
      const uCheck = validateAuthUsername(trimmedUser);
      if (!uCheck.ok) {
        setError(uCheck.error);
        return;
      }
      const pCheck = validateAuthPassword(password);
      if (!pCheck.ok) {
        setError(pCheck.error);
        return;
      }
      if (setupMode && !setupKey.trim()) {
        setError('กรุณากรอกรหัสยืนยันตั้งค่าแอดมิน (ADMIN_SETUP_KEY)');
        return;
      }
      if (password !== confirmPassword) {
        setError('รหัสผ่านและยืนยันรหัสผ่านไม่ตรงกัน');
        return;
      }
    } else {
      if (!trimmedUser || !password) {
        setError('กรุณากรอกชื่อผู้ใช้และรหัสผ่าน');
        return;
      }
    }

    setBusy(true);
    try {
      if (setupMode) {
        await onSetupAdmin(trimmedUser, password, setupKey.trim());
      } else if (tab === 'register') {
        await onRegister({
          username: trimmedUser,
          password,
          displayName: displayName.trim() || undefined,
        });
      } else {
        await onLogin(trimmedUser, password);
      }
      onUiClick?.();
      setPassword('');
      setConfirmPassword('');
      setSetupKey('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'ดำเนินการไม่สำเร็จ');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-40 h-[100dvh] w-screen overflow-y-auto overflow-x-hidden bg-[#040712] text-white"
      role="main"
      aria-label="หน้าเข้าสู่ระบบ ศึกป้อมปราการ FPS"
    >
      {/* Atmospheric dark arena backdrop */}
      <div
        className="pointer-events-none fixed inset-0"
        style={{
          background:
            'radial-gradient(ellipse 85% 75% at 24% 48%, rgba(217,119,6,0.16) 0%, rgba(15,23,42,0.52) 48%, rgba(2,4,10,0.98) 100%)',
        }}
      />
      <div
        className="pointer-events-none fixed inset-0"
        style={{
          background:
            'radial-gradient(ellipse 52% 56% at 78% 28%, rgba(56,189,248,0.12) 0%, transparent 65%), radial-gradient(ellipse 46% 40% at 72% 88%, rgba(185,28,28,0.14) 0%, transparent 70%)',
        }}
      />
      <div
        className="pointer-events-none fixed inset-0 opacity-30"
        style={{
          backgroundImage:
            'linear-gradient(118deg, transparent 0%, transparent 46%, rgba(245,158,11,0.12) 46.3%, transparent 46.8%), linear-gradient(62deg, transparent 0%, transparent 58%, rgba(56,189,248,0.09) 58.2%, transparent 58.7%)',
        }}
      />

      <div className="relative z-10 min-h-[100dvh] w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 lg:py-8 flex flex-col justify-between gap-6">
        {/* Compact top strip */}
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-8 h-8 rounded-xl border border-amber-400/50 bg-amber-500/15 flex items-center justify-center text-amber-300 shrink-0">
              <ShieldCheck className="w-4.5 h-4.5" />
            </span>
            <span className="font-display text-sm sm:text-base font-bold tracking-wide text-amber-100 truncate">
              ศึกป้อมปราการ FPS
            </span>
            <span className="hidden sm:inline-block h-3.5 w-px bg-amber-400/35" aria-hidden="true" />
            <span className="hidden sm:inline text-[11px] font-display font-semibold tracking-wider text-amber-300/85">
              5v5 MOBA · ARENA ACCESS
            </span>
          </div>

          <div className="flex items-center gap-2 text-[11px] shrink-0">
            <span
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border ${
                wsOnline
                  ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-300'
                  : 'border-amber-500/35 bg-amber-500/10 text-amber-200'
              }`}
            >
              {wsOnline ? <Wifi className="w-3 h-3" /> : <WifiOff className="w-3 h-3" />}
              <span>{wsOnline ? 'เซิร์ฟเวอร์พร้อม' : 'กำลังเชื่อมเซิร์ฟเวอร์'}</span>
            </span>
          </div>
        </div>

        {/* Center 2-column Arena Showcase + Auth Card */}
        <div className="flex-1 flex flex-col lg:flex-row items-center justify-center gap-8 lg:gap-12">
          {/* Left Showcase */}
          <section className="w-full lg:flex-1 flex flex-col items-center lg:items-start text-center lg:text-left gap-5">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-lg border border-amber-400/35 bg-amber-500/10 text-amber-200 text-xs font-display font-semibold tracking-wider">
              <Sparkles className="w-3.5 h-3.5 text-amber-300" />
              <span>เข้าสู่สนามรบ 5v5 มุมมองบุคคลที่หนึ่ง</span>
            </div>

            <div className="flex flex-col gap-2">
              <h1 className="font-display text-3xl sm:text-4xl lg:text-5xl font-bold text-amber-50 leading-tight tracking-tight">
                ศึกป้อมปราการ FPS
              </h1>
              <p className="text-sm sm:text-base text-slate-300 max-w-lg leading-relaxed">
                เข้าสู่ระบบเพื่อบันทึกยอดคูปอง สกินฮีโร่ที่ปลดล็อก คำขอเติมเงิน และประวัติการซื้อของคุณบนเซิร์ฟเวอร์แบบเรียลไทม์
              </p>
            </div>

            {/* 5 Hero Portrait Roster Strip */}
            <div className="w-full max-w-lg pt-1">
              <div className="grid grid-cols-5 gap-2.5 sm:gap-3">
                {HERO_LIST.map((hero) => {
                  const p = HERO_PORTRAITS[hero.id];
                  return (
                    <div
                      key={hero.id}
                      className="flex flex-col items-center gap-1.5 group"
                    >
                      <div
                        className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl overflow-hidden border-2 shadow-lg transition-transform duration-200 group-hover:-translate-y-0.5"
                        style={{
                          backgroundColor: p.bg,
                          borderColor: `${hero.accentColor}aa`,
                          boxShadow: `0 6px 20px ${hero.accentColor}28`,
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
                      <span className="text-[11px] font-display font-semibold text-slate-200 truncate max-w-full">
                        {hero.title}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="hidden lg:grid grid-cols-3 gap-3 w-full max-w-lg pt-2">
              <div className="rounded-xl border border-slate-800/90 bg-slate-900/60 px-3.5 py-2.5">
                <div className="font-display font-bold text-lg text-amber-300 tabular-nums">5v5</div>
                <div className="text-[11px] text-slate-400">ต่อสู้ 3 เลน</div>
              </div>
              <div className="rounded-xl border border-slate-800/90 bg-slate-900/60 px-3.5 py-2.5">
                <div className="font-display font-bold text-lg text-sky-300 tabular-nums">10</div>
                <div className="text-[11px] text-slate-400">สกินสะสม</div>
              </div>
              <div className="rounded-xl border border-slate-800/90 bg-slate-900/60 px-3.5 py-2.5">
                <div className="font-display font-bold text-lg text-emerald-300 tabular-nums">
                  สด
                </div>
                <div className="text-[11px] text-slate-400">ซิงก์บัญชีเรียลไทม์</div>
              </div>
            </div>
          </section>

          {/* Right Auth Card */}
          <section className="w-full max-w-[440px] shrink-0">
            <div
              className="rounded-2xl border border-amber-500/35 overflow-hidden shadow-2xl"
              style={{
                background:
                  'linear-gradient(165deg, rgba(10,18,38,0.97) 0%, rgba(4,9,22,0.98) 100%)',
                boxShadow: '0 24px 60px rgba(0,0,0,0.65), inset 0 1px 0 rgba(251,191,36,0.22)',
              }}
            >
              {checkingSession ? (
                <div className="p-10 flex flex-col items-center justify-center gap-3 text-slate-300 text-sm">
                  <div className="w-8 h-8 rounded-full border-2 border-amber-400/30 border-t-amber-400 animate-spin" />
                  <span>กำลังตรวจสอบเซสชัน...</span>
                </div>
              ) : (
                <>
                  {/* Tabs or Admin First-Run Header */}
                  {setupMode ? (
                    <div className="flex items-center justify-between gap-2 px-5 py-3.5 border-b border-rose-500/30 bg-rose-950/30">
                      <div className="flex items-center gap-2 text-rose-200">
                        <KeyRound className="w-4 h-4 text-rose-300" />
                        <span className="font-display font-bold text-sm">
                          ตั้งค่าบัญชีแอดมินครั้งแรก
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setSetupMode(false);
                          setError(null);
                        }}
                        className="text-xs text-slate-300 hover:text-white underline underline-offset-2 cursor-pointer"
                      >
                        กลับไปหน้าเข้าสู่ระบบ
                      </button>
                    </div>
                  ) : (
                    <div
                      className="grid grid-cols-2 border-b border-slate-800/90 bg-slate-950/55"
                      role="tablist"
                      aria-label="เลือกรูปแบบบัญชี"
                    >
                      <button
                        type="button"
                        role="tab"
                        aria-selected={tab === 'login'}
                        onClick={() => switchTab('login')}
                        className={`relative flex items-center justify-center gap-2 py-3.5 text-sm font-display font-bold transition-colors cursor-pointer ${
                          tab === 'login'
                            ? 'text-amber-300 bg-amber-500/10'
                            : 'text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        <LogIn className="w-4 h-4" />
                        <span>เข้าสู่ระบบ</span>
                        {tab === 'login' && (
                          <span className="absolute inset-x-0 bottom-0 h-0.5 bg-amber-400" />
                        )}
                      </button>
                      <button
                        type="button"
                        role="tab"
                        aria-selected={tab === 'register'}
                        onClick={() => switchTab('register')}
                        className={`relative flex items-center justify-center gap-2 py-3.5 text-sm font-display font-bold transition-colors cursor-pointer ${
                          tab === 'register'
                            ? 'text-amber-300 bg-amber-500/10'
                            : 'text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        <UserPlus className="w-4 h-4" />
                        <span>สมัครสมาชิก</span>
                        {tab === 'register' && (
                          <span className="absolute inset-x-0 bottom-0 h-0.5 bg-amber-400" />
                        )}
                      </button>
                    </div>
                  )}

                  {/* Form */}
                  <form onSubmit={handleSubmit} className="p-5 sm:p-6 flex flex-col gap-3.5">
                    {setupMode && (
                      <p className="text-xs text-rose-100/85 leading-relaxed bg-rose-500/10 border border-rose-500/30 rounded-xl px-3.5 py-2.5">
                        ต้องกรอกรหัสยืนยัน <span className="font-mono">ADMIN_SETUP_KEY</span> ที่กำหนดไว้บนเซิร์ฟเวอร์เพื่อเปิดใช้งานบัญชีแอดมินครั้งแรก (ล็อกถาวรเมื่อตั้งค่าเสร็จ)
                      </p>
                    )}

                    {adminHashInvalid && (
                      <div
                        role="status"
                        className="px-3.5 py-2.5 rounded-xl border border-amber-400/50 bg-amber-500/12 text-amber-200 text-xs leading-relaxed"
                      >
                        ตรวจพบค่า <span className="font-mono">ADMIN_PASSWORD_HASH</span> ใน Secrets ยังไม่ใช่รูปแบบแฮชที่รองรับ (รองรับ <span className="font-mono">scrypt$...</span>, <span className="font-mono">bcrypt $2b$...</span>, หรือ <span className="font-mono">SHA-256 64 หลัก</span>)
                      </div>
                    )}

                    {error && (
                      <div
                        role="alert"
                        className="px-3.5 py-2.5 rounded-xl border border-rose-500/45 bg-rose-500/12 text-rose-200 text-xs font-medium"
                      >
                        {error}
                      </div>
                    )}

                    {setupMode && (
                      <label className="flex flex-col gap-1 text-xs text-rose-200">
                        <span>รหัสยืนยันตั้งค่าแอดมิน (Setup Key)</span>
                        <input
                          type="password"
                          autoComplete="off"
                          required
                          maxLength={128}
                          value={setupKey}
                          onChange={(e) => setSetupKey(e.target.value)}
                          placeholder="กรอก ADMIN_SETUP_KEY จากฝั่งเซิร์ฟเวอร์"
                          className="rounded-xl border border-rose-500/50 bg-slate-950/90 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:outline-2 focus:outline-rose-400"
                        />
                      </label>
                    )}

                    <label className="flex flex-col gap-1 text-xs text-slate-300">
                      <span>ชื่อผู้ใช้ (Username)</span>
                      <input
                        type="text"
                        autoComplete="username"
                        required
                        maxLength={32}
                        value={username}
                        onChange={(e) => {
                          usernameTouchedRef.current = true;
                          setUsername(e.target.value);
                        }}
                        placeholder={tab === 'register' || setupMode ? 'เช่น player_01 (a-z, 0-9)' : 'กรอกชื่อผู้ใช้'}
                        className="rounded-xl border border-slate-700/90 bg-slate-950/90 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:outline-2 focus:outline-amber-400"
                      />
                    </label>

                    {!setupMode && tab === 'register' && (
                      <label className="flex flex-col gap-1 text-xs text-slate-300">
                        <span>
                          ชื่อที่แสดงในเกม <span className="text-slate-500">(ไม่บังคับ)</span>
                        </span>
                        <input
                          type="text"
                          autoComplete="nickname"
                          maxLength={32}
                          value={displayName}
                          onChange={(e) => setDisplayName(e.target.value)}
                          placeholder="เช่น นักรบสายฟ้า"
                          className="rounded-xl border border-slate-700/90 bg-slate-950/90 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:outline-2 focus:outline-amber-400"
                        />
                      </label>
                    )}

                    <label className="flex flex-col gap-1 text-xs text-slate-300">
                      <span>รหัสผ่าน (Password)</span>
                      <div className="relative">
                        <input
                          type={showPassword ? 'text' : 'password'}
                          autoComplete={
                            setupMode || tab === 'register' ? 'new-password' : 'current-password'
                          }
                          required
                          maxLength={128}
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          placeholder={
                            setupMode || tab === 'register'
                              ? `อย่างน้อย ${AUTH_MIN_PASSWORD_LEN} ตัวอักษร`
                              : 'กรอกรหัสผ่าน'
                          }
                          className="w-full rounded-xl border border-slate-700/90 bg-slate-950/90 pl-3.5 pr-10 py-2.5 text-sm text-white placeholder:text-slate-500 focus:outline-2 focus:outline-amber-400"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword((prev) => !prev)}
                          aria-label={showPassword ? 'ซ่อนรหัสผ่าน' : 'แสดงรหัสผ่าน'}
                          className="absolute inset-y-0 right-0 px-3 flex items-center text-slate-400 hover:text-slate-200 cursor-pointer"
                        >
                          {showPassword ? (
                            <EyeOff className="w-4 h-4" />
                          ) : (
                            <Eye className="w-4 h-4" />
                          )}
                        </button>
                      </div>
                    </label>

                    {(setupMode || tab === 'register') && (
                      <label className="flex flex-col gap-1 text-xs text-slate-300">
                        <span>ยืนยันรหัสผ่าน (Confirm Password)</span>
                        <input
                          type={showPassword ? 'text' : 'password'}
                          autoComplete="new-password"
                          required
                          maxLength={128}
                          value={confirmPassword}
                          onChange={(e) => setConfirmPassword(e.target.value)}
                          placeholder="กรอกรหัสผ่านอีกครั้ง"
                          className="rounded-xl border border-slate-700/90 bg-slate-950/90 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:outline-2 focus:outline-amber-400"
                        />
                      </label>
                    )}

                    <button
                      type="submit"
                      disabled={busy}
                      className="mt-1 w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl border-2 border-amber-300/90 text-amber-50 font-display font-bold text-sm tracking-wide transition-all hover:brightness-110 disabled:opacity-55 cursor-pointer"
                      style={{
                        background:
                          'linear-gradient(135deg, #7f1d1d 0%, #b91c1c 48%, #d97706 100%)',
                        boxShadow: '0 0 20px rgba(217,119,6,0.32)',
                      }}
                    >
                      <Play className="w-4 h-4 fill-amber-200 text-amber-200" />
                      <span>
                        {busy
                          ? 'กำลังดำเนินการ...'
                          : setupMode
                          ? 'บันทึกบัญชีแอดมินและเข้าสู่ล็อบบี้'
                          : tab === 'register'
                          ? 'สร้างบัญชีและเข้าสู่ล็อบบี้'
                          : 'เข้าสู่ระบบ'}
                      </span>
                    </button>

                    {!setupMode && (
                      <p className="text-[11px] text-center text-slate-400 leading-relaxed">
                        {tab === 'login'
                          ? 'ผู้เล่นและแอดมินใช้หน้านี้ร่วมกัน โดยสิทธิ์จะถูกตรวจสอบจากเซิร์ฟเวอร์เท่านั้น'
                          : 'บัญชีใหม่ได้รับสิทธิ์ผู้เล่นและบันทึกคูปอง/สกินแยกเฉพาะบัญชีบนเซิร์ฟเวอร์'}
                      </p>
                    )}
                  </form>

                  {/* Guest Preview Option */}
                  {!setupMode && (
                    <div className="px-5 sm:px-6 pb-5 pt-0 flex flex-col gap-3">
                      <div className="flex items-center gap-3 text-[11px] text-slate-500">
                        <span className="h-px flex-1 bg-slate-800" />
                        <span>หรือ</span>
                        <span className="h-px flex-1 bg-slate-800" />
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          onUiClick?.();
                          onEnterGuest();
                        }}
                        className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl border border-slate-700/90 bg-slate-900/75 text-slate-200 hover:border-sky-400/55 hover:text-white text-xs font-semibold transition-colors cursor-pointer"
                      >
                        <Users className="w-4 h-4 text-sky-300" />
                        <span>ทดลองเล่นแบบแขก (Guest)</span>
                      </button>

                      <p className="text-[10px] text-center text-amber-300/80 leading-snug">
                        โหมดแขกเป็นตัวอย่างชั่วคราว — ไม่บันทึกคูปอง สกิน หรือประวัติบนเซิร์ฟเวอร์
                      </p>

                      {canClaimAdmin ? (
                        <button
                          type="button"
                          onClick={() => {
                            setSetupMode(true);
                            setError(null);
                            setConfirmPassword('');
                            setSetupKey('');
                          }}
                          className="mt-0.5 text-[11px] text-rose-300/90 hover:text-rose-200 underline underline-offset-2 text-center cursor-pointer"
                        >
                          เปิดใช้บัญชีแอดมินด้วย Setup Key
                        </button>
                      ) : (
                        !adminConfigured && (
                          <p className="text-[10px] text-center text-slate-500 leading-snug">
                            ปิดการสมัครแอดมินผ่านหน้าเว็บ — เจ้าของระบบต้องตั้งค่า <span className="font-mono">ADMIN_USER</span> และ <span className="font-mono">ADMIN_PASSWORD_HASH</span> ใน Server Secrets
                          </p>
                        )
                      )}
                    </div>
                  )}
                </>
              )}
            </div>
          </section>
        </div>

        {/* Compact endpoint footer */}
        <footer className="flex flex-col sm:flex-row items-center justify-between gap-2 text-[10px] font-mono text-slate-500 border-t border-slate-800/70 pt-3">
          <span className="truncate max-w-full">API: {endpointInfo.apiLabel}</span>
          <span className="truncate max-w-full">WS: {endpointInfo.wsLabel}</span>
        </footer>
      </div>
    </div>
  );
}
