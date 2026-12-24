const NAMED = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', hellip: '…', ndash: '–', mdash: '—', lsquo: '‘', rsquo: '’', ldquo: '“', rdquo: '”', middot: '·' };

function decodeOnce(text) {
  return text.replace(/&(?:#x([0-9a-f]+)|#(\d+)|([a-z]+));/gi, (whole, hex, dec, name) => {
    if (name) return NAMED[name.toLowerCase()] ?? whole;
    const code = hex ? parseInt(hex, 16) : Number(dec);
    return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : whole;
  });
}

// 피드에 따라 특수문자가 두 번 변환되어 있어(&amp;#8217;) 두 번 풉니다.
export function cleanText(raw = '') {
  const text = raw.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1');
  return decodeOnce(decodeOnce(text)).replace(/\s+/g, ' ').trim();
}

export function cleanUrl(raw) {
  let url;
  try { url = new URL(raw); } catch { return null; }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return null;
  for (const key of [...url.searchParams.keys()]) {
    if (/^utm_/i.test(key) || (key === 'source' && url.searchParams.get(key).startsWith('rss'))) {
      url.searchParams.delete(key);
    }
  }
  return url.href;
}

// 같은 글인지 비교할 때만 쓰는 값
export function urlKey(href) {
  const url = new URL(href);
  return url.hostname.replace(/^www\./, '') + url.pathname.replace(/\/+$/, '') + url.search;
}

const tag = (block, name) => block.match(new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)</${name}>`, 'i'))?.[1];

function linkOf(block) {
  const text = tag(block, 'link');
  if (text?.trim()) return cleanText(text);
  const links = (block.match(/<link\s[^>]*>/gi) ?? []).map((link) => ({
    rel: link.match(/\srel=["']([^"']*)["']/i)?.[1] ?? 'alternate',
    href: link.match(/\shref=["']([^"']*)["']/i)?.[1],
  }));
  return cleanText(links.find((l) => l.rel === 'alternate' && l.href)?.href);
}

// RSS와 Atom을 모두 읽어 [{ title, url, date }]를 돌려줍니다. 날짜가 없는 피드는 date가 null입니다.
export function parseFeed(xml) {
  const blocks = xml.match(/<(item|entry)(?:\s[^>]*)?>[\s\S]*?<\/\1>/gi) ?? [];
  return blocks.map((block) => {
    const stamp = ['pubDate', 'published', 'dc:date', 'updated'].map((n) => tag(block, n)).find(Boolean);
    const time = Date.parse(cleanText(stamp));
    return {
      title: cleanText(tag(block, 'title')),
      url: cleanUrl(linkOf(block)),
      date: Number.isNaN(time) ? null : time,
    };
  }).filter((a) => a.title && a.url);
}

export function parseHackerNews(json) {
  return json.hits.map((hit) => ({
    title: cleanText(hit.title),
    url: cleanUrl(hit.url || `https://news.ycombinator.com/item?id=${hit.objectID}`),
    date: hit.created_at_i * 1000,
  })).filter((a) => a.title && a.url);
}
