// jsdom 验证入口：挂载后台页
export { default as React } from 'react'
export { createRoot } from 'react-dom/client'
export { act } from 'react-dom/test-utils'
export { default as AdminApp } from '../src/admin/AdminApp.jsx'
export { cloud, calls, state } from './mock-cloud-admin.js'
