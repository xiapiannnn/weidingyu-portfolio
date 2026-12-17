import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { media, profile, aboutFacts, ongoing } from '../data/content.js'
import { FXCard, FXSpotlight } from './FxLayer.jsx'
// 3D 工牌（React Bits 的 Lanyard，three.js 物理绳索模拟）。
// three 体积不小，做懒加载：滚到这一屏附近才拉字节码，不拖累首屏。
const Lanyard = lazy(() => import('./Lanyard.jsx'))

export default function About() {
  const innerRef = useRef(null)
  const sectionRef = useRef(null)
  const [showLanyard, setShowLanyard] = useState(false)
  // 窄屏（≤1100px）工牌从「悬浮在页面右侧」变成「独占一块全宽舞台」，
  // 尺寸/挂点/降采样都要换一套，否则卡片会缩成一小条、位置也跑偏。
  const [isPhone, setIsPhone] = useState(false)

  // 进视口才加载：Hero 是满屏视频（好几 MB），首屏带宽要留给它。
  // Hero 正好 100vh，About 顶边刚好压在首屏底线上，若不做收缩，
  // 观察者一上来就判定相交，three 的 chunk 会立刻去和视频抢带宽。
  // 这里把 root 下边界往里收 200px —— 等于要真往下滚一小段才触发，
  // 此时离卡片真正露脸还有一段距离，足够把代码拉完，观感上无缝。
  useEffect(() => {
    const el = sectionRef.current
    if (!el) return undefined
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setShowLanyard(true)
          io.disconnect()
        }
      },
      { rootMargin: '0px 0px -200px 0px' },
    )
    io.observe(el)
    return () => io.disconnect()
  }, [])

  useEffect(() => {
    const mq = window.matchMedia('(max-width: 1100px)')
    const sync = () => setIsPhone(mq.matches)
    sync()
    mq.addEventListener?.('change', sync)
    return () => mq.removeEventListener?.('change', sync)
  }, [])

  return (
    <section className="about section" id="about" ref={sectionRef}>
      <FXSpotlight gridRef={innerRef} radius={260} />

      {/* 3D 工牌：绳子挂区块上缘，悬浮在整页最上层，可在空白区拖拽甩动。
          anchor 用数字（0~1 相对页面宽度）把卡片精确摆到设计稿位置：
          红框区域中心 ≈ 页面 84.1%，卡片静止点比挂点略偏左，取 0.845。 */}
      <div className="about__lanyard-stage">
        {showLanyard && (
          <Suspense fallback={null}>
            <Lanyard
          frontImage={media.lanyardFront}
          backImage={media.lanyardBack}
          cardColor="#3e362e"
          orientation="portrait"
          finish="glossy"
          cornerRadius={0.22}
          /* 手机：舞台拉高后卡片放大到七成二、挂绳加长让卡片垂在舞台中下部；
             PC：沿用设计稿调好的 0.37 / 0.845 */
          size={isPhone ? 0.72 : 0.37}
          anchor={isPhone ? 0.5 : 0.845}
          strapLength={isPhone ? 0.42 : 0.46}
          strapColor="#3e362e"
          strapWidth={0.62}
          metal="gold"
          gravity={0.9}
          damping={0.42}
          elasticity={0.55}
            breeze={0.18}
          /* 手机 dpr 常到 3，这里压到 1.5 降采样，绳索模拟才稳得住帧率 */
          maxPixelRatio={isPhone ? 1.5 : 2}
          />
        </Suspense>
        )}
        <p className="about__lanyard-hint">拖住工牌甩一甩 · 轻点一下就翻面</p>
      </div>

      <div className="container">
        <div className="section-head reveal">
          <p className="section-head__eyebrow">ABOUT / 01</p>
          <h2 className="section-head__title">个人经历</h2>
        </div>

        <div className="about__inner" ref={innerRef}>
          <FXCard className="about__panel glass reveal" particleCount={0}>
            <div className="about__body">
              <p className="about__hello-eyebrow">ABOUT ME</p>
              <h3 className="about__heading">{profile.greeting}</h3>
              <p className="about__text">{profile.intro}</p>
              <p className="about__text about__text--muted">
                主修课程：建筑设计、建筑构造、建筑力学、建筑物理、中国建筑史、外国近现代建筑史、
                城市规划原理、室内设计原理、计算机三维建筑表现等。
              </p>

              <div className="about__facts">
                {aboutFacts.map((f) => (
                  <div className="about__fact" key={f.label}>
                    <span className="about__fact-label">{f.label}</span>
                    <span className="about__fact-value">
                      {f.href ? <a href={f.href}>{f.value}</a> : f.value}
                    </span>
                  </div>
                ))}
              </div>

              <div className="about__stats">
                {profile.stats.map((s) => (
                  <div className="about__stat" key={s.label}>
                    <strong>{s.num}</strong>
                    <span>{s.label}</span>
                  </div>
                ))}
              </div>

              <div className="about__now">
                <span className="about__now-label">NOW · 进行中</span>
                <div className="about__chips">
                  {ongoing.map((t) => (
                    <span className="about__chip" key={t}>{t}</span>
                  ))}
                </div>
              </div>
            </div>
          </FXCard>

          {/* <p className="about__lanyard-hint">◍ 按住工牌拖拽甩动 · 单击翻面看背面</p> */}
        </div>
      </div>
    </section>
  )
}
