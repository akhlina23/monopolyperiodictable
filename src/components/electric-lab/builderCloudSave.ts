// Cloud Save & Local Persistence for Electric Lab Feature 2 (SiliconForge 3D PC & AI Server Builder)
import {
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  User,
} from 'firebase/auth';
import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import { auth, db, isFirebaseConfigured } from '../../services/firebase';
import { BuilderMode, SiteTierId } from './builderCatalog';
import {
  BenchPartItem,
  BuilderWorldState,
  createStarterSandboxState,
  createStarterTycoonState,
} from './builderEngine';

export const ELECTRIC_BUILDER_COLLECTION = 'electric_builder_saves';
const LOCAL_STORAGE_KEY_PREFIX = 'siliconforge_builder_v2_';

enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

function handleBuilderFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const user = auth?.currentUser;
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: user?.uid,
      email: user?.email,
      emailVerified: user?.emailVerified,
      isAnonymous: user?.isAnonymous,
      tenantId: user?.tenantId,
      providerInfo:
        user?.providerData?.map((p) => ({
          providerId: p.providerId,
          email: p.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Electric Builder Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

function stripUndefinedDeep<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => stripUndefinedDeep(item)) as unknown as T;
  }
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v !== undefined) {
        out[k] = stripUndefinedDeep(v);
      }
    }
    return out as T;
  }
  return value;
}

const VALID_SITES = new Set<SiteTierId>([
  'home-room',
  'apartment-studio',
  'small-warehouse',
  'large-warehouse',
  'desert-hall',
]);

/**
 * Defensive payload sanitization matching firestore.rules v2 constraints.
 * Gracefully falls back to fresh v2 SiliconForge starter state if an incompatible v1 save is encountered.
 */
export function sanitizeBuilderWorldState(
  raw: Partial<BuilderWorldState> | null | undefined,
  mode: BuilderMode
): BuilderWorldState {
  const fallback = mode === 'tycoon' ? createStarterTycoonState() : createStarterSandboxState();
  if (!raw || typeof raw !== 'object' || Number(raw.version) < 2) {
    return fallback;
  }

  const siteTier: SiteTierId =
    typeof raw.siteTier === 'string' && VALID_SITES.has(raw.siteTier as SiteTierId)
      ? (raw.siteTier as SiteTierId)
      : fallback.siteTier;

  const cleanInventory: Record<string, number> = {};
  if (raw.inventory && typeof raw.inventory === 'object') {
    let count = 0;
    for (const [k, v] of Object.entries(raw.inventory)) {
      if (count >= 75) break;
      const qty = Math.max(0, Math.floor(Number(v) || 0));
      if (qty > 0 && k.length <= 64) {
        cleanInventory[k] = qty;
        count += 1;
      }
    }
  }

  const cleanBenchParts: BenchPartItem[] = Array.isArray(raw.benchParts)
    ? raw.benchParts
        .filter((b): b is BenchPartItem => Boolean(b && typeof b.uid === 'string' && typeof b.partId === 'string'))
        .slice(0, 40)
    : [];

  const cleanFurniture = Array.isArray(raw.furniture)
    ? raw.furniture
        .filter(
          (f) =>
            Boolean(
              f &&
                typeof f.id === 'string' &&
                typeof f.partId === 'string' &&
                f.gridPos &&
                Number.isFinite(Number(f.gridPos.x)) &&
                Number.isFinite(Number(f.gridPos.z))
            )
        )
        .slice(0, 60)
    : [];

  return stripUndefinedDeep({
    version: 2,
    mode,
    money: Math.max(0, Math.min(10_000_000_000_000, Number(raw.money) || 0)),
    totalEarned: Math.max(0, Math.min(10_000_000_000_000, Number(raw.totalEarned) || 0)),
    siteTier,
    breakerLevel: Math.max(0, Math.min(10, Math.floor(Number(raw.breakerLevel) || 0))),
    networkSwitches: Math.max(0, Math.min(40, Math.floor(Number(raw.networkSwitches) || 0))),
    rigs: Array.isArray(raw.rigs) ? raw.rigs.slice(0, 80) : fallback.rigs,
    racks: Array.isArray(raw.racks) ? raw.racks.slice(0, 150) : fallback.racks,
    roomCoolers: Array.isArray(raw.roomCoolers) ? raw.roomCoolers.slice(0, 60) : fallback.roomCoolers,
    furniture: cleanFurniture,
    benchParts: cleanBenchParts,
    inventory: cleanInventory,
    aiGen: Math.max(1, Math.min(9, Math.floor(Number(raw.aiGen) || 1))),
    aiProgress: Math.max(0, Math.min(1, Number(raw.aiProgress) || 0)),
    trainingActive: typeof raw.trainingActive === 'boolean' ? raw.trainingActive : true,
    trainingBudgetCutPct: Math.max(0, Math.min(80, Number(raw.trainingBudgetCutPct ?? 25))),
    totalPromptsServed: Math.max(0, Math.floor(Number(raw.totalPromptsServed) || 0)),
    elapsedSeconds: Math.max(0, Number(raw.elapsedSeconds) || 0),
  });
}

