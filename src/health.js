const DAY = 86400000;

// 곳마다 마지막으로 수집에 성공한 시각을 이어서 기록하고, 오래 실패한 곳을 찾습니다.
// 기록이 없는 곳(새로 추가한 곳)은 지금부터 셉니다. 목록에서 뺀 곳의 기록은 사라집니다.
export function checkHealth({ previous = {}, fetched, now, failDays }) {
  const lastSuccess = {};
  const stale = [];
  for (const { source, failed } of fetched) {
    const last = failed ? Date.parse(previous[source] ?? '') || now : now;
    lastSuccess[source] = new Date(last).toISOString();
    // 실행 시각이 날마다 몇 시간씩 달라서 반올림합니다.
    const days = Math.round((now - last) / DAY);
    if (days >= failDays) stale.push({ source, days });
  }
  return { lastSuccess, stale };
}
