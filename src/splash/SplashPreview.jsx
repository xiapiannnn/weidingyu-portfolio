import { useEffect, useId, useState } from 'react'
import { SIGN_GROUPS, SIGN_VIEWBOX } from './signatureInk.js'

/* ------------------------------------------------------------------
   开屏动画预览：方案并排同时播 + 自动循环，方便一次看全再挑。
   这里的每个小组件之后会整体搬进主站当真正的开屏。
   ------------------------------------------------------------------ */

const NAME_CHARS = ['韦', '丁', '玉']
const EN_CHARS = 'WEI DINGYU'.split('')

function SplashSign() {
  // mask 的 id 要唯一（预览页重挂载/未来主站同屏时不能串）
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '')
  // 保险丝：万一某浏览器不支持在 <mask> 里播 CSS 动画，3.6s 后直接显示完整签名
  const [done, setDone] = useState(false)
  useEffect(() => {
    const t = setTimeout(() => setDone(true), 3600)
    return () => clearTimeout(t)
  }, [])

  return (
    <div className={done ? 'sp sp--done' : 'sp'}>
      <svg className="sp__ink" viewBox={SIGN_VIEWBOX} aria-hidden="true">
        <defs>
          {SIGN_GROUPS.map((g, i) => (
            <mask key={i} id={`${uid}-m${i}`} maskUnits="userSpaceOnUse" x="-1000" y="-1000" width="4000" height="4000">
              <rect x="-1000" y="-1000" width="4000" height="4000" fill="black" />
              {g.c.map((m, j) => (
                <path
                  key={j}
                  d={m.d}
                  pathLength={1}
                  fill="none"
                  stroke="#fff"
                  strokeWidth={m.w}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="sp__wipe"
                  style={{ '--t0': `${m.t0}s`, '--dur': `${m.dur}s` }}
                />
              ))}
            </mask>
          ))}
        </defs>
        {SIGN_GROUPS.map((g, i) => (
          <path key={i} d={g.r} fill="#f6f2ec" mask={`url(#${uid}-m${i})`} />
        ))}
      </svg>
      <p className="sp__name">
        {NAME_CHARS.map((c, i) => (
          <span className="sp__char" key={i} style={{ animationDelay: `${1.39 + i * 0.09}s` }}>
            {c}
          </span>
        ))}
      </p>
      <p className="sp__en">
        {EN_CHARS.map((c, i) => (
          <span className="sp__char" key={i} style={{ animationDelay: `${1.56 + i * 0.03}s` }}>
            {c === ' ' ? ' ' : c}
          </span>
        ))}
      </p>
      <span className="sp__rule" />
      <p className="sp__role">建筑设计师</p>
    </div>
  )
}

// B. 建筑线稿：她的手绘从下往上"长"出来，长完色块图淡入——草图长成方案
function SplashSketch() {
  return (
    <div className="sp">
      <div className="sp__draw">
        <div className="sp__draw-lines" />
        <div className="sp__draw-blocks" />
      </div>
      <p className="sp__name sp__name--late">韦丁玉</p>
      <p className="sp__role sp__role--late">从草图到方案 · 建筑设计师</p>
    </div>
  )
}

// C. 极简字标：大字静静浮现，一道暖沙细线拉开
function SplashWordmark() {
  return (
    <div className="sp">
      <p className="sp__big">WEI</p>
      <p className="sp__big sp__big--2">DINGYU</p>
      <span className="sp__line" />
      <p className="sp__sub">建筑是容纳生活的容器</p>
    </div>
  )
}

// D. 轴网生长：先打网格再定稿，像制图时的起手式
function SplashGrid() {
  return (
    <div className="sp">
      <div className="sp__grid" aria-hidden="true">
        <i className="sp__v" />
        <i className="sp__v" />
        <i className="sp__v" />
        <i className="sp__v" />
        <i className="sp__v" />
        <i className="sp__h" />
        <i className="sp__h" />
        <i className="sp__h" />
        <i className="sp__h" />
        {/* 中心方块必须待在网格里，放外面会相对整页定位、飘到页面中间去 */}
        <div className="sp__mark" />
      </div>
      <p className="sp__name sp__name--late2">韦丁玉</p>
      <p className="sp__role sp__role--late2">WEI DINGYU · 建筑设计师</p>
    </div>
  )
}

// 她最后定了：只要签名这一个方案。
// 线稿 / 极简字标 / 轴网三个组件都还留在文件里，哪天想换回来放回数组即可
const PLANS = [{ key: 'sign', title: '签名书写', note: '按笔顺一笔一笔写出来', Comp: SplashSign }]

export default function SplashPreview() {
  // 每个方案一个独立的重播计数：换 key 就等于重新挂载，动画从头再来
  const [nonce, setNonce] = useState({ sign: 0, sketch: 0, word: 0, grid: 0 })
  const replay = (k) => setNonce((n) => ({ ...n, [k]: n[k] + 1 }))
  const replayAll = () => setNonce((n) => Object.fromEntries(Object.entries(n).map(([k, v]) => [k, v + 1])))

  // 预览页自动循环：一轮约 2.2 秒，停 1.8 秒再从头来，随时候着看
  useEffect(() => {
    const t = setInterval(replayAll, 4000)
    return () => clearInterval(t)
  }, [])

  return (
    <div className="spv">
      <header className="spv__head">
        <div>
          <p className="spv__eyebrow">SPLASH PREVIEW</p>
          <h1 className="spv__title">开屏动画 · 签名方案</h1>
          <p className="spv__desc">整体约 3 秒，自动循环播放。觉得节奏不对随时喊我调。</p>
        </div>
        <button className="spv__btn" type="button" onClick={replayAll}>
          全部重播
        </button>
      </header>

      <div className="spv__grid">
        {PLANS.map(({ key, title, note, Comp }) => (
          <div className="spv__card" key={key}>
            <div className="spv__screen">
              <Comp key={`${key}-${nonce[key]}`} />
            </div>
            <div className="spv__meta">
              <b>{title}</b>
              <span>{note}</span>
            </div>
            <button className="spv__btn spv__btn--sm" type="button" onClick={() => replay(key)}>
              重播
            </button>
          </div>
        ))}
      </div>
    </div>
  )
}
