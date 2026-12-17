import { useCallback, useEffect, useId, useMemo, useState } from 'react'
import { SIGN_GROUPS, SIGN_VIEWBOX } from '../splash/signatureInk.js'
import './Splash.css'

/* ------------------------------------------------------------------
   主站开屏：会话第一次进来播一次签名动画，约 2.2 秒后淡出。
   · sessionStorage 记住「本次会话播过了」，刷新/内页来回不再打扰
   · 系统开了「减少动效」直接跳过
   · 播放期间锁滚动；点一下 / 敲任意键可立即跳过
   ------------------------------------------------------------------ */

const SEEN_KEY = 'wdy-splash-seen'
const HOLD_MS = 2400 // 动画本身约 2.2s
const FADE_MS = 560

const NAME_CHARS = ['韦', '丁', '玉']
const EN_CHARS = 'WEI DINGYU'.split('')

function useShouldPlay() {
  // 首帧前就要算出来，否则回访会闪一下
  const [phase] = useState(() => {
    if (typeof window === 'undefined') return 'off'
    try {
      if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return 'off'
      if (window.sessionStorage.getItem(SEEN_KEY) === '1') return 'off'
    } catch {
      return 'off'
    }
    return 'in'
  })
  return phase
}

export default function Splash() {
  const initial = useShouldPlay()
  const [phase, setPhase] = useState(initial)
  const [done, setDone] = useState(false) // 保险丝：动画没跑也把签名亮出来
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '')
  const groups = useMemo(() => SIGN_GROUPS, [])

  const finish = useCallback(() => setPhase((p) => (p === 'in' ? 'out' : p)), [])

  useEffect(() => {
    if (phase !== 'in') return
    try {
      window.sessionStorage.setItem(SEEN_KEY, '1')
    } catch {
      /* 隐私模式写不进就算了 */
    }
    const t = setTimeout(finish, HOLD_MS)
    return () => clearTimeout(t)
  }, [phase, finish])

  useEffect(() => {
    if (phase !== 'out') return
    const t = setTimeout(() => setPhase('off'), FADE_MS)
    return () => clearTimeout(t)
  }, [phase])

  // 保险丝 + 播放期间锁滚动 + 任意键跳过
  useEffect(() => {
    if (phase === 'off') return
    const root = document.documentElement
    root.classList.add('is-splash-locked')
    const fuse = setTimeout(() => setDone(true), 2600)
    const onKey = (e) => {
      // 别把 Tab / F5 之类的系统键也算成跳过
      if (e.metaKey || e.ctrlKey || e.altKey) return
      finish()
    }
    window.addEventListener('keydown', onKey)
    return () => {
      root.classList.remove('is-splash-locked')
      clearTimeout(fuse)
      window.removeEventListener('keydown', onKey)
    }
  }, [phase, finish])

  if (phase === 'off') return null

  return (
    <div
      className={phase === 'out' ? 'spstage spstage--out' : 'spstage'}
      onClick={finish}
      role="presentation"
      aria-hidden="true"
    >
      <div className={done ? 'sp sp--done' : 'sp'}>
        <svg className="sp__ink" viewBox={SIGN_VIEWBOX} aria-hidden="true">
          <defs>
            {groups.map((g, i) => (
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
          {groups.map((g, i) => (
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
              {c === ' ' ? ' ' : c}
            </span>
          ))}
        </p>
        <span className="sp__rule" />
        <p className="sp__role">建筑设计师</p>
      </div>
      <span className="spstage__skip">跳过</span>
    </div>
  )
}
