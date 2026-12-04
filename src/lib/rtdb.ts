import {
  get as fbGet,
  limitToLast as fbLimitToLast,
  onDisconnect as fbOnDisconnect,
  onValue as fbOnValue,
  orderByChild as fbOrderByChild,
  push as fbPush,
  query as fbQuery,
  ref as fbRef,
  remove as fbRemove,
  runTransaction as fbRunTransaction,
  serverTimestamp as fbServerTimestamp,
  set as fbSet,
  update as fbUpdate,
  type DatabaseReference,
  type DataSnapshot,
  type Query,
  type QueryConstraint,
} from 'firebase/database';
import { firebaseDatabaseUrl, isFirebaseConfigured, rtdb } from './firebase';

const LOCAL_RTDB_STORAGE_KEY = 'talky_v3_local_rtdb_v1';

interface SharedFirebaseChannel {
  path: string;
  latestSnap: DataSnapshot | null;
  callbacks: Set<(snap: DataSnapshot) => void>;
  onErrorCallbacks: Set<(err: Error) => void>;
  unsub: (() => void) | null;
  teardownTimer: number | null;
}

const sharedFirebaseChannels = new Map<string, SharedFirebaseChannel>();
const firebaseRefPaths = new WeakMap<object, string>();
const firebaseConstraintMeta = new WeakMap<
  object,
  { type: 'orderByChild' | 'limitToLast'; value: string | number }
>();
const firebaseQueryMeta = new WeakMap<
  object,
  { path: string; orderByField?: string; limitLast?: number }
>();

function normalizeFirebasePath(path = ''): string {
  return path.split('/').filter(Boolean).join('/');
}

function extractFirebaseRefPath(target: RtdbRef | RtdbQuery): string | null {
  if (!target || typeof target !== 'object') return null;
  if ('__localRef' in target || '__localQuery' in target) return null;
  const tracked = firebaseRefPaths.get(target);
  if (tracked !== undefined) return tracked;

  const maybeAny = target as unknown as {
    _queryParams?: {
      isDefault?: () => boolean;
      limitSet_?: boolean;
      startSet_?: boolean;
      endSet_?: boolean;
    };
    _orderByCalled?: boolean;
    _path?: { pieces_?: string[] };
    toString?: () => string;
  };
  const qp = maybeAny._queryParams;
  if (qp) {
    if (typeof qp.isDefault === 'function') {
      if (!qp.isDefault()) return null;
    } else if (qp.limitSet_ || qp.startSet_ || qp.endSet_ || maybeAny._orderByCalled) {
      return null;
    }
  }
  if (Array.isArray(maybeAny._path?.pieces_)) {
    return maybeAny._path.pieces_.join('/');
  }
  if (typeof maybeAny.toString === 'function') {
    try {
      const str = maybeAny.toString();
      const idx = str.indexOf('.firebaseio.com/');
      if (idx !== -1) {
        return decodeURIComponent(str.slice(idx + '.firebaseio.com/'.length).replace(/\/+$/, ''));
      }
      const rtdbIdx = str.indexOf('.firebasedatabase.app/');
      if (rtdbIdx !== -1) {
        return decodeURIComponent(str.slice(rtdbIdx + '.firebasedatabase.app/'.length).replace(/\/+$/, ''));
      }
    } catch {
      return null;
    }
  }
  return null;
}

function buildRtdbRestUrl(
  path: string,
  queryOpts?: { orderByField?: string; limitLast?: number },
): string {
  const base = firebaseDatabaseUrl.replace(/\/+$/, '');
  const clean = normalizeFirebasePath(path);
  const pathUrl = !clean
    ? `${base}/.json`
    : `${base}/${clean
        .split('/')
        .map((seg) => encodeURIComponent(seg))
        .join('/')}.json`;
  if (queryOpts?.limitLast && queryOpts.limitLast > 0) {
    const orderBy = JSON.stringify(queryOpts.orderByField || '$key');
    return `${pathUrl}?orderBy=${encodeURIComponent(orderBy)}&limitToLast=${Math.floor(queryOpts.limitLast)}`;
  }
  return pathUrl;
}

