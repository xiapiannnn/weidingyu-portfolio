// jsdom 验证入口：把 Contact 挂起来，跑「打分 + 留言」的真实交互
export { default as React } from 'react'
export { createRoot } from 'react-dom/client'
export { act } from 'react-dom/test-utils'
export { default as Contact } from '../src/components/Contact.jsx'
export { inserts } from './mock-cloud.js'
