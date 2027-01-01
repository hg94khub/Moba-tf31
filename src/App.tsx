import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AdminModal } from './components/AdminModal';
import { AuthGate } from './components/AuthGate';
import { CashShopModal, type CashShopTab } from './components/CashShopModal';
import { EndScreen } from './components/EndScreen';
import { HudLayoutEditor } from './components/HudLayoutEditor';
import { HudOverlay } from './components/HudOverlay';
import { MobileControls } from './components/MobileControls';
import { ScoreboardModal } from './components/ScoreboardModal';
import { ShopModal } from './components/ShopModal';
import { StartMenu } from './components/StartMenu';
import {
  CashRealtimeClient,
  type RealtimeStatus,
  createTopUpRequest,
  decideAdminRequest,
  fetchAdminRequests,
  fetchAuthMe,
  fetchHudLayout,
  fetchMe,
  loginUser,
  logoutUser,
  purchaseSkinRequest,
  refundAdminItem,
  registerUser,
  saveHudLayout,
  setupInitialAdmin,
} from './game/cashApi';
import {
  type AdminDashboardSnapshot,
  type AuthUser,
  type CashWsEvent,
  type PlayerWalletSnapshot,
  isSkinOwned,
  upsertPurchase,
  upsertRequest,
} from './game/cashCatalog';
import { MobaGameEngine } from './game/engine';
import type { BuildPresetId, LobbyLaneId } from './game/heroSelect';
import {
  type HudLayoutState,
  createPresetLayout,
  isTouchPreferredDevice,
  loadCachedHudLayout,
  loadTouchControlsPref,
  saveCachedHudLayout,
  saveTouchControlsPref,
} from './game/hudLayout';
import {
  clearLastUsername,
  ensureGuestId,
  patchPlayerPrefs,
  readPlayerPrefs,
} from './game/playerPrefs';
import {
  getHeroSkins,
  loadSelectedSkins,
  saveSelectedSkins,
  type SelectedSkinMap,
} from './game/skins';
import type { Difficulty, HeroId, HudSnapshot } from './game/types';