function makeRestSnapshot(val: unknown): LocalDataSnapshot {
  const existsVal =
    val !== undefined &&
    val !== null &&
    (typeof val !== 'object' || Object.keys(val as object).length > 0);
  return {
    exists: () => existsVal,
    val: () => (existsVal ? val : null),
  };
}

let preferRestUntil = 0;
let preferSameOriginProxyUntil = 0;

async function fetchViaSameOriginProxy(
  path: string,
  init?: RequestInit,
  timeoutMs = 6000,
  queryOpts?: { orderByField?: string; limitLast?: number },
): Promise<unknown> {
  const method = (init?.method || 'GET').toUpperCase();
  const cleanPath = normalizeFirebasePath(path);
  if (method === 'GET') {
    const params = new URLSearchParams();
    if (cleanPath) params.set('path', cleanPath);
    if (queryOpts?.limitLast && queryOpts.limitLast > 0) {
      params.set('limitToLast', String(Math.floor(queryOpts.limitLast)));
      if (queryOpts.orderByField) params.set('orderBy', queryOpts.orderByField);
    }
    const qs = params.toString();
    const res = await fetch(`/api/rtdb${qs ? `?${qs}` : ''}`, {
      cache: 'no-store',
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!res.ok) {
      throw new Error(`Database proxy read failed (${res.status}).`);
    }
    return res.json();
  }

  let parsedPayload: unknown = null;
  if (typeof init?.body === 'string') {
    try {
      parsedPayload = JSON.parse(init.body);
    } catch {
      parsedPayload = null;
    }
  }
  const res = await fetch('/api/rtdb', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      method,
      path: cleanPath,
      payload: parsedPayload,
    }),
    cache: 'no-store',
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!res.ok) {
    throw new Error(`Database proxy write failed (${res.status}).`);
  }
  return res.json();
}

async function fetchRtdbRestJson(
  path: string,
  init?: RequestInit,
  timeoutMs = 6000,
  queryOpts?: { orderByField?: string; limitLast?: number },
): Promise<unknown> {
  if (!firebaseDatabaseUrl) {
    throw new Error('Firebase database URL is missing.');
  }
  const canUseSameOrigin =
    typeof window !== 'undefined' &&
    window.location?.protocol?.startsWith('http');

  if (canUseSameOrigin && Date.now() < preferSameOriginProxyUntil) {
    return fetchViaSameOriginProxy(path, init, timeoutMs, queryOpts);
  }

  try {
    const res = await fetch(buildRtdbRestUrl(path, queryOpts), {
      ...init,
      cache: 'no-store',
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!res.ok) {
      throw new Error(`Database request failed (${res.status}).`);
    }
    return res.json();
  } catch (err) {
    if (canUseSameOrigin) {
      preferSameOriginProxyUntil = Date.now() + 120_000;
      return fetchViaSameOriginProxy(path, init, timeoutMs, queryOpts);
    }
    throw err;
  }
}

function withTimeoutFallback<T>(
  promise: Promise<T>,
  ms: number,
  onFallback: () => Promise<T>,
): Promise<T> {
  let settled = false;
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      preferRestUntil = Date.now() + 60_000;
      onFallback().then(resolve, reject);
    }, ms);

    promise.then(
      (val) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        preferRestUntil = 0;
        resolve(val);
      },
      (err) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        preferRestUntil = Date.now() + 60_000;
        onFallback().then(resolve, () => reject(err));
      },
    );
  });
}

type JsonTree = Record<string, unknown>;

export interface LocalDataSnapshot {
  exists: () => boolean;
  val: () => unknown;
}

export interface LocalRef {
  __localRef: true;
  path: string;
  segments: string[];
  key: string | null;
}

export interface LocalQuery {
  __localQuery: true;
  ref: LocalRef;
  orderByField?: string;
  limitLast?: number;
}

export interface LocalQueryConstraint {
  type: 'orderByChild' | 'limitToLast';
  value: string | number;
}

