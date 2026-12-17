/* 韦丁玉作品集 · 离线缓存
   策略：
   - 页面骨架（HTML / 带 hash 的 JS、CSS / 图标）：安装时预缓存，之后 cache-first
   - 页面导航：network-first，断网时回落到缓存的首页（SPA 需要）
   - 项目图片：cache-first，看图时顺手存；首屏加载完后按 media-manifest.json 后台全量补存
   - 视频：不缓存（动辄好几 MB，缓存了会撑爆手机存储），始终走网络
   改 VERSION 就能让所有客户端在下次访问时换掉旧缓存。
*/

const VERSION = 'v2'
const SHELL_CACHE = `wd-shell-${VERSION}`
const MEDIA_CACHE = `wd-media-${VERSION}`

const ICONS = [
  '/manifest.webmanifest',
  '/favicon-16.png',
  '/favicon-32.png',
  '/apple-touch-icon.png',
  '/favicon.png',
  '/icon-maskable-512.png',
]

const IMAGE_RE = /\.(?:jpe?g|png|webp|avif|gif)(?:[?#]|$)/i
const VIDEO_RE = /\.(?:mp4|webm|mov)(?:[?#]|$)/i

// 后台补存图片时每批并发数：压小一点，避免和首屏视频抢带宽
const BATCH_SIZE = 4
// 兜底上限，防止清单异常时无节制地写缓存
const MAX_MEDIA = 400

const isImage = (pathname) => IMAGE_RE.test(pathname)

async function putSafe(cache, url) {
  try {
    const res = await fetch(url)
    if (res && res.ok) await cache.put(url, res.clone())
    return res && res.ok
  } catch {
    return false
  }
}

// 安装：先把骨架存下来。JS/CSS 文件名带 hash，这里从首页 HTML 里现解析，
// 免得每次改代码都要手工同步文件名列表。
async function precacheShell() {
  const cache = await caches.open(SHELL_CACHE)
  // 翻页书是同源 iframe；断网时若走 SPA 回落会把首页塞进 iframe 里，
  // 所以把它的两个入口也放进骨架缓存。图片走按需的 cache-first，不在这里预存。
  const urls = new Set([
    '/', '/index.html',
    '/flipbook/index.html', '/flipbook/index.html?embed=1',
    ...ICONS,
  ])

  try {
    const res = await fetch('/index.html', { cache: 'reload' })
    const html = await res.text()
    const matches = html.matchAll(/(?:href|src)="(\/assets\/[^"]+\.(?:js|css))"/g)
    for (const m of matches) urls.add(m[1])
  } catch {
    /* 首次安装就离线：跳过解析，后面运行时缓存会补上 */
  }

  // 逐个存而不是 cache.addAll —— addAll 有一个失败就整批失败
  await Promise.all([...urls].map((u) => putSafe(cache, u)))
}

// 后台把项目图全部补存，让断网时也能翻看过的内容
async function cacheAllMedia() {
  let list = []
  try {
    const res = await fetch('/media-manifest.json')
    if (!res.ok) return
    list = await res.json()
  } catch {
    return
  }
  if (!Array.isArray(list)) return

  const cache = await caches.open(MEDIA_CACHE)
  const targets = list.slice(0, MAX_MEDIA)
  for (let i = 0; i < targets.length; i += BATCH_SIZE) {
    await Promise.all(targets.slice(i, i + BATCH_SIZE).map((u) => putSafe(cache, u)))
  }
}

self.addEventListener('install', (event) => {
  event.waitUntil(precacheShell().then(() => self.skipWaiting()))
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keep = new Set([SHELL_CACHE, MEDIA_CACHE])
      const names = await caches.keys()
      await Promise.all(names.filter((n) => !keep.has(n)).map((n) => caches.delete(n)))
      await self.clients.claim()
    })(),
  )
})

async function cacheFirst(request, cacheName) {
  const cache = await caches.open(cacheName)
  const hit = await cache.match(request)
  if (hit) return hit
  try {
    const res = await fetch(request)
    if (res && res.ok) await cache.put(request, res.clone())
    return res
  } catch {
    return new Response('', { status: 504, statusText: 'Offline' })
  }
}

async function networkFirst(request) {
  try {
    const res = await fetch(request)
    if (res && res.ok) {
      const cache = await caches.open(SHELL_CACHE)
      await cache.put(request, res.clone())
    }
    return res
  } catch {
    const cache = await caches.open(SHELL_CACHE)
    // SPA：任何路径离线时都回落到首页缓存，靠前端路由渲染对应区块
    return (await cache.match('/index.html')) || new Response('', { status: 504 })
  }
}

self.addEventListener('fetch', (event) => {
  const { request } = event
  if (request.method !== 'GET') return

  const url = new URL(request.url)
  if (url.origin !== self.location.origin) return
  // 视频始终走网络，不进缓存
  if (VIDEO_RE.test(url.pathname)) return

  // 带内容 hash 的构建产物：内容一变文件名就变，cache-first 安全
  const isHashedAsset = /\/assets\/.+\.(?:js|css)(?:[?#]|$)/.test(url.pathname)
  const isStaticIcon =
    ICONS.some((i) => url.pathname === i) || url.pathname === '/manifest.webmanifest'

  // 页面导航：network-first，断网时回落到缓存的首页（SPA 需要）
  if (request.mode === 'navigate') {
    event.respondWith(networkFirst(request))
    return
  }
  // 图片：cache-first，看图时顺手存
  if (isImage(url.pathname)) {
    event.respondWith(cacheFirst(request, MEDIA_CACHE))
    return
  }
  if (isHashedAsset || isStaticIcon) {
    event.respondWith(cacheFirst(request, SHELL_CACHE))
    return
  }
  /* 其余一切（不带 hash 的 /src/、/@vite/、/node_modules/ 开发文件、
     guestbook.html 这类无指纹文件）一律不接管：SW 不 respondWith，
     浏览器直接走网络。开发模式的文件没有内容指纹，缓存它们
     会在服务重启后出现「新旧依赖对不上 → 页面白屏」的事故。 */
})

// 页面首屏加载完后会发这条消息，避免一开始就和用户抢带宽
self.addEventListener('message', (event) => {
  if (event.data?.type === 'CACHE_ALL_MEDIA') {
    event.waitUntil(cacheAllMedia())
  }
})
