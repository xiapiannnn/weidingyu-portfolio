/**
 * 主站开屏的生命周期冒烟测试（浏览器不可用，用 jsdom + 真实 React）：
 *  A. 首次进来 → 渲染开屏，且第 2 次挂载不再播（sessionStorage 记住）
 *  B. 系统开了减少动效 → 完全不出现
 *  C. 播放期间锁滚动，播完解锁；点一下立即淡出并卸载
 */
import { createRequire } from 'module'
import path from 'path'
import { fileURLToPath, pathToFileURL } from 'url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(__dirname, '..')

const requireProj = createRequire(path.join(ROOT, 'package.json'))
const { build } = requireProj('esbuild')

const requireWs = createRequire('C:/Users/26816/.workbuddy/binaries/node/workspace/package.json')
const { JSDOM } = requireWs('jsdom')

let pass = 0
let fail = 0
const ok = (cond, label) => {
  if (cond) {
    pass += 1
    console.log(`  PASS  ${label}`)
  } else {
    fail += 1
    console.log(`  FAIL  ${label}`)
  }
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

const entry = path.join(__dirname, 'splash.entry.jsx')
const outfile = path.join(__dirname, '.tmp-splash.mjs')
await build({
  entryPoints: [entry],
  outfile,
  bundle: true,
  format: 'esm',
  platform: 'browser',
  jsx: 'automatic',
  external: ['react', 'react-dom', 'react-dom/client', 'react/jsx-runtime'],
  loader: { '.css': 'empty' },
  logLevel: 'silent',
})

async function makeDom({ reducedMotion = false } = {}) {
  const dom = new JSDOM('<!doctype html><html><body><div id="root"></div></body></html>', {
    url: 'https://example.test/',
    pretendToBeVisual: true,
  })
  const { window } = dom
  global.window = window
  global.document = window.document
  Object.defineProperty(global, 'navigator', { value: window.navigator, configurable: true })
  global.HTMLElement = window.HTMLElement
  global.Element = window.Element
  global.Node = window.Node
  global.requestAnimationFrame = window.requestAnimationFrame
  global.cancelAnimationFrame = window.cancelAnimationFrame
  global.MutationObserver = window.MutationObserver
  global.matchMedia = (q) => ({
    matches: reducedMotion && /prefers-reduced-motion/.test(q),
    media: q,
    addEventListener() {},
    removeEventListener() {},
  })
  window.matchMedia = global.matchMedia
  return window
}

async function mount(window, mod) {
  const { mountSplash } = mod
  mountSplash(window.document.getElementById('root'))
  await sleep(30)
}

console.log('\nA. 会话内只播一次')
{
  await makeDom()
  const mod = await import(pathToFileURL(outfile).href + '?v=1')
  await mount(window, mod)
  const stage = document.querySelector('.spstage')
  ok(!!stage, '首次访问渲染出开屏层')
  ok(!!document.querySelector('.sp__ink svg, svg.sp__ink'), '开屏里有签名 SVG')
  ok(window.sessionStorage.getItem('wdy-splash-seen') === '1', '已写入会话标记')
  ok(document.documentElement.classList.contains('is-splash-locked'), '播放期间锁滚动')

  await sleep(3200) // 2.4s 停留 + 0.56s 淡出
  ok(!document.querySelector('.spstage'), '超时后开屏已卸载')
  ok(!document.documentElement.classList.contains('is-splash-locked'), '滚动锁已解除')

  // 同会话再挂载一次
  mod.mountSplash(document.getElementById('root'))
  await sleep(50)
  ok(!document.querySelector('.spstage'), '同一会话再次挂载不再播放')
}

console.log('\nB. 减少动效偏好时跳过')
{
  await makeDom({ reducedMotion: true })
  const mod = await import(pathToFileURL(outfile).href + '?v=2')
  await mount(window, mod)
  ok(!document.querySelector('.spstage'), '开了减少动效就完全不显示')
}

console.log('\nC. 点击立即跳过')
{
  await makeDom()
  const mod = await import(pathToFileURL(outfile).href + '?v=3')
  await mount(window, mod)
  ok(!!document.querySelector('.spstage'), '开屏已出现')
  document.querySelector('.spstage').dispatchEvent(
    new window.MouseEvent('click', { bubbles: true }),
  )
  await sleep(40)
  ok(document.querySelector('.spstage').classList.contains('spstage--out'), '点击后进入淡出态')
  await sleep(700)
  ok(!document.querySelector('.spstage'), '淡出结束后卸载')
}

console.log(`\n合计 ${pass} PASS / ${fail} FAIL\n`)
process.exit(fail ? 1 : 0)
