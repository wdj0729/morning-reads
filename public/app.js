const PAGE = 10;
const ALL = '모두';
const CATEGORIES = [ALL, '한국어', '영어'];
const READ_KEEP_MS = 30 * 86400000;
const VIEW_KEEP_MS = 6 * 3600000;

const $ = (id) => document.getElementById(id);
const list = $('list');
const status = $('status');
const retry = $('retry');
const updated = $('updated');

let articles = [];
let updatedAt = null;
let shown = 0;
let lastOpenedUrl = null;
let lastOpenedAt = 0;
let restoring = false;
let userScrolled = false;
let scrollTimer = null;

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

// ---------- 스크롤 위치 저장·복원 ----------
function saveView(openedUrl = lastOpenedUrl, fromClick = false) {
  if (!updatedAt || restoring) return;
  if (!fromClick && lastOpenedAt && Date.now() - lastOpenedAt < 2000 && window.scrollY === 0) return;
  if (fromClick) lastOpenedAt = Date.now();
  lastOpenedUrl = openedUrl;
  const snapshot = {
    updatedAt,
    category,
    shown,
    y: Math.round(window.scrollY),
    url: openedUrl,
    savedAt: Date.now(),
  };
  save('sessionStorage', 'view', snapshot);
  save('localStorage', 'view', snapshot);
}

function loadView() {
  const sessionView = load('sessionStorage', 'view', null);
  if (sessionView) return sessionView;
  const localView = load('localStorage', 'view', null);
  if (!localView) return null;
  const nav = performance.getEntriesByType('navigation')[0];
  const isBack = nav?.type === 'back_forward';
  if (isBack || Date.now() - (localView.savedAt ?? 0) < VIEW_KEEP_MS) return localView;
  return null;
}

function findLinkByUrl(url) {
  if (!url) return null;
  for (const a of list.querySelectorAll('a')) {
    if (a.dataset.url === url) return a;
  }
  return null;
}

function applyScroll(target) {
  restoring = true;
  userScrolled = false;
  const jump = () => {
    if (userScrolled) return;
    if (target.el) {
      const headerHeight = document.querySelector('header')?.offsetHeight ?? 0;
      const top = Math.max(0, target.el.getBoundingClientRect().top + window.scrollY - headerHeight - 16);
      window.scrollTo(0, top);
    } else {
      window.scrollTo(0, target.y);
    }
  };
  jump();
  requestAnimationFrame(() => {
    jump();
    requestAnimationFrame(() => {
      jump();
      restoring = false;
    });
  });
  document.fonts?.ready.then(() => {
    if (!userScrolled) jump();
  });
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
  link.dataset.url = article.url;
  link.classList.toggle('read', article.url in read);
  const title = document.createElement('strong');
  title.textContent = article.title;
  const meta = document.createElement('span');
  const dateText = formatDate(article.date);
  meta.textContent = dateText ? `${article.source} · ${dateText}` : article.source;
  link.append(title, meta);
  const onOpen = () => {
    markRead(article.url, link);
    saveView(article.url, true);
  };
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
    lastOpenedUrl = null;
    save('localStorage', 'category', category);
    window.scrollTo(0, 0);
    render();
    saveView(null);
  });
  $('categories').append(button);
}

$('top').addEventListener('click', () => {
  userScrolled = true;
  restoring = false;
  lastOpenedUrl = null;
  const behavior = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';
  window.scrollTo({ top: 0, behavior });
});

retry.addEventListener('click', () => { refresh(); });

// ---------- 데이터 ----------
function restoreFromView(view) {
  if (!view || view.category !== category) return false;
  const items = visible();
  if (view.updatedAt === updatedAt) {
    render(Math.max(PAGE, view.shown || PAGE));
    if (view.y > 0) applyScroll({ y: view.y });
    return true;
  }
  // 글을 읽는 사이에 새 목록이 배포됐더라도 보던 글이 남아 있으면 그 위치로 복원
  if (view.url) {
    const idx = items.findIndex((a) => a.url === view.url);
    if (idx !== -1) {
      render(Math.max(PAGE, view.shown || PAGE, idx + PAGE));
      const el = findLinkByUrl(view.url);
      if (el) {
        applyScroll({ el });
        return true;
      }
    }
  }
  return false;
}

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
    const prevView = first ? loadView() : (lastOpenedUrl ? loadView() : null);
    articles = data.articles;
    updatedAt = data.updatedAt;
    renderUpdated();
    if (!restoreFromView(prevView)) {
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
const cancelRestore = () => {
  userScrolled = true;
  restoring = false;
};
for (const evt of ['wheel', 'touchstart', 'pointerdown', 'keydown']) {
  window.addEventListener(evt, cancelRestore, { passive: true });
}
window.addEventListener('scroll', () => {
  if (!updatedAt || restoring) return;
  clearTimeout(scrollTimer);
  scrollTimer = setTimeout(() => saveView(), 150);
}, { passive: true });
window.addEventListener('pagehide', () => saveView());
window.addEventListener('pageshow', (e) => {
  if (!e.persisted || !updatedAt) return;
  const view = loadView();
  if (view?.updatedAt === updatedAt && view.category === category && view.y > 0 && Math.abs(window.scrollY - view.y) > 4) {
    applyScroll({ y: view.y });
  }
});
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