function emptyWallet(playerId = 'guest'): PlayerWalletSnapshot {
  return {
    playerId,
    couponBalance: 0,
    ownedSkins: [],
    requests: [],
    purchases: [],
    updatedAt: '',
  };
}

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<MobaGameEngine | null>(null);
  const realtimeRef = useRef<CashRealtimeClient | null>(null);

  const initialPrefsRef = useRef<ReturnType<typeof readPlayerPrefs> | null>(null);
  if (initialPrefsRef.current === null) {
    initialPrefsRef.current = readPlayerPrefs();
  }
  const initialPrefs = initialPrefsRef.current;

  const [snap, setSnap] = useState<HudSnapshot | null>(null);
  const [selectedHero, setSelectedHero] = useState<HeroId>(() => initialPrefs.heroId ?? 'gunner');
  const [selectedSkins, setSelectedSkins] = useState<SelectedSkinMap>(() => {
    const base = loadSelectedSkins();
    if (
      initialPrefs.heroId &&
      initialPrefs.skinId &&
      getHeroSkins(initialPrefs.heroId).some((s) => s.id === initialPrefs.skinId)
    ) {
      return { ...base, [initialPrefs.heroId]: initialPrefs.skinId };
    }
    return base;
  });
  const [preferredLane, setPreferredLane] = useState<LobbyLaneId>(() => initialPrefs.lane ?? 'mid');
  const [preferredBuildPreset, setPreferredBuildPreset] = useState<BuildPresetId | undefined>(
    () => initialPrefs.buildPreset
  );
  const [difficulty, setDifficulty] = useState<Difficulty>(() => initialPrefs.botDifficulty ?? 'medium');
  const [muted, setMuted] = useState<boolean>(() =>
    typeof initialPrefs.soundEnabled === 'boolean' ? !initialPrefs.soundEnabled : false
  );
  const [lastUsername, setLastUsername] = useState<string>(() => initialPrefs.lastUsername ?? '');
  const [guestId, setGuestId] = useState<string | null>(() => initialPrefs.guestId ?? null);
  const [shopOpen, setShopOpen] = useState(false);
  const [scoreboardOpen, setScoreboardOpen] = useState(false);

  // Unified Auth Gate state (session token strictly held in React memory — never localStorage)
  const [checkingSession, setCheckingSession] = useState(true);
  const [authUser, setAuthUser] = useState<AuthUser | null>(null);
  const [authToken, setAuthToken] = useState<string | null>(null);
  const [isGuest, setIsGuest] = useState(false);
  const [adminConfigured, setAdminConfigured] = useState(true);
  const [adminSetupEnabled, setAdminSetupEnabled] = useState(false);
  const [adminHashInvalid, setAdminHashInvalid] = useState(false);

  // Real-time Cash Shop & Admin state
  const [cashShopOpen, setCashShopOpen] = useState(false);
  const [cashShopTab, setCashShopTab] = useState<CashShopTab>('topup');
  const [adminOpen, setAdminOpen] = useState(false);
  const [realtimeStatus, setRealtimeStatus] = useState<RealtimeStatus>('connecting');
  const [wallet, setWallet] = useState<PlayerWalletSnapshot>(() => emptyWallet());
  const [adminDashboard, setAdminDashboard] = useState<AdminDashboardSnapshot | null>(null);

  // Mobile Touch Controls & customizable HUD Layout Editor state
  const [touchControlsEnabled, setTouchControlsEnabled] = useState<boolean>(() => {
    const saved = loadTouchControlsPref();
    if (saved !== null) return saved;
    if (typeof initialPrefs.touchEnabled === 'boolean') return initialPrefs.touchEnabled;
    return isTouchPreferredDevice();
  });
  const [layoutEditorOpen, setLayoutEditorOpen] = useState(false);
  const [hudLayout, setHudLayout] = useState<HudLayoutState>(() => {
    return loadCachedHudLayout('guest') ?? createPresetLayout('two_finger');
  });

  const authUserRef = useRef<AuthUser | null>(null);
  authUserRef.current = authUser;
  const authTokenRef = useRef<string | null>(null);
  authTokenRef.current = authToken;
  const sessionEpochRef = useRef(0);

  const gateOpen = !authUser && !isGuest;
  const activePlayerId = authUser?.userId ?? guestId ?? 'guest_preview';

  // Mount Three.js engine once
  useEffect(() => {
    if (!mountRef.current) return;
    const engine = new MobaGameEngine(mountRef.current, (nextSnap) => {
      setSnap(nextSnap);
    });
    engine.setTouchMode(touchControlsEnabled);
    engine.audio.setMuted(muted);
    engineRef.current = engine;

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  // Keep engine touch mode synchronized with toggle
  useEffect(() => {
    engineRef.current?.setTouchMode(touchControlsEnabled);
  }, [touchControlsEnabled]);

  // Auto-enable/disable touch controls on viewport resize when no manual override is saved
  useEffect(() => {
    const onResize = () => {
      if (loadTouchControlsPref() !== null) return;
      setTouchControlsEnabled(isTouchPreferredDevice());
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  // Load cached HUD layout whenever active account changes
  useEffect(() => {
    const scopeKey = authUser?.userId ?? 'guest';
    const cached = loadCachedHudLayout(scopeKey);
    if (cached) {
      setHudLayout(cached);
    }
    if (!authUser) return;

    let alive = true;
    fetchHudLayout(authTokenRef.current)
      .then((res) => {
        if (!alive || !res.layout) return;
        setHudLayout(res.layout);
        saveCachedHudLayout(authUser.userId, res.layout);
      })
      .catch(() => {
        // Offline or unreachable — keep cached/default layout
      });
    return () => {
      alive = false;
    };
  }, [authUser?.userId]);

  // Connect real-time Cash Shop WebSocket & restore active session on mount
  useEffect(() => {
    let active = true;

    const applyWsEvent = (event: CashWsEvent) => {
      if (!active) return;
      const currentUser = authUserRef.current;

      if (event.type === 'init') {
        if (event.wallet && currentUser && event.wallet.playerId === currentUser.userId) {
          setWallet(event.wallet);
        }
        if (event.admin && currentUser?.role === 'admin') {
          setAdminDashboard(event.admin);
        }
      } else if (event.type === 'auth:ok') {
        setAuthUser(event.user);
        setWallet(event.wallet);
        if (event.admin && event.user.role === 'admin') {
          setAdminDashboard(event.admin);
        }
      } else if (event.type === 'admin:authed') {
        if (currentUser?.role === 'admin') {
          setAdminDashboard(event.admin);
        }
      } else if (event.type === 'request:created' || event.type === 'request:updated') {
        if (currentUser && event.request.playerId === currentUser.userId) {
          setWallet((prev) => ({ ...prev, requests: upsertRequest(prev.requests, event.request) }));
        }
        if (currentUser?.role === 'admin') {
          setAdminDashboard((prev) =>
            prev ? { ...prev, requests: upsertRequest(prev.requests, event.request) } : prev
          );
        }
      } else if (event.type === 'purchase:created' || event.type === 'purchase:updated') {
        if (currentUser && event.purchase.playerId === currentUser.userId) {
          setWallet((prev) => ({
            ...prev,
            purchases: upsertPurchase(prev.purchases, event.purchase),
          }));
        }
        if (currentUser?.role === 'admin') {
          setAdminDashboard((prev) =>
            prev ? { ...prev, purchases: upsertPurchase(prev.purchases, event.purchase) } : prev
          );
        }
      } else if (event.type === 'player:updated') {
        if (currentUser && event.wallet.playerId === currentUser.userId) {
          setWallet(event.wallet);
        }
        if (currentUser?.role === 'admin') {
          setAdminDashboard((prev) => {
            if (!prev) return prev;
            const idx = prev.players.findIndex((p) => p.playerId === event.summary.playerId);
            const nextPlayers = [...prev.players];
            if (idx === -1) nextPlayers.unshift(event.summary);
            else nextPlayers[idx] = event.summary;
            return { ...prev, players: nextPlayers, updatedAt: event.summary.updatedAt };
          });
        }
      }
    };

    const client = new CashRealtimeClient(null, applyWsEvent, (st) => {
      if (active) setRealtimeStatus(st);
    });
    realtimeRef.current = client;

    const bootEpoch = sessionEpochRef.current;

    // Restore HttpOnly cookie session (on same-origin preview) & read admin setup status
    fetchAuthMe(null)
      .then((me) => {
        if (!active || sessionEpochRef.current !== bootEpoch) return;
        setAdminConfigured(me.adminConfigured);
        setAdminSetupEnabled(Boolean(me.adminSetupEnabled));
        setAdminHashInvalid(Boolean(me.adminHashInvalid));
        if (me.authenticated && me.user) {
          setAuthUser(me.user);
          setWallet(me.wallet ?? emptyWallet(me.user.userId));
          if (me.user.role === 'admin') {
            fetchAdminRequests(null)
              .then((dash) => {
                if (active && sessionEpochRef.current === bootEpoch) setAdminDashboard(dash);
              })
              .catch(() => {
                // ignore
              });
          }
        }
      })
      .catch(() => {
        // Offline / backend starting; keep user on Auth Gate
      })
      .finally(() => {
        if (active) setCheckingSession(false);
      });

    // Optional non-blocking sync with GET /api/me (silent fallback on 401/404/network error)
    fetchMe(null)
      .then((me) => {
        if (!active || sessionEpochRef.current !== bootEpoch) return;
        if (!me || typeof me.username !== 'string' || (me.role !== 'player' && me.role !== 'admin')) {
          return;
        }
        setWallet((prev) => ({
          ...prev,
          couponBalance: typeof me.coupons === 'number' ? me.coupons : prev.couponBalance,
          ownedSkins: Array.isArray(me.unlockedSkins) ? me.unlockedSkins : prev.ownedSkins,
          purchases:
            Array.isArray(me.recentPurchases) && me.recentPurchases.length > 0
              ? me.recentPurchases
              : prev.purchases,
        }));
        setAuthUser((prev) => {
          if (!prev || prev.username !== me.username) return prev;
          return prev.role === me.role ? prev : { ...prev, role: me.role };
        });
        if (me.role === 'admin' && authUserRef.current?.username === me.username) {
          fetchAdminRequests(null)
            .then((dash) => {
              if (active && sessionEpochRef.current === bootEpoch) setAdminDashboard(dash);
            })
            .catch(() => {
              // silent fallback
            });
        }
      })
      .catch(() => {
        // Silent fallback on 401 / 404 / network error — never block UI or show error
      });

    return () => {
      active = false;
      client.dispose();
      realtimeRef.current = null;
    };
  }, []);

  // Mirror game phase onto document.body.dataset.state
  useEffect(() => {
    const phase = snap?.phase ?? 'menu';
    document.body.dataset.state = gateOpen
      ? 'auth'
      : phase === 'playing'
      ? 'playing'
      : phase === 'ended'
      ? 'gameover'
      : 'title';
  }, [snap?.phase, gateOpen]);

  // Global P (shop), Tab (scoreboard), Esc key bindings
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!snap || snap.phase !== 'playing') return;
      if (e.code === 'KeyP') {
        e.preventDefault();
        setShopOpen((prev) => {
          const next = !prev;
          engineRef.current?.setShopOpen(next);
          if (next) setScoreboardOpen(false);
          return next;
        });
      } else if (e.code === 'Tab') {
        e.preventDefault();
        setScoreboardOpen((prev) => {
          const next = !prev;
          engineRef.current?.setScoreboardOpen(next);
          return next;
        });
      } else if (e.code === 'KeyV') {
        e.preventDefault();
        engineRef.current?.toggleCameraMode();
      } else if (e.code === 'Escape') {
        setShopOpen(false);
        setScoreboardOpen(false);
        engineRef.current?.setShopOpen(false);
        engineRef.current?.setScoreboardOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [snap?.phase]);

  const handleToggleMute = () => {
    const next = !muted;
    setMuted(next);
    engineRef.current?.audio.setMuted(next);
    patchPlayerPrefs({ soundEnabled: !next });
  };

  const handleUiClick = () => {
    engineRef.current?.audio.unlock();
    engineRef.current?.audio.uiSelect();
  };

  const handleSelectHero = useCallback((heroId: HeroId) => {
    setSelectedHero(heroId);
    patchPlayerPrefs({ heroId, skinId: selectedSkins[heroId] ?? 'default' });
  }, [selectedSkins]);

  const handleSelectDifficulty = useCallback((nextDiff: Difficulty) => {
    setDifficulty(nextDiff);
    patchPlayerPrefs({ botDifficulty: nextDiff });
  }, []);

  const handleSelectLane = useCallback((lane: LobbyLaneId) => {
    setPreferredLane(lane);
    patchPlayerPrefs({ lane });
  }, []);

  const handleSelectBuildPreset = useCallback((buildPreset: BuildPresetId) => {
    setPreferredBuildPreset(buildPreset);
    patchPlayerPrefs({ buildPreset });
  }, []);

  const handleSelectSkin = (heroId: HeroId, skinId: string) => {
    setSelectedSkins((prev) => {
      if (prev[heroId] === skinId) return prev;
      const next = { ...prev, [heroId]: skinId };
      saveSelectedSkins(next);
      return next;
    });
    patchPlayerPrefs({ heroId, skinId });
  };

  const applyAuthenticatedSession = async (
    user: AuthUser,
    token: string,
    nextWallet: PlayerWalletSnapshot
  ) => {
    sessionEpochRef.current += 1;
    setIsGuest(false);
    setAuthUser(user);
    setAuthToken(token);
    setWallet(nextWallet);
    setLastUsername(user.username);
    patchPlayerPrefs({ lastUsername: user.username });
    realtimeRef.current?.setSessionToken(token);
    if (user.role === 'admin') {
      try {
        const dash = await fetchAdminRequests(token);
        setAdminDashboard(dash);
      } catch {
        setAdminDashboard(null);
      }
    } else {
      setAdminDashboard(null);
      setAdminOpen(false);
    }
  };

  const handleAuthLogin = async (username: string, password: string) => {
    const res = await loginUser({ username, password });
    await applyAuthenticatedSession(res.user, res.token, res.wallet);
  };

  const handleAuthRegister = async (input: {
    username: string;
    password: string;
    displayName?: string;
  }) => {
    const res = await registerUser(input);
    await applyAuthenticatedSession(res.user, res.token, res.wallet);
  };

  const handleSetupAdmin = async (username: string, password: string, setupKey: string) => {
    const res = await setupInitialAdmin({ username, password, setupKey });
    setAdminConfigured(true);
    setAdminSetupEnabled(false);
    await applyAuthenticatedSession(res.user, res.token, res.wallet);
  };

  const handleEnterGuest = () => {
    sessionEpochRef.current += 1;
    const nextGuestId = ensureGuestId();
    setGuestId(nextGuestId);
    setAuthUser(null);
    setAuthToken(null);
    setAdminDashboard(null);
    setAdminOpen(false);
    setWallet(emptyWallet(nextGuestId));
    realtimeRef.current?.setSessionToken(null);
    setIsGuest(true);
  };

  const handleLogout = async () => {
    sessionEpochRef.current += 1;
    const tok = authTokenRef.current;
    const hadUser = Boolean(authUserRef.current);

    clearLastUsername();
    setLastUsername('');
    setCashShopOpen(false);
    setAdminOpen(false);
    setShopOpen(false);
    setScoreboardOpen(false);
    setAuthUser(null);
    setAuthToken(null);
    setIsGuest(false);
    setWallet(emptyWallet());
    setAdminDashboard(null);
    realtimeRef.current?.setSessionToken(null);

    if (snap && snap.phase !== 'menu') {
      engineRef.current?.returnToMenu();
    }

    if (hadUser) {
      try {
        await logoutUser(tok);
      } catch {
        // ignore network error on logout
      }
    }
  };

  const handleStart = () => {
    if (gateOpen) return;
    setShopOpen(false);
    setScoreboardOpen(false);
    setCashShopOpen(false);
    setAdminOpen(false);
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    const desiredSkin = selectedSkins[selectedHero];
    const effectiveSkin = isSkinOwned(selectedHero, desiredSkin, wallet.ownedSkins)
      ? desiredSkin
      : 'default';
    engineRef.current?.startGame(selectedHero, difficulty, effectiveSkin);
  };

  const handleMenu = () => {
    setShopOpen(false);
    setScoreboardOpen(false);
    engineRef.current?.returnToMenu();
  };

  const toggleShop = (open: boolean) => {
    setShopOpen(open);
    engineRef.current?.setShopOpen(open);
  };

  const toggleScoreboard = (open: boolean) => {
    setScoreboardOpen(open);
    engineRef.current?.setScoreboardOpen(open);
  };

  const handleToggleTouchControls = () => {
    setTouchControlsEnabled((prev) => {
      const next = !prev;
      saveTouchControlsPref(next);
      patchPlayerPrefs({ touchEnabled: next });
      return next;
    });
  };

  const handleOpenLayoutEditor = () => {
    setShopOpen(false);
    setScoreboardOpen(false);
    engineRef.current?.setShopOpen(false);
    engineRef.current?.setScoreboardOpen(false);
    engineRef.current?.setLayoutEditorOpen(true);
    setLayoutEditorOpen(true);
  };

  const handleCloseLayoutEditor = () => {
    setLayoutEditorOpen(false);
    engineRef.current?.setLayoutEditorOpen(false);
  };

  const handleSaveHudLayout = async (nextLayout: HudLayoutState) => {
    const scopeKey = authUserRef.current?.userId ?? 'guest';
    setHudLayout(nextLayout);
    saveCachedHudLayout(scopeKey, nextLayout);
    if (authUserRef.current) {
      try {
        const res = await saveHudLayout(nextLayout, authTokenRef.current);
        setHudLayout(res.layout);
        saveCachedHudLayout(scopeKey, res.layout);
      } catch {
        // Local cache already saved cleanly
      }
    }
    handleCloseLayoutEditor();
  };

  const handleTouchMove = useCallback((x: number, y: number) => {
    engineRef.current?.setTouchMove(x, y);
  }, []);

  const handleTouchLookDelta = useCallback((dx: number, dy: number) => {
    engineRef.current?.addTouchLookDelta(dx, dy);
  }, []);

  const handleTouchFireChange = useCallback((active: boolean) => {
    engineRef.current?.setTouchFire(active);
  }, []);

  const handleTouchSecondaryChange = useCallback((active: boolean) => {
    engineRef.current?.setTouchSecondary(active);
  }, []);

  const handleTouchJump = useCallback(() => {
    engineRef.current?.triggerTouchJump();
  }, []);

  // ==================== Cash Shop & Admin handlers ====================
  const handleRefreshAdminDashboard = useCallback(async () => {
    if (authUserRef.current?.role !== 'admin') return;
    const dash = await fetchAdminRequests(authTokenRef.current);
    setAdminDashboard(dash);
  }, []);

  const handleSubmitTopUp = async (input: {
    packId: string;
    playerLabel: string;
    paymentRef: string;
  }) => {
    if (!authUser) throw new Error('กรุณาเข้าสู่ระบบก่อนเติมคูปอง');
    const res = await createTopUpRequest(
      {
        playerLabel: input.playerLabel,
        packId: input.packId,
        paymentRef: input.paymentRef,
      },
      authTokenRef.current
    );
    setWallet(res.wallet);
  };

  const handlePurchaseSkin = async (heroId: HeroId, skinId: string) => {
    if (!authUser) throw new Error('กรุณาเข้าสู่ระบบก่อนซื้อสกิน');
    const res = await purchaseSkinRequest({ heroId, skinId }, authTokenRef.current);
    setWallet(res.wallet);
    handleSelectSkin(heroId, skinId);
  };

  const handleDecideRequest = async (
    requestId: string,
    decision: 'approve' | 'reject',
    note: string
  ) => {
    const res = await decideAdminRequest(requestId, decision, note, authTokenRef.current);
    setAdminDashboard((prev) =>
      prev ? { ...prev, requests: upsertRequest(prev.requests, res.request) } : prev
    );
    if (authUserRef.current && res.wallet.playerId === authUserRef.current.userId) {
      setWallet(res.wallet);
    }
  };

  const handleRefund = async (input: {
    requestId?: string;
    purchaseId?: string;
    note: string;
  }) => {
    const res = await refundAdminItem(input, authTokenRef.current);
    if (res.request) {
      setAdminDashboard((prev) =>
        prev ? { ...prev, requests: upsertRequest(prev.requests, res.request!) } : prev
      );
    }
    if (res.purchase) {
      setAdminDashboard((prev) =>
        prev ? { ...prev, purchases: upsertPurchase(prev.purchases, res.purchase!) } : prev
      );
    }
    if (authUserRef.current && res.wallet.playerId === authUserRef.current.userId) {
      setWallet(res.wallet);
    }
  };

  const pendingRequestCount = useMemo(
    () => wallet.requests.filter((r) => r.status === 'pending').length,
    [wallet.requests]
  );

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-slate-950">
      {/* Dedicated isolated WebGL canvas container */}
      <div ref={mountRef} className="w-full h-full" />

      {/* Full-screen pre-game Auth Gate (blocks lobby until authenticated or Guest preview chosen) */}
      {gateOpen && (
        <AuthGate
          checkingSession={checkingSession}
          adminConfigured={adminConfigured}
          adminSetupEnabled={adminSetupEnabled}
          adminHashInvalid={adminHashInvalid}
          realtimeStatus={realtimeStatus}
          onLogin={handleAuthLogin}
          onRegister={handleAuthRegister}
          onSetupAdmin={handleSetupAdmin}
          onEnterGuest={handleEnterGuest}
          onUiClick={handleUiClick}
          defaultUsername={lastUsername}
        />
      )}

      {/* Menu phase (rendered only after passing Auth Gate) */}
      {!gateOpen && (!snap || snap.phase === 'menu') && (
        <>
          <StartMenu
            user={authUser}
            isGuest={isGuest}
            selectedHero={selectedHero}
            selectedSkinId={selectedSkins[selectedHero]}
            difficulty={difficulty}
            muted={muted}
            couponBalance={wallet.couponBalance}
            ownedSkins={wallet.ownedSkins}
            pendingRequestCount={pendingRequestCount}
            initialLane={preferredLane}
            initialBuildPreset={preferredBuildPreset}
            onSelectHero={handleSelectHero}
            onSelectSkin={handleSelectSkin}
            onSelectDifficulty={handleSelectDifficulty}
            onSelectLane={handleSelectLane}
            onSelectBuildPreset={handleSelectBuildPreset}
            onToggleMute={handleToggleMute}
            onOpenCashShop={(tab = 'topup') => {
              setCashShopTab(tab);
              setCashShopOpen(true);
            }}
            onOpenAdmin={() => {
              if (authUser?.role === 'admin') {
                setAdminOpen(true);
              }
            }}
            touchControlsEnabled={touchControlsEnabled}
            onToggleTouchControls={handleToggleTouchControls}
            onOpenLayoutEditor={handleOpenLayoutEditor}
            onLogout={() => {
              void handleLogout();
            }}
            onStart={handleStart}
            onUiClick={handleUiClick}
          />

          <CashShopModal
            open={cashShopOpen}
            initialTab={cashShopTab}
            playerId={activePlayerId}
            defaultPlayerLabel={authUser?.displayName ?? 'แขก (Guest)'}
            isGuest={isGuest}
            couponBalance={wallet.couponBalance}
            ownedSkins={wallet.ownedSkins}
            requests={wallet.requests}
            purchases={wallet.purchases}
            realtimeStatus={realtimeStatus}
            onClose={() => setCashShopOpen(false)}
            onSubmitTopUp={handleSubmitTopUp}
            onPurchaseSkin={handlePurchaseSkin}
            onEquipSkin={(heroId, skinId) => {
              setSelectedHero(heroId);
              handleSelectSkin(heroId, skinId);
            }}
            onUiClick={handleUiClick}
          />

          <AdminModal
            open={adminOpen}
            user={authUser}
            dashboard={adminDashboard}
            realtimeStatus={realtimeStatus}
            onClose={() => setAdminOpen(false)}
            onRefreshDashboard={handleRefreshAdminDashboard}
            onLogout={handleLogout}
            onDecideRequest={handleDecideRequest}
            onRefund={handleRefund}
            onUiClick={handleUiClick}
          />
        </>
      )}

      {/* Playing phase */}
      {!gateOpen && snap && snap.phase === 'playing' && (
        <>
          <HudOverlay
            snap={snap}
            muted={muted}
            onToggleMute={handleToggleMute}
            onSelectCamera={(mode) => engineRef.current?.setCameraMode(mode)}
            onOpenShop={() => toggleShop(!shopOpen)}
            onOpenScoreboard={() => toggleScoreboard(!scoreboardOpen)}
            onMenu={handleMenu}
            onUpgradeSkill={(k) => engineRef.current?.upgradeSkill(k)}
            onCastSkill={(k) => engineRef.current?.castPlayerSkill(k)}
            onRecall={() => engineRef.current?.triggerRecall()}
            onLockPointer={() => engineRef.current?.requestPointerLock()}
            touchControlsEnabled={touchControlsEnabled}
            onToggleTouchControls={handleToggleTouchControls}
            onOpenLayoutEditor={handleOpenLayoutEditor}
          />

          {touchControlsEnabled && snap.alive && !shopOpen && !scoreboardOpen && !layoutEditorOpen && (
            <MobileControls
              snap={snap}
              layout={hudLayout}
              onMove={handleTouchMove}
              onLookDelta={handleTouchLookDelta}
              onFireChange={handleTouchFireChange}
              onSecondaryChange={handleTouchSecondaryChange}
              onJump={handleTouchJump}
              onCastSkill={(k) => engineRef.current?.castPlayerSkill(k)}
              onRecall={() => engineRef.current?.triggerRecall()}
              onOpenShop={() => toggleShop(true)}
            />
          )}

          {shopOpen && (
            <ShopModal
              gold={snap.gold}
              items={snap.items}
              inBase={snap.inBase}
              onBuy={(id) => engineRef.current?.buyItem(id)}
              onClose={() => toggleShop(false)}
            />
          )}

          {scoreboardOpen && !shopOpen && (
            <ScoreboardModal
              entries={snap.scoreboard}
              blueKills={snap.blueKills}
              redKills={snap.redKills}
              onClose={() => toggleScoreboard(false)}
            />
          )}
        </>
      )}

      {/* End screen */}
      {!gateOpen && snap && snap.phase === 'ended' && (
        <EndScreen snap={snap} onReplay={handleStart} onMenu={handleMenu} />
      )}

      {/* Customizable HUD Layout Editor ("ปรับปุ่ม") — accessible from Lobby & Mid-match */}
      {!gateOpen && layoutEditorOpen && (
        <HudLayoutEditor
          initialLayout={hudLayout}
          isGuest={isGuest || !authUser}
          onSave={handleSaveHudLayout}
          onCancel={handleCloseLayoutEditor}
        />
      )}
    </div>
  );
}
