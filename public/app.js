const PAGE = 10;
const ALL = '모두';
const CATEGORIES = [ALL, '한국어', '영어'];
const READ_KEEP_MS = 30 * 86400000;

const $ = (id) => document.getElementById(id);
const list = $('list');
const status = $('status');
const retry = $('retry');
const updated = $('updated');

let articles = [];
let updatedAt = null;
let shown = 0;

// ---------- 기기에만 남는 기록 (저장소를 못 쓰는 환경에서도 목록은 보여야 함) ----------
function load(storage, key, fallback) {
  try { return JSON.parse(window[storage].getItem(key)) ?? fallback; } catch { return fallback; }
}
function save(storage, key, value) {
  try { window[storage].setItem(key, JSON.stringify(value)); } catch { /* 저장 불가 */ }
}
const savedCategory = load('localStorage', 'category', ALL);
let category = CATEGORIES.includes(savedCategory) ? savedCategory : ALL;

const read = Object.fromEntries(Object.entries(load('localStorage', 'read', {}))
  .filter(([, at]) => Date.now() - at < READ_KEEP_MS));

function markRead(url, link) {
  read[url] = Date.now();
  link.classList.add('read');
  save('localStorage', 'read', read);
}

// ---------- 날짜 표시 ----------
function dayDiff(date, now = new Date()) {
  const a = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const b = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((b - a) / 86400000);
}

function formatDate(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const diff = dayDiff(d);
  if (diff <= 0) return '오늘';
  if (diff === 1) return '어제';
  if (diff < 14) return `${diff}일 전`;
  return `${d.getMonth() + 1}월 ${d.getDate()}일`;
}

function renderUpdated() {
  if (!updatedAt) return;
  const d = new Date(updatedAt);
  if (Number.isNaN(d.getTime())) return;
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  const diff = dayDiff(d);
  const day = diff <= 0 ? '오늘' : diff === 1 ? '어제' : `${d.getMonth() + 1}/${d.getDate()}`;
  updated.dateTime = updatedAt;
  updated.textContent = `${day} ${hh}:${mm} 업데이트`;
}

// ---------- 목록 ----------
// 같은 곳에서도 두 언어로 글을 쓰므로 출처가 아니라 제목으로 나눕니다.
const language = (a) => (/[가-힣]/.test(a.title) ? '한국어' : '영어');
const visible = () => (category === ALL ? articles : articles.filter((a) => language(a) === category));

function row(article) {
  const link = document.createElement('a');
  link.href = article.url;
  link.classList.toggle('read', article.url in read);
  const title = document.createElement('strong');
  title.textContent = article.title;
  const meta = document.createElement('span');
  const dateText = formatDate(article.date);
  meta.textContent = dateText ? `${article.source} · ${dateText}` : article.source;
  link.append(title, meta);
  const onOpen = () => markRead(article.url, link);
  link.addEventListener('click', onOpen);
  link.addEventListener('auxclick', (e) => { if (e.button === 1) onOpen(); });
  const item = document.createElement('li');
  item.append(link);
  return item;
}

function showMore(count = PAGE) {
  const all = visible();
  list.append(...all.slice(shown, shown + count).map(row));
  shown = Math.min(shown + count, all.length);
  if (!all.length) status.textContent = '최근 2주 동안 올라온 글이 없습니다';
  else status.textContent = shown < all.length ? '다음 글 불러오는 중' : '최근 2주 글을 모두 봤습니다';
}

function render(count = PAGE) {
  list.replaceChildren();
  shown = 0;
  for (const button of $('categories').children) {
    button.setAttribute('aria-pressed', String(button.textContent === category));
  }
  if (updatedAt) showMore(count);
  watch();
}

// observe()를 다시 부르면 이미 화면 안에 있어도 한 번 더 알려 줍니다.
const observer = new IntersectionObserver(([entry]) => {
  if (!entry.isIntersecting || !updatedAt || shown >= visible().length) return;
  showMore();
  watch();
});
function watch() {
  observer.unobserve(status);
  observer.observe(status);
}

for (const name of CATEGORIES) {
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = name;
  button.addEventListener('click', () => {
    category = name;
    save('localStorage', 'category', category);
    window.scrollTo(0, 0);
    render();
  });
  $('categories').append(button);
}

$('top').addEventListener('click', () => {
  const behavior = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';
  window.scrollTo({ top: 0, behavior });
});

retry.addEventListener('click', () => { refresh(); });

// ---------- 데이터 ----------
async function refresh() {
  if (!updatedAt) {
    status.textContent = '글을 불러오는 중';
    retry.hidden = true;
  }
  try {
    const res = await fetch('articles.json', { cache: 'no-cache' });
    if (!res.ok) throw new Error(String(res.status));
    const data = await res.json();
    retry.hidden = true;
    if (data.updatedAt === updatedAt) {
      renderUpdated();
      return;
    }
    const first = !updatedAt;
    articles = data.articles;
    updatedAt = data.updatedAt;
    renderUpdated();
    const view = first ? load('sessionStorage', 'view', null) : null;
    if (view?.updatedAt === updatedAt && view.category === category) {
      render(Math.max(PAGE, view.shown));
      window.scrollTo(0, view.y);
    } else {
      window.scrollTo(0, 0);
      render();
    }
  } catch {
    if (!updatedAt) {
      status.textContent = '글을 불러오지 못했습니다. 인터넷 연결을 확인한 뒤 다시 시도해 주세요';
      retry.hidden = false;
    }
  }
}

// 글을 읽고 돌아오면 보던 자리로 돌아갑니다.
history.scrollRestoration = 'manual';
const saveView = () => {
  if (updatedAt) save('sessionStorage', 'view', { updatedAt, category, shown, y: window.scrollY });
};
window.addEventListener('pagehide', saveView);
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') saveView();
  else refresh(); // 어제 켜 둔 앱을 다시 열어도 오늘 글이 나오도록
});
window.addEventListener('online', refresh);

render();
refresh();

if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');

// 글꼴은 나중에 불러옵니다. 연결이 느려도 목록이 먼저 보여야 합니다.
const font = document.createElement('link');
font.rel = 'stylesheet';
font.crossOrigin = 'anonymous'; // 없으면 서비스 워커가 글꼴 CSS를 저장하지 못합니다.
font.href = 'https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css';
document.head.append(font);
