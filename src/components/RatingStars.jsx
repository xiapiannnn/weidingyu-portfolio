import PeekRating from './PeekRating.jsx'

// 评分星星的单一配置来源：PC 上挂在吉祥物下方，手机上收进留言卡片里显示，
// 两处共用同一套外观与文案，改配置只改这一处。
export default function RatingStars({ value = 0, onChange }) {
  return (
    <PeekRating
      count={5}
      shape="star"
      labels={['就那样吧', '还行', '不错哦', '很棒', '超级喜欢！']}
      activeColor="#f5b400"
      idleColor="rgba(246, 242, 236, 0.32)"
      tipColor="#3e362e"
      tipTextColor="#f6f2ec"
      size={30}
      lift={8}
      magnify={1.2}
      defaultValue={value}
      onChange={onChange}
      ariaLabel="为这个作品集打分"
    />
  )
}
