import Hls from 'hls.js';
export function isMp4(url) {
  try {
    const inner = new URL(url).searchParams.get('url') ?? url;
    return /\.(mp4|mkv)(\?|$)/i.test(inner);
  } catch { return /\.(mp4|mkv)(\?|$)/i.test(url); }
}
export function attachSource(videoEl, url, prevHls, onLevels, onError) {
  prevHls?.destroy();
  if (isMp4(url)) {
    videoEl.src = url;
    videoEl.play().catch(() => {});
    return { hls: null, type: 'mp4' };
  }
  if (Hls.isSupported()) {
    const hls = new Hls({ startLevel: -1 });
    hls.loadSource(url);
    hls.attachMedia(videoEl);
    hls.on(Hls.Events.MANIFEST_PARSED, (_, data) => { videoEl.play().catch(() => {}); onLevels?.(data.levels); });
    hls.on(Hls.Events.ERROR, (_, err) => { if (err.fatal) onError?.(); });
    return { hls, type: 'hls' };
  }
  if (videoEl.canPlayType('application/vnd.apple.mpegurl')) {
    videoEl.src = url;
    videoEl.play().catch(() => {});
    return { hls: null, type: 'native-hls' };
  }
  return { hls: null, type: 'mp4' };
}
