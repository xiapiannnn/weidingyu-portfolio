import { useEffect, useRef, useState } from 'react'
import { gsap } from 'gsap'
import { nav, profile } from '../data/content.js'
import PillButton from './PillButton.jsx'

export default function Navbar({ active }) {
  const [scrolled, setScrolled] = useState(false)
  // 1100px 以下 .nav__links 是隐藏的，手机上靠这个抽屉菜单做章节导航
  const [menuOpen, setMenuOpen] = useState(false)
  const logoImgRef = useRef(null)
  const logoTweenRef = useRef(null)

  // PillNav 同款 logo 悬停旋转：每次进入都快速转一整圈
  const handleLogoEnter = () => {
    const img = logoImgRef.current
    if (!img) return
    logoTweenRef.current?.kill()
    gsap.set(img, { rotate: 0 })
    logoTweenRef.current = gsap.to(img, {
      rotate: 360,
      duration: 0.45,
      ease: 'power3.out',
      overwrite: 'auto',
    })
  }

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 40)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  // 抽屉打开时锁住页面滚动（灯箱也会锁，两者互斥不会叠加），并支持 Esc 关闭
  useEffect(() => {
    if (!menuOpen) return
    const onKey = (e) => {
      if (e.key === 'Escape') setMenuOpen(false)
    }
    document.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = ''
    }
  }, [menuOpen])

  const go = (id) => (e) => {
    e.preventDefault()
    setMenuOpen(false)
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' })
  }

  return (
    <header className={`nav ${scrolled ? 'nav--scrolled' : ''}`}>
      <div className="nav__inner container">
        <a className="nav__logo" href="#home" onClick={go('home')} onMouseEnter={handleLogoEnter}>
          <img className="nav__logo-mark" src="/media/logo.png" alt="logo" ref={logoImgRef} />
          <span className="nav__logo-text">
            ARCHITECTURAL DESIGN <em>· 建筑设计</em>
          </span>
        </a>
        <nav className="nav__links">
          {nav.map((n) => (
            <PillButton
              key={n.id}
              href={`#${n.id}`}
              onClick={go(n.id)}
              className={`nav__link pill--nav ${active === n.id ? 'is-active' : ''}`}
              baseColor="#6e5138"
              pillColor="transparent"
              pillTextColor={active === n.id ? '#3e362e' : '#4a443d'}
              hoveredPillTextColor="#f7f4ef"
            >
              {n.label}
            </PillButton>
          ))}
        </nav>
        <PillButton
          href="#contact"
          onClick={go('contact')}
          className="btn btn--dark nav__cta"
          baseColor="#f7f4ef"
          pillColor="#3e362e"
          pillTextColor="#f6f2ec"
          hoveredPillTextColor="#3e362e"
        >
          联系我
        </PillButton>

        {/* 汉堡按钮：只在 1100px 以下出现（CSS 控制显隐） */}
        <button
          type="button"
          className={`nav__burger${menuOpen ? ' is-open' : ''}`}
          onClick={() => setMenuOpen((v) => !v)}
          aria-label={menuOpen ? '关闭菜单' : '打开菜单'}
          aria-expanded={menuOpen}
          aria-controls="nav-menu"
        >
          <span />
          <span />
          <span />
        </button>
      </div>

      {/* 手机端章节导航抽屉 */}
      <div
        id="nav-menu"
        className={`nav__menu${menuOpen ? ' is-open' : ''}`}
        onClick={() => setMenuOpen(false)}
        aria-hidden={!menuOpen}
      >
        <nav className="nav__menu-inner" onClick={(e) => e.stopPropagation()}>
          {nav.map((n, i) => (
            <a
              key={n.id}
              href={`#${n.id}`}
              onClick={go(n.id)}
              className={`nav__menu-link${active === n.id ? ' is-active' : ''}`}
              style={{ transitionDelay: `${menuOpen ? 0.06 + i * 0.045 : 0}s` }}
            >
              <span className="nav__menu-index">{String(i + 1).padStart(2, '0')}</span>
              {n.label}
            </a>
          ))}
          <a href="#contact" onClick={go('contact')} className="nav__menu-cta">
            联系我
          </a>
        </nav>
      </div>
    </header>
  )
}
