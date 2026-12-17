import { useCallback, useEffect, useState } from 'react'
import { cloud } from '../lib/cloud.js'

/* ------------------------------------------------------------------
   留言后台：只有「登录过的站主」才能读数据。
   数据库那边只给 anonymous 开了写入、把读取留给了登录用户（RLS），
   所以访客就算知道这个地址，不登录也一条都读不到。
   ------------------------------------------------------------------ */

// 云端后台账号是 2026-10-10 用旧邮箱注册的，跟网站对外展示的联系邮箱不是一回事。
// 别再绑 profile.email：2026-10-12 换联系邮箱后，登录框被预填成一个不存在的账号，
// 输对密码也登不进；点「发验证码」还会误建第二个账号。RLS 允许任意登录用户读留言，
// 但账号还是统一用一个最省心。要换就改下面这一行。
const OWNER_EMAIL = '2681632554@qq.com'

const fmtTime = (iso) => {
  if (!iso) return '—'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return String(iso)
  const pad = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`
}

const sayError = (err) => {
  const msg = String(err?.message || err?.error_description || err || '')
  if (/invalid|credentials|password/i.test(msg)) return '邮箱或密码不对，再试一次？'
  if (/not found|exist|registered/i.test(msg)) return '这个邮箱还没设置过密码，走下面的「第一次来」用验证码登录吧'
  if (/token|code|otp|expired/i.test(msg)) return '验证码不对或已过期，重新发一封？'
  if (/network|fetch|timeout/i.test(msg)) return '网络不太顺，稍后再试一次'
  return msg || '出了点问题，稍后再试'
}

export default function AdminApp() {
  const [booting, setBooting] = useState(true)
  const [me, setMe] = useState(null)
  const [rows, setRows] = useState([])
  const [loading, setLoading] = useState(false)
  const [err, setErr] = useState('')
  const [notice, setNotice] = useState('')

  const [email, setEmail] = useState(OWNER_EMAIL)
  const [password, setPassword] = useState('')
  const [code, setCode] = useState('')
  const [challenge, setChallenge] = useState(null) // 首次注册验证码流程的中途凭据
  // 「忘记密码」是另一条独立流程：resetPasswordForEmail 发的是 PASSWORD_RESET 用途的码，
  // 和 signInWithOtp 那条不能混用（后者对已有账号只登录、不改密码）
  const [resetMode, setResetMode] = useState(false)
  const [resetChallenge, setResetChallenge] = useState(null)
  const [resetCode, setResetCode] = useState('')
  const [busy, setBusy] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    setErr('')
    try {
      const { data, error } = await cloud.database
        .from('messages')
        .select('*')
        .order('created_at', { ascending: false })
      if (error) throw error
      setRows(Array.isArray(data) ? data : [])
    } catch (e) {
      setErr(sayError(e))
    } finally {
      setLoading(false)
    }
  }, [])

  // 进来先看有没有已保存的登录态，有就直接进，不用每次都登录
  useEffect(() => {
    let alive = true
    ;(async () => {
      try {
        const { data } = await cloud.auth.getSession()
        if (alive && data) {
          setMe(data)
          await load()
        }
      } catch {
        /* 没登录态就停在登录页 */
      } finally {
        if (alive) setBooting(false)
      }
    })()
    return () => {
      alive = false
    }
  }, [load])

  const signIn = async (e) => {
    e.preventDefault()
    setBusy(true)
    setErr('')
    try {
      const { data, error } = await cloud.auth.signInWithPassword({ email, password })
      if (error) throw error
      setMe(data)
      setPassword('')
      await load()
    } catch (e2) {
      setErr(sayError(e2))
    } finally {
      setBusy(false)
    }
  }

  const sendCode = async () => {
    setBusy(true)
    setErr('')
    setNotice('')
    try {
      const { data, error } = await cloud.auth.signInWithOtp({ email })
      if (error) throw error
      setChallenge(data)
      setNotice(`验证码已发到 ${email}，去邮箱抄一下（可能在垃圾箱里）`)
    } catch (e) {
      setErr(sayError(e))
    } finally {
      setBusy(false)
    }
  }

  const verifyCode = async (e) => {
    e.preventDefault()
    if (!challenge) return
    setBusy(true)
    setErr('')
    try {
      const { data, error } = await challenge.verify({ token: code.trim(), password })
      if (error) throw error
      setMe(data)
      setChallenge(null)
      setCode('')
      setPassword('')
      setNotice('登录成功，密码也设好了，下次用邮箱+密码直接进')
      await load()
    } catch (e2) {
      setErr(sayError(e2))
    } finally {
      setBusy(false)
    }
  }

  // 真·忘记密码：SDK 的 resetPasswordForEmail 发 PASSWORD_RESET 用途的验证码，
  // updateUser 里会带 new_password 调 /v1/user/password，成功后自动登录。
  const sendResetCode = async (e) => {
    e.preventDefault()
    setBusy(true)
    setErr('')
    setNotice('')
    try {
      const { data, error } = await cloud.auth.resetPasswordForEmail(email.trim())
      if (error) throw error
      setResetChallenge(data)
      setNotice(`重设验证码已发到 ${email}，去邮箱抄一下（可能在垃圾箱里）`)
    } catch (e2) {
      setErr(sayError(e2))
    } finally {
      setBusy(false)
    }
  }

  const doReset = async (e) => {
    e.preventDefault()
    if (!resetChallenge) return
    setBusy(true)
    setErr('')
    try {
      const { data, error } = await resetChallenge.updateUser({ nonce: resetCode.trim(), password })
      if (error) throw error
      setMe(data)
      setResetChallenge(null)
      setResetCode('')
      setPassword('')
      setResetMode(false)
      setNotice('密码重设好了，也已经登录，下次用新密码直接进')
      await load()
    } catch (e2) {
      setErr(sayError(e2))
    } finally {
      setBusy(false)
    }
  }

  const signOut = async () => {
    await cloud.auth.signOut()
    setMe(null)
    setRows([])
    setChallenge(null)
  }

  const exportCsv = () => {
    const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`
    const head = ['时间', '昵称', '联系方式', '评分', '留言内容']
    const body = rows.map((r) => [fmtTime(r.created_at), r.name, r.contact, r.rating ?? '', r.content ?? ''])
    const csv = [head, ...body].map((row) => row.map(esc).join(',')).join('\r\n')
    // ﻿：Excel 认这个前缀才不会把中文读成乱码
    const blob = new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `留言与评分-${new Date().toISOString().slice(0, 10)}.csv`
    a.click()
    URL.revokeObjectURL(url)
  }

  // 统计：留言条数 / 评分人数 / 平均分 / 各星级分布
  const rated = rows.filter((r) => Number(r.rating) > 0)
  const withWords = rows.filter((r) => (r.content || '').trim())
  const avg = rated.length ? (rated.reduce((s, r) => s + Number(r.rating), 0) / rated.length).toFixed(1) : '—'
  const dist = [5, 4, 3, 2, 1].map((n) => ({
    star: n,
    count: rated.filter((r) => Number(r.rating) === n).length,
  }))
  const distMax = Math.max(1, ...dist.map((d) => d.count))

  if (booting) {
    return (
      <div className="admin">
        <div className="admin__boot">正在看看你是不是已经登录过…</div>
      </div>
    )
  }

  if (!me) {
    return (
      <div className="admin">
        <div className="admin__card admin__card--gate">
          <p className="admin__eyebrow">GUESTBOOK ADMIN</p>
          <h1 className="admin__title">留言后台</h1>
          <p className="admin__sub">
            只有登录后才看得到留言和评分，访客进不来。<br />
            登录账号是旧邮箱 2681632554@qq.com，跟网站上的联系邮箱不是同一个。
          </p>

          {!resetMode ? (
            <>
              <form className="admin__form" onSubmit={signIn}>
                <label className="admin__field">
                  <span>邮箱</span>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    autoComplete="username"
                    required
                  />
                </label>
                <label className="admin__field">
                  <span>密码</span>
                  <input
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    autoComplete="current-password"
                    placeholder="第一次来请先设一个"
                  />
                </label>
                <button className="admin__btn" type="submit" disabled={busy || !password}>
                  {busy ? '正在登录…' : '登录'}
                </button>
              </form>

              <button
                type="button"
                className="admin__link"
                onClick={() => { setResetMode(true); setErr(''); setNotice('') }}
              >
                忘记密码？用邮箱重设一个
              </button>

              <div className="admin__divider">
                <span>第一次来</span>
              </div>

              {!challenge ? (
                <button className="admin__btn admin__btn--ghost" type="button" onClick={sendCode} disabled={busy}>
                  {busy ? '正在发送…' : '给邮箱发验证码'}
                </button>
              ) : (
                <form className="admin__form" onSubmit={verifyCode}>
                  <label className="admin__field">
                    <span>邮箱里的验证码</span>
                    <input value={code} onChange={(e) => setCode(e.target.value)} placeholder="6 位数字" required />
                  </label>
                  <label className="admin__field">
                    <span>顺手设个密码（下次直接登录）</span>
                    <input
                      type="password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      autoComplete="new-password"
                      required
                    />
                  </label>
                  <button className="admin__btn" type="submit" disabled={busy}>
                    {busy ? '正在验证…' : '验证并进入'}
                  </button>
                </form>
              )}
            </>
          ) : (
            <>
              <div className="admin__divider">
                <span>重设密码</span>
              </div>
              <p className="admin__sub">验证码发到登录账号邮箱，填上新密码就能重设，不需要旧密码。</p>

              {!resetChallenge ? (
                <form className="admin__form" onSubmit={sendResetCode}>
                  <label className="admin__field">
                    <span>登录账号邮箱</span>
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      autoComplete="username"
                      required
                    />
                  </label>
                  <button className="admin__btn" type="submit" disabled={busy}>
                    {busy ? '正在发送…' : '发重设验证码'}
                  </button>
                </form>
              ) : (
                <form className="admin__form" onSubmit={doReset}>
                  <label className="admin__field">
                    <span>邮箱里的验证码</span>
                    <input
                      value={resetCode}
                      onChange={(e) => setResetCode(e.target.value)}
                      placeholder="6 位数字"
                      required
                    />
                  </label>
                  <label className="admin__field">
                    <span>新密码</span>
                    <input
                      type="password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      autoComplete="new-password"
                      required
                    />
                  </label>
                  <button className="admin__btn" type="submit" disabled={busy || !password}>
                    {busy ? '正在重设…' : '重设并进入'}
                  </button>
                </form>
              )}

              <button
                type="button"
                className="admin__link"
                onClick={() => {
                  setResetMode(false)
                  setResetChallenge(null)
                  setResetCode('')
                  setErr('')
                  setNotice('')
                }}
              >
                想起来了，回去登录
              </button>
            </>
          )}

          {notice && <p className="admin__notice">{notice}</p>}
          {err && <p className="admin__error">{err}</p>}
        </div>
      </div>
    )
  }

  return (
    <div className="admin">
      <header className="admin__bar">
        <div>
          <p className="admin__eyebrow">GUESTBOOK ADMIN</p>
          <h1 className="admin__title">留言后台</h1>
        </div>
        <div className="admin__bar-actions">
          <span className="admin__who">{me?.user?.email || email}</span>
          <button className="admin__btn admin__btn--ghost" type="button" onClick={load} disabled={loading}>
            {loading ? '刷新中…' : '刷新'}
          </button>
          <button className="admin__btn admin__btn--ghost" type="button" onClick={exportCsv} disabled={!rows.length}>
            导出 CSV
          </button>
          <button className="admin__btn admin__btn--ghost" type="button" onClick={signOut}>
            退出
          </button>
        </div>
      </header>

      <section className="admin__stats">
        <div className="admin__stat">
          <b>{rows.length}</b>
          <span>总条数</span>
        </div>
        <div className="admin__stat">
          <b>{withWords.length}</b>
          <span>写了留言</span>
        </div>
        <div className="admin__stat">
          <b>{rated.length}</b>
          <span>打了分</span>
        </div>
        <div className="admin__stat">
          <b>{avg}</b>
          <span>平均分</span>
        </div>
      </section>

      <section className="admin__panel">
        <h2 className="admin__panel-title">星级分布</h2>
        <div className="admin__dist">
          {dist.map((d) => (
            <div className="admin__dist-row" key={d.star}>
              <span className="admin__dist-label">{d.star} 星</span>
              <span className="admin__dist-track">
                <span className="admin__dist-fill" style={{ width: `${(d.count / distMax) * 100}%` }} />
              </span>
              <span className="admin__dist-num">{d.count}</span>
            </div>
          ))}
        </div>
      </section>

      <section className="admin__panel">
        <h2 className="admin__panel-title">全部留言（{rows.length}）</h2>
        {err && <p className="admin__error">{err}</p>}
        {!rows.length && !loading && <p className="admin__empty">还没有人留过言，等第一位访客吧～</p>}
        <ul className="admin__list">
          {rows.map((r) => (
            <li className="admin__item" key={r.id}>
              <div className="admin__item-head">
                <b>{r.name || '匿名访客'}</b>
                {Number(r.rating) > 0 && (
                  <span className="admin__stars">
                    {'★'.repeat(Number(r.rating))}
                    <i>{'☆'.repeat(5 - Number(r.rating))}</i>
                  </span>
                )}
                <span className="admin__time">{fmtTime(r.created_at)}</span>
              </div>
              {r.contact && <p className="admin__contact">{r.contact}</p>}
              {r.content ? <p className="admin__content">{r.content}</p> : <p className="admin__content is-empty">（只打了分，没写留言）</p>}
            </li>
          ))}
        </ul>
      </section>
    </div>
  )
}
