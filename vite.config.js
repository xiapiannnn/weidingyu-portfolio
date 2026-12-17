import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  server: {
    // 平台沙箱会注入 PORT 环境变量（发布用）；本地开发没注入时退回 5199
    port: Number(process.env.PORT) || 5199,
    host: true,
    // 平台走反向代理域名访问，Vite 默认会拦陌生 Host，这里放行
    allowedHosts: true,
  },
  build: {
    rollupOptions: {
      // 主站 + 留言后台（admin.html）+ 开屏动画预览（splash-preview.html）
      // 后两个都是独立页面，不进主包
      input: {
        main: 'index.html',
        admin: 'admin.html',
        splash: 'splash-preview.html',
        // 留言嵌入页：只有打分 + 留言表单，专供自有域名站用 iframe 嵌进去
        guestbook: 'guestbook.html',
      },
    },
  },
})
