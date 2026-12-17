import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import './FlipbookSection.css'

const EMBED_URL = '/flipbook/index.html?embed=1'
const FULL_URL = '/flipbook/index.html'

/* 完整作品集翻页阅览。
   翻页书本身是同源的独立 HTML（public/flipbook/index.html），用 iframe 隔离：
   它内部有 .nav / .bar / .wrap 这类通用类名，直接合进主站样式会跟导航栏打架。
   高度由内页用 postMessage 报过来（和留言板同一套机制），iframe 精确贴合内容、
   不产生内部滚动条，滚轮才能顺着传回主站继续往下滚。 */
export default function FlipbookSection() {
  const frameRef = useRef(null)
  const timerRef = useRef(null)
  const gotHeight = useRef(false)
  const [height, setHeight] = useState(620)
  const [stalled, setStalled] = useState(false)
  // 「全屏翻阅」在当前页铺一层全屏阅读器，不用 target=_blank：
  // 预览面板 / 内嵌浏览器常把新窗口拦掉，点了就会像没反应。
  const [fullscreen, setFullscreen] = useState(false)

  // 手机竖屏下横开的两页书只有巴掌大，改成封面卡 + 全屏翻阅入口，
  // 也不让手机白白把 iframe 拉起来。
  const [narrow, setNarrow] = useState(
    () => typeof window !== 'undefined' && window.matchMedia('(max-width: 760px)').matches,
  )

  useEffect(() => {
    const mq = window.matchMedia('(max-width: 760px)')
    const onChange = () => setNarrow(mq.matches)
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [])

  useEffect(() => {
    if (narrow) return
    gotHeight.current = false
    const onMessage = (e) => {
      // 只认同源、且来自自己这个 iframe 的高度消息
      if (e.origin !== window.location.origin) return
      if (frameRef.current && e.source !== frameRef.current.contentWindow) return
      const d = e.data
      if (!d || d.type !== 'wdy-flipbook-height' || typeof d.height !== 'number') return
      gotHeight.current = true
      setHeight(Math.min(Math.max(d.height, 260), 1400))
      setStalled(false)
      clearTimeout(timerRef.current)
    }
    window.addEventListener('message', onMessage)
    return () => {
      clearTimeout(timerRef.current)
      window.removeEventListener('message', onMessage)
    }
  }, [narrow])

  // 全屏层：Esc 退出，期间锁住主站滚动，别让背景跟着滚
  useEffect(() => {
    if (!fullscreen) return
    const onKey = (e) => {
      if (e.key === 'Escape') setFullscreen(false)
    }
    document.addEventListener('keydown', onKey)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = prev
    }
  }, [fullscreen])

  // iframe 是 lazy 的，可能等滚到这里才加载，所以只在 load 之后才启动兜底计时
  const armStall = () => {
    if (gotHeight.current) return
    clearTimeout(timerRef.current)
    timerRef.current = setTimeout(() => setStalled(true), 12000)
  }

  // 保留 href 作为无 JS 兜底；Ctrl/Cmd/Shift 点击照旧让浏览器自己开新标签
  const openFull = (e) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return
    e.preventDefault()
    setFullscreen(true)
  }

  return (
    <section className="flipbook section" id="book">
      <div className="container">
        <div className="section-head reveal">
          <p className="section-head__eyebrow">PORTFOLIO BOOK / 03</p>
          <h2 className="section-head__title">翻页阅览 · 完整作品集</h2>
          <p className="section-head__note">
            <span>30 页完整作品集 · 点书页左右两侧 / 拖拽 / 方向键翻页</span>
            <a className="flipbook__full" href={FULL_URL} onClick={openFull} rel="noreferrer">
              全屏翻阅 ↗
            </a>
          </p>
        </div>

        {narrow ? (
          <a className="flipbook__mobile" href={FULL_URL} onClick={openFull} rel="noreferrer">
            <img src="/flipbook/pages/p01.jpg" alt="作品集封面" loading="lazy" />
            <span className="flipbook__mobile-body">
              <strong>全屏翻阅作品集</strong>
              <span>30 页 · 横屏阅读体验更佳 ↗</span>
            </span>
          </a>
        ) : (
          <div className="flipbook__stage">
            {stalled ? (
              <div className="flipbook__offline">
                <p className="flipbook__offline__eyebrow">PORTFOLIO BOOK</p>
                <p className="flipbook__offline__title">书页这会儿没能翻出来</p>
                <p className="flipbook__offline__desc">
                  多半是网络慢。刷新一下，或者直接打开独立版看看。
                </p>
                <a className="flipbook__offline__link" href={FULL_URL} rel="noreferrer">
                  打开独立版 →
                </a>
              </div>
            ) : (
              <iframe
                ref={frameRef}
                className="flipbook__frame"
                src={EMBED_URL}
                title="韦丁玉建筑作品集 · 翻页阅览"
                style={{ height: `${height}px` }}
                scrolling="no"
                loading="lazy"
                onLoad={armStall}
                onError={() => setStalled(true)}
              />
            )}
          </div>
        )}
      </div>

      {fullscreen && createPortal(
        <div className="flipbook__overlay" role="dialog" aria-modal="true" aria-label="全屏翻阅作品集">
          <div className="flipbook__overlay-bar">
            <span className="flipbook__overlay-title">韦丁玉 · 建筑作品集 · 全屏翻阅</span>
            <div className="flipbook__overlay-actions">
              <a className="flipbook__overlay-link" href={FULL_URL} target="_blank" rel="noreferrer">
                新窗口打开 ↗
              </a>
              <button
                type="button"
                className="flipbook__overlay-close"
                onClick={() => setFullscreen(false)}
                aria-label="退出全屏"
              >
                退出全屏 ✕
              </button>
            </div>
          </div>
          <iframe
            className="flipbook__overlay-frame"
            src={FULL_URL}
            title="韦丁玉建筑作品集 · 全屏翻阅"
          />
        </div>,
        document.body,
      )}
    </section>
  )
}
