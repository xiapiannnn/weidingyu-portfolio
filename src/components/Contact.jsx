import { useCallback, useEffect, useRef, useState } from 'react'
import { profile } from '../data/content.js'
import CertLightbox from './CertLightbox.jsx'
import GuestbookEmbed from './GuestbookEmbed.jsx'
import MessageForm from './MessageForm.jsx'
import PillButton from './PillButton.jsx'
import RatingStars from './RatingStars.jsx'

// 云端只放行这个域名的来源。站还在平台域名上时就地提交；
// 一旦搬到自有域名（比如 weidingyu.com），留言和评分会被来源校验拦下，
// 这时自动换成 iframe 版本：提交发生在框内，来源仍是平台域名，功能不丢。
const PLATFORM_HOST = 'weidingyu-portfolio.app.workbuddy.host'
const onPlatform =
  typeof window !== 'undefined' && window.location.hostname === PLATFORM_HOST

// 访客在本机评过分的标记：刷新后仍记得，避免同一个人反复打分把数据刷爆
const RATED_KEY = 'wdy-portfolio-rated'

// 打完分先等一会儿：如果访客接着写了留言，评分就跟着留言合成一条，
// 免得「先点星星再写留言」变成两条记录、把评分统计重复计一次。
const RATING_MERGE_WAIT = 20000

const readRated = () => {
  try {
    return Number(window.localStorage.getItem(RATED_KEY) || 0) || 0
  } catch {
    return 0 // 无痕模式下 localStorage 可能不可用
  }
}

const writeRated = (n) => {
  try {
    window.localStorage.setItem(RATED_KEY, String(n))
  } catch {
    /* 存不下就算了，不影响本次提交 */
  }
}

