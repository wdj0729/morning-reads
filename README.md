# 아침 읽기

기술 블로그와 커뮤니티의 새 글을 한 목록으로 모아 보는 웹앱입니다. 글을 누르면 원문으로 이동합니다.

- 매일 아침 GitHub Actions가 RSS를 읽어 `public/articles.json`을 만들고 GitHub Pages에 배포합니다.
- 제목, 링크, 출처, 날짜만 저장하고 본문은 저장하지 않습니다.
- 한 곳이 사흘쯤 계속 수집에 실패하면 배포를 마친 뒤 Actions를 실패로 끝내 알립니다.
- 읽은 글 기록은 사용하는 기기에만 남습니다.

## 바꾸기

- 수집할 곳, 보관 기간, 하루 최대 글 수, 실패 알림 기준: `src/feeds.js`
- 수집 시각: `.github/workflows/update.yml`

## 실행

Node.js 22 이상이 필요합니다. 설치할 패키지는 없습니다.

```sh
npm test
npm run collect
npx serve public
```
