import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '../index.css'
import './admin.css'
import AdminApp from './AdminApp.jsx'

// 后台是独立入口：不注册 Service Worker（它缓存的是主站骨架，会干扰后台的登录态调试）
createRoot(document.getElementById('admin-root')).render(
  <StrictMode>
    <AdminApp />
  </StrictMode>,
)
