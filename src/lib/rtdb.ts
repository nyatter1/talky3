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
import { isFirebaseConfigured, rtdb } from './firebase';

const LOCAL_RTDB_STORAGE_KEY = 'talky_v3_local_rtdb_v1';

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

function cloneValue<T>(value: T): T {
  if (value === undefined || value === null) return value;
  try {
    return structuredClone(value);
  } catch {
    return JSON.parse(JSON.stringify(value)) as T;
  }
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

function saveLocalTree(tree: JsonTree): void {
  memoryTree = tree;
  try {
    localStorage.setItem(LOCAL_RTDB_STORAGE_KEY, JSON.stringify(tree));
  } catch {
    // Keep in-memory fallback if storage quota is exceeded
  }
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
  let val = cloneValue(getAtSegments(tree, refTarget.segments));

  if (
    '__localQuery' in target &&
    val &&
    typeof val === 'object' &&
    !Array.isArray(val)
  ) {
    let entries = Object.entries(val as Record<string, unknown>);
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
    val = Object.fromEntries(entries);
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
  window.addEventListener('storage', (event) => {
    if (event.key === LOCAL_RTDB_STORAGE_KEY && !isFirebaseConfigured) {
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
    return path ? fbRef(rtdb, path) : fbRef(rtdb);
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
    return fbGet(target as Query);
  }
  return makeSnapshot(target as LocalRef | LocalQuery);
}

export async function dbSet(target: RtdbRef, value: unknown): Promise<void> {
  if (isFirebaseConfigured) {
    const sanitized = sanitizeForFirebase(value);
    await fbSet(target as DatabaseReference, sanitized === undefined ? null : sanitized);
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
    await fbUpdate(target as DatabaseReference, sanitizedUpdates);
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
    await fbRemove(target as DatabaseReference);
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
    const res = await fbRunTransaction(target as DatabaseReference, (current) => {
      const next = updater(current);
      if (next === undefined) return undefined;
      const cleaned = sanitizeForFirebase(next);
      return cleaned === undefined ? null : cleaned;
    });
    return {
      committed: res.committed,
      value: res.snapshot.val(),
    };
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
    return fbPush(target as DatabaseReference);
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
    return fbOrderByChild(field);
  }
  return { type: 'orderByChild', value: field };
}

export function dbLimitToLast(limit: number): RtdbConstraint {
  if (isFirebaseConfigured) {
    return fbLimitToLast(limit);
  }
  return { type: 'limitToLast', value: limit };
}

export function dbQuery(target: RtdbRef, ...constraints: RtdbConstraint[]): RtdbQuery {
  if (isFirebaseConfigured) {
    return fbQuery(target as Query, ...(constraints as QueryConstraint[]));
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
    return fbOnValue(
      target as Query,
      callback as (snap: DataSnapshot) => void,
      (error) => {
        console.warn('[RTDB] Listener error:', error.message);
        onError?.(error);
      },
    );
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