export type RtdbRef = DatabaseReference | LocalRef;
export type RtdbQuery = Query | LocalQuery;
export type RtdbConstraint = QueryConstraint | LocalQueryConstraint;

interface ListenerEntry {
  target: LocalRef | LocalQuery;
  callback: (snap: LocalDataSnapshot) => void;
}

let memoryTree: JsonTree | null = null;
const listeners = new Set<ListenerEntry>();
let pushCounter = 0;
let pendingSaveTimer: number | null = null;
let pendingIdleHandle: number | null = null;
let dirtyTree = false;

function cloneValue<T>(value: T): T {
  if (value === null || typeof value !== 'object') return value;
  if (Array.isArray(value)) {
    const len = value.length;
    const out = new Array(len);
    for (let i = 0; i < len; i++) {
      out[i] = cloneValue(value[i]);
    }
    return out as unknown as T;
  }
  const obj = value as Record<string, unknown>;
  const out: Record<string, unknown> = {};
  const keys = Object.keys(obj);
  for (let i = 0; i < keys.length; i++) {
    const k = keys[i];
    out[k] = cloneValue(obj[k]);
  }
  return out as T;
}

function loadLocalTree(): JsonTree {
  if (memoryTree !== null) return memoryTree;
  try {
    const raw = localStorage.getItem(LOCAL_RTDB_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as unknown;
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        memoryTree = parsed as JsonTree;
        return memoryTree;
      }
    }
  } catch {
    // Ignore storage read issues
  }
  memoryTree = {};
  return memoryTree;
}

function flushLocalTreeSync(): void {
  if (pendingSaveTimer !== null) {
    clearTimeout(pendingSaveTimer);
    pendingSaveTimer = null;
  }
  if (pendingIdleHandle !== null && typeof window !== 'undefined' && 'cancelIdleCallback' in window) {
    (window as Window & { cancelIdleCallback: (id: number) => void }).cancelIdleCallback(pendingIdleHandle);
    pendingIdleHandle = null;
  }
  if (!dirtyTree || memoryTree === null) return;
  dirtyTree = false;
  try {
    localStorage.setItem(LOCAL_RTDB_STORAGE_KEY, JSON.stringify(memoryTree));
  } catch {
    // Keep in-memory fallback if storage quota is exceeded
  }
}

function saveLocalTree(tree: JsonTree): void {
  memoryTree = tree;
  dirtyTree = true;
  if (typeof window === 'undefined') {
    flushLocalTreeSync();
    return;
  }
  if (pendingSaveTimer !== null || pendingIdleHandle !== null) return;
  pendingSaveTimer = window.setTimeout(() => {
    pendingSaveTimer = null;
    const w = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
    };
    if (typeof w.requestIdleCallback === 'function') {
      pendingIdleHandle = w.requestIdleCallback(
        () => {
          pendingIdleHandle = null;
          flushLocalTreeSync();
        },
        { timeout: 300 },
      );
    } else {
      flushLocalTreeSync();
    }
  }, 150);
}

function splitPath(path = ''): string[] {
  return path.split('/').filter(Boolean);
}

function isServerValueSentinel(value: unknown): boolean {
  if (!value || typeof value !== 'object') return false;
  return Object.prototype.hasOwnProperty.call(value, '.sv');
}

function sanitizeForFirebase(value: unknown): unknown {
  if (value === undefined) return undefined;
  if (value === null) return null;
  if (typeof value !== 'object') {
    if (typeof value === 'number' && !Number.isFinite(value)) return null;
    return value;
  }
  if (isServerValueSentinel(value)) {
    return value;
  }
  if (Array.isArray(value)) {
    const out: unknown[] = [];
    for (const item of value) {
      const cleaned = sanitizeForFirebase(item);
      if (cleaned !== undefined) {
        out.push(cleaned);
      }
    }
    return out;
  }
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
    if (v === undefined) continue;
    const cleaned = sanitizeForFirebase(v);
    if (cleaned !== undefined) {
      out[k] = cleaned;
    }
  }
  return out;
}

