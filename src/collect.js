import { readFile, writeFile } from 'node:fs/promises';
import { FEEDS, KEEP_DAYS, DAILY_LIMIT, HN_MIN_POINTS } from './feeds.js';
import { parseFeed, parseHackerNews } from './parse.js';
import { arrange } from './arrange.js';

const OUTPUT = new URL('../public/articles.json', import.meta.url);
const now = Date.now();

async function get(url) {
  for (let attempt = 1; ; attempt++) {
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(20000) });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return await res.text();
    } catch (e) {
      if (attempt === 3) throw e;
      await new Promise((resolve) => { setTimeout(resolve, attempt * 2000); });
    }
  }
}

async function fetchItems(url) {
  if (!url.startsWith('https://hn.algolia.com/')) return parseFeed(await get(url));
  const since = Math.floor(now / 1000) - KEEP_DAYS * 86400;
  const query = new URLSearchParams({
    tags: 'story', numericFilters: `points>=${HN_MIN_POINTS},created_at_i>${since}`, hitsPerPage: '1000',
  });
  return parseHackerNews(JSON.parse(await get(`${url}?${query}`)));
}

const sources = Object.entries(FEEDS)
  .flatMap(([category, feeds]) => feeds.map(([source, url]) => ({ source, category, url })));

const fetched = await Promise.all(sources.map(async ({ source, category, url }) => {
  try {
    const items = await fetchItems(url);
    if (!items.length) throw new Error('글을 찾지 못함');
    return { source, category, items };
  } catch (e) {
    console.log(`::warning::${source} 수집 실패: ${e.cause?.code ?? e.message}`);
    return { source, category, items: [], failed: true };
  }
}));

const failed = fetched.filter((f) => f.failed).length;
if (failed === fetched.length) throw new Error('모든 곳의 수집이 실패해 기존 목록을 유지합니다');

const previous = await readFile(OUTPUT, 'utf8').then((t) => JSON.parse(t).articles, (e) => {
  if (e.code === 'ENOENT') return [];
  throw e;
});
const articles = arrange({ previous, fetched, now, keepDays: KEEP_DAYS, dailyLimit: DAILY_LIMIT });
// 한 줄에 글 하나씩 저장해 변경 내역을 알아보기 쉽게 합니다.
await writeFile(OUTPUT, `{"updatedAt":"${new Date(now).toISOString()}","articles":[\n${articles.map((a) => JSON.stringify(a)).join(',\n')}\n]}\n`);

const counts = Object.groupBy(articles, (a) => a.source);
for (const { source, failed: f } of fetched) console.log(`${source}: ${counts[source]?.length ?? 0}${f ? ' (실패)' : ''}`);
console.log(`글 ${articles.length}개, 실패 ${failed}곳`);
