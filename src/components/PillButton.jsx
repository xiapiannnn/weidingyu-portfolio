/**
 * PillButton —— 提取自 React Bits 的 PillNav 悬停机制，改为适配本站的通用按钮。
 * 效果：一个圆形从按钮底部升起铺满（GSAP 时间轴驱动），同时文字向上滑出、另一层文字滑入。
 * 本站无 react-router，因此统一渲染 <a> 或 <button>。
 */
import { useEffect, useRef } from 'react'
import { gsap } from 'gsap'
import './PillButton.css'

export default function PillButton({
  children,
  icon,
  href,
  onClick,
  as,
  type = 'button',
  className = '',
  baseColor = '#6e5138', // 上升圆形的颜色
  pillColor = 'transparent', // 按钮默认底色
  pillTextColor = '#4a443d', // 默认文字色
  hoveredPillTextColor = '#f7f4ef', // 悬浮后被升起圆形托住的文字色
  ease = 'power3.easeOut',
  ...rest
}) {
  const rootRef = useRef(null)
  const circleRef = useRef(null)
  const tlRef = useRef(null)
  const tweenRef = useRef(null)

  // 依据按钮尺寸计算圆形直径与旋转原点，重建悬停时间轴
  useEffect(() => {
    const layout = () => {
      const pill = rootRef.current
      const circle = circleRef.current
      if (!pill || !circle) return

      const rect = pill.getBoundingClientRect()
      const { width: w, height: h } = rect
      const R = (w * w) / 4 / h + h / 2
      const D = Math.ceil(2 * R) + 2
      const delta = Math.ceil(R - Math.sqrt(Math.max(0, R * R - (w * w) / 4))) + 1
      const originY = D - delta

      circle.style.width = `${D}px`
      circle.style.height = `${D}px`
      circle.style.bottom = `-${delta}px`
      gsap.set(circle, { xPercent: -50, scale: 0, transformOrigin: `50% ${originY}px` })

      const label = pill.querySelector('.pill__label')
      const hover = pill.querySelector('.pill__label-hover')
      if (label) gsap.set(label, { y: 0 })
      if (hover) gsap.set(hover, { y: Math.ceil(h + 100), opacity: 0 })

      tlRef.current?.kill()
      const tl = gsap.timeline({ paused: true })
      tl.to(circle, { scale: 1.2, xPercent: -50, duration: 2, ease, overwrite: 'auto' }, 0)
      if (label) tl.to(label, { y: -(h + 8), duration: 2, ease, overwrite: 'auto' }, 0)
      if (hover) tl.to(hover, { y: 0, opacity: 1, duration: 2, ease, overwrite: 'auto' }, 0)
      tlRef.current = tl
    }

    layout()
    const onResize = () => layout()
    window.addEventListener('resize', onResize)
    if (document.fonts?.ready) document.fonts.ready.then(layout).catch(() => {})
    return () => window.removeEventListener('resize', onResize)
  }, [ease, children])

  const handleEnter = () => {
    const tl = tlRef.current
    if (!tl) return
    tweenRef.current?.kill()
    tweenRef.current = tl.tweenTo(tl.duration(), { duration: 0.3, ease, overwrite: 'auto' })
  }

  const handleLeave = () => {
    const tl = tlRef.current
    if (!tl) return
    tweenRef.current?.kill()
    tweenRef.current = tl.tweenTo(0, { duration: 0.2, ease, overwrite: 'auto' })
  }

  const Tag = as || (href ? 'a' : 'button')
  const tagProps = Tag === 'a' ? { href } : { type }

  const content = (
    <>
      {children}
      {icon}
    </>
  )

  return (
    <Tag
      ref={rootRef}
      className={`pill ${className}`}
      style={{
        '--circle': baseColor,
        '--pill-bg': pillColor,
        '--pill-text': pillTextColor,
        '--hover-text': hoveredPillTextColor,
      }}
      onMouseEnter={handleEnter}
      onMouseLeave={handleLeave}
      onClick={onClick}
      {...tagProps}
      {...rest}
    >
      <span className="pill__circle" aria-hidden="true" ref={circleRef} />
      <span className="pill__stack">
        <span className="pill__label">{content}</span>
        <span className="pill__label-hover" aria-hidden="true">
          {content}
        </span>
      </span>
    </Tag>
  )
}
