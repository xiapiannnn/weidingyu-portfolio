// —— 站点内容集中配置：后续替换文案/图片只需改这里 ——

export const profile = {
  name: '韦丁玉',
  nameEn: 'WEI DINGYU',
  role: '建筑设计师',
  tagline: '建筑学应届生 · 求职意向：建筑设计实习生 / 建筑设计师助理',
  // Hero 大标题：两行，第二行走 em 强调色（暖沙色）
  heroTitle: ['建筑是容纳生活的容器', '而设计让日常变得郑重'],
  heroSub: '专注养老建筑、高层综合体与绿色建筑方向，善用从方案推敲、精细建模到汇报表达的全流程设计方法。',
  phone: '15676242693',
  email: '3997594907@qq.com',
  location: '广西 · 桂林',
  education: '大连理工大学城市学院 · 建筑学（五年制本科） · 2027 届',
  // 打招呼式标题（个人经历区，参考 WORK EXPERIENCE 版式）
  greeting: 'Hi, I am Dingyu!',
  intro:
    '我是韦丁玉，一名五年制建筑学应届毕业生。在校期间系统完成建筑设计、建筑构造、中外建筑史等课程训练，并在养老建筑、高层综合体、绿色建筑与 BIM 方向上完成了多个全案设计与竞赛项目。我习惯从场地与使用者的真实需求出发，用模型与图纸反复推敲方案，也乐于借助 AI 工具拓展设计的可能性。',
  stats: [
    { num: '5 年', label: '建筑学本科训练' },
    { num: '4 项', label: '省级竞赛奖项' },
    { num: '7+', label: '完整设计项目' },
    { num: 'AIGC', label: '初级创作工程师认证' },
  ],
}

// —— 个人经历区信息网格（两列 label / value，参考 WORK EXPERIENCE 版式）——
export const aboutFacts = [
  { label: '当前身份', value: '应届毕业生 · 求职建筑设计实习生 / 建筑设计师助理' },
  { label: '服务方向', value: '方案设计 / 图纸绘制 / 建筑建模 / 平面设计 / AIGC' },
  { label: '手机', value: profile.phone, href: `tel:${profile.phone}` },
  { label: '邮箱', value: profile.email, href: `mailto:${profile.email}` },
  { label: '坐标', value: profile.location },
  { label: '院校', value: '大连理工大学城市学院 · 建筑学（五年制本科）' },
]

// —— 进行中的事情（胶囊标签）——
export const ongoing = ['AIGC 工作流联动', '方案图深化学习', '施工图标准化学习']

