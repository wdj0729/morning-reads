import test from 'node:test';
import assert from 'node:assert/strict';
import { checkHealth } from '../src/health.js';

const now = Date.UTC(2026, 11, 24);
const ago = (hours) => new Date(now - hours * 3600000).toISOString();
const run = (fetched, previous) => checkHealth({ previous, fetched, now, failDays: 3 });

test('성공하면 지금 시각으로 바꾸고, 실패하면 이전 기록 유지', () => {
  const { lastSuccess, stale } = run([{ source: 'A' }, { source: 'B', failed: true }], { A: ago(100), B: ago(24) });
  assert.deepEqual(lastSuccess, { A: ago(0), B: ago(24) });
  assert.deepEqual(stale, []);
});

test('사흘쯤 실패하면 알림 대상, 실행 시각이 몇 시간 달라도 같음', () => {
  const failed = ['A', 'B', 'C'].map((source) => ({ source, failed: true }));
  const { stale } = run(failed, { A: ago(72), B: ago(66), C: ago(54) });
  assert.deepEqual(stale, [{ source: 'A', days: 3 }, { source: 'B', days: 3 }]);
});

test('기록이 없으면 지금부터 세고, 목록에서 뺀 곳의 기록은 지움', () => {
  assert.deepEqual(run([{ source: 'New', failed: true }], { Gone: ago(500) }), { lastSuccess: { New: ago(0) }, stale: [] });
  assert.deepEqual(run([{ source: 'New', failed: true }], undefined).stale, []);
});
