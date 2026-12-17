/**
 * 验证留言后台：登录门禁、统计计算、星级分布、CSV 导出。
 * 同样用 jsdom + 真实 React 挂载，云端换成替身。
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

const mockPlugin = {
  name: 'mock-cloud',
  setup(b) {
    b.onResolve({ filter: /lib[\\/]cloud\.js$/ }, () => ({
      path: path.join(__dirname, 'mock-cloud-admin.js'),
    }))
  },
}

const outfile = path.join(__dirname, '.tmp-admin-bundle.mjs')
await build({
  entryPoints: [path.join(__dirname, 'admin.entry.jsx')],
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

const dom = new JSDOM('<!doctype html><html><body><div id="admin-root"></div></body></html>', {
  url: 'https://example.test/admin.html',
  pretendToBeVisual: true,
})
const { window } = dom
global.window = window
global.document = window.document
Object.defineProperty(global, 'navigator', { value: window.navigator, configurable: true })
global.HTMLElement = window.HTMLElement
global.HTMLInputElement = window.HTMLInputElement
global.HTMLAnchorElement = window.HTMLAnchorElement
global.Element = window.Element
global.Node = window.Node
global.Event = window.Event
global.KeyboardEvent = window.KeyboardEvent
global.Blob = window.Blob
global.Image = window.Image
global.getComputedStyle = window.getComputedStyle.bind(window)
global.requestAnimationFrame = (cb) => setTimeout(() => cb(Date.now()), 0)
global.cancelAnimationFrame = (id) => clearTimeout(id)
global.IS_REACT_ACT_ENVIRONMENT = true

// 导出 CSV 会用到这两个，jsdom 没实现。
// 注意：页面里写的是全局 URL，而 Node 22 自己就有 URL 类，必须挂在它上面才拦得住
const downloads = []
URL.createObjectURL = (blob) => {
  downloads.push({ blob })
  return 'blob:mock'
}
URL.revokeObjectURL = () => {}
const origClick = window.HTMLAnchorElement.prototype.click
window.HTMLAnchorElement.prototype.click = function patched() {
  const last = downloads[downloads.length - 1]
  if (last) last.name = this.download
  return origClick ? origClick.call(this) : undefined
}

const mod = await import(`file:///${outfile.replace(/\\/g, '/')}`)
const { React, createRoot, act, AdminApp, calls, state } = mod

const flush = async (times = 6) => {
  for (let i = 0; i < times; i += 1) {
    await act(async () => {
      await new Promise((r) => setTimeout(r, 0))
    })
  }
}

const mount = async () => {
  const host = window.document.getElementById('root') || window.document.getElementById('admin-root')
  let root
  await act(async () => {
    root = createRoot(host)
    root.render(React.createElement(AdminApp))
  })
  await flush()
  return root
}

const q = (sel) => window.document.querySelector(sel)
const text = (sel) => q(sel)?.textContent || ''
const click = async (el) => {
  await act(async () => {
    el.dispatchEvent(new window.Event('click', { bubbles: true, cancelable: true }))
  })
  await flush()
}
const submit = async (form) => {
  await act(async () => {
    form.dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true }))
  })
  await flush(8)
}
const typeInto = async (el, value) => {
  const proto = el.tagName === 'TEXTAREA' ? window.HTMLTextAreaElement.prototype : window.HTMLInputElement.prototype
  const setter = Object.getOwnPropertyDescriptor(proto, 'value').set
  await act(async () => {
    setter.call(el, value)
    el.dispatchEvent(new window.Event('input', { bubbles: true }))
  })
}

// ---------- 用例 ----------
console.log('\n== 1. 未登录时不给看数据 ==')
state.session = null
state.rows = []
calls.length = 0
await mount()
ok(!!q('.admin__card--gate'), '未登录显示登录卡片')
ok(!q('.admin__list'), '未登录不渲染留言列表')
ok(!calls.some((c) => c[0] === 'select'), '未登录不会去查数据库')

console.log('\n== 2. 密码登录成功后拉数据 ==')
state.rows = [
  { id: 1, name: '苏咂', content: '丁sir 实力', rating: null, created_at: '2026-10-10T14:19:48+08:00' },
  { id: 2, name: '阿强', content: '加油', rating: 5, created_at: '2026-10-10T12:30:08+08:00' },
  { id: 3, name: '匿名访客', content: null, rating: 4, created_at: '2026-10-10T14:26:00+08:00' },
  { id: 4, name: '小美', content: '好看', rating: 5, created_at: '2026-10-10T15:00:00+08:00' },
]
const pwInput = q('input[type="password"]')
await typeInto(pwInput, 'test-pass-123')
await submit(q('.admin__form'))
ok(calls.some((c) => c[0] === 'signInWithPassword'), '调用了密码登录')
ok(calls.some((c) => c[0] === 'select'), '登录成功后查了数据库')
ok(!!q('.admin__list'), '登录后渲染出留言列表')
ok(q('.admin__list').children.length === 4, `列表 4 条（实际 ${q('.admin__list')?.children.length}）`)

console.log('\n== 3. 统计与分布 ==')
const stats = Array.from(window.document.querySelectorAll('.admin__stat')).map((el) => ({
  value: el.querySelector('b')?.textContent,
  label: el.querySelector('span')?.textContent,
}))
ok(stats[0]?.value === '4', `总条数 4（实际 ${stats[0]?.value}）`)
ok(stats[1]?.value === '3', `写了留言 3（实际 ${stats[1]?.value}）`)
ok(stats[2]?.value === '3', `打了分 3（实际 ${stats[2]?.value}）`)
ok(stats[3]?.value === '4.7', `平均分 4.7（实际 ${stats[3]?.value}）`)
const distNums = Array.from(window.document.querySelectorAll('.admin__dist-num')).map((el) => el.textContent)
ok(distNums.join(',') === '2,1,0,0,0', `5→1 星分布 2/1/0/0/0（实际 ${distNums.join(',')}）`)
ok(text('.admin__content.is-empty').includes('只打了分'), '纯评分那条标成「只打了分」')

console.log('\n== 4. 导出 CSV ==')
const btns = Array.from(window.document.querySelectorAll('.admin__btn'))
const exportBtn = btns.find((b) => b.textContent.includes('导出'))
await click(exportBtn)
const dl = downloads[downloads.length - 1]
ok(!!dl, '触发了一次下载')
ok(/^留言与评分-\d{4}-\d{2}-\d{2}\.csv$/.test(dl?.name || ''), `文件名合规（实际 ${dl?.name}）`)
const csv = await dl?.blob?.text?.()
ok(typeof csv === 'string' && csv.includes('时间') && csv.includes('丁sir 实力'), 'CSV 含表头与留言内容')
// blob.text() 解码时会把 BOM 吃掉，所以直接看字节头 EF BB BF
const head = new Uint8Array(await dl.blob.arrayBuffer()).slice(0, 3)
ok(head[0] === 0xef && head[1] === 0xbb && head[2] === 0xbf, 'CSV 带 BOM（Excel 打开不乱码）')

console.log('\n== 5. 退出登录 ==')
const outBtn = Array.from(window.document.querySelectorAll('.admin__btn')).find((b) => b.textContent.trim() === '退出')
await click(outBtn)
ok(calls.some((c) => c[0] === 'signOut'), '调用了退出')
ok(!!q('.admin__card--gate'), '退出后回到登录卡片')

console.log('\n== 6. 首次用验证码登录 ==')
const codeBtn = Array.from(window.document.querySelectorAll('.admin__btn')).find((b) =>
  b.textContent.includes('验证码'),
)
await click(codeBtn)
ok(calls.some((c) => c[0] === 'signInWithOtp'), '发了验证码')
const codeInput = Array.from(window.document.querySelectorAll('input')).find(
  (i) => i.getAttribute('placeholder') === '6 位数字' || i.type !== 'password',
)
ok(!!codeInput, '出现验证码输入框')
await typeInto(codeInput, '123456')
const pwInputs = Array.from(window.document.querySelectorAll('input[type="password"]'))
await typeInto(pwInputs[pwInputs.length - 1], 'new-pass-888')
// 登录表单始终在，验证码表单排在它后面，这里要的是最后一个
const forms = window.document.querySelectorAll('.admin__form')
await submit(forms[forms.length - 1])
ok(calls.some((c) => c[0] === 'verify'), '调用了验证码校验')
ok(!!q('.admin__list'), '验证码登录后进入后台')

console.log('\n== 7. 密码错误时给的是人话 ==')
state.session = null
state.failSignIn = true
// 换一个干净容器，避免在同一个节点上重复 createRoot
const fresh = window.document.createElement('div')
fresh.id = 'admin-root-2'
window.document.body.appendChild(fresh)
const mount2 = async () => {
  let root
  await act(async () => {
    root = createRoot(fresh)
    root.render(React.createElement(AdminApp))
  })
  await flush()
  return root
}
await mount2()
const pw2 = fresh.querySelector('input[type="password"]')
await typeInto(pw2, 'wrong-pass')
await submit(fresh.querySelector('.admin__form'))
const errText = fresh.querySelector('.admin__error')?.textContent || ''
ok(errText.includes('邮箱或密码不对'), `错误提示人话（实际「${errText}」）`)

console.log('\n== 8. 忘记密码：邮箱验证码直接重设（不需要旧密码） ==')
state.session = null
state.failSignIn = false
state.rows = []
calls.length = 0
const fresh3 = window.document.createElement('div')
fresh3.id = 'admin-root-3'
window.document.body.appendChild(fresh3)
await act(async () => {
  createRoot(fresh3).render(React.createElement(AdminApp))
})
await flush()
const forgetLink = Array.from(fresh3.querySelectorAll('.admin__link')).find((b) =>
  b.textContent.includes('忘记密码'),
)
ok(!!forgetLink, '登录卡上有「忘记密码」入口')
await click(forgetLink)
ok(fresh3.textContent.includes('重设密码'), '切到重设密码模式')
await submit(fresh3.querySelector('.admin__form'))
ok(calls.some((c) => c[0] === 'resetPasswordForEmail'), '发了 PASSWORD_RESET 用途的验证码')
const nonceInput = Array.from(fresh3.querySelectorAll('input')).find(
  (i) => i.getAttribute('placeholder') === '6 位数字',
)
await typeInto(nonceInput, '654321')
await typeInto(fresh3.querySelector('input[type="password"]'), 'brand-new-pass')
await submit(fresh3.querySelector('.admin__form'))
const resetCall = calls.find((c) => c[0] === 'updateUser')
ok(!!resetCall, '调用了 updateUser')
ok(resetCall?.[1]?.nonce === '654321' && resetCall?.[1]?.password === 'brand-new-pass', '验证码与新密码都传对了')
ok(!!fresh3.querySelector('.admin__list'), '重设后自动登录进入后台')

console.log(`\n结果：${pass} 项通过，${fail} 项失败`)
process.exit(fail === 0 ? 0 : 1)
