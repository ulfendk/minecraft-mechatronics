// Device records survive a reload as world dynamic properties: one index of keys, and each
// record as JSON split over as many properties as it needs (a property holds at most 32 kB).
import { world } from '@minecraft/server';
import { NS } from './util.js';

const INDEX = `${NS}:index`;
const CHUNK = 30000;
const cache = new Map();
const dirty = new Set();
let keys;

const propId = (key, n) => `${NS}:d/${key}/${n}`;

function loadIndex() {
  if (keys) return keys;
  try {
    keys = new Set(JSON.parse(world.getDynamicProperty(INDEX) ?? '[]'));
  } catch {
    keys = new Set();
  }
  return keys;
}

export const allKeys = () => [...loadIndex()];

export function getDevice(key) {
  if (cache.has(key)) return cache.get(key);
  if (!loadIndex().has(key)) return undefined;
  let dev;
  try {
    const n = Number(world.getDynamicProperty(propId(key, 'n')) ?? 0);
    let json = '';
    for (let i = 0; i < n; i++) json += world.getDynamicProperty(propId(key, i)) ?? '';
    dev = JSON.parse(json);
  } catch {
    dev = undefined;
  }
  if (dev) cache.set(key, dev);
  return dev;
}

export function putDevice(key, dev) {
  loadIndex().add(key);
  cache.set(key, dev);
  dirty.add(key);
  dirty.add(INDEX);
}

/** Marks a record as changed (written at the end of the tick). */
export const touch = (key) => dirty.add(key);

export function removeDevice(key) {
  const n = Number(world.getDynamicProperty(propId(key, 'n')) ?? 0);
  for (let i = 0; i < n; i++) world.setDynamicProperty(propId(key, i), undefined);
  world.setDynamicProperty(propId(key, 'n'), undefined);
  loadIndex().delete(key);
  cache.delete(key);
  dirty.delete(key);
  dirty.add(INDEX);
}

/** Writes every changed record. */
export function flush() {
  for (const key of dirty) {
    if (key === INDEX) {
      world.setDynamicProperty(INDEX, JSON.stringify([...loadIndex()]));
      continue;
    }
    const dev = cache.get(key);
    if (!dev) continue;
    const json = JSON.stringify(dev);
    const old = Number(world.getDynamicProperty(propId(key, 'n')) ?? 0);
    const n = Math.max(1, Math.ceil(json.length / CHUNK));
    for (let i = 0; i < n; i++) world.setDynamicProperty(propId(key, i), json.slice(i * CHUNK, (i + 1) * CHUNK));
    for (let i = n; i < old; i++) world.setDynamicProperty(propId(key, i), undefined);
    world.setDynamicProperty(propId(key, 'n'), n);
  }
  dirty.clear();
}
