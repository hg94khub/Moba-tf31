import assert from 'node:assert/strict';
import test from 'node:test';
import {
  PLAYER_PREFS_STORAGE_KEY,
  clearLastUsername,
  ensureGuestId,
  patchPlayerPrefs,
  readPlayerPrefs,
  sanitizePlayerPrefs,
  writePlayerPrefs,
  type StorageLike,
} from './playerPrefs';

function createMemoryStorage(initial?: Record<string, string>): StorageLike & { data: Map<string, string> } {
  const data = new Map<string, string>(Object.entries(initial ?? {}));
  return {
    data,
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => {
      data.set(key, value);
    },
    removeItem: (key) => {
      data.delete(key);
    },
  };
}

function createThrowingStorage(): StorageLike {
  return {
    getItem: () => {
      throw new Error('storage blocked');
    },
    setItem: () => {
      throw new Error('quota exceeded');
    },
    removeItem: () => {
      throw new Error('storage blocked');
    },
  };
}

test('sanitizePlayerPrefs keeps only allowed UI fields and strips sensitive auth fields', () => {
  const dirty = {
    lastUsername: 'Mr.zombie',
    guestId: 'guest_abc12345',
    heroId: 'mage',
    skinId: 'solar_mage',
    lane: 'top',
    buildPreset: 'offense',
    botDifficulty: 'hard',
    touchEnabled: true,
    soundEnabled: false,
    keybinds: { q: 'KeyQ', e: 'KeyE', bad: 'javascript:alert(1)' },
    // Must NEVER survive sanitization
    password: 'secret-password',
    passwordHash: 'scrypt$salt$hash',
    hash: 'deadbeef',
    role: 'admin',
    isAdmin: true,
    token: 'session-token',
    coupons: 99999,
  };

  const clean = sanitizePlayerPrefs(dirty);
  assert.deepEqual(clean, {
    lastUsername: 'Mr.zombie',
    guestId: 'guest_abc12345',
    heroId: 'mage',
    skinId: 'solar_mage',
    lane: 'top',
    buildPreset: 'offense',
    botDifficulty: 'hard',
    touchEnabled: true,
    soundEnabled: false,
    keybinds: { q: 'KeyQ', e: 'KeyE' },
  });
  assert.equal('password' in clean, false);
  assert.equal('passwordHash' in clean, false);
  assert.equal('hash' in clean, false);
  assert.equal('role' in clean, false);
  assert.equal('isAdmin' in clean, false);
  assert.equal('token' in clean, false);
});

test('readPlayerPrefs handles corrupted JSON, invalid enums, and throwing storage safely', () => {
  const corrupt = createMemoryStorage({ [PLAYER_PREFS_STORAGE_KEY]: '{not-valid-json' });
  assert.deepEqual(readPlayerPrefs(corrupt), {});

  const invalidEnums = createMemoryStorage({
    [PLAYER_PREFS_STORAGE_KEY]: JSON.stringify({
      heroId: 'super_admin_hero',
      lane: 'jungle_invalid',
      buildPreset: 'godmode',
      botDifficulty: 'impossible',
      touchEnabled: 'yes',
      soundEnabled: 1,
      lastUsername: 'bad user with spaces!!',
    }),
  });
  assert.deepEqual(readPlayerPrefs(invalidEnums), {});

  const throwing = createThrowingStorage();
  assert.deepEqual(readPlayerPrefs(throwing), {});
  assert.deepEqual(writePlayerPrefs({ heroId: 'tank' }, throwing), { heroId: 'tank' });
  assert.deepEqual(patchPlayerPrefs({ lane: 'bot' }, throwing), { lane: 'bot' });
});

test('patchPlayerPrefs and clearLastUsername preserve UI prefs while clearing only lastUsername', () => {
  const storage = createMemoryStorage();
  writePlayerPrefs(
    {
      lastUsername: 'player_01',
      heroId: 'blade',
      skinId: 'crimson_ronin',
      lane: 'mid',
      buildPreset: 'balanced',
      botDifficulty: 'medium',
      touchEnabled: false,
      soundEnabled: true,
    },
    storage
  );

  patchPlayerPrefs({ lane: 'bot', botDifficulty: 'hard' }, storage);
  const afterPatch = readPlayerPrefs(storage);
  assert.equal(afterPatch.lastUsername, 'player_01');
  assert.equal(afterPatch.lane, 'bot');
  assert.equal(afterPatch.botDifficulty, 'hard');
  assert.equal(afterPatch.heroId, 'blade');

  clearLastUsername(storage);
  const afterLogout = readPlayerPrefs(storage);
  assert.equal(afterLogout.lastUsername, undefined);
  assert.equal(afterLogout.heroId, 'blade');
  assert.equal(afterLogout.skinId, 'crimson_ronin');
  assert.equal(afterLogout.lane, 'bot');
  assert.equal(afterLogout.botDifficulty, 'hard');
  assert.equal(afterLogout.soundEnabled, true);
});

test('ensureGuestId creates and reuses an isolated guestId without affecting lastUsername', () => {
  const storage = createMemoryStorage();
  const id1 = ensureGuestId(storage);
  assert.match(id1, /^guest_[a-zA-Z0-9_-]{6,48}$/);

  const id2 = ensureGuestId(storage);
  assert.equal(id2, id1);

  const prefs = readPlayerPrefs(storage);
  assert.equal(prefs.guestId, id1);
  assert.equal(prefs.lastUsername, undefined);
});
