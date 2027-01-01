export const previews: Record<string, string> = {
  "https://shottr.cc/": "/previews/shottr.webp",
  "https://www.getopenclip.app/": "/previews/openclip.webp",
  "https://freemacsoft.net/appcleaner/": "/previews/appcleaner.webp",
  "https://github.com/xingkongliang/skills-manager": "/previews/skills-manager.webp",
  "https://arczip.app/?lang=zh": "/previews/arczip.webp",
  "https://lite.ego.app/": "/previews/ego-lite.webp",
  "https://github.com/KnifeLemon/Filee/": "/previews/filee.webp",
  "https://github.com/romboHQ/tailwindcss-motion": "/previews/snap39.webp",
  "https://github.com/educlopez/smoothui": "/previews/snap38.webp",
  "https://github.com/magicuidesign/magicui": "/previews/snap37.webp",
  "https://github.com/webkul/micron": "/previews/snap36.webp",
  "https://github.com/basmilius/meteocons": "/previews/snap35.webp",
  "https://github.com/pqoqubbw/icons": "/previews/snap34.webp",
  "https://github.com/tobiasahlin/SpinKit": "/previews/snap33.webp",
  "https://github.com/thedevelobear/react-rewards": "/previews/snap32.webp",
  "https://github.com/barvian/number-flow": "/previews/snap31.webp",
  "https://github.com/ddoemonn/interior": "/previews/snap30.webp",
  "https://vue.primeuipro.dev/": "/previews/snap29.webp",
  "https://www.affectui.com/": "/previews/snap28.webp",
  "https://www.boardui.com/": "/previews/snap27.webp",
  "https://keylineicons.com/icons": "/previews/snap26.webp",
  "https://dawnuix.vercel.app/": "/previews/snap25.webp",
  "https://www.shenduzhiyou.com/#/": "/previews/snap24.webp",
  "https://opensourceui.in/": "/previews/snap23.webp",
  "https://uiarc.dev/": "/previews/snap22.webp",
  "https://glisse.kelvinzhang.com/": "/previews/snap21.webp",
  "https://skillhub.cn/": "/previews/snap20.webp",
  "https://github.com/Renly1994/memory-map-postcard": "/previews/snap19.webp",
  "https://github.com/Renly1994/PicRope": "/previews/snap18.webp",
  "https://github.com/yang0/handraw-style": "/previews/snap17.webp",
  "https://beui.dev/": "/previews/snap16.webp",
  "https://ui.watermelon.sh/": "/previews/snap15.webp",
  "https://bencho.dev/": "/previews/snap14.webp",
  "https://designbookmark.com/motion": "/previews/snap13.webp",
  "https://element-plus.org/": "/previews/snap12.webp",
  "https://leibox.pantoria.cn/": "/previews/snap11.webp",
  "https://vue-bits.dev/": "/previews/snap10.webp",
  "https://motionsites.ai/": "/previews/snap9.webp",
  "https://iconpark.oceanengine.com/official": "/previews/snap8.webp",
  "https://v1.uviewui.com/": "/previews/snap7.webp",
  "https://vant.pro/vant/#/zh-CN": "/previews/snap6.webp",
  "https://v0.lucide.dev/": "/previews/snap5.webp",
  "https://2x.antdv.com/": "/previews/snap4.webp",
  "https://reactbits.dev/": "/previews/snap2.webp",
  "https://dribbble.com/": "/previews/snap1.webp",
};

const trackingParameters = new Set([
  'fbclid',
  'gclid',
  'dclid',
  'msclkid',
  'mc_cid',
  'mc_eid',
  '_ga',
  '_gl',
  'igshid',
]);

function getPreviewKey(url: string): string | undefined {
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return undefined;
    for (const parameter of [...parsed.searchParams.keys()]) {
      const name = parameter.toLowerCase();
      if (name.startsWith('utm_') || trackingParameters.has(name)) {
        parsed.searchParams.delete(parameter);
      }
    }
    parsed.searchParams.sort();
    const hostname = parsed.host.replace(/^www\./, '');
    const pathname = parsed.pathname.replace(/\/+$/, '') || '/';
    return `${hostname}${pathname}${parsed.search}${parsed.hash}`;
  } catch {
    return undefined;
  }
}

const normalizedPreviews = new Map<string, string>();
for (const [url, preview] of Object.entries(previews)) {
  const key = getPreviewKey(url);
  if (key) normalizedPreviews.set(key, preview);
}

export function getBookmarkPreview(url: string): string | undefined {
  const key = getPreviewKey(url);
  return key ? normalizedPreviews.get(key) : undefined;
}