function resolveTimestamps(value: unknown): unknown {
  if (value === null || value === undefined) return value;
  if (typeof value === 'object') {
    const obj = value as Record<string, unknown>;
    if (obj['.sv'] === 'timestamp') {
      return Date.now();
    }
    if (Array.isArray(value)) {
      return value
        .map((item) => resolveTimestamps(item))
        .filter((item) => item !== undefined);
    }
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(obj)) {
      if (v !== undefined) {
        const resolved = resolveTimestamps(v);
        if (resolved !== undefined) {
          out[k] = resolved;
        }
      }
    }
    return out;
  }
  return value;
}

function getAtSegments(tree: JsonTree, segments: string[]): unknown {
  if (segments.length === 0) return tree;
  let curr: unknown = tree;
  for (const seg of segments) {
    if (!curr || typeof curr !== 'object' || Array.isArray(curr)) {
      return undefined;
    }
    curr = (curr as Record<string, unknown>)[seg];
    if (curr === undefined) return undefined;
  }
  return curr;
}

function setAtSegments(tree: JsonTree, segments: string[], rawValue: unknown): void {
  const value = resolveTimestamps(rawValue);
  if (segments.length === 0) {
    if (value && typeof value === 'object' && !Array.isArray(value)) {
      const next = cloneValue(value as JsonTree);
      for (const k of Object.keys(tree)) delete tree[k];
      Object.assign(tree, next);
    } else {
      for (const k of Object.keys(tree)) delete tree[k];
    }
    return;
  }

  let curr: Record<string, unknown> = tree;
  for (let i = 0; i < segments.length - 1; i++) {
    const seg = segments[i];
    const next = curr[seg];
    if (!next || typeof next !== 'object' || Array.isArray(next)) {
      if (value === null || value === undefined) return;
      curr[seg] = {};
    }
    curr = curr[seg] as Record<string, unknown>;
  }

  const last = segments[segments.length - 1];
  if (value === null || value === undefined) {
    delete curr[last];
  } else {
    curr[last] = cloneValue(value);
  }
}

function isPathAffected(listenerSegs: string[], mutatedPaths: string[][]): boolean {
  if (listenerSegs.length === 1 && listenerSegs[0] === '.info') return false;
  if (listenerSegs.length === 2 && listenerSegs[0] === '.info') return false;
  for (const mSegs of mutatedPaths) {
    const minLen = Math.min(listenerSegs.length, mSegs.length);
    let prefixMatch = true;
    for (let i = 0; i < minLen; i++) {
      if (listenerSegs[i] !== mSegs[i]) {
        prefixMatch = false;
        break;
      }
    }
    if (prefixMatch) return true;
  }
  return false;
}

function makeSnapshot(target: LocalRef | LocalQuery): LocalDataSnapshot {
  const refTarget = '__localQuery' in target ? target.ref : target;
  if (refTarget.path === '.info/connected') {
    return {
      exists: () => true,
      val: () => true,
    };
  }

  const tree = loadLocalTree();
  const rawVal = getAtSegments(tree, refTarget.segments);
  let val: unknown;

  if (
    '__localQuery' in target &&
    rawVal &&
    typeof rawVal === 'object' &&
    !Array.isArray(rawVal)
  ) {
    let entries = Object.entries(rawVal as Record<string, unknown>);
    if (target.orderByField) {
      const field = target.orderByField;
      entries.sort(([, a], [, b]) => {
        const av =
          a && typeof a === 'object' ? (a as Record<string, unknown>)[field] : 0;
        const bv =
          b && typeof b === 'object' ? (b as Record<string, unknown>)[field] : 0;
        if (typeof av === 'number' && typeof bv === 'number') return av - bv;
        return String(av ?? '').localeCompare(String(bv ?? ''));
      });
    }
    if (typeof target.limitLast === 'number' && target.limitLast >= 0) {
      entries = entries.slice(-target.limitLast);
    }
    const clonedOut: Record<string, unknown> = {};
    for (let i = 0; i < entries.length; i++) {
      clonedOut[entries[i][0]] = cloneValue(entries[i][1]);
    }
    val = clonedOut;
  } else {
    val = cloneValue(rawVal);
  }

  const existsVal =
    val !== undefined &&
    val !== null &&
    (typeof val !== 'object' || Object.keys(val as object).length > 0);

  return {
    exists: () => existsVal,
    val: () => (existsVal ? val : null),
  };
}

