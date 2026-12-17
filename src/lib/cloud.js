import { createWorkBuddyCloud } from '@tencent-ai/workbuddy-cloud-sdk'

/* ------------------------------------------------------------------
   云服务客户端：全站只用这一个实例。
   下面三个值来自开通云服务时返回的 publicConfig —— 它们是可以安全放进
   前端代码的公开配置：publishableKey 只标识「哪个应用」，本身不带任何权限，
   真正的把关在服务端的 Origin 精确校验 + 数据库 RLS 两道门上。
   endpoint 必须显式传入（不能用同源兜底），否则换域名后会失效。
   ------------------------------------------------------------------ */
const publicConfig = {
  endpoint: 'https://weidingyu-portfolio.app.workbuddy.host',
  oauthRelayBaseUrl: 'https://www.workbuddy.cn/v2/as/genie-baas/oauth',
  publishableKey: 'wbpk_l27IJYZtz6fPVehP3Ysq4M_boGcsT834ZTsBdw6TAc3zy3U5aYGIrbU',
}

export const cloud = createWorkBuddyCloud({
  endpoint: publicConfig.endpoint,
  oauthRelayBaseUrl: publicConfig.oauthRelayBaseUrl,
  publishableKey: publicConfig.publishableKey,
})
