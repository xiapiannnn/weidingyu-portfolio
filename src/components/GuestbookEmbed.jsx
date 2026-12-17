import { useEffect, useRef, useState } from 'react'

// 留言走云端，而云端只放行平台域名的来源。站搬到自有域名后，直接提交会被拦，
// 所以把留言区换成 iframe：提交发生在框内，来源仍是平台域名，功能完全保留。
const EMBED_ORIGIN = 'https://weidingyu-portfolio.app.workbuddy.host'
const EMBED_URL = `${EMBED_ORIGIN}/guestbook.html`

export default function GuestbookEmbed() {
  const [height, setHeight] = useState(640)
  // 框里的页面跑起来后会主动报高度；迟迟没收到，就说明它没跑起来，
  // 这时候与其留一块空白，不如给人一条能走通的路。
  const [stalled, setStalled] = useState(false)
  const timerRef = useRef(null)

  // 兜底计时器：load 事件会把它重置并放宽时限——
  // 框里的页面加载完成但 JS 还在慢吞吞初始化时，不该这么快判它死刑
  const armTimer = (ms) => {
    clearTimeout(timerRef.current)
    timerRef.current = setTimeout(() => setStalled(true), ms)
  }

  useEffect(() => {
    armTimer(8000)

    const onMessage = (e) => {
      // 只认平台域名发来的高度消息，别的来源一律不理
      if (e.origin !== EMBED_ORIGIN) return
      const d = e.data
      if (d && d.type === 'wdy-guestbook-height' && typeof d.height === 'number') {
        setHeight(Math.min(Math.max(d.height, 360), 1600))
        setStalled(false)
        clearTimeout(timerRef.current)
      }
    }
    window.addEventListener('message', onMessage)
    return () => {
      clearTimeout(timerRef.current)
      window.removeEventListener('message', onMessage)
    }
  }, [])

  if (stalled) {
    return (
      <div className="guestbook-embed reveal">
        <div className="guestbook-offline">
          <p className="guestbook-offline__eyebrow">留 言 板</p>
          <p className="guestbook-offline__title">它这会儿没能自己长出来</p>
          <p className="guestbook-offline__desc">
            多半是网络慢，或者后台在打盹。在新窗口里打开也一样能写，
            写完回来刷新就能看见。
          </p>
          <a
            className="guestbook-offline__link"
            href={EMBED_URL}
            target="_blank"
            rel="noreferrer"
          >
            在新窗口里给我留言 →
          </a>
        </div>
      </div>
    )
  }

  return (
    <div className="guestbook-embed reveal">
      <iframe
        className="guestbook-embed__frame"
        src={EMBED_URL}
        title="给韦丁玉留言"
        style={{ height: `${height}px` }}
        scrolling="no"
        loading="lazy"
        onLoad={() => armTimer(15000)}
      />
    </div>
  )
}