export default function Contact() {
  // 点击微信胶囊打开工作微信二维码灯箱（复用证书灯箱的缩放/关闭交互）
  const [qrOpen, setQrOpen] = useState(false)
  const [rated, setRated] = useState(readRated)
  const ratedRef = useRef(rated)
  const pendingRef = useRef(null) // { value, timer }：等待和留言合并的评分

  const commitRating = async (n) => {
    try {
      const { cloud } = await import('../lib/cloud.js')
      const { error } = await cloud.database.from('messages').insert({ name: '匿名访客', rating: n })
      if (error) throw error
      writeRated(n)
    } catch (err) {
      // 评分是锦上添花，采不到也不能打扰访客（留言通道仍然可用）
      console.warn('评分提交失败', err?.code || err?.message || err)
    }
  }

  const clearPending = () => {
    if (pendingRef.current) {
      clearTimeout(pendingRef.current.timer)
      pendingRef.current = null
    }
  }

  // 访客要走了：等不到留言了，把攒着的评分立刻送出去，别白丢一次采集
  const flushRating = () => {
    const pending = pendingRef.current
    if (!pending) return
    clearPending()
    commitRating(pending.value)
  }

  const handleRate = (n) => {
    setRated(n)
    ratedRef.current = n
    if (readRated()) return // 同一台设备只采一次，之后再改分只改本地显示
    clearPending()
    pendingRef.current = {
      value: n,
      timer: setTimeout(() => {
        pendingRef.current = null
        commitRating(n)
      }, RATING_MERGE_WAIT),
    }
  }

  // 留言提交成功：评分已经跟着留言进库，取消那条待发的纯评分
  const handleMessageSent = () => {
    clearPending()
    if (readRated()) return
    if (ratedRef.current > 0) writeRated(ratedRef.current)
  }

  useEffect(() => {
    const onHide = () => {
      if (document.visibilityState === 'hidden') flushRating()
    }
    window.addEventListener('pagehide', flushRating)
    document.addEventListener('visibilitychange', onHide)
    return () => {
      window.removeEventListener('pagehide', flushRating)
      document.removeEventListener('visibilitychange', onHide)
      clearPending()
    }
  }, [])

  // 评分星星贴在吉祥物正下方（跟随布局变化）
  const sectionRef = useRef(null)
  const mascotRef = useRef(null)
  const [ratingTop, setRatingTop] = useState(null)

  // 量吉祥物底边、把星星挪到它正下方（供 effect 和图片 onLoad 共用）
  const alignMascotRating = useCallback(() => {
    const sec = sectionRef.current
    const mascot = mascotRef.current
    if (!sec || !mascot) return
    // 直接量吉祥物图片的底边（含 translate -50% 后的实际位置），再留一段呼吸空隙。
    // 之前是和左侧胶囊行垂直对齐，但吉祥物比胶囊行高得多，星星正好糊在它脸上。
    // 吉祥物有 ±14px 的漂浮动画，这里的 32px 空隙把它吸收掉。
    const top = mascot.getBoundingClientRect().bottom - sec.getBoundingClientRect().top + 32
    setRatingTop(top)
  }, [])

  useEffect(() => {
    // 图片加载完成再量一次：吉祥物是绝对定位、不占文档流，
    // 它加载完撑开高度也不会触发 ResizeObserver，必须自己挂 onLoad
    alignMascotRating()
    const ro = new ResizeObserver(alignMascotRating)
    if (sectionRef.current) ro.observe(sectionRef.current)
    window.addEventListener('resize', alignMascotRating)
    window.addEventListener('load', alignMascotRating)
    // 缓存命中时 load 可能早于本 effect，兜底再补两帧
    const raf = requestAnimationFrame(() => requestAnimationFrame(alignMascotRating))
    return () => {
      ro.disconnect()
      window.removeEventListener('resize', alignMascotRating)
      window.removeEventListener('load', alignMascotRating)
      cancelAnimationFrame(raf)
    }
  }, [alignMascotRating])

  return (
    <section className="contact" id="contact" ref={sectionRef}>
      <img
        className="contact__mascot"
        src="/media/mascot.png"
        alt=""
        aria-hidden="true"
        ref={mascotRef}
        onLoad={alignMascotRating}
      />
      <div
        className="contact__rating"
        style={{
          ...(ratingTop != null ? { top: `${ratingTop}px` } : null),
          // 不在平台域名上时，打分入口移到 iframe 里了，这里藏起来，
          // 免得访客点了星星却因为跨域被拒、白高兴一场
          ...(onPlatform ? null : { display: 'none' }),
        }}
      >
          <RatingStars value={rated} onChange={handleRate} />
        {rated > 0 && <p className="contact__rating-note">谢谢你的 {rated} 颗星，这是我前进的动力！</p>}
      </div>
      <div className="contact__inner container">
        <p className="contact__eyebrow reveal">CONTACT / 05</p>
        <h2 className="contact__title reveal">
          让我们一同构筑
          <br />
          <em>下一个空间</em>
        </h2>
        <p className="contact__sub reveal">
          正在寻找建筑设计实习生 / 建筑设计师助理机会，期待与你交流。
        </p>
        <div className="contact__actions reveal">
          <PillButton
            className="btn btn--light"
            onClick={() => setQrOpen(true)}
            aria-label="查看工作微信二维码"
            baseColor="#6e5138"
            pillColor="#f6f2ec"
            pillTextColor="#2e2925"
            hoveredPillTextColor="#f7f4ef"
            icon={
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <path d="M21 11.5a8.4 8.4 0 0 1-9 8.4 9 9 0 0 1-3.9-.9L3 21l2-4.3A8.4 8.4 0 0 1 4 11.5 8.4 8.4 0 0 1 12.5 3 8.4 8.4 0 0 1 21 11.5Z" />
                <path d="M8.8 11.2v.01M12 11.2v.01" />
              </svg>
            }
          >
            微信联系
          </PillButton>
          <a className="btn btn--outline-light" href={`tel:${profile.phone}`}>
            <span className="btn__dot" /> {profile.phone}
          </a>
          <span className="btn btn--outline-light btn--static">{profile.email}</span>
        </div>
        {/* 访客留言：写进云端数据库（免登录提交），放在联系方式之后、页脚之前。
            带上当前星级，这样每条留言都自带评分，查看时不用再去对照。 */}
        {onPlatform ? (
          <MessageForm rating={rated} onRate={handleRate} onSubmitted={handleMessageSent} />
        ) : (
          <GuestbookEmbed />
        )}

        <footer className="contact__footer reveal">
          <span>© 2026 {profile.name} · {profile.nameEn}</span>
          {/* 署名位（colophon）：把「谁做了什么」说清楚 ——
              设计作品、图纸、模型都是韦丁玉本人的；网站工程是她与 AI 协作搭起来的。
              Hero 第一屏留给专业印象，这类署名放页脚最合适 */}
          <span className="contact__colophon">
            <span>
              设计作品 / 图纸 / 模型：
              <i className="contact__colophon-name">{profile.name}</i>
            </span>
            <span>网站工程：React + Vite，与 AI 协作构建</span>
          </span>
        </footer>
      </div>

      {qrOpen && (
        <CertLightbox
          award={{
            cert: '/media/wechat-qr.png',
            name: '工作微信 · 扫码添加好友',
            level: profile.email,
            year: profile.name,
          }}
          onClose={() => setQrOpen(false)}
        />
      )}
    </section>
  )
}
