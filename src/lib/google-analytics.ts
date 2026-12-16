// 홈의 TV와 장면 미리보기 iframe은 별도 방문으로 집계하지 않는다.
const measurementId = 'G-4VV5PPR9KP'

export const GOOGLE_ANALYTICS_SCRIPT = `
if (window.top === window && ['yanghapark.com', 'www.yanghapark.com'].includes(location.hostname)) {
  window.dataLayer = window.dataLayer || [];
  window.gtag = function () { window.dataLayer.push(arguments); };
  window.gtag('js', new Date());
  window.gtag('config', '${measurementId}');
  const tag = document.createElement('script');
  tag.async = true;
  tag.src = 'https://www.googletagmanager.com/gtag/js?id=${measurementId}';
  document.head.appendChild(tag);
}
`