function notifyListeners(mutatedPaths: string[][]): void {
  for (const entry of Array.from(listeners)) {
    const refTarget = '__localQuery' in entry.target ? entry.target.ref : entry.target;
    if (isPathAffected(refTarget.segments, mutatedPaths)) {
      entry.callback(makeSnapshot(entry.target));
    }
  }
}

if (typeof window !== 'undefined') {
  window.addEventListener('pagehide', flushLocalTreeSync);
  window.addEventListener('beforeunload', flushLocalTreeSync);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') {
      flushLocalTreeSync();
    }
  });
  window.addEventListener('storage', (event) => {
    if (event.key === LOCAL_RTDB_STORAGE_KEY && !isFirebaseConfigured) {
      dirtyTree = false;
      memoryTree = null;
      loadLocalTree();
      for (const entry of Array.from(listeners)) {
        entry.callback(makeSnapshot(entry.target));
      }
    }
  });
}

export function dbRef(path = ''): RtdbRef {
  if (isFirebaseConfigured && rtdb) {
    const refObj = path ? fbRef(rtdb, path) : fbRef(rtdb);
    firebaseRefPaths.set(refObj, normalizeFirebasePath(path));
    return refObj;
  }
  const segments = splitPath(path);
  return {
    __localRef: true,
    path: segments.join('/'),
    segments,
    key: segments.length > 0 ? segments[segments.length - 1] : null,
  };
}

export async function dbGet(target: RtdbRef | RtdbQuery): Promise<LocalDataSnapshot | DataSnapshot> {
  if (isFirebaseConfigured) {
    const path = extractFirebaseRefPath(target);
    if (path !== null && !path.startsWith('auth/') && path !== 'auth') {
      const channel = sharedFirebaseChannels.get(path);
      if (channel?.latestSnap) {
        return channel.latestSnap;
      }
    }
    if (path !== null && firebaseDatabaseUrl) {
      if (Date.now() < preferRestUntil) {
        return makeRestSnapshot(await fetchRtdbRestJson(path));
      }
      return withTimeoutFallback<LocalDataSnapshot | DataSnapshot>(
        fbGet(target as Query),
        2200,
        async () => makeRestSnapshot(await fetchRtdbRestJson(path)),
      );
    }
    return withTimeoutFallback<LocalDataSnapshot | DataSnapshot>(
      fbGet(target as Query),
      5000,
      async () => {
        throw new Error('Timed out reading from database.');
      },
    );
  }
  return makeSnapshot(target as LocalRef | LocalQuery);
}

export async function dbSet(target: RtdbRef, value: unknown): Promise<void> {
  if (isFirebaseConfigured) {
    const sanitized = sanitizeForFirebase(value);
    const payload = sanitized === undefined ? null : sanitized;
    const path = extractFirebaseRefPath(target);
    const writePromise = fbSet(target as DatabaseReference, payload);
    if (path !== null && firebaseDatabaseUrl) {
      await withTimeoutFallback(writePromise, 3500, async () => {
        const restPayload = resolveTimestamps(payload);
        await fetchRtdbRestJson(path, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(restPayload === undefined ? null : restPayload),
        });
      });
      return;
    }
    await writePromise;
    return;
  }
  const localTarget = target as LocalRef;
  const tree = loadLocalTree();
  setAtSegments(tree, localTarget.segments, value);
  saveLocalTree(tree);
  notifyListeners([localTarget.segments]);
}