export const projects = [
  {
    id: 'elderly-center',
    title: '社区嵌入式综合养老服务中心',
    category: '养老建筑 · 全案设计',
    year: '2025',
    desc: '从前期调研、功能策划到方案深化与展板表达的全流程设计，关注老年群体的日常动线与无障碍细节。',
    tags: ['方案设计', 'SU 精细建模', '展板制作'],
    tone: 'warm',
    size: 'wide',
    // 真实作品图；imagePos 控制裁切取景（object-position），缺省取中间
    image: '/media/projects/p1-elderly.jpg',
    imagePos: 'center 72%',
    // 封面轮换的第二张（与 image 轮流播放）；裁切取向：保留下半、裁掉上半
    coverAlt: '/media/projects/elderly/cover-alt.jpg',
    coverAltPos: 'center bottom',
    // 2026-11 新版展板 7 张 + 后面追加 6 张效果图，共 13 张。
    // g01~g07：封面 → 场地/总平 → 首二层平面 → 三层/庭院 → 剖面 → 立面/居室 → 轴测
    // g08~g13：人视外观 → 鸟瞰 → 病房室内 → 庭院活动 → 中庭 → 夜景庭院
    // 旧版 20 张仍留在 public/media/projects/elderly/ 不动，要回滚只改这一行。
    gallery: Array.from({ length: 13 }, (_, i) => `/media/projects/elderly-2026/g${String(i + 1).padStart(2, '0')}.jpg`),
  },
  {
    id: 'highrise',
    title: '城市高层商业办公综合体',
    category: '高层建筑 · 全案设计',
    year: '2025',
    desc: '商业、办公复合功能的高层综合体方案，推敲塔形体量与城市界面的关系，完成全套表达图纸。',
    tags: ['体量推敲', ' Revit 基础建模', '图纸表达'],
    tone: 'gray',
    size: 'tall',
    image: '/media/projects/p2-highrise.jpg',
    imagePos: 'center',
    // 封面轮换的第二张（夜景鸟瞰）
    coverAlt: '/media/projects/highrise/cover-alt.jpg',
    coverAltPos: 'center',
    // 2026-11 整套换成新版 11 张（封面展板 → 图纸 → 效果图 → 剖透视收尾）。
    // 旧版 16 张仍留在 public/media/projects/highrise/，要回滚只改这一行。
    // 项目卡封面 image / coverAlt 按用户要求保持不动。
    gallery: Array.from({ length: 11 }, (_, i) => `/media/projects/highrise-2026/g${String(i + 1).padStart(2, '0')}.jpg`),
  },
  {
    id: 'aging-adaptation',
    title: '适老化建筑外立面改造装置',
    category: '东北三省适老化设计竞赛 · 省级三等奖',
    year: '2025',
    desc: '负责外立面改造装置设计与整体建筑建模，并完成竞赛展板图纸制作。',
    tags: ['立面改造', '整体建模', '竞赛获奖'],
    tone: 'brown',
    size: '',
    image: '/media/projects/p3-aging.jpg',
    imagePos: 'center',
    // 2026-11 局部调整：原前 5 张换成 4 张新版展板（四季渲染 → 封面效果图 → 鸟瞰轴测 → 改造节点），
    // 保留原第 6 / 7 / 9 张（第 9 张是装置 GIF 动画，必须原样引用，不能转 jpg 或重复加水印），
    // 从灯箱里去掉原第 8、10 张，原第 11 张往后全部保留。共 15 张。
    // 旧文件都还在 public/media/projects/aging/，一张没删；项目卡封面 image 按用户要求不动。
    // 要回滚就改回 Array.from({length:18}) 那一行。
    gallery: [
      ...Array.from({ length: 4 }, (_, i) => `/media/projects/aging-2026/g${String(i + 1).padStart(2, '0')}.jpg`),
      '/media/projects/aging/g06.jpg',
      '/media/projects/aging/g07.jpg',
      '/media/projects/aging/g09.gif',
      ...Array.from({ length: 8 }, (_, i) => `/media/projects/aging/g${String(i + 11).padStart(2, '0')}.jpg`),
    ],
  },
]

// —— OTHERWORKS：绿色建筑竞赛、BIM 竞赛、施工图实训、小型案例合并而成的通栏收尾卡片 ——
export const otherworks = {
  eyebrow: '其他工作成果与能力展示 · 2022—2026',
  title: 'OTHERWORKS',
  desc:
    '从斯维尔采光模拟、Revit 异型建模到 AutoCAD 施工图深化，在多次竞赛实战与小组协作中，逐步补全了从性能分析、方案建模到图纸落地的完整工作链路。',
  items: [
    {
      name: '斯维尔软件分析与绿建策略初识',
      detail: '负责斯维尔模拟分析，方案建模 · 省级三等奖（2024）',
      // 点击打开的图纸画廊（绿建思路 → 爆炸图 → 动态采光 → 建筑采光 → 气流组织，按文件名排序）
      gallery: Array.from({ length: 20 }, (_, i) => `/media/projects/otherworks/green/g${String(i + 1).padStart(2, '0')}.jpg`),
    },
    { name: '异型报告厅 BIM 建模与施工动画', detail: 'Revit 异型建模 · 漫游与施工工序动画 · 省级三等奖（2024）',
      // 分析图、建模全景、2、报告厅弧形幕墙建模（Revit 截图）、梁动画、帧、柱动画
      gallery: [
        '/media/projects/otherworks/bim/img1.jpg',
        '/media/projects/otherworks/bim/img2.jpg',
        '/media/projects/otherworks/bim/img4.jpg',
        '/media/projects/otherworks/bim/video-beam.mp4',
        '/media/projects/otherworks/bim/img3.jpg',
        '/media/projects/otherworks/bim/video-column.mp4',
      ] },
    { name: '幼儿园建筑施工图实训', detail: 'AutoCAD 平立剖图纸与节点详图 · 小组协作完成',
      // 施工图图纸 4 张（1 → 22 → 33 → 44，按文件名排序）
      gallery: Array.from({ length: 4 }, (_, i) => `/media/projects/otherworks/sgt/g${String(i + 1).padStart(2, '0')}.jpg`) },
    { name: '幼儿园设计', detail: '幼儿园全案设计',
      // 幼儿园图纸 10 张（1-8 正图 + 2 张效果图，按文件名自然排序）
      gallery: Array.from({ length: 10 }, (_, i) => `/media/projects/otherworks/kindergarten/g${String(i + 1).padStart(2, '0')}.jpg`) },
  ],
  chips: ['斯维尔', 'BIM', 'AutoCAD'],
}

