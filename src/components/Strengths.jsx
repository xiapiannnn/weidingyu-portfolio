import { useRef, useState } from 'react'
import { strengths, awards } from '../data/content.js'
import CertLightbox from './CertLightbox.jsx'
import PillButton from './PillButton.jsx'
import { FXCard, FXSpotlight } from './FxLayer.jsx'

const icons = {
  cube: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round">
      <path d="M12 2.5 21 7.5v9L12 21.5 3 16.5v-9z" />
      <path d="M3 7.5 12 12.5l9-5M12 12.5v9" />
    </svg>
  ),
  ruler: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round">
      <rect x="2.5" y="8.5" width="19" height="7" rx="1.5" transform="rotate(-20 12 12)" />
      <path d="M7.2 12.6l1.2 2.1M10.9 10.7l1.2 2.1M14.6 8.8l1.2 2.1" />
    </svg>
  ),
  spark: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round">
      <path d="M12 2.5c.8 4.8 2.7 6.7 7.5 7.5-4.8.8-6.7 2.7-7.5 7.5-.8-4.8-2.7-6.7-7.5-7.5 4.8-.8 6.7-2.7 7.5-7.5Z" />
      <path d="M18.5 15.5c.4 2.2 1.3 3.1 3.5 3.5-2.2.4-3.1 1.3-3.5 3.5-.4-2.2-1.3-3.1-3.5-3.5 2.2-.4 3.1-1.3 3.5-3.5Z" />
    </svg>
  ),
  layout: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round">
      <rect x="3" y="3.5" width="18" height="17" rx="2" />
      <path d="M3 9h18M9.5 9v11.5" />
    </svg>
  ),
}

export default function Strengths() {
  const [activeCert, setActiveCert] = useState(null)
  const gridRef = useRef(null)

  return (
    <section className="strengths section" id="strengths">
      <FXSpotlight gridRef={gridRef} />
      <div className="container">
        <div className="section-head reveal">
          <p className="section-head__eyebrow">STRENGTHS / 04</p>
          <h2 className="section-head__title">个人优势</h2>
        </div>

        <div className="strengths__grid fx-section" ref={gridRef}>
          {strengths.map((s, i) => (
            <FXCard className="strength glass reveal" key={s.id} style={{ transitionDelay: `${i * 60}ms` }}>
              <div className="strength__icon">{icons[s.icon]}</div>
              <h3 className="strength__title">{s.title}</h3>
              <p className="strength__desc">{s.desc}</p>
              <span className="strength__index">0{i + 1}</span>
            </FXCard>
          ))}
        </div>

        <div className="awards glass reveal">
          <div className="awards__head">
            <h3 className="awards__title">获奖记录与证书</h3>
            <span className="awards__hint">点击右侧奖级标签可查看证书大图</span>
          </div>
          <ul className="awards__list">
            {awards.map((a) => (
              <li key={a.name}>
                <span className="awards__year">{a.year}</span>
                <span className="awards__name">{a.name}</span>
                <PillButton
                  className="awards__level pill--chip"
                  onClick={() => setActiveCert(a)}
                  aria-label={`查看证书：${a.name}`}
                  baseColor="#6e5138"
                  pillColor="rgba(110, 81, 56, 0.07)"
                  pillTextColor="#6e5138"
                  hoveredPillTextColor="#f7f4ef"
                  icon={
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M7 17 17 7M9 7h8v8" />
                    </svg>
                  }
                >
                  {a.level}
                </PillButton>
              </li>
            ))}
          </ul>
        </div>
      </div>

      {activeCert && <CertLightbox award={activeCert} onClose={() => setActiveCert(null)} />}
    </section>
  )
}
