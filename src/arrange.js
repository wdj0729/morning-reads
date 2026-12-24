import { urlKey } from './parse.js';

const DAY = 86400000;
const NOTICE = /^\s*[[(【]\s*공지\s*[\])】]/;

// 이전 목록과 새로 받은 글을 합쳐 보여 줄 순서대로 정리합니다.
// fetched: [{ source, category, items }] (feeds.js의 순서)
export function arrange({ previous, fetched, now, keepDays, dailyLimit }) {
  const known = new Map(previous.map((a) => [urlKey(a.url), a]));
  const seenSources = new Set(previous.map((a) => a.source));
  const merged = new Map();

  // 같은 글이 여러 곳에 있으면 글을 쓴 곳을 커뮤니티보다 우선합니다.
  const isCommunity = (f) => f.category === '커뮤니티';
  for (const { source, category, items } of [...fetched].sort((a, b) => isCommunity(a) - isCommunity(b))) {
    items.forEach((item, i) => {
      const key = urlKey(item.url);
      if (NOTICE.test(item.title) || merged.has(key)) return;
      const old = known.get(key);
      // 날짜 없는 피드는 처음 본 시각을 씁니다. 첫 수집 때는 한꺼번에 몰리지 않게 반나절씩 벌립니다.
      const guess = seenSources.has(source) ? now : now - i * (DAY / 2);
      const date = old ? Date.parse(old.date) : Math.min(item.date ?? guess, now);
      merged.set(key, { title: item.title, url: item.url, source, category, date });
    });
  }
  for (const [key, a] of known) {
    if (!merged.has(key)) merged.set(key, { ...a, date: Date.parse(a.date) });
  }

  // 최근 24시간 글부터 하루 단위로 묶고, 하루 안에서는 여러 곳의 글을 번갈아 놓습니다.
  const order = sourceOrder(fetched);
  const groups = new Map();
  for (const a of [...merged.values()].sort((x, y) => y.date - x.date)) {
    const day = Math.floor((now - a.date) / DAY);
    if (day >= keepDays || !order.has(a.source)) continue; // 오래된 글, 목록에서 뺀 곳
    const key = `${day} ${a.source}`;
    const group = groups.get(key) ?? groups.set(key, []).get(key);
    if (group.length < dailyLimit) group.push({ ...a, day, rank: group.length });
  }
  return [...groups.values()].flat()
    .sort((x, y) => x.day - y.day || x.rank - y.rank || order.get(x.source) - order.get(y.source))
    .map(({ title, url, source, category, date }) => ({ title, url, source, category, date: new Date(date).toISOString() }));
}

// 카테고리도 번갈아 나오도록: 각 카테고리의 첫 번째 곳들, 두 번째 곳들, …
function sourceOrder(fetched) {
  const count = {};
  return new Map(fetched
    .map(({ source, category }, i) => ({ source, i, nth: (count[category] = (count[category] ?? 0) + 1) }))
    .sort((a, b) => a.nth - b.nth || a.i - b.i)
    .map(({ source }, i) => [source, i]));
}
