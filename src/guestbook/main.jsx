import React, { useEffect, useRef, useState } from 'react'
import ReactDOM from 'react-dom/client'
import MessageForm from '../components/MessageForm.jsx'
import '../index.css'
import './guestbook.css'

// 这是专供 iframe 嵌入的「留言页」：整页只有打分 + 留言表单。
// 为什么需要它：留言和评分都要写云端，而云端只放行平台域名的来源。
// 把这一小块放进 iframe，提交时来源仍是平台域名，搬了新域名也照样能收到留言。
const RATED_KEY = 'wdy-portfolio-rated'

function Guestbook() {
  const [rated, setRated] = useState(() => {
    try {
      return Number(window.localStorage.getItem(RATED_KEY) || 0) || 0
    } catch {
      return 0
    }
  })
  const boxRef = useRef(null)

  // 把自己的高度告诉父页面，让外层 iframe 跟着长高，不出现内滚动条
  useEffect(() => {
    const el = boxRef.current
    if (!el) return
    const post = () => {
      const h = Math.ceil(el.getBoundingClientRect().height)
      window.parent?.postMessage({ type: 'wdy-guestbook-height', height: h }, '*')
    }
    post()
    const ro = new ResizeObserver(post)
    ro.observe(el)
    window.addEventListener('load', post)
    return () => {
      ro.disconnect()
      window.removeEventListener('load', post)
    }
  }, [])

  const handleRate = (n) => {
    setRated(n)
    try {
      window.localStorage.setItem(RATED_KEY, String(n))
    } catch {
      /* 存不下不影响这次提交 */
    }
  }

  return (
    <div className="gb" ref={boxRef}>
      <MessageForm rating={rated} onRate={handleRate} />
    </div>
  )
}

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <Guestbook />
  </React.StrictMode>,
)
