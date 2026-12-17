import { createElement, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { SplitText as GSAPSplitText } from 'gsap/SplitText'

/* ------------------------------------------------------------------
   SplitText — 移植自 React Bits 的同名组件
   零依赖化：原版依赖 @gsap/react 的 useGSAP + motion，
   这里改用 useLayoutEffect + 手动 cleanup，避免为它单独装一个包。

   相比原版额外做了两件对这个站点必要的事：
   1) 挂载瞬间（浏览器绘制前）就把整块文字藏起来，等字体就绪再播放，
      否则中文衬线字体落地那一刻文字会「重排闪一下」；
   2) 新增 startDelay —— Hero 有上下两行标题，需要行与行之间错开，
      而不是两行同时炸开。
   ------------------------------------------------------------------ */

gsap.registerPlugin(ScrollTrigger, GSAPSplitText)

// 字体等待带超时兜底：万一字体服务卡住，标题也不能永远不出现
const waitForFonts = (timeout = 1200) =>
  new Promise((resolve) => {
    if (typeof document === 'undefined' || !document.fonts) return resolve()
    if (document.fonts.status === 'loaded') return resolve()
    let settled = false
    const finish = () => {
      if (settled) return
      settled = true
      resolve()
    }
    document.fonts.ready.then(finish, finish)
    window.setTimeout(finish, timeout)
  })

export default function SplitText({
  text,
  tag = 'p',
  className = '',
  delay = 100,
  duration = 0.6,
  ease = 'power3.out',
  splitType = 'chars',
  from = { opacity: 0, y: 40 },
  to = { opacity: 1, y: 0 },
  threshold = 0.1,
  rootMargin = '-100px',
  textAlign = null,
  startDelay = 0,
  transformPerspective = 700,
  onLetterAnimationComplete,
}) {
  const ref = useRef(null)
  const completedRef = useRef(false)
  const [ready, setReady] = useState(false)

  // ① 绘制前先藏起来（不过 set 任何 opacity 之外的东西，revert 时好还原）
  useLayoutEffect(() => {
    if (ref.current) gsap.set(ref.current, { opacity: 0 })
  }, [])

  useEffect(() => {
    let alive = true
    waitForFonts().then(() => {
      if (alive) setReady(true)
    })
    return () => {
      alive = false
    }
  }, [])

  useLayoutEffect(() => {
    const el = ref.current
    if (!el || !text || !ready) return undefined

    completedRef.current = false
    gsap.set(el, { opacity: 1 })

    // 热更新 / 依赖变化造成的重复拆分，先还原成原始文本再拆
    try {
      el._rbsplitInstance?.revert()
    } catch (_) {
      /* 复原失败就让它自然重建 */
    }
    el._rbsplitInstance = null

    const instance = new GSAPSplitText(el, {
      type: splitType,
      charsClass: 'split-char',
      wordsClass: 'split-word',
      linesClass: 'split-line',
    })

    const targets =
      splitType === 'lines'
        ? instance.lines
        : splitType === 'words'
          ? instance.words
          : instance.chars

    if (!targets || !targets.length) {
      gsap.set(el, { opacity: 1 })
      return undefined
    }

    // threshold / rootMargin 换算成 ScrollTrigger 的 start
    const startPct = (1 - Number(threshold)) * 100
    const m = /^(-?\d+(?:\.\d+)?)px$/.exec(String(rootMargin || ''))
    const mv = m ? parseFloat(m[1]) : 0
    const offset = mv === 0 ? '' : mv < 0 ? `-=${Math.abs(mv)}px` : `+=${mv}px`
    const start = `top ${startPct}%${offset}`

    const tween = gsap.fromTo(
      targets,
      { ...from },
      {
        ...to,
        duration,
        ease,
        stagger: Number(delay) / 1000,
        delay: startDelay,
        transformPerspective,
        force3D: true,
        scrollTrigger: { trigger: el, start, once: true },
        onComplete: () => {
          completedRef.current = true
          // 动画收尾清掉行内样式：残留的 transform 会让缩放窗口时的重排发虚
          gsap.set(targets, { clearProps: 'transform,opacity,filter' })
          onLetterAnimationComplete?.()
        },
      },
    )

    el._rbsplitInstance = instance

    return () => {
      tween.scrollTrigger?.kill()
      tween.kill()
      try {
        instance.revert()
      } catch (_) {
        /* noop */
      }
      if (el === ref.current) el._rbsplitInstance = null
    }
  }, [text, ready, delay, duration, ease, splitType, threshold, rootMargin, startDelay, transformPerspective])

  const style = textAlign ? { textAlign, wordWrap: 'break-word' } : undefined
  return createElement(tag, { ref, style, className: `split-parent ${className}`.trim() }, text)
}
