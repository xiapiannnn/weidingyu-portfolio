/**
 * 鼠标跟随特效果层（提取自 React Bits 的 MagicBento，改为适配本站卡片）
 * 效果：全局聚光跟随 / 边框辉光跟随 / 悬浮粒子 / 3D 倾斜 / 轻微磁吸 / 点击涟漪
 * 辉光色默认暖棕，与整站配色一致。
 */
import { useEffect, useMemo, useRef } from 'react'
import { gsap } from 'gsap'
import './FxLayer.css'

const DEFAULT_GLOW = '160, 126, 92' // 暖棕
const DEFAULT_PARTICLE_COUNT = 8
const DEFAULT_SPOTLIGHT_RADIUS = 320
const MOBILE_BREAKPOINT = 768

const createParticle = (x, y, color) => {
  const el = document.createElement('div')
  el.className = 'fx-particle'
  el.style.cssText = `
    position: absolute;
    width: 4px; height: 4px;
    border-radius: 50%;
    background: rgba(${color}, 1);
    box-shadow: 0 0 6px rgba(${color}, 0.6);
    pointer-events: none;
    z-index: 5;
    left: ${x}px;
    top: ${y}px;
  `
  return el
}

/** 单张卡片：粒子 + 倾斜 + 磁吸 + 点击涟漪 */
export function FXCard({
  children,
  className = '',
  tag: Tag = 'div',
  style,
  glowColor = DEFAULT_GLOW,
  particleCount = DEFAULT_PARTICLE_COUNT,
  enableTilt = true,
  enableMagnetism = true,
  clickEffect = true,
  ...rest
}) {
  const cardRef = useRef(null)
  const particlesRef = useRef([])
  const timeoutsRef = useRef([])
  const hoveredRef = useRef(false)
  const poolRef = useRef([])
  const initedRef = useRef(false)
  const magnetRef = useRef(null)

  const initPool = () => {
    if (initedRef.current || !cardRef.current) return
    const { width, height } = cardRef.current.getBoundingClientRect()
    poolRef.current = Array.from({ length: particleCount }, () =>
      createParticle(Math.random() * width, Math.random() * height, glowColor),
    )
    initedRef.current = true
  }

  const clearParticles = () => {
    timeoutsRef.current.forEach(clearTimeout)
    timeoutsRef.current = []
    particlesRef.current.forEach((p) => {
      gsap.to(p, {
        scale: 0,
        opacity: 0,
        duration: 0.3,
        ease: 'back.in(1.7)',
        onComplete: () => p.parentNode?.removeChild(p),
      })
    })
    particlesRef.current = []
  }

  const spawnParticles = () => {
    if (!cardRef.current || !hoveredRef.current) return
    if (!initedRef.current) initPool()

    poolRef.current.forEach((particle, index) => {
      const id = setTimeout(() => {
        if (!hoveredRef.current || !cardRef.current) return
        const clone = particle.cloneNode(true)
        cardRef.current.appendChild(clone)
        particlesRef.current.push(clone)

        gsap.fromTo(clone, { scale: 0, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.3, ease: 'back.out(1.7)' })
        gsap.to(clone, {
          x: (Math.random() - 0.5) * 90,
          y: (Math.random() - 0.5) * 90,
          rotation: Math.random() * 360,
          duration: 2 + Math.random() * 2,
          ease: 'none',
          repeat: -1,
          yoyo: true,
        })
        gsap.to(clone, { opacity: 0.35, duration: 1.5, ease: 'power2.inOut', repeat: -1, yoyo: true })
      }, index * 100)
      timeoutsRef.current.push(id)
    })
  }

  useEffect(() => {
    const el = cardRef.current
    if (!el) return
    const isMobile = window.innerWidth <= MOBILE_BREAKPOINT
    if (isMobile) return

    const onEnter = () => {
      hoveredRef.current = true
      spawnParticles()
    }
    const onLeave = () => {
      hoveredRef.current = false
      clearParticles()
      magnetRef.current?.kill()
      gsap.to(el, { rotateX: 0, rotateY: 0, x: 0, y: 0, duration: 0.4, ease: 'power2.out' })
    }
    const onMove = (e) => {
      const rect = el.getBoundingClientRect()
      const x = e.clientX - rect.left
      const y = e.clientY - rect.top
      const cx = rect.width / 2
      const cy = rect.height / 2

      if (enableTilt) {
        gsap.to(el, {
          rotateX: ((y - cy) / cy) * -6,
          rotateY: ((x - cx) / cx) * 6,
          duration: 0.2,
          ease: 'power2.out',
          transformPerspective: 1200,
        })
      }
      if (enableMagnetism) {
        magnetRef.current = gsap.to(el, {
          x: (x - cx) * 0.035,
          y: (y - cy) * 0.035,
          duration: 0.4,
          ease: 'power2.out',
        })
      }
    }
    const onClick = (e) => {
      if (!clickEffect) return
      const rect = el.getBoundingClientRect()
      const x = e.clientX - rect.left
      const y = e.clientY - rect.top
      const maxD = Math.max(
        Math.hypot(x, y),
        Math.hypot(x - rect.width, y),
        Math.hypot(x, y - rect.height),
        Math.hypot(x - rect.width, y - rect.height),
      )
      const ripple = document.createElement('div')
      ripple.className = 'fx-ripple'
      ripple.style.cssText = `
        width: ${maxD * 2}px; height: ${maxD * 2}px;
        left: ${x - maxD}px; top: ${y - maxD}px;
      `
      el.appendChild(ripple)
      gsap.fromTo(
        ripple,
        { scale: 0, opacity: 0.9 },
        {
          scale: 1,
          opacity: 0,
          duration: 0.8,
          ease: 'power2.out',
          onComplete: () => ripple.remove(),
        },
      )
    }

    el.addEventListener('mouseenter', onEnter)
    el.addEventListener('mouseleave', onLeave)
    el.addEventListener('mousemove', onMove)
    el.addEventListener('click', onClick)
    return () => {
      hoveredRef.current = false
      el.removeEventListener('mouseenter', onEnter)
      el.removeEventListener('mouseleave', onLeave)
      el.removeEventListener('mousemove', onMove)
      el.removeEventListener('click', onClick)
      clearParticles()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enableTilt, enableMagnetism, clickEffect])

  return (
    <Tag
      ref={cardRef}
      className={`fx-card ${className}`}
      style={{ '--fx-glow': glowColor, ...style }}
      {...rest}
    >
      {children}
    </Tag>
  )
}

/** 全局光标聚光：鼠标进入板块时点亮，并驱动每张卡的边框辉光强度 */
export function FXSpotlight({
  gridRef,
  glowColor = DEFAULT_GLOW,
  radius = DEFAULT_SPOTLIGHT_RADIUS,
  sectionSelector = '.fx-section',
  selector = '.fx-card',
}) {
  const spotRef = useRef(null)

  useEffect(() => {
    if (!gridRef?.current) return
    if (window.innerWidth <= MOBILE_BREAKPOINT) return

    const spot = document.createElement('div')
    spot.className = 'fx-spotlight'
    spot.style.cssText = `
      position: fixed;
      width: 760px; height: 760px;
      border-radius: 50%;
      pointer-events: none;
      background: radial-gradient(circle,
        rgba(${glowColor}, 0.14) 0%,
        rgba(${glowColor}, 0.08) 15%,
        rgba(${glowColor}, 0.04) 25%,
        rgba(${glowColor}, 0.02) 40%,
        rgba(${glowColor}, 0.01) 65%,
        transparent 70%);
      z-index: 200;
      opacity: 0;
      transform: translate(-50%, -50%);
      mix-blend-mode: multiply;
    `
    document.body.appendChild(spot)
    spotRef.current = spot

    const onMove = (e) => {
      const grid = gridRef.current
      if (!grid || !spotRef.current) return
      const host = grid.closest(sectionSelector) || grid
      const rect = host.getBoundingClientRect()
      const inside =
        e.clientX >= rect.left && e.clientX <= rect.right && e.clientY >= rect.top && e.clientY <= rect.bottom
      const cards = grid.querySelectorAll(selector)

      if (!inside) {
        gsap.to(spotRef.current, { opacity: 0, duration: 0.3, ease: 'power2.out' })
        cards.forEach((c) => c.style.setProperty('--glow-intensity', '0'))
        return
      }

      const proximity = radius * 0.5
      const fade = radius * 0.75
      let minDistance = Infinity

      cards.forEach((card) => {
        const r = card.getBoundingClientRect()
        const cx = r.left + r.width / 2
        const cy = r.top + r.height / 2
        const d = Math.hypot(e.clientX - cx, e.clientY - cy) - Math.max(r.width, r.height) / 2
        const effective = Math.max(0, d)
        minDistance = Math.min(minDistance, effective)

        let glow = 0
        if (effective <= proximity) glow = 1
        else if (effective <= fade) glow = (fade - effective) / (fade - proximity)

        card.style.setProperty('--glow-x', `${((e.clientX - r.left) / r.width) * 100}%`)
        card.style.setProperty('--glow-y', `${((e.clientY - r.top) / r.height) * 100}%`)
        card.style.setProperty('--glow-intensity', glow.toString())
        card.style.setProperty('--glow-radius', `${radius}px`)
      })

      gsap.to(spotRef.current, { left: e.clientX, top: e.clientY, duration: 0.12, ease: 'power2.out' })

      const target =
        minDistance <= proximity
          ? 0.75
          : minDistance <= fade
            ? ((fade - minDistance) / (fade - proximity)) * 0.75
            : 0
      gsap.to(spotRef.current, { opacity: target, duration: target > 0 ? 0.2 : 0.5, ease: 'power2.out' })
    }

    const onLeave = () => {
      gsap.to(spotRef.current, { opacity: 0, duration: 0.3, ease: 'power2.out' })
      gridRef.current?.querySelectorAll(selector).forEach((c) => c.style.setProperty('--glow-intensity', '0'))
    }

    document.addEventListener('mousemove', onMove)
    document.addEventListener('mouseleave', onLeave)
    return () => {
      document.removeEventListener('mousemove', onMove)
      document.removeEventListener('mouseleave', onLeave)
      spotRef.current?.parentNode?.removeChild(spotRef.current)
    }
  }, [gridRef, glowColor, radius, sectionSelector, selector])

  return null
}
