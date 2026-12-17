import { useEffect, useRef } from 'react'

// 横向滑动切页的触发距离；同时要求横向分量明显大于纵向，斜着划不会误触
const SWIPE_DISTANCE = 48
const SWIPE_AXIS_RATIO = 1.2

/**
 * 灯箱图片的触摸手势（手机端主要交互）：
 *  - 双指捏合缩放：以两指中点为锚点，和滚轮缩放用同一套锚点公式
 *  - 单指左右滑动：仅在未放大时生效，切上一张/下一张（只有传了 onSwipe 才启用）
 *  - 放大后的单指拖动平移仍走 img 上已有的 pointer 事件，这里刻意不重复处理，
 *    避免两套逻辑同时改 view 造成抖动
 *
 * @param figureRef 灯箱 figure 的 ref
 * @param viewRef   当前 { zoom, x, y } 的 ref
 * @param commit    写入新的 view（setState）
 * @param options   { minZoom, maxZoom, onSwipe(delta) }
 */
export function useImageGestures(figureRef, viewRef, commit, options = {}) {
  const { minZoom = 1, maxZoom = 4, onSwipe } = options

  // commit / onSwipe 在调用方每次 render 都是新函数，用 ref 兜住，
  // 否则 effect 会跟着每次 render 反复解绑重绑
  const commitRef = useRef(commit)
  commitRef.current = commit
  const swipeRef = useRef(onSwipe)
  swipeRef.current = onSwipe

  useEffect(() => {
    const root = figureRef.current
    if (!root) return

    let gesture = null

    const spacing = (touches) =>
      Math.hypot(touches[0].clientX - touches[1].clientX, touches[0].clientY - touches[1].clientY)

    // 以给定屏幕坐标为锚点缩放：锚点在画面上的位置保持不动
    const zoomAt = (nextZoom, from, clientX, clientY) => {
      const rect = root.getBoundingClientRect()
      const px = clientX - (rect.left + rect.width / 2)
      const py = clientY - (rect.top + rect.height / 2)
      const ratio = nextZoom / from.zoom
      return { zoom: nextZoom, x: px - (px - from.x) * ratio, y: py - (py - from.y) * ratio }
    }

    const onTouchStart = (e) => {
      const touches = e.touches
      if (touches.length >= 2) {
        gesture = { mode: 'pinch', d: spacing(touches), from: { ...viewRef.current } }
      } else if (touches.length === 1) {
        gesture = { mode: 'swipe', x: touches[0].clientX, y: touches[0].clientY, settled: false }
      }
    }

    const onTouchMove = (e) => {
      if (!gesture) return
      const touches = e.touches

      if (gesture.mode === 'pinch' && touches.length >= 2) {
        e.preventDefault()
        if (!gesture.d) return
        const zoom = Math.min(maxZoom, Math.max(minZoom, gesture.from.zoom * (spacing(touches) / gesture.d)))
        const cx = (touches[0].clientX + touches[1].clientX) / 2
        const cy = (touches[0].clientY + touches[1].clientY) / 2
        commitRef.current(zoomAt(zoom, gesture.from, cx, cy))
        return
      }

      if (gesture.mode === 'swipe' && !gesture.settled && swipeRef.current && viewRef.current.zoom <= 1.01) {
        const dx = touches[0].clientX - gesture.x
        const dy = touches[0].clientY - gesture.y
        if (Math.abs(dx) > SWIPE_DISTANCE && Math.abs(dx) > Math.abs(dy) * SWIPE_AXIS_RATIO) {
          gesture.settled = true
          swipeRef.current(dx < 0 ? 1 : -1) // 左滑看下一张，右滑看上一张
        } else if (Math.abs(dy) > SWIPE_DISTANCE) {
          gesture.settled = true // 判定为纵向手势，本次触摸不再尝试切页
        }
      }
    }

    const onTouchEnd = () => {
      gesture = null
    }

    root.addEventListener('touchstart', onTouchStart, { passive: true })
    // 捏合要 preventDefault 才能压住浏览器自身的页面缩放，所以不能是 passive
    root.addEventListener('touchmove', onTouchMove, { passive: false })
    root.addEventListener('touchend', onTouchEnd)
    root.addEventListener('touchcancel', onTouchEnd)
    return () => {
      root.removeEventListener('touchstart', onTouchStart)
      root.removeEventListener('touchmove', onTouchMove)
      root.removeEventListener('touchend', onTouchEnd)
      root.removeEventListener('touchcancel', onTouchEnd)
    }
  }, [figureRef, viewRef, minZoom, maxZoom])
}