export async function dbUpdate(
  target: RtdbRef,
  updates: Record<string, unknown>,
): Promise<void> {
  if (isFirebaseConfigured) {
    const sanitizedUpdates: Record<string, unknown> = {};
    for (const [relPath, val] of Object.entries(updates)) {
      if (val === undefined) continue;
      const cleaned = sanitizeForFirebase(val);
      if (cleaned !== undefined) {
        sanitizedUpdates[relPath] = cleaned;
      }
    }
    if (Object.keys(sanitizedUpdates).length === 0) return;
    const path = extractFirebaseRefPath(target);
    const writePromise = fbUpdate(target as DatabaseReference, sanitizedUpdates);
    if (path !== null && firebaseDatabaseUrl) {
      await withTimeoutFallback(writePromise, 3500, async () => {
        const restUpdates = resolveTimestamps(sanitizedUpdates);
        await fetchRtdbRestJson(path, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(restUpdates),
        });
      });
      return;
    }
    await writePromise;
    return;
  }
  const localTarget = target as LocalRef;
  const tree = loadLocalTree();
  const mutatedPaths: string[][] = [];

  for (const [relPath, val] of Object.entries(updates)) {
    if (val === undefined) continue;
    const combined = [...localTarget.segments, ...splitPath(relPath)];
    setAtSegments(tree, combined, val);
    mutatedPaths.push(combined);
  }

  saveLocalTree(tree);
  if (mutatedPaths.length > 0) {
    notifyListeners(mutatedPaths);
  }
}

export async function dbRemove(target: RtdbRef): Promise<void> {
  if (isFirebaseConfigured) {
    const path = extractFirebaseRefPath(target);
    const removePromise = fbRemove(target as DatabaseReference);
    if (path !== null && firebaseDatabaseUrl) {
      await withTimeoutFallback(removePromise, 3500, async () => {
        await fetchRtdbRestJson(path, { method: 'DELETE' });
      });
      return;
    }
    await removePromise;
    return;
  }
  const localTarget = target as LocalRef;
  const tree = loadLocalTree();
  setAtSegments(tree, localTarget.segments, null);
  saveLocalTree(tree);
  notifyListeners([localTarget.segments]);
}

export async function dbRunTransaction(
  target: RtdbRef,
  updater: (currentValue: unknown) => unknown,
): Promise<{ committed: boolean; value: unknown }> {
  if (isFirebaseConfigured) {
    const path = extractFirebaseRefPath(target);
    const runViaRest = async () => {
      if (path === null) {
        throw new Error('Timed out updating database.');
      }
      const current = await fetchRtdbRestJson(path);
      const next = updater(current ?? null);
      if (next === undefined) {
        return { committed: false, value: current ?? null };
      }
      const cleaned = sanitizeForFirebase(next);
      const payload = resolveTimestamps(cleaned === undefined ? null : cleaned);
      await fetchRtdbRestJson(path, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload === undefined ? null : payload),
      });
      return { committed: true, value: payload ?? null };
    };

    if (path !== null && firebaseDatabaseUrl && Date.now() < preferRestUntil) {
      return runViaRest();
    }

    const txPromise = fbRunTransaction(target as DatabaseReference, (current) => {
      const next = updater(current);
      if (next === undefined) return undefined;
      const cleaned = sanitizeForFirebase(next);
      return cleaned === undefined ? null : cleaned;
    }).then((res) => ({
      committed: res.committed,
      value: res.snapshot.val(),
    }));

    if (path !== null && firebaseDatabaseUrl) {
      return withTimeoutFallback(txPromise, 3500, runViaRest);
    }
    return txPromise;
  }
  const localTarget = target as LocalRef;
  const tree = loadLocalTree();
  const current = cloneValue(getAtSegments(tree, localTarget.segments) ?? null);
  const next = updater(current);
  if (next === undefined) {
    return { committed: false, value: current };
  }
  setAtSegments(tree, localTarget.segments, next);
  saveLocalTree(tree);
  notifyListeners([localTarget.segments]);
  return {
    committed: true,
    value: cloneValue(getAtSegments(tree, localTarget.segments) ?? null),
  };
}