export function loadLocalBuilderSlot(mode: BuilderMode): BuilderWorldState {
  if (typeof window === 'undefined') {
    return mode === 'tycoon' ? createStarterTycoonState() : createStarterSandboxState();
  }
  try {
    const raw = window.localStorage.getItem(`${LOCAL_STORAGE_KEY_PREFIX}${mode}`);
    if (!raw) {
      return mode === 'tycoon' ? createStarterTycoonState() : createStarterSandboxState();
    }
    const parsed = JSON.parse(raw) as Partial<BuilderWorldState>;
    return sanitizeBuilderWorldState(parsed, mode);
  } catch {
    return mode === 'tycoon' ? createStarterTycoonState() : createStarterSandboxState();
  }
}

export function saveLocalBuilderSlot(mode: BuilderMode, state: BuilderWorldState): void {
  if (typeof window === 'undefined') return;
  try {
    const clean = sanitizeBuilderWorldState(state, mode);
    window.localStorage.setItem(`${LOCAL_STORAGE_KEY_PREFIX}${mode}`, JSON.stringify(clean));
  } catch (err) {
    console.warn('LocalStorage save failed:', err);
  }
}

export interface CloudUserInfo {
  uid: string;
  displayName: string;
  email: string | null;
  emailVerified: boolean;
  isAnonymous: boolean;
}

function mapFirebaseUser(user: User | null): CloudUserInfo | null {
  if (!user) return null;
  return {
    uid: user.uid,
    displayName: (user.displayName || user.email?.split('@')[0] || 'Builder').slice(0, 80),
    email: user.email,
    emailVerified: Boolean(user.emailVerified),
    isAnonymous: Boolean(user.isAnonymous),
  };
}

export function isCloudSaveAvailable(): boolean {
  return Boolean(isFirebaseConfigured() && db && auth);
}

export function subscribeBuilderAuth(onChange: (user: CloudUserInfo | null) => void): () => void {
  if (!auth) {
    onChange(null);
    return () => {};
  }
  return onAuthStateChanged(auth, (u) => {
    if (u && !u.isAnonymous && u.emailVerified) {
      onChange(mapFirebaseUser(u));
    } else {
      onChange(null);
    }
  });
}

export async function signInWithGoogleForCloudSave(): Promise<CloudUserInfo> {
  if (!auth) {
    throw new Error('Firebase Auth belum terkonfigurasi.');
  }
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  const cred = await signInWithPopup(auth, provider);
  const mapped = mapFirebaseUser(cred.user);
  if (!mapped) {
    throw new Error('Gagal mendapatkan profil akun Google.');
  }
  return mapped;
}

export async function signOutCloudSave(): Promise<void> {
  if (!auth) return;
  await signOut(auth);
}

export interface CloudBuilderSavePayload {
  tycoon?: BuilderWorldState;
  sandbox?: BuilderWorldState;
  savedAtMs: number | null;
}

export async function loadBuilderCloudSave(uid: string): Promise<CloudBuilderSavePayload | null> {
  if (!db || !auth?.currentUser || auth.currentUser.uid !== uid) {
    return null;
  }
  const path = `${ELECTRIC_BUILDER_COLLECTION}/${uid}`;
  try {
    const snap = await getDoc(doc(db, ELECTRIC_BUILDER_COLLECTION, uid));
    if (!snap.exists()) return null;
    const data = snap.data() as Record<string, unknown>;
    const updatedAt = data.updatedAt as { toMillis?: () => number } | undefined;
    return {
      tycoon: data.tycoon
        ? sanitizeBuilderWorldState(data.tycoon as Partial<BuilderWorldState>, 'tycoon')
        : undefined,
      sandbox: data.sandbox
        ? sanitizeBuilderWorldState(data.sandbox as Partial<BuilderWorldState>, 'sandbox')
        : undefined,
      savedAtMs: typeof updatedAt?.toMillis === 'function' ? updatedAt.toMillis() : Date.now(),
    };
  } catch (err) {
    handleBuilderFirestoreError(err, OperationType.GET, path);
  }
}

export async function saveBuilderCloudSave(
  uid: string,
  displayName: string,
  slots: { tycoon?: BuilderWorldState; sandbox?: BuilderWorldState }
): Promise<number> {
  if (!db || !auth?.currentUser || auth.currentUser.uid !== uid) {
    throw new Error('Masuk dengan akun Google terlebih dahulu untuk menyimpan ke Cloud.');
  }
  const path = `${ELECTRIC_BUILDER_COLLECTION}/${uid}`;
  const docPayload: Record<string, unknown> = {
    ownerUid: uid,
    schemaVersion: 2,
    displayName: (displayName || 'Builder').slice(0, 80),
    updatedAt: serverTimestamp(),
  };

  if (slots.tycoon) {
    docPayload.tycoon = sanitizeBuilderWorldState(slots.tycoon, 'tycoon');
  }
  if (slots.sandbox) {
    docPayload.sandbox = sanitizeBuilderWorldState(slots.sandbox, 'sandbox');
  }

  try {
    await setDoc(doc(db, ELECTRIC_BUILDER_COLLECTION, uid), docPayload, { merge: true });
    return Date.now();
  } catch (err) {
    handleBuilderFirestoreError(err, OperationType.WRITE, path);
  }
}
