import { useState } from 'react'
import RatingStars from './RatingStars.jsx'

const MAX = 300

// 访客留言：免登录提交，写入云端 messages 表。
// 表上开了 RLS —— 访客只能 INSERT，读不到别人的留言（读取只在服务端进行）。
export default function MessageForm({ rating = 0, onRate, onSubmitted }) {
  const [form, setForm] = useState({ name: '', contact: '', content: '' })
  const [state, setState] = useState('idle') // idle | sending | done | error
  const [hint, setHint] = useState('')

  const set = (key) => (e) => {
    setForm((f) => ({ ...f, [key]: e.target.value }))
    if (state !== 'idle') setState('idle')
  }

  const submit = async (e) => {
    e.preventDefault()
    const content = form.content.trim()

    if (!content) {
      setState('error')
      setHint('总得写点什么再发送吧～')
      return
    }
    if (content.length > MAX) {
      setState('error')
      setHint(`留言最多 ${MAX} 字，现在有 ${content.length} 字`)
      return
    }

    setState('sending')
    setHint('')
    try {
      // 云服务 SDK 按需加载：只有真的要提交时才拉，不拖累首屏体积
      const { cloud } = await import('../lib/cloud.js')
      const payload = {
        name: form.name.trim() || '匿名访客',
        content,
      }
      const contact = form.contact.trim()
      if (contact) payload.contact = contact
      // 访客在右侧打过分的话一起带上，留言和评分就能对照着看
      if (rating > 0) payload.rating = rating

      const { error } = await cloud.database.from('messages').insert(payload)
      if (error) throw error

      setState('done')
      setHint('收到啦，谢谢你！:)')
      setForm({ name: '', contact: '', content: '' })
      // 评分是和这条留言一起进库的，通知外面别再补发一条纯评分
      onSubmitted?.()
    } catch (err) {
      // 失败路径要说人话，不能默默失败
      setState('error')
      const code = err?.code
      if (code === '42501') setHint('提交被拒绝了（权限问题），麻烦直接加我微信或发邮件～')
      else if (code === '42P01') setHint('留言功能还没准备好，稍后再来看看吧～')
      else setHint('发送失败了，可能是网络不稳，稍后再试一次？也可以直接联系我 :)')
      console.warn('留言提交失败', code || err?.message || err)
    }
  }

  const sending = state === 'sending'

  return (
    <form className="guestbook reveal" onSubmit={submit}>
      <p className="guestbook__eyebrow">GUESTBOOK / 留言</p>
      <h3 className="guestbook__title">想对我说点什么吗</h3>
      <p className="guestbook__desc">
        看完了就留个脚印吧～ 打个分、写点建议，或者只是一句加油，都会存到云端。
      </p>

      {/* 手机端专属：PC 上评分挂在吉祥物下方，窄屏那里不显示，
          所以在这里补一份，保证手机访客也能打分 */}
      {onRate && (
        <div className="guestbook__rating">
          <span className="guestbook__rating-label">给这个作品集打个分</span>
          <RatingStars value={rating} onChange={onRate} />
        </div>
      )}

      <div className="guestbook__row">
        <input
          className="guestbook__input"
          type="text"
          value={form.name}
          onChange={set('name')}
          placeholder="怎么称呼你？（可留空）"
          maxLength={40}
          aria-label="称呼"
          disabled={sending}
        />
        <input
          className="guestbook__input"
          type="text"
          value={form.contact}
          onChange={set('contact')}
          placeholder="邮箱或微信（选填，方便我回复）"
          maxLength={80}
          aria-label="联系方式"
          disabled={sending}
        />
      </div>

      <textarea
        className="guestbook__input guestbook__input--area"
        value={form.content}
        onChange={set('content')}
        placeholder="写点什么……"
        rows={3}
        maxLength={MAX + 50}
        aria-label="留言内容"
        disabled={sending}
      />

      <div className="guestbook__foot">
        <button type="submit" className="guestbook__submit" disabled={sending}>
          {sending ? '正在发送…' : '发送留言'}
        </button>
        <span className={`guestbook__hint${state === 'error' ? ' is-error' : ''}${state === 'done' ? ' is-done' : ''}`}>
          {hint}
        </span>
      </div>
    </form>
  )
}