export function dbPush(target: RtdbRef): RtdbRef {
  if (isFirebaseConfigured) {
    const pushed = fbPush(target as DatabaseReference);
    const parentPath = extractFirebaseRefPath(target);
    if (parentPath !== null && pushed.key) {
      firebaseRefPaths.set(
        pushed,
        parentPath ? `${parentPath}/${pushed.key}` : pushed.key,
      );
    }
    return pushed;
  }
  const localTarget = target as LocalRef;
  pushCounter = (pushCounter + 1) % 10000;
  const key = `local_${Date.now().toString(36)}_${pushCounter.toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
  const segments = [...localTarget.segments, key];
  return {
    __localRef: true,
    path: segments.join('/'),
    segments,
    key,
  };
}

export function dbOrderByChild(field: string): RtdbConstraint {
  if (isFirebaseConfigured) {
    const constraint = fbOrderByChild(field);
    firebaseConstraintMeta.set(constraint, { type: 'orderByChild', value: field });
    return constraint;
  }
  return { type: 'orderByChild', value: field };
}

export function dbLimitToLast(limit: number): RtdbConstraint {
  if (isFirebaseConfigured) {
    const constraint = fbLimitToLast(limit);
    firebaseConstraintMeta.set(constraint, { type: 'limitToLast', value: limit });
    return constraint;
  }
  return { type: 'limitToLast', value: limit };
}

export function dbQuery(target: RtdbRef, ...constraints: RtdbConstraint[]): RtdbQuery {
  if (isFirebaseConfigured) {
    const q = fbQuery(target as Query, ...(constraints as QueryConstraint[]));
    const path = extractFirebaseRefPath(target);
    if (path !== null) {
      let orderByField: string | undefined;
      let limitLast: number | undefined;
      for (const c of constraints) {
        const meta = firebaseConstraintMeta.get(c as object);
        if (meta?.type === 'orderByChild') orderByField = String(meta.value);
        if (meta?.type === 'limitToLast') limitLast = Number(meta.value);
      }
      firebaseQueryMeta.set(q, { path, orderByField, limitLast });
    }
    return q;
  }
  const localRef = target as LocalRef;
  const q: LocalQuery = {
    __localQuery: true,
    ref: localRef,
  };
  for (const c of constraints as LocalQueryConstraint[]) {
    if (c.type === 'orderByChild') q.orderByField = String(c.value);
    if (c.type === 'limitToLast') q.limitLast = Number(c.value);
  }
  return q;
}

export function dbOnValue(
  target: RtdbRef | RtdbQuery,
  callback: (snap: LocalDataSnapshot | DataSnapshot) => void,
  onError?: (error: Error) => void,
): () => void {
  if (isFirebaseConfigured) {
    const path = extractFirebaseRefPath(target);
    if (path !== null && !path.startsWith('.info/')) {
      let channel = sharedFirebaseChannels.get(path);
      if (!channel) {
        channel = {
          path,
          latestSnap: null,
          callbacks: new Set(),
          onErrorCallbacks: new Set(),
          unsub: null,
          teardownTimer: null,
        };
        sharedFirebaseChannels.set(path, channel);
      }
      if (channel.teardownTimer !== null) {
        window.clearTimeout(channel.teardownTimer);
        channel.teardownTimer = null;
      }
      const typedCb = callback as (snap: DataSnapshot) => void;
      channel.callbacks.add(typedCb);
      if (onError) {
        channel.onErrorCallbacks.add(onError);
      }

      if (channel.latestSnap) {
        const cached = channel.latestSnap;
        queueMicrotask(() => {
          if (channel && channel.callbacks.has(typedCb)) {
            typedCb(cached);
          }
        });
      }

      if (!channel.unsub) {
        const activeChannel = channel;
        let receivedInitialSocketSnap = false;
        let restBootstrapTimer: number | null = null;

        if (firebaseDatabaseUrl && typeof window !== 'undefined') {
          const delayMs = Date.now() < preferRestUntil ? 200 : 1800;
          restBootstrapTimer = window.setTimeout(() => {
            restBootstrapTimer = null;
            if (receivedInitialSocketSnap || activeChannel.callbacks.size === 0) return;
            fetchRtdbRestJson(path)
              .then((val) => {
                if (receivedInitialSocketSnap || activeChannel.callbacks.size === 0) return;
                const restSnap = makeRestSnapshot(val) as unknown as DataSnapshot;
                activeChannel.latestSnap = restSnap;
                for (const cb of Array.from(activeChannel.callbacks)) {
                  cb(restSnap);
                }
              })
              .catch(() => {
                // Keep waiting for live socket listener
              });
          }, delayMs);
        }

        const rawUnsub = fbOnValue(
          target as Query,
          (snap) => {
            receivedInitialSocketSnap = true;
            if (restBootstrapTimer !== null) {
              window.clearTimeout(restBootstrapTimer);
              restBootstrapTimer = null;
            }
            activeChannel.latestSnap = snap;
            for (const cb of Array.from(activeChannel.callbacks)) {
              cb(snap);
            }
          },
          (error) => {
            console.warn('[RTDB] Listener error:', error.message);
            for (const errCb of Array.from(activeChannel.onErrorCallbacks)) {
              errCb(error);
            }
          },
        );

        activeChannel.unsub = () => {
          if (restBootstrapTimer !== null) {
            window.clearTimeout(restBootstrapTimer);
            restBootstrapTimer = null;
          }
          rawUnsub();
        };
      }

      return () => {
        if (!channel) return;
        channel.callbacks.delete(typedCb);
        if (onError) {
          channel.onErrorCallbacks.delete(onError);
        }
        if (channel.callbacks.size === 0 && channel.teardownTimer === null) {
          const closingChannel = channel;
          closingChannel.teardownTimer = window.setTimeout(() => {
            closingChannel.teardownTimer = null;
            if (closingChannel.callbacks.size === 0) {
              closingChannel.unsub?.();
              closingChannel.unsub = null;
              sharedFirebaseChannels.delete(path);
            }
          }, 1500);
        }
      };
    }

    const qMeta = firebaseQueryMeta.get(target as object);
    let receivedInitialQuerySnap = false;
    let queryBootstrapTimer: number | null = null;
    if (qMeta && firebaseDatabaseUrl && typeof window !== 'undefined') {
      const delayMs = Date.now() < preferRestUntil ? 250 : 2000;
      queryBootstrapTimer = window.setTimeout(() => {
        queryBootstrapTimer = null;
        if (receivedInitialQuerySnap) return;
        fetchRtdbRestJson(qMeta.path, undefined, 6000, {
          orderByField: qMeta.orderByField,
          limitLast: qMeta.limitLast,
        })
          .then((val) => {
            if (receivedInitialQuerySnap) return;
            (callback as (snap: DataSnapshot) => void)(
              makeRestSnapshot(val) as unknown as DataSnapshot,
            );
          })
          .catch(() => {
            // Keep waiting for live socket query
          });
      }, delayMs);
    }

    const rawQueryUnsub = fbOnValue(
      target as Query,
      (snap) => {
        receivedInitialQuerySnap = true;
        if (queryBootstrapTimer !== null) {
          window.clearTimeout(queryBootstrapTimer);
          queryBootstrapTimer = null;
        }
        (callback as (snap: DataSnapshot) => void)(snap);
      },
      (error) => {
        console.warn('[RTDB] Listener error:', error.message);
        onError?.(error);
      },
    );

    return () => {
      if (queryBootstrapTimer !== null) {
        window.clearTimeout(queryBootstrapTimer);
        queryBootstrapTimer = null;
      }
      rawQueryUnsub();
    };
  }
  const entry: ListenerEntry = {
    target: target as LocalRef | LocalQuery,
    callback: callback as (snap: LocalDataSnapshot) => void,
  };
  listeners.add(entry);
  entry.callback(makeSnapshot(entry.target));
  return () => {
    listeners.delete(entry);
  };
}

export function dbOnDisconnect(target: RtdbRef): {
  set: (value: unknown) => Promise<void>;
  remove: () => Promise<void>;
} {
  if (isFirebaseConfigured) {
    return fbOnDisconnect(target as DatabaseReference);
  }
  return {
    set: async () => {},
    remove: async () => {},
  };
}

export function dbServerTimestamp(): unknown {
  if (isFirebaseConfigured) {
    return fbServerTimestamp();
  }
  return { '.sv': 'timestamp' };
}
