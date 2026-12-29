'use strict';
// The self-contained reader and the portable course editor have no manifest.
if (window.isSecureContext && /^https?:$/.test(location.protocol) &&
    'serviceWorker' in navigator && document.querySelector('link[rel="manifest"]')) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js', {scope: './', updateViaCache: 'none'})
      .catch(() => console.warn('离线缓存暂不可用，仍可在线学习。'));
  }, {once:true});
}