export const strengths = [
  {
    id: 'ai',
    title: 'AI 辅助设计工作流',
    desc: '熟练使用 D5、GPT-Image、Banana Pro 等 AIGC 工具辅助方案构思与效果表达，持有工信部 AIGC 初级创作工程师证书。',
    icon: 'spark',
  },
  {
    id: 'drawing',
    title: '施工图与图纸深化',
    desc: 'AutoCAD 施工图绘制训练扎实，完成过幼儿园平立剖图纸与节点详图，熟悉图纸规范与深化流程。',
    icon: 'ruler',
  },
  {
    id: 'modeling',
    title: '三维建模与方案表达',
    desc: '熟练使用建模软件制作，能把方案从草图快速推进到可汇报的完整模型。',
    icon: 'cube',
  },
  {
    id: 'visual',
    title: '平面设计与汇报表达',
    desc: 'PS / Illustrator / InDesign 完成多份竞赛展板与汇报文件，版式克制清晰，信息层级分明。',
    icon: 'layout',
  },
]

// 获奖记录：按年份从早到晚排列（2024 → 2026）；cert 指向证书大图（public/media/certs/），替换真实扫描件时保持同名即可
export const awards = [
  { year: '2024', name: '第五届辽宁省大学生 BIM 应用技能大赛', level: '省级三等奖', cert: '/media/certs/cert-bim.jpg' },
  { year: '2024', name: '辽宁省第三届大学生绿色建筑创新设计大赛', level: '省级三等奖', cert: '/media/certs/cert-green.jpg' },
  { year: '2025', name: '东北三省第六届适老化建筑设计竞赛', level: '省级三等奖', cert: '/media/certs/cert-aging.jpg' },
  { year: '2026', name: '未来设计师·全国高校数字艺术设计大赛（NCDA）文创产品设计赛道', level: '辽宁赛区三等奖', cert: '/media/certs/cert-ncda.jpg' },
  { year: '2026', name: '工信部 AIGC 初级创作工程师职业能力证书', level: '职业认证', cert: '/media/certs/cert-aigc.jpg' },
]

// —— Hero 背景视频：换成新素材时替换 public/media/ 下的同名文件即可 ——
// 旧的两版（原片色 natural / 暖棕调色 warm，均为 HEVC 素材）已于 2026-10-08 删除以精简部署包
export const media = {
  heroVideo: '/media/hero.mp4',
  heroPoster: '/media/hero-poster.jpg',
  // 3D 工牌的正面 / 背面卡面（竖版照片，组件内部按 cover 铺满圆角卡面）
  lanyardFront: '/media/lanyard-front.jpg',
  lanyardBack: '/media/lanyard-back.jpg',
}

export const nav = [
  { id: 'home', label: '首页' },
  { id: 'about', label: '关于我' },
  { id: 'works', label: '精选项目' },
  { id: 'book', label: '作品集翻阅' },
  { id: 'strengths', label: '个人优势' },
]
