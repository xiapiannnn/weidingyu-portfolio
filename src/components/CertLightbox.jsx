import { useCallback, useEffect, useRef, useState } from 'react'
import { useImageGestures } from '../lib/useImageGestures.js'

// 证书灯箱：滚轮缩放、拖拽平移、双击复位；关闭方式 = 左上角返回 / 点空白处 / Esc
const MIN_ZOOM = 1
const MAX_ZOOM = 4

export default function CertLightbox({ award, onClose }) {
  const [view, setView] = useState({ zoom: 1, x: 0, y: 0 })
  const viewRef = useRef(view)
  const figureRef = useRef(null)
  const dragRef = useRef(null)

  const commit = (next) => {
    viewRef.current = next
    setView(next)
  }

  const reset = () => commit({ zoom: 1, x: 0, y: 0 })

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') onClose()
      if (e.key === '0') reset()
    }
    document.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = ''
    }
  }, [onClose])

  // 切换证书时复位缩放
  useEffect(() => {
    reset()
  }, [award?.cert])

  // 滚轮缩放：以光标位置为锚点
  useEffect(() => {
    const root = figureRef.current
    if (!root) return
    const onWheel = (e) => {
      e.preventDefault()
      const rect = root.getBoundingClientRect()
      const px = e.clientX - (rect.left + rect.width / 2)
      const py = e.clientY - (rect.top + rect.height / 2)
      const v = viewRef.current
      const factor = e.deltaY < 0 ? 1.16 : 1 / 1.16
      const zoom = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, v.zoom * factor))
      const ratio = zoom / v.zoom
      commit({ zoom, x: px - (px - v.x) * ratio, y: py - (py - v.y) * ratio })
    }
    root.addEventListener('wheel', onWheel, { passive: false })
    return () => root.removeEventListener('wheel', onWheel)
  }, [])

  const onPointerDown = (e) => {
    if (viewRef.current.zoom <= 1) return
    dragRef.current = { x: e.clientX, y: e.clientY, ox: viewRef.current.x, oy: viewRef.current.y }
    e.currentTarget.setPointerCapture?.(e.pointerId)
  }

  const onPointerMove = (e) => {
    const d = dragRef.current
    if (!d) return
    commit({
      zoom: viewRef.current.zoom,
      x: d.ox + (e.clientX - d.x),
      y: d.oy + (e.clientY - d.y),
    })
  }

  const onPointerUp = () => {
    dragRef.current = null
  }

  // 触摸手势：双指捏合缩放（证书是单张，不需要滑动翻页）
  useImageGestures(figureRef, viewRef, commit)

  // 双击 = 放大 / 复位来回切。
  // 这里直接写 commit 而不是引用 reset —— reset 每次 render 都是新函数，
  // 放进依赖数组会让这个回调反复重建（功能没错，但没必要的抖动）。
  const toggleZoom = useCallback(() => {
    if (viewRef.current.zoom > 1.01) commit({ zoom: 1, x: 0, y: 0 })
    else commit({ zoom: 2.2, x: 0, y: 0 })
  }, [])

  if (!award) return null

  const zoomed = view.zoom > 1.01

  return (
    <div className="lightbox" onClick={onClose} role="dialog" aria-modal="true">
      <button className="lightbox__back" onClick={onClose} aria-label="返回">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M19 12H5M11 18l-6-6 6-6" />
        </svg>
        <span>返回</span>
      </button>

      <figure
        className={`lightbox__figure ${zoomed ? 'is-zoomed' : ''}`}
        ref={figureRef}
        onClick={(e) => e.stopPropagation()}
      >
        <img
          src={award.cert}
          alt={`${award.name} · ${award.level}`}
          draggable={false}
          style={{ transform: `translate3d(${view.x}px, ${view.y}px, 0) scale(${view.zoom})` }}
          onDoubleClick={toggleZoom}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
        />
        <figcaption>
          <strong>{award.name}</strong>
          <span>{award.level} · {award.year}</span>
        </figcaption>
      </figure>

      <div className="lightbox__tools" onClick={(e) => e.stopPropagation()}>
        <span className="lightbox__zoom">{Math.round(view.zoom * 100)}%</span>
        <button type="button" className="lightbox__reset" onClick={reset} disabled={!zoomed}>
          复位
        </button>
        <span className="lightbox__hint">
          <span className="lightbox__hint-pc">滚轮缩放 · 拖动平移 · 双击缩放</span>
          <span className="lightbox__hint-touch">双指捏合缩放 · 双击放大</span>
        </span>
      </div>
    </div>
  )
}
