import { useEffect, useRef, useState } from 'react'
import { projects, otherworks } from '../data/content.js'
import { FXCard, FXSpotlight } from './FxLayer.jsx'
import GalleryLightbox from './GalleryLightbox.jsx'

// 项目图占位：蓝图风格的抽象立面构成，后续用真实截图替换
function Placeholder({ tone, seed }) {
  const palettes = {
    warm: { bg: '#F3EDE2', line: '#B2957D', block: '#8A6A4F', deep: '#3E362E' },
    gray: { bg: '#EFEDE9', line: '#A9A49C', block: '#6B645B', deep: '#2E2925' },
    brown: { bg: '#EFE7DA', line: '#B2957D', block: '#6E5138', deep: '#33291F' },
  }
  const p = palettes[tone] || palettes.warm
  const bars = []
  for (let i = 0; i < 9; i++) {
    const r = Math.abs(Math.sin(seed * 13.7 + i * 7.3))
    bars.push({ x: 60 + i * 96, w: 46 + r * 40, h: 90 + r * 240, deep: r > 0.62 })
  }
  return (
    <svg className="project__art" viewBox="0 0 960 480" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <rect width="960" height="480" fill={p.bg} />
      <g stroke={p.line} strokeWidth="1" opacity="0.5">
        {Array.from({ length: 12 }).map((_, i) => (
          <line key={i} x1="0" y1={40 + i * 40} x2="960" y2={40 + i * 40} />
        ))}
      </g>
      <circle cx={700 + (seed % 3) * 60} cy="110" r="64" fill={p.line} opacity="0.35" />
      {bars.map((b, i) => (
        <g key={i}>
          <rect x={b.x} y={440 - b.h} width={b.w} height={b.h} fill={b.deep ? p.deep : p.block} />
          <rect x={b.x} y={440 - b.h} width={b.w} height={b.h} fill="none" stroke={p.bg} strokeWidth="2" opacity="0.25" />
        </g>
      ))}
      <line x1="0" y1="440" x2="960" y2="440" stroke={p.deep} strokeWidth="3" />
      <text x="60" y="72" fontFamily="Georgia, serif" fontSize="26" fill={p.deep} opacity="0.55" letterSpacing="6">
        PLACEHOLDER · 01
      </text>
    </svg>
  )
}

// 封面轮换：多张图淡入淡出轮流播放
function RotatingCover({ frames }) {
  const [idx, setIdx] = useState(0)
  useEffect(() => {
    if (frames.length < 2) return
    const timer = setInterval(() => setIdx((i) => (i + 1) % frames.length), 5000)
    return () => clearInterval(timer)
  }, [frames.length])

  return (
    <div className="project__cover-swap" aria-hidden="true">
      {frames.map((f) => (
        <img
          key={f.src}
          className={`project__art project__img ${frames[idx].src === f.src ? 'is-active' : ''}`}
          src={f.src}
          alt=""
          loading="lazy"
          style={{ objectPosition: f.pos || 'center' }}
        />
      ))}
    </div>
  )
}

