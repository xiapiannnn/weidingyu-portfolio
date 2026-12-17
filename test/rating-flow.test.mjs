/**
 * 验证「评分接入留言一起采集」的合并逻辑：
 *  A. 打分后接着写留言 → 只落 1 条，且这条同时带 rating 和 content
 *  B. 只打分就离开页面 → 兜底落 1 条纯评分
 *  C. 同一台设备改分 → 不重复写库
 * 浏览器工具不可用，这里用 jsdom + 真实 React 挂载来跑。
 */
import { createRequire } from 'module'
import path from 'path'
import { fileURLToPath } from 'url'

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

// ---------- 1. 把入口打成可在 Node 里跑的 bundle（顺带把云端 SDK 换成替身） ----------
const mockPlugin = {
  name: 'mock-cloud',
  setup(b) {
    b.onResolve({ filter: /lib[\\/]cloud\.js$/ }, () => ({
      path: path.join(__dirname, 'mock-cloud.js'),
    }))
  },
}

const outfile = path.join(__dirname, '.tmp-rating-bundle.mjs')
await build({
  entryPoints: [path.join(__dirname, 'rating-flow.entry.jsx')],
  outfile,
  bundle: true,
  format: 'esm',
  platform: 'node',
  jsx: 'automatic',
  loader: { '.css': 'empty' },
  logLevel: 'error',
  plugins: [mockPlugin],
  define: { 'process.env.NODE_ENV': '"development"' },
})

// ---------- 2. 搭 jsdom 环境 ----------
const dom = new JSDOM('<!doctype html><html><body><div id="root"></div></body></html>', {
  url: 'https://example.test/',
  pretendToBeVisual: true,
})
const { window } = dom
global.window = window
global.document = window.document
// Node 22 的 global.navigator 是只读 getter，只能这样塞进去
Object.defineProperty(global, 'navigator', { value: window.navigator, configurable: true })
global.HTMLElement = window.HTMLElement
global.HTMLImageElement = window.HTMLImageElement
global.Element = window.Element
global.Node = window.Node
global.Event = window.Event
global.KeyboardEvent = window.KeyboardEvent
global.MouseEvent = window.MouseEvent
global.Image = window.Image
global.getComputedStyle = window.getComputedStyle.bind(window)
global.requestAnimationFrame = (cb) => setTimeout(() => cb(Date.now()), 0)
global.cancelAnimationFrame = (id) => clearTimeout(id)
global.IS_REACT_ACT_ENVIRONMENT = true

class ResizeObserverStub {
  observe() {}
  unobserve() {}
  disconnect() {}
}
window.ResizeObserver = ResizeObserverStub
global.ResizeObserver = ResizeObserverStub
window.matchMedia =
  window.matchMedia ||
  ((q) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} }))

const mod = await import(`file:///${outfile.replace(/\\/g, '/')}`)
const { React, createRoot, act, Contact, inserts } = mod

const flush = async (times = 6) => {
  for (let i = 0; i < times; i += 1) {
    await act(async () => {
      await new Promise((r) => setTimeout(r, 0))
    })
  }
}

const mount = async () => {
  const host = window.document.getElementById('root')
  let root
  await act(async () => {
    root = createRoot(host)
    root.render(React.createElement(Contact))
  })
  await flush()
  return {
    root,
    unmount: async () => {
      await act(async () => root.unmount())
    },
  }
}

const stars = () => {
  // 页面上评分组件有两处（PC 挂吉祥物下 / 窄屏收进留言卡），取第一处即可
  const group = window.document.querySelectorAll('.peek-rating')[0]
  return Array.from(group.querySelectorAll('.peek-rating__star'))
}

const rate = async (n) => {
  const s = stars()
  await act(async () => {
    s[n - 1].focus()
    s[n - 1].dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }))
  })
  await flush(2)
}

const typeInto = async (el, text) => {
  const proto = el.tagName === 'TEXTAREA' ? window.HTMLTextAreaElement.prototype : window.HTMLInputElement.prototype
  const setter = Object.getOwnPropertyDescriptor(proto, 'value').set
  await act(async () => {
    setter.call(el, text)
    el.dispatchEvent(new window.Event('input', { bubbles: true }))
  })
}

const submitForm = async () => {
  const form = window.document.querySelector('form.guestbook')
  await act(async () => {
    form.dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true }))
  })
  await flush(8)
}

const leave = async () => {
  await act(async () => {
    window.dispatchEvent(new window.Event('pagehide'))
  })
  await flush(8)
}

// ---------- 3. 用例 ----------
console.log('\n== A. 打分后接着写留言 ==')
window.localStorage.clear()
inserts.length = 0
const a = await mount()
ok(stars().length === 5, '评分组件渲染出 5 颗星')
await rate(5)
ok(inserts.length === 0, '刚打完分先不写库（等留言来合并）')

const area = window.document.querySelector('textarea.guestbook__input--area')
ok(!!area, '留言框存在')
await typeInto(area, '很好看，加油！')
await submitForm()
ok(inserts.length === 1, `打分+留言只产生 1 条记录（实际 ${inserts.length} 条）`)
ok(inserts[0]?.payload?.rating === 5, '这条留言带上了 5 星')
ok(inserts[0]?.payload?.content === '很好看，加油！', '留言内容正确')
await leave()
ok(inserts.length === 1, '离开页面时不再补发纯评分（没有重复计数）')
await (await Promise.resolve()) // noop
await a.unmount()

console.log('\n== B. 只打分就离开 ==')
window.localStorage.clear()
inserts.length = 0
const b = await mount()

await rate(4)
ok(inserts.length === 0, '打分当下仍未写库')
await leave()
ok(inserts.length === 1, '离开页面时兜底提交了 1 条纯评分')
ok(inserts[0]?.payload?.rating === 4, '评分值 = 4')
ok(inserts[0]?.payload?.name === '匿名访客', '无留言时记为匿名访客')
ok(!inserts[0]?.payload?.content, '这条没有 content（纯评分）')

console.log('\n== C. 同一台设备再改分 ==')
await rate(2)
await leave()
ok(inserts.length === 1, '改分不重复写库（仍是 1 条）')
await b.unmount()

console.log(`\n结果：${pass} 项通过，${fail} 项失败`)
process.exit(fail === 0 ? 0 : 1)
