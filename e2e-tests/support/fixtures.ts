import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import example from '../../fixtures.example.json';

const local = resolve(__dirname, '../../fixtures.local.json');
const data: typeof example = process.env.QUEUE_CI_FIXTURES
  ? JSON.parse(process.env.QUEUE_CI_FIXTURES)
  : existsSync(local)
  ? JSON.parse(readFileSync(local, 'utf8').replace(/^\uFEFF/, ''))
  : example;

if (!Array.isArray(data.counterCategories) || data.counterCategories.length !== 5 ||
    !data.counterCategories.every(name => typeof name === 'string' && name.trim())) {
  throw new Error('Fixture counterCategories harus berisi lima nama kategori berurutan untuk Counter 1–5.');
}
export const counterCategories = data.counterCategories;
export const stationName = process.env.QUEUE_STATION?.trim() || data.station;
