'use strict';
// The self-contained reader and the portable course editor have no manifest.
if (window.isSecureContext && /^https?:$/.test(location.protocol) &&
    'serviceWorker' in navigator && document.querySelector('link[rel="manifest"]')) {
  const version = new URL(document.currentScript.src).searchParams.get('v');
  const worker = './sw.js' + (/^[0-9a-f]{20}$/.test(version) ? '?v=' + version : '');
  window.addEventListener('load', () => {
    navigator.serviceWorker.register(worker, {scope: './', updateViaCache: 'none'})
      .catch(() => console.warn('离线缓存暂不可用，仍可在线学习。'));
  }, {once:true});
}
