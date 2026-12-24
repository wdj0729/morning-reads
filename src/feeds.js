// 수집할 곳. 한 줄을 더하거나 빼면 다음 수집부터 반영됩니다.
// 우아한형제들과 요즘IT는 GitHub 서버의 접속을 거부해서 제외했습니다.
export const FEEDS = {
  커뮤니티: [
    ['GeekNews', 'https://news.hada.io/rss/news'],
    ['Hacker News', 'https://hn.algolia.com/api/v1/search_by_date'], // 100점 이상만
    ['Lobsters', 'https://lobste.rs/rss'],
    ['TLDR', 'https://tldr.tech/api/rss/tech'],
  ],
  한국: [
    ['토스', 'https://toss.tech/rss.xml'],
    ['카카오', 'https://tech.kakao.com/feed/'],
    ['네이버 D2', 'https://d2.naver.com/d2.atom'],
    ['라인야후', 'https://techblog.lycorp.co.jp/ko/feed/index.xml'],
    ['당근', 'https://medium.com/feed/daangn'],
    ['44BITS', 'https://www.44bits.io/ko/feed/all'],
    ['무신사', 'https://medium.com/feed/musinsa-tech'],
    ['요기요', 'https://techblog.yogiyo.co.kr/feed'],
    ['올리브영', 'https://oliveyoung.tech/rss.xml'],
    ['여기어때', 'https://techblog.gccompany.co.kr/feed'],
    ['카카오페이', 'https://tech.kakaopay.com/rss'],
  ],
  AI: [
    ['OpenAI', 'https://openai.com/news/rss.xml'],
    ['DeepMind', 'https://deepmind.google/blog/rss.xml'],
    ['TLDR AI', 'https://tldr.tech/api/rss/ai'],
    ['파이토치 한국', 'https://discuss.pytorch.kr/c/news/14.rss'],
  ],
  '해외 기업': [
    ['Google Developers', 'https://developers.googleblog.com/feeds/posts/default'],
    ['Google Research', 'https://research.google/blog/rss/'],
    ['Meta', 'https://engineering.fb.com/feed/'],
    ['Netflix', 'https://netflixtechblog.com/feed'],
    ['AWS', 'https://aws.amazon.com/blogs/architecture/feed/'],
    ['Microsoft', 'https://devblogs.microsoft.com/engineering-at-microsoft/feed/'],
    ['GitHub', 'https://github.blog/engineering/feed/'],
    ['Apple ML', 'https://machinelearning.apple.com/rss.xml'],
    ['Cloudflare', 'https://blog.cloudflare.com/rss/'],
  ],
  개인: [
    ['Simon Willison', 'https://simonwillison.net/atom/entries/'],
    ['Martin Fowler', 'https://martinfowler.com/feed.atom'],
    ['Pragmatic Engineer', 'https://newsletter.pragmaticengineer.com/feed'],
    ['ByteByteGo', 'https://blog.bytebytego.com/feed'],
    ['Julia Evans', 'https://jvns.ca/atom.xml'],
    ['Dan Luu', 'https://danluu.com/atom.xml'],
    ['향로', 'https://jojoldu.tistory.com/rss'],
  ],
};

export const KEEP_DAYS = 14;  // 목록에 남기는 기간
export const DAILY_LIMIT = 10; // 한 곳에서 하루에 보여 줄 최대 글 수
export const HN_MIN_POINTS = 100;
