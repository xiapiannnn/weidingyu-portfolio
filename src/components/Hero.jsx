import { media, profile } from '../data/content.js'
import PillButton from './PillButton.jsx'
import SplitText from './SplitText.jsx'

// Hero 就在首屏，ScrollTrigger 用 top 100%（元素顶边进视口即触发），
// 保证刷新后立刻播放，不用等滚动。
const HERO_TRIGGER = { threshold: 0, rootMargin: '0px' }

export default function Hero() {
  const go = (id) => (e) => {
    e.preventDefault()
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' })
  }

  return (
    <section className="hero" id="home">
      <video
        className="hero__video"
        src={media.heroVideo}
        poster={media.heroPoster}
        autoPlay
        muted
        loop
        playsInline
      />
      <div className="hero__veil" />
      <div className="hero__content container">
        <p className="hero__eyebrow reveal">
          {profile.nameEn} — PORTFOLIO 2026
        </p>
      {/* 大标题改由 SplitText 逐字入场，因此不再挂 .reveal：
          .reveal 会给整块再加一层 opacity 过渡，和逐字的 opacity 叠在一起会糊。
          两行各是一个 block 级元素（替代原来的 <br />），第二行沿用 <em> 的米色。
          动效只做「上浮 + 淡入」，两行几乎同时起来，整体像一块抬上来的字；
          淡入落定后标题保持静止 —— 原先接力的第二段玻璃扭曲动效已去掉。
          WarpText.jsx / WarpText.css 文件仍保留，想恢复随时可接回。 */}
      <div className="hero__title-wrap">
        <h1 className="hero__title">
          <SplitText
            text={profile.heroTitle[0]}
            tag="span"
            className="hero__title__line"
            splitType="chars"
            delay={56}
            duration={1.05}
            ease="power3.out"
            from={{ opacity: 0, y: 38 }}
            to={{ opacity: 1, y: 0 }}
            // 没有 rotateX 就不需要透视，避免 GSAP 往 transform 里塞多余的 perspective()
            transformPerspective={0}
            {...HERO_TRIGGER}
          />
          <SplitText
            text={profile.heroTitle[1]}
            tag="em"
            className="hero__title__line"
            splitType="chars"
            delay={56}
            duration={1.05}
            ease="power3.out"
            from={{ opacity: 0, y: 38 }}
            to={{ opacity: 1, y: 0 }}
            // 一点点先后（100ms），几乎察觉不到，保留词组流动的连贯感而不是两拨
            startDelay={0.1}
            transformPerspective={0}
            {...HERO_TRIGGER}
          />
        </h1>
      </div>
        <p className="hero__sub reveal">{profile.heroSub}</p>
        <div className="hero__actions reveal">
          <PillButton
            href="#works"
            onClick={go('works')}
            className="btn btn--dark"
            baseColor="#f7f4ef"
            pillColor="#3e362e"
            pillTextColor="#f6f2ec"
            hoveredPillTextColor="#3e362e"
          >
            查看精选项目
          </PillButton>
          <PillButton
            href="#contact"
            onClick={go('contact')}
            className="btn btn--ghost"
            baseColor="#3e362e"
            pillColor="rgba(255, 255, 255, 0.42)"
            pillTextColor="#3e362e"
            hoveredPillTextColor="#f7f4ef"
          >
            联系方式
          </PillButton>
        </div>
      </div>
      <div className="hero__meta container reveal">
        <span>{profile.role}</span>
        <i />
        <span>{profile.education}</span>
      </div>
      <a className="hero__scroll" href="#about" onClick={go('about')} aria-label="向下滚动">
        <span />
      </a>
    </section>
  )
}
