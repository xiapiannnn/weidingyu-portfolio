import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App.jsx'
import './index.css'

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
)

// 页面已交给 React，把这个临时铺底摘掉，恢复正常的暖白底
document.getElementById('preboot-bg')?.remove()

// 注册离线缓存。只在生产构建里做 —— 开发时缓存住旧代码会让人误以为改动没生效。
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', async () => {
    try {
      // 首屏（Hero 视频）加载完才注册，避免和视频抢带宽
      const reg = await navigator.serviceWorker.register('/sw.js')
      const kick = () => reg.active?.postMessage({ type: 'CACHE_ALL_MEDIA' })
      kick()
      // 首次安装时 active 可能还是 null，等 ready 再补一次后台补存
      navigator.serviceWorker.ready.then((r) => r.active?.postMessage({ type: 'CACHE_ALL_MEDIA' }))
    } catch (err) {
      // 装不上也不影响正常浏览，静默失败即可
      console.warn('离线缓存注册失败（不影响浏览）', err)
    }
  })
}
