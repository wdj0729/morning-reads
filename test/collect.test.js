import test from 'node:test';
import assert from 'node:assert/strict';
import { parseFeed, parseHackerNews, cleanText, urlKey } from '../src/parse.js';
import { arrange } from '../src/arrange.js';

test('RSS: CDATA, 특수문자, 추적 파라미터', () => {
  const [a] = parseFeed(`<rss><channel><title>블로그</title><link>https://x.dev</link><item><title><![CDATA[A & B&#8217;s]]></title><link>https://x.dev/1?utm_source=rss&amp;id=2&amp;source=rss----1</link><pubDate>Wed, 23 Dec 2026 00:00:00 GMT</pubDate></item></channel></rss>`);
  assert.deepEqual(a, { title: 'A & B’s', url: 'https://x.dev/1?id=2', date: Date.UTC(2026, 11, 23) });
});

test('Atom: 작은따옴표 속성, alternate 링크, published 우선', () => {
  const [a] = parseFeed(`<feed><entry><title type="html">T</title><link rel="edit" href="https://x.dev/edit"/><link rel='alternate' href='https://x.dev/2?id=1&amp;b=2' /><updated>2026-12-24T00:00:00Z</updated><published>2026-12-20T00:00:00Z</published></entry></feed>`);
  assert.equal(a.url, 'https://x.dev/2?id=1&b=2');
  assert.equal(a.date, Date.UTC(2026, 11, 20));
});

test('날짜 없는 글은 null, 웹 주소가 아닌 링크는 버림', () => {
  assert.equal(parseFeed('<item><title>T</title><link>https://x.dev/3</link></item>')[0].date, null);
  assert.equal(parseFeed('<item><title>T</title><link>javascript:alert(1)</link></item>').length, 0);
});

test('두 번 변환된 특수문자, 제목 속 태그 글자', () => {
  assert.equal(cleanText('It&amp;#8217;s &lt;dialog&gt;'), 'It’s <dialog>');
});

test('Hacker News: 외부 링크가 없으면 토론 페이지', () => {
  const [a, b] = parseHackerNews({ hits: [{ title: 'A', url: 'https://x.dev', created_at_i: 1, objectID: '1' }, { title: 'Ask', created_at_i: 1, objectID: '2' }] });
  assert.equal(a.url, 'https://x.dev/');
  assert.equal(b.url, 'https://news.ycombinator.com/item?id=2');
});

test('urlKey: www와 끝 슬래시 무시', () => {
  assert.equal(urlKey('https://www.x.dev/a/'), urlKey('http://x.dev/a'));
});

const now = Date.UTC(2026, 11, 24);
const H = 3600000;
const item = (n, hours) => ({ title: n, url: `https://x.dev/${n}`, date: hours === null ? null : now - hours * H });
const run = (fetched, previous = []) => arrange({ previous, fetched, now, keepDays: 14, dailyLimit: 2 });

test('여러 곳을 번갈아, 하루 개수 제한, 오래된 글과 공지 제외', () => {
  const out = run([
    { source: 'A', category: '1', items: [item('a1', 1), item('a2', 2), item('a3', 3), item('a4', 30), item('old', 24 * 15)] },
    { source: 'B', category: '1', items: [item('b1', 5)] },
    { source: 'C', category: '2', items: [item('c1', 20), { ...item('n', 1), title: '[공지] 안내' }] },
  ]);
  assert.deepEqual(out.map((a) => a.title), ['a1', 'c1', 'b1', 'a2', 'a4']);
});

test('수집에 실패한 곳은 이전 글 유지, 목록에서 뺀 곳은 제거', () => {
  const prev = (source, n) => ({ title: n, url: `https://x.dev/${n}`, source, category: '1', date: new Date(now - H).toISOString() });
  const out = run([{ source: 'A', category: '1', items: [] }], [prev('A', 'kept'), prev('Gone', 'gone')]);
  assert.deepEqual(out.map((a) => a.title), ['kept']);
});

test('날짜 없는 글은 처음 본 날짜를 계속 유지', () => {
  const first = run([{ source: 'A', category: '1', items: [item('u1', null), item('u2', null)] }]);
  assert.equal(Date.parse(first[1].date), now - 12 * H);
  const later = arrange({ previous: first, fetched: [{ source: 'A', category: '1', items: [item('u0', null), item('u1', null)] }], now: now + 24 * H, keepDays: 14, dailyLimit: 2 });
  assert.deepEqual(later.map((a) => [a.title, Date.parse(a.date)]), [['u0', now + 24 * H], ['u1', now], ['u2', now - 12 * H]]);
});

test('같은 글이 두 곳에 있으면 커뮤니티보다 글을 쓴 곳을 표시', () => {
  const same = item('s', 1);
  const fetched = [{ source: 'HN', category: '커뮤니티', items: [same] }, { source: 'Blog', category: '개인', items: [same] }];
  assert.deepEqual(run(fetched).map((a) => a.source), ['Blog']);
  assert.deepEqual(run(fetched, run([fetched[0], { ...fetched[1], items: [] }])).map((a) => a.source), ['Blog']);
});