export default function Projects() {
  const gridRef = useRef(null)
  // null=关闭；打开时记录项目 id 与页码，点击哪张卡就看哪套图纸
  const [openGallery, setOpenGallery] = useState(null) // { id, index } | null
  const activeProject = openGallery ? projects.find((p) => p.id === openGallery.id) : null
  // OTHERWORKS 条目灯箱：null=关闭；{ item, index }
  const [openOther, setOpenOther] = useState(null)

  return (
    <section className="works section" id="works">
      <FXSpotlight gridRef={gridRef} />
      <div className="container">
        <div className="section-head reveal">
          <p className="section-head__eyebrow">SELECTED WORKS / 02</p>
          <h2 className="section-head__title">精选项目</h2>
          <p className="section-head__note">精选 3 个全案设计项目 · 点击卡片查看完整图纸与效果图</p>
        </div>

        <div className="works__grid fx-section" ref={gridRef}>
          {projects.map((p, i) => {
            const rotating = p.coverAlt
              ? [
                  { src: p.image, pos: p.imagePos },
                  { src: p.coverAlt, pos: p.coverAltPos },
                ]
              : null
            const clickable = Boolean(p.gallery)
            return (
              <FXCard
                tag="article"
                className={`project glass reveal ${p.size ? `project--${p.size}` : ''} ${clickable ? 'project--gallery' : ''}`}
                key={p.id}
                onClick={clickable ? () => setOpenGallery({ id: p.id, index: 0 }) : undefined}
              >
                <div className="project__media">
                  {rotating ? (
                    <RotatingCover frames={rotating} />
                  ) : p.image ? (
                    <img
                      className="project__art project__img"
                      src={p.image}
                      alt={p.title}
                      loading="lazy"
                      style={{ objectPosition: p.imagePos || 'center' }}
                    />
                  ) : (
                    <Placeholder tone={p.tone} seed={i + 2} />
                  )}
                  {clickable && <span className="project__view-hint">点击查看 · {p.gallery.length} 张图纸</span>}
                </div>
                <div className="project__info">
                  <div className="project__meta">
                    <span className="project__category">{p.category}</span>
                    <span className="project__year">{p.year}</span>
                  </div>
                  <h3 className="project__title">{p.title}</h3>
                  <p className="project__desc">{p.desc}</p>
                  <ul className="project__tags">
                    {p.tags.map((t) => (
                      <li key={t}>{t}</li>
                    ))}
                  </ul>
                </div>
              </FXCard>
            )
          })}

          <FXCard tag="article" className="otherworks glass reveal">
            <div className="otherworks__head">
              <p className="otherworks__eyebrow">{otherworks.eyebrow}</p>
              <h3 className="otherworks__title">{otherworks.title}</h3>
              <p className="otherworks__desc">{otherworks.desc}</p>
              <ul className="otherworks__chips">
                {otherworks.chips.map((c) => (
                  <li key={c}>{c}</li>
                ))}
              </ul>
            </div>
            <ul className="otherworks__list">
              {otherworks.items.map((it) => {
                const clickable = Array.isArray(it.gallery) && it.gallery.length > 0
                return (
                  <li
                    key={it.name}
                    className={clickable ? 'is-clickable' : ''}
                    onClick={clickable ? () => setOpenOther({ item: it, index: 0 }) : undefined}
                    onKeyDown={
                      clickable
                        ? (e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault()
                              setOpenOther({ item: it, index: 0 })
                            }
                          }
                        : undefined
                    }
                    role={clickable ? 'button' : undefined}
                    tabIndex={clickable ? 0 : undefined}
                    aria-disabled={clickable ? undefined : 'true'}
                  >
                    <span className="otherworks__name">
                      {it.name}
                      {clickable && <span className="otherworks__view" aria-hidden="true">查看图纸 ↗</span>}
                    </span>
                    <span className="otherworks__detail">{it.detail}</span>
                  </li>
                )
              })}
            </ul>
          </FXCard>
        </div>
      </div>

      {openGallery && activeProject?.gallery && (
        <GalleryLightbox
          images={activeProject.gallery}
          title={activeProject.title}
          subtitle={`${activeProject.category} · ${activeProject.year}`}
          index={openGallery.index}
          onIndexChange={(index) => setOpenGallery({ id: activeProject.id, index })}
          onClose={() => setOpenGallery(null)}
        />
      )}

      {openOther && (
        <GalleryLightbox
          images={openOther.item.gallery}
          title={openOther.item.name}
          subtitle="其他工作成果与能力展示"
          index={openOther.index}
          onIndexChange={(index) => setOpenOther({ item: openOther.item, index })}
          onClose={() => setOpenOther(null)}
        />
      )}
    </section>
  )
}
