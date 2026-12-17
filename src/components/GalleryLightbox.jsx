import { useCallback, useEffect, useRef, useState } from 'react'
import { useImageGestures } from '../lib/useImageGestures.js'

// 项目图纸画廊灯箱：与证书灯箱同一套交互（滚轮缩放 / 拖拽平移 / 双击复位 / 返回箭头 / 点空白 / Esc），
// 在此基础上增加 前后翻页（箭头按钮 + ←/→ 方向键）与 页码计数，图片按传入顺序查看。
const MIN_ZOOM = 1
const MAX_ZOOM = 4

export default function GalleryLightbox({ images, title, subtitle, index, onIndexChange, onClose }) {
  const [view, setView] = useState({ zoom: 1, x: 0, y: 0 })
  const viewRef = useRef(view)
  const figureRef = useRef(null)
  const dragRef = useRef(null)

  const total = images?.length || 0
  const current = index != null && index >= 0 && index < total ? images[index] : null

  const commit = (next) => {
    viewRef.current = next
    setView(next)
  }

  const reset = useCallback(() => commit({ zoom: 1, x: 0, y: 0 }), [])

  const go = useCallback(
    (delta) => {
      if (!total) return
      const next = (index + delta + total) % total
      onIndexChange?.(next)
    },
    [index, total, onIndexChange],
  )

  // 键盘：Esc 关闭 / 0 复位 / ←→ 翻页
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') onClose()
      if (e.key === '0') reset()
      if (e.key === 'ArrowLeft') go(-1)
      if (e.key === 'ArrowRight') go(1)
    }
    document.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = ''
    }
  }, [onClose, reset, go])

  // 切换图片时复位缩放，并预加载相邻两张
  useEffect(() => {
    reset()
    if (!total) return
    ;[index + 1, index - 1].forEach((i) => {
      const n = (i + total) % total
      const img = new Image()
      img.src = images[n]
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index])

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

  // 触摸手势：双指捏合缩放 + 未放大时左右滑动翻页
  useImageGestures(figureRef, viewRef, commit, { onSwipe: go })

  // 双击 = 放大 / 复位来回切（手机上看图更顺手，PC 上同样成立）
  const toggleZoom = useCallback(() => {
    if (viewRef.current.zoom > 1.01) reset()
    else commit({ zoom: 2.2, x: 0, y: 0 })
  }, [reset])

  if (!current) return null

  const zoomed = view.zoom > 1.01
  // 视频项（施工动画等）：用 <video> 渲染，自动静音循环 + 原生控制条
  const isVideo = /\.(mp4|webm|mov)$/i.test(current)
  const mediaStyle = isVideo
    ? undefined
    : { transform: `translate3d(${view.x}px, ${view.y}px, 0) scale(${view.zoom})` }

  return (
    <div className="lightbox" onClick={onClose} role="dialog" aria-modal="true">
      <button className="lightbox__back" onClick={onClose} aria-label="返回">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M19 12H5M11 18l-6-6 6-6" />
        </svg>
        <span>返回</span>
      </button>

      <button
        className="lightbox__nav lightbox__nav--prev"
        onClick={(e) => {
          e.stopPropagation()
          go(-1)
        }}
        aria-label="上一张"
      >
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M15 18l-6-6 6-6" />
        </svg>
      </button>

      <button
        className="lightbox__nav lightbox__nav--next"
        onClick={(e) => {
          e.stopPropagation()
          go(1)
        }}
        aria-label="下一张"
      >
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M9 6l6 6-6 6" />
        </svg>
      </button>

      <figure
        className={`lightbox__figure ${zoomed ? 'is-zoomed' : ''} ${isVideo ? 'lightbox__figure--video' : ''}`}
        ref={figureRef}
        onClick={(e) => e.stopPropagation()}
      >
        {isVideo ? (
          <video
            key={current}
            src={current}
            controls
            autoPlay
            loop
            muted
            playsInline
            preload="metadata"
          />
        ) : (
          <img
            key={current}
            src={current}
            alt={`${title} · ${index + 1}/${total}`}
            draggable={false}
            style={mediaStyle}
            onDoubleClick={toggleZoom}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={onPointerUp}
          />
        )}
        <figcaption>
          <strong>{title}</strong>
          <span>
            {subtitle} · {index + 1} / {total}
          </span>
        </figcaption>
      </figure>

      <div className="lightbox__tools" onClick={(e) => e.stopPropagation()}>
        <span className="lightbox__zoom">{index + 1} / {total}</span>
        <button type="button" className="lightbox__reset" onClick={reset} disabled={!zoomed}>
          复位
        </button>
        {/* 触屏没有滚轮和方向键，提示文案要换成手指的说法（CSS 按 pointer 类型切换） */}
        <span className="lightbox__hint">
          <span className="lightbox__hint-pc">←→ 翻页 · 滚轮缩放 · 拖动平移 · 双击缩放</span>
          <span className="lightbox__hint-touch">左右滑动翻页 · 双指捏合缩放 · 双击放大</span>
        </span>
      </div>
    </div>
  )
}
