# -*- coding: utf-8 -*-
"""
韦丁玉 · 建筑作品集 PDF 生成器（精华版 16 页 / A4 竖版）
流程：压缩选中图纸 → 拼版 HTML → Chrome 无头打印 → PDF
重跑：python tools/make_pdf.py
"""
import os, glob, shutil, subprocess
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PUB = os.path.join(ROOT, 'public', 'media')
OUT = os.path.join(ROOT, 'build_pdf')
MEDIA = os.path.join(OUT, 'media')
CHROME = r'C:\Program Files\Google\Chrome\Application\chrome.exe'

# ---------------- 选图与说明 ----------------
# (相对 public/media 的路径, 图注)
ELDERLY_INTRO = ('社区嵌入式综合养老服务中心',
 '养老建筑 · 全案设计', '2025',
 '从前期调研、功能策划到方案深化与展板表达的全流程设计。基地位于城市旧居住区内部，'
 '设计关注老年群体的日常动线与无障碍细节，把“被照顾的空间”重新组织为“愿意生活的地方”。')
HIGHRISE_INTRO = ('城市高层商业办公综合体',
 '高层建筑 · 全案设计', '2025',
 '商业与办公复合功能的高层综合体方案。设计从城市界面与塔形体量的关系入手，'
 '以退台与架空回应场地，完成从概念生成到全套表达图纸的完整推演。')
AGING_INTRO = ('适老化建筑外立面改造装置',
 '东北三省适老化设计竞赛 · 省级三等奖', '2025',
 '面向东北严寒地区既有住宅的立面改造装置设计。负责外立面装置设计与整体建筑建模，'
 '以模块化种植构件为载体，让老化立面在四季中重新参与居住生活。')

# 每页 = dict(kind=..., ...)，kind 决定渲染函数
PAGES = [
  dict(kind='cover'),
  dict(kind='resume'),
  # ---- 项目一 养老中心 ----
  dict(kind='pintro', no='01', meta=ELDERLY_INTRO,
       hero=('projects/elderly/cover-alt.jpg', '整体鸟瞰 · 建筑以退台体量回应城市界面'),
       second=('projects/elderly/g01.jpg', '方案效果 · 把养老中心放回日常生活的肌理')),
  dict(kind='gallery', no='01', title='设计策略与体量生成',
       items=[('projects/elderly/g04.jpg', '总平面与体量生成'),
              ('projects/elderly/g02.jpg', '设计策略 · 从“隔离管理”到“共生共享”'),
              ('projects/elderly/g03.jpg', '布局分配与交通灵活性 · 三类人群动线分流')]),
  dict(kind='plans', no='01', title='平面与剖面',
       pair=[('projects/elderly/g05.jpg', '一层平面 · 日照最好的南向留给公共活动'),
             ('projects/elderly/g08.jpg', '四至五层平面 · 廊式布局与护理站布点')],
       wide=('projects/elderly/g13.jpg', '剖面 · 退台形成每层连续的南向日照面')),
  dict(kind='unit', no='01', title='居室单元与空间效果',
       pair=[('projects/elderly/g17.jpg', '居室单元设计 · 亲情化的户型模块'),
             ('projects/elderly/g18.jpg', '居室单元家具配置')],
       big=('projects/elderly/g19.jpg', '空间效果呈现')),
  # ---- 项目二 高层综合体 ----
  dict(kind='pintro2', no='02', meta=HIGHRISE_INTRO,
       hero=('projects/highrise/cover-alt.jpg', '夜景鸟瞰 · 塔楼与裙房的体量关系')),
  dict(kind='gallery2', no='02', title='场地、策略与总平面',
       row1=[('projects/highrise/g04.jpg', '场地分析'),
             ('projects/highrise/g03.jpg', '规划策略')],
       row2=[('projects/highrise/g05.jpg', '方案生成'),
             ('projects/highrise/g06.jpg', '总平面图')]),
  dict(kind='gallery3', no='02', title='效果呈现',
       wide=('projects/highrise/g13.jpg', '沿街人视 · 架空层与城市界面的衔接'),
       pair=[('projects/highrise/g14.jpg', '中庭室内效果'),
             ('projects/highrise/g12.jpg', '塔楼单体夜景')]),
  # ---- 项目三 适老化改造 ----
  dict(kind='pintro3', no='03', meta=AGING_INTRO,
       hero=('projects/aging/g01.jpg', '轴测总览 · 模块化种植装置介入既有立面'),
       mid=('projects/aging/g06.jpg', '庭院人视 · 装置与场地景观的衔接')),
  dict(kind='seasons', no='03', title='装置分解与立面四季',
       wide=('projects/aging/g08.jpg', '改造装置分解轴测 · 模块化构件体系'),
       grid=[('projects/aging/g02.jpg', '春'), ('projects/aging/g03.jpg', '夏'),
             ('projects/aging/g04.jpg', '秋'), ('projects/aging/g05.jpg', '冬')]),
  dict(kind='drawings3', no='03', title='总平面与立面',
       pair=[('projects/aging/g11.jpg', '总平面图'),
             ('projects/aging/g18.jpg', '改造体系爆炸图')],
       wide=('projects/aging/g17.jpg', '立面图 · 装置单元的立面秩序')),
  # ---- OTHERWORKS ----
  dict(kind='other1', title='OTHERWORKS · 绿色建筑与施工图',
       row1=[('projects/otherworks/green/g01.jpg', '绿建设计总览 · 概念生成'),
             ('projects/otherworks/green/g02.jpg', '体量爆炸轴测')],
       row2=[('projects/otherworks/green/g11.jpg', '采光模拟分析'),
             ('projects/otherworks/sgt/g01.jpg', '幼儿园施工图 · 总平面'),
             ('projects/otherworks/sgt/g03.jpg', '幼儿园施工图 · 立面')]),
  dict(kind='other2', title='OTHERWORKS · BIM 建模与幼儿园设计',
       row1=[('projects/otherworks/bim/img2.jpg', 'Revit 异型报告厅建模过程'),
             ('projects/otherworks/kindergarten/g02.jpg', '幼儿园方案体块模型')],
       wide=('projects/otherworks/bim/img4.jpg', '弧形幕墙 Revit 渲染 · 施工工序动画的载体')),
  dict(kind='certs'),
  dict(kind='back'),
]

TOTAL = len(PAGES)

# ---------------- 工具 ----------------
# 页面模板里硬编码引用、但不在 PAGES 字段里的图
EXTRA = ['projects/highrise/g16.jpg', 'wechat-qr.png',
         'certs/cert-bim.jpg', 'certs/cert-green.jpg', 'certs/cert-aging.jpg',
         'certs/cert-ncda.jpg', 'certs/cert-aigc.jpg']

def prep_media():
    """把选中的图压缩进 build_pdf/media（宽或长压到 1600px，q=78）"""
    os.makedirs(MEDIA, exist_ok=True)
    wanted = []
    for p in PAGES:
        for key in ('hero', 'second', 'mid', 'wide', 'big'):
            v = p.get(key)
            if v: wanted.append(v[0])
        for key in ('items', 'pair', 'row1', 'row2', 'grid'):
            for it in p.get(key, []) or []:
                wanted.append(it[0])
    wanted += EXTRA
    wanted = list(dict.fromkeys(wanted))
    total = 0
    for rel in wanted:
        src = os.path.join(PUB, rel)
        dst = os.path.join(MEDIA, rel.replace('/', '_'))
        if os.path.exists(dst):
            total += os.path.getsize(dst); continue
        im = Image.open(src).convert('RGB')
        im.thumbnail((1500, 1500), Image.LANCZOS)
        im.save(dst, 'JPEG', quality=72, optimize=True)
        total += os.path.getsize(dst)
    print(f'媒体压缩完成：{len(wanted)} 张，共 {total/1048576:.1f} MB')
    return {rel: rel.replace('/', '_') for rel in wanted}

def img(rel_map, rel, cap=None, h=None, fit='contain', grow=False):
    cls = 'imgbox' + (' grow' if grow else '')
    style = f'height:{h}mm;' if h else ''
    cap_html = f'<div class="cap">{cap}</div>' if cap else ''
    return (f'<figure class="fig" {f"style={chr(34)}--h:{h}mm{chr(34)}" if h else ""}>'
            f'<div class="{cls}" {f"style={chr(34)}{style}{chr(34)}" if h else ""}>'
            f'<img src="media/{rel_map[rel]}" style="object-fit:{fit}"></div>{cap_html}</figure>')

# ---------------- 页面渲染 ----------------
def hd(i):
    return (f'<header class="hd"><span>韦丁玉 · 建筑作品集</span>'
            f'<span>{i:02d} / {TOTAL}</span></header>')

def r_cover(m):
    toc = ''.join(
        f'<div class="toc-row"><i>{n}</i><b>{t}</b><span>{pg:02d}</span></div>'
        for n, t, pg in [('01', '社区嵌入式综合养老服务中心', 3),
                         ('02', '城市高层商业办公综合体', 7),
                         ('03', '适老化建筑外立面改造装置', 10),
                         ('04', '其他工作成果 · 获奖证书', 13)])
    return f"""
<section class="page cover">
  <div class="cover-band">
    <div class="eyebrow light">PORTFOLIO · 2022 — 2026</div>
    <h1>韦丁玉</h1>
    <div class="en">WEI DINGYU · 建筑设计师</div>
    <div class="intent">建筑学应届生 · 求职意向：建筑设计实习生 / 建筑设计师助理</div>
  </div>
  <div class="cover-mid">
    <div class="hero-title">建筑是容纳生活的容器<br><em>而设计让日常变得郑重</em></div>
    <p class="hero-sub">专注养老建筑、高层综合体与绿色建筑方向，善用从方案推敲、精细建模到汇报表达的全流程设计方法。</p>
  </div>
  <figure class="fig"><div class="imgbox" style="height:74mm">
    <img src="media/{m['projects/elderly/cover-alt.jpg']}" style="object-fit:contain"></div>
    <div class="cap">社区嵌入式综合养老服务中心 · 整体鸟瞰</div></figure>
  <div class="toc">
    <div class="eyebrow">CONTENTS · 内容索引</div>
    {toc}
  </div>
  <div class="cover-foot">
    <div><span class="k">手机</span>{'{'}phone{'}'}</div>
    <div><span class="k">邮箱</span>{'{'}email{'}'}</div>
    <div><span class="k">坐标</span>{'{'}loc{'}'}</div>
  </div>
</section>"""

def r_resume(i, m):
    facts = [('当前身份', '应届毕业生 · 求职建筑设计实习生 / 建筑设计师助理'),
             ('服务方向', '方案设计 / 图纸绘制 / 建筑建模 / 平面设计 / AIGC'),
             ('院校', '大连理工大学城市学院 · 建筑学（五年制本科） · 2027 届'),
             ('坐标', '广西 · 桂林')]
    stats = [('5 年', '建筑学本科训练'), ('4 项', '省级竞赛奖项'),
             ('7+', '完整设计项目'), ('AIGC', '初级创作工程师认证')]
    awards = [('2024', '第五届辽宁省大学生 BIM 应用技能大赛', '省级三等奖'),
              ('2024', '辽宁省第三届大学生绿色建筑创新设计大赛', '省级三等奖'),
              ('2025', '东北三省第六届适老化建筑设计竞赛', '省级三等奖'),
              ('2026', '未来设计师·全国高校数字艺术设计大赛（NCDA）', '辽宁赛区三等奖'),
              ('2026', '工信部 AIGC 初级创作工程师职业能力证书', '职业认证')]
    strengths = [('AI 辅助设计工作流', 'D5、GPT-Image、Banana Pro 等 AIGC 工具辅助方案构思与效果表达'),
                 ('施工图与图纸深化', 'AutoCAD 施工图训练扎实，完成幼儿园平立剖与节点详图'),
                 ('三维建模与方案表达', 'SU / Revit 建模，能把方案从草图推进到可汇报的完整模型'),
                 ('平面设计与汇报表达', 'PS / AI / ID 完成多份竞赛展板，版式克制清晰')]
    rows = ''.join(f'<div class="fact"><span>{a}</span><b>{b}</b></div>' for a, b in facts)
    stat_html = ''.join(f'<div class="stat"><b>{n}</b><span>{l}</span></div>' for n, l in stats)
    aw_html = ''.join(f'<li><i>{y}</i><div><b>{n}</b><span>{lv}</span></div></li>' for y, n, lv in awards)
    st_html = ''.join(f'<li><b>{t}</b><span>{d}</span></li>' for t, d in strengths)
    return f"""
<section class="page">{hd(i)}
 <div class="body cols">
  <div class="col-l">
    <div class="eyebrow">ABOUT ME</div>
    <h2 class="h2">Hi, I am Dingyu!</h2>
    <p class="para">我是韦丁玉，一名五年制建筑学应届毕业生。在校期间系统完成建筑设计、建筑构造、中外建筑史等课程训练，并在养老建筑、高层综合体、绿色建筑与 BIM 方向上完成了多个全案设计与竞赛项目。我习惯从场地与使用者的真实需求出发，用模型与图纸反复推敲方案，也乐于借助 AI 工具拓展设计的可能性。</p>
    <div class="eyebrow" style="margin-top:9mm">教育背景</div>
    {rows}
    <div class="eyebrow" style="margin-top:9mm">个人优势</div>
    <ul class="str-list">{st_html}</ul>
    <div class="chips">{ ''.join(f'<span>{x}</span>' for x in ['AIGC 工作流联动','方案图深化学习','施工图标准化学习']) }</div>
  </div>
  <div class="col-r">
    <div class="stat-grid">{stat_html}</div>
    <div class="eyebrow" style="margin-top:8mm">获奖记录</div>
    <ul class="aw-list">{aw_html}</ul>
    <div class="eyebrow" style="margin-top:7mm">掌握工具</div>
    <div class="chips">{ ''.join(f'<span>{x}</span>' for x in ['SketchUp','Revit','AutoCAD','D5 渲染','Photoshop','Illustrator','InDesign','斯维尔','AIGC 工作流']) }</div>
  </div>
 </div>
</section>"""

def pintro_block(no, meta):
    t, cat, yr, desc = meta
    return (f'<div class="phead"><div class="pno">{no}</div>'
            f'<div><h2 class="h2">{t}</h2>'
            f'<div class="pmeta"><span>{cat}</span><span>{yr}</span>'
            f'<span>全案设计 / 图纸表达</span></div></div></div>'
            f'<p class="para">{desc}</p>')

def r_pintro(i, m, p):
    return f"""<section class="page">{hd(i)}
 <div class="body">
  {pintro_block(p['no'], p['meta'])}
  {img(m, p['hero'][0], p['hero'][1], h=78)}
  <div class="split">
    {img(m, p['second'][0], p['second'][1], h=112)}
    <div class="note"><div class="eyebrow">设计切入点</div>
      <p>以“嵌入”为核心动作：功能上嵌入社区生活圈，空间上嵌入既有肌理，运营上嵌入居家养老服务体系。建筑不再是孤立的设施，而是社区网络中的一个节点。</p>
      <div class="chips" style="margin-top:5mm">{ ''.join(f'<span>{x}</span>' for x in ['方案设计','SU 精细建模','展板制作']) }</div></div>
  </div>
 </div></section>"""

def r_pintro2(i, m, p):
    return f"""<section class="page">{hd(i)}
 <div class="body">
  {pintro_block(p['no'], p['meta'])}
  {img(m, p['hero'][0], p['hero'][1], h=126)}
  <div class="split">
    <div class="note"><div class="eyebrow">设计切入点</div>
      <p>综合体在高密度街区中承担“垂直城市”的角色：裙房延续街道界面并引入商业，塔楼体量经多轮推敲收分，在限高与日照条件中取得办公进深与城市天际线的平衡。</p></div>
    {img(m, 'projects/highrise/g16.jpg', '概念表现 · “城市绿洲”的叙事', h=92)}
  </div>
 </div></section>"""

def r_pintro3(i, m, p):
    return f"""<section class="page">{hd(i)}
 <div class="body">
  {pintro_block(p['no'], p['meta'])}
  {img(m, p['hero'][0], p['hero'][1], h=116)}
  <div class="split">
    <div class="note"><div class="eyebrow">竞赛成果 · 省级三等奖</div>
      <p>装置以模块化种植构件为语言，在既有住宅立面上搭建“可生长的第二层皮”：结构上不破坏原墙体，使用上由居民分户认领，四季呈现不同的立面表情。</p></div>
    {img(m, p['mid'][0], p['mid'][1], h=86)}
  </div>
 </div></section>"""

def r_gallery(i, m, p):
    a, b, c = p['items']
    return f"""<section class="page">{hd(i)}
 <div class="body">
  <div class="ptitle"><span class="pno sm">{p['no']}</span><h3>{p['title']}</h3></div>
  {img(m, a[0], a[1], h=130)}
  <div class="split">{img(m, b[0], b[1], h=92)}{img(m, c[0], c[1], h=92)}</div>
 </div></section>"""

def r_gallery2(i, m, p):
    a, b = p['row1']; c, d = p['row2']
    return f"""<section class="page">{hd(i)}
 <div class="body">
  <div class="ptitle"><span class="pno sm">{p['no']}</span><h3>{p['title']}</h3></div>
  <div class="split">{img(m, a[0], a[1], h=92)}{img(m, b[0], b[1], h=92)}</div>
  <div class="split">{img(m, c[0], c[1], h=118)}{img(m, d[0], d[1], h=118)}</div>
 </div></section>"""

def r_gallery3(i, m, p):
    a, b = p['pair']
    return f"""<section class="page">{hd(i)}
 <div class="body">
  <div class="ptitle"><span class="pno sm">{p['no']}</span><h3>{p['title']}</h3></div>
  {img(m, p['wide'][0], p['wide'][1], h=118)}
  <div class="split">{img(m, a[0], a[1], h=92)}{img(m, b[0], b[1], h=92)}</div>
 </div></section>"""

def r_plans(i, m, p):
    a, b = p['pair']
    return f"""<section class="page">{hd(i)}
 <div class="body">
  <div class="ptitle"><span class="pno sm">{p['no']}</span><h3>{p['title']}</h3></div>
  <div class="split">{img(m, a[0], a[1], h=100)}{img(m, b[0], b[1], h=100)}</div>
  {img(m, p['wide'][0], p['wide'][1], h=110)}
 </div></section>"""

def r_unit(i, m, p):
    a, b = p['pair']
    return f"""<section class="page">{hd(i)}
 <div class="body">
  <div class="ptitle"><span class="pno sm">{p['no']}</span><h3>{p['title']}</h3></div>
  {img(m, p['big'][0], p['big'][1], h=124)}
  <div class="split">{img(m, a[0], a[1], h=92)}{img(m, b[0], b[1], h=92)}</div>
 </div></section>"""

def r_seasons(i, m, p):
    cells = ''.join(img(m, rel, cap, h=57) for rel, cap in p['grid'])
    return f"""<section class="page">{hd(i)}
 <div class="body">
  <div class="ptitle"><span class="pno sm">{p['no']}</span><h3>{p['title']}</h3></div>
  {img(m, p['wide'][0], p['wide'][1], h=98)}
  <div class="seasons two">{cells}</div>
 </div></section>"""

def r_drawings3(i, m, p):
    a, b = p['pair']
    return f"""<section class="page">{hd(i)}
 <div class="body">
  <div class="ptitle"><span class="pno sm">{p['no']}</span><h3>{p['title']}</h3></div>
  <div class="split">{img(m, a[0], a[1], h=110)}{img(m, b[0], b[1], h=110)}</div>
  {img(m, p['wide'][0], p['wide'][1], h=54)}
  <div class="note"><p>改造在保持原结构不变的前提下进行：装置构件工厂预制、现场干挂，种植单元由居民分户养护，让外立面从“建成即定型”变成“随季节与使用者持续生长”。</p></div>
 </div></section>"""

def r_other1(i, m, p):
    a, b = p['row1']; c, d, e = p['row2']
    return f"""<section class="page">{hd(i)}
 <div class="body">
  <div class="ptitle"><h3>{p['title']}</h3></div>
  <div class="split">{img(m, a[0], a[1], h=100)}{img(m, b[0], b[1], h=100)}</div>
  <div class="split three">{img(m, c[0], c[1], h=96)}{img(m, d[0], d[1], h=96)}{img(m, e[0], e[1], h=96)}</div>
  <div class="chips"><span>斯维尔采光模拟</span><span>绿建策略</span><span>AutoCAD 施工图</span></div>
 </div></section>"""

def r_other2(i, m, p):
    a, b = p['row1']
    return f"""<section class="page">{hd(i)}
 <div class="body">
  <div class="ptitle"><h3>{p['title']}</h3></div>
  <div class="split">{img(m, a[0], a[1], h=86)}{img(m, b[0], b[1], h=86)}</div>
  {img(m, p['wide'][0], p['wide'][1], h=106)}
  <div class="chips"><span>Revit 异型建模</span><span>施工动画</span><span>幼儿园全案设计</span></div>
 </div></section>"""

CERTS = [('cert-bim.jpg', '2024 · 辽宁省大学生 BIM 应用技能大赛', '省级三等奖'),
         ('cert-green.jpg', '2024 · 辽宁省绿色建筑创新设计大赛', '省级三等奖'),
         ('cert-aging.jpg', '2025 · 东北三省适老化建筑设计竞赛', '省级三等奖'),
         ('cert-ncda.jpg', '2026 · 未来设计师 NCDA 文创赛道', '辽宁赛区三等奖'),
         ('cert-aigc.jpg', '2026 · 工信部 AIGC 创作工程师', '职业认证')]

def r_certs(i, m):
    first = img(m, 'certs/' + CERTS[0][0], f'{CERTS[0][1]} · {CERTS[0][2]}', h=72)
    grid = ''.join(img(m, 'certs/' + c[0], f'{c[1]} · {c[2]}', h=80) for c in CERTS[1:])
    return f"""<section class="page">{hd(i)}
 <div class="body">
  <div class="ptitle"><h3>获奖证书</h3></div>
  {first}
  <div class="cert-grid">{grid}</div>
 </div></section>"""

def r_back(m):
    return f"""
<section class="page back">
  <div class="eyebrow light">THANKS FOR WATCHING</div>
  <h2 class="back-title">期待与您一起<br><em>把日常变得郑重</em></h2>
  <div class="back-split">
    <div class="back-info">
      <div><span class="k">手机</span>{'{'}phone{'}'}</div>
      <div><span class="k">邮箱</span>{'{'}email{'}'}</div>
      <div><span class="k">坐标</span>{'{'}loc{'}'}</div>
      <div><span class="k">作品集</span>xiapian-architectral.com</div>
    </div>
    <figure class="qr"><img src="media/{m['wechat-qr.png']}"><figcaption>微信</figcaption></figure>
  </div>
  <div class="back-foot">韦丁玉 · 建筑设计师 · 2026</div>
</section>"""

RENDER = {'cover': r_cover, 'resume': r_resume, 'pintro': r_pintro, 'pintro2': r_pintro2,
          'pintro3': r_pintro3, 'gallery': r_gallery, 'gallery2': r_gallery2,
          'gallery3': r_gallery3, 'plans': r_plans, 'unit': r_unit, 'seasons': r_seasons,
          'drawings3': r_drawings3, 'other1': r_other1, 'other2': r_other2,
          'certs': r_certs, 'back': r_back}

CSS = """
@page { size: A4 portrait; margin: 0; }
:root{ --bg:#f7f4ef; --ink:#2e2925; --soft:#4a443d; --brown:#6e5138;
  --deep:#3e362e; --muted:#8a8078; --line:rgba(46,41,37,.16); --sand:#c9b48e; }
*{margin:0;padding:0;box-sizing:border-box}
body{font-family:'Microsoft YaHei','PingFang SC',sans-serif;color:var(--ink);font-size:9.5pt;line-height:1.7}
.page{width:210mm;height:297mm;position:relative;page-break-after:always;overflow:hidden;background:var(--bg)}
.page:last-child{page-break-after:auto}
.hd{position:absolute;top:8mm;left:14mm;right:14mm;display:flex;justify-content:space-between;
    font-size:7pt;color:var(--muted);letter-spacing:.08em;padding-bottom:2.5mm;border-bottom:.3mm solid var(--line)}
.body{position:absolute;top:17mm;left:14mm;right:14mm;bottom:12mm;display:flex;flex-direction:column;gap:5mm}
.fig{display:flex;flex-direction:column;gap:1.6mm}
.fig[style*="--h"]{height:var(--h)} .fig[style*="--h"] .imgbox{flex:1}
.imgbox{background:#fff;border:.3mm solid var(--line);border-radius:1.6mm;overflow:hidden}
.imgbox img{width:100%;height:100%;display:block}
.cap{font-size:7pt;color:var(--muted);letter-spacing:.02em}
.eyebrow{font-size:7pt;letter-spacing:.22em;color:var(--brown);font-weight:bold}
.eyebrow.light{color:var(--sand)}
.h2{font-size:19pt;line-height:1.3;margin-top:1.5mm}
.para{font-size:9pt;color:var(--soft);text-align:justify}
.split{display:flex;gap:5mm;align-items:flex-start}
.split>figure{flex:1;min-width:0}
.split.three>figure{flex:1}
.note{flex:1;background:var(--bg);border-left:.8mm solid var(--brown);padding:4mm 5mm;border-radius:0 1.6mm 1.6mm 0}
.note p{font-size:8.5pt;color:var(--soft)}
.phead{display:flex;gap:6mm;align-items:flex-start}
.pno{font-size:34pt;font-weight:bold;color:var(--brown);line-height:1;opacity:.9}
.pno.sm{font-size:16pt}
.pmeta{display:flex;gap:6mm;font-size:8pt;color:var(--muted);margin-top:2mm}
.ptitle{display:flex;gap:4mm;align-items:baseline;border-bottom:.4mm solid var(--line);padding-bottom:2.5mm}
.ptitle h3{font-size:13pt;color:var(--deep)}
.chips{display:flex;gap:3mm;flex-wrap:wrap}
.chips span{font-size:7.5pt;color:var(--brown);border:.3mm solid var(--brown);border-radius:99px;padding:.8mm 3.5mm}
.seasons{display:grid;grid-template-columns:repeat(4,1fr);gap:4mm}
.seasons.two{grid-template-columns:repeat(2,1fr)}
.toc{margin:7mm 14mm 0}
.toc-row{display:flex;align-items:baseline;gap:5mm;padding:2.8mm 1mm;border-bottom:.3mm solid var(--line)}
.toc-row i{font-style:normal;font-size:9pt;color:var(--brown);font-weight:bold;min-width:9mm}
.toc-row b{font-size:10pt;color:var(--deep);font-weight:normal;flex:1}
.toc-row span{font-size:8pt;color:var(--muted)}
.cert-grid{display:grid;grid-template-columns:repeat(4,1fr);gap:4mm}
.cover{display:flex;flex-direction:column;padding:0 0 12mm}
.cover-band{background:var(--deep);color:#f7f4ef;padding:16mm 16mm 10mm}
.cover-band h1{font-size:34pt;letter-spacing:.14em;margin-top:3mm}
.cover-band .en{font-size:9pt;letter-spacing:.28em;color:var(--sand);margin-top:1.5mm}
.cover-band .intent{font-size:8.5pt;color:rgba(247,244,239,.75);margin-top:5mm}
.cover-mid{padding:9mm 16mm 0}
.hero-title{font-size:17pt;line-height:1.55;color:var(--deep);font-weight:bold}
.hero-title em{font-style:normal;color:var(--brown)}
.hero-sub{font-size:8.5pt;color:var(--muted);margin-top:3mm}
.cover .fig{margin:6mm 14mm 0}
.cover-foot{margin:auto 14mm 0;padding-top:4mm;border-top:.4mm solid var(--line);
  display:flex;justify-content:space-between;font-size:8.5pt;color:var(--soft)}
.k{color:var(--muted);font-size:7.5pt;margin-right:2.5mm}
.cols{flex-direction:row;gap:7mm}
.col-l{flex:1.35;min-width:0;display:flex;flex-direction:column;gap:3mm}
.col-r{flex:1;min-width:0;display:flex;flex-direction:column;gap:3mm}
.fact{display:flex;gap:4mm;font-size:8.5pt;padding:2.6mm 0;border-bottom:.25mm solid var(--line)}
.fact span{color:var(--muted);min-width:20mm}
.fact b{font-weight:normal;color:var(--soft)}
.str-list li{padding:3.6mm 0;border-bottom:.25mm solid var(--line)}
.str-list b{display:block;font-size:9.5pt;color:var(--deep)}
.str-list span{font-size:8pt;color:var(--muted)}
.aw-list li{display:flex;gap:3.5mm;padding:3.4mm 0;border-bottom:.25mm solid var(--line)}
.aw-list i{font-style:normal;font-size:8pt;color:var(--brown);min-width:9mm;padding-top:.6mm}
.aw-list b{display:block;font-size:8.5pt;color:var(--soft);font-weight:normal;line-height:1.45}
.aw-list span{font-size:7.5pt;color:var(--brown)}
.stat-grid{display:grid;grid-template-columns:1fr 1fr;gap:3.5mm}
.stat{background:#fff;border:.3mm solid var(--line);border-radius:2mm;padding:5.5mm 4mm;text-align:center}
.stat b{display:block;font-size:15pt;color:var(--brown)}
.stat span{font-size:7.5pt;color:var(--muted)}
.back{background:var(--deep);color:#f7f4ef;display:flex;flex-direction:column;padding:22mm 18mm}
.back-title{font-size:23pt;line-height:1.5;margin-top:4mm}
.back-title em{font-style:normal;color:var(--sand)}
.back-split{display:flex;gap:10mm;margin-top:16mm;align-items:flex-start}
.back-info{flex:1;font-size:9.5pt;display:flex;flex-direction:column;gap:3.5mm}
.back-info .k{color:var(--sand)}
.qr{width:34mm;text-align:center}
.qr img{width:100%;border-radius:1.6mm;background:#fff;padding:1.5mm}
.qr figcaption{font-size:7.5pt;color:var(--sand);margin-top:1.5mm}
.back-foot{margin-top:auto;font-size:8pt;color:rgba(247,244,239,.55);letter-spacing:.1em}
.aw{display:flex;flex-direction:column}
.aw i{font-style:normal;font-size:7pt;color:var(--brown)}
.aw b{font-size:7.5pt;color:var(--soft);font-weight:normal;line-height:1.4}
.aw span{font-size:7pt;color:var(--brown)}
"""

INFO = {'phone': '15676242693', 'email': '3997594907@qq.com', 'loc': '广西 · 桂林'}

def build_html(m):
    parts = []
    for i, p in enumerate(PAGES, 1):
        kind = p['kind']
        if kind == 'resume': parts.append(r_resume(i, m))
        elif kind == 'certs': parts.append(r_certs(i, m))
        elif kind in ('cover', 'back'): parts.append(RENDER[kind](m))
        else: parts.append(RENDER[kind](i, m, p))
    html = ('<!doctype html><html lang="zh-CN"><head><meta charset="utf-8">'
            '<title>韦丁玉 · 建筑作品集</title><style>' + CSS + '</style></head><body>'
            + ''.join(parts) + '</body></html>')
    html = html.replace('{phone}', INFO['phone']).replace('{email}', INFO['email']).replace('{loc}', INFO['loc'])
    path = os.path.join(OUT, 'index.html')
    with open(path, 'w', encoding='utf-8') as f:
        f.write(html)
    print('HTML 生成完成：', path)
    return path

def print_pdf(html_path):
    pdf = os.path.join(OUT, 'weidingyu-portfolio-2026.pdf')
    if os.path.exists(pdf): os.remove(pdf)
    url = 'file:///' + html_path.replace('\\', '/')
    cmd = [CHROME, '--headless', '--disable-gpu', '--no-pdf-header-footer',
           '--virtual-time-budget=30000', f'--print-to-pdf={pdf}', url]
    subprocess.run(cmd, capture_output=True, text=True, timeout=180)
    size = os.path.getsize(pdf) / 1048576
    # 投递用正式文件名（放在项目根目录，好找）
    final = os.path.join(ROOT, '韦丁玉-建筑设计实习-作品集-2026.pdf')
    shutil.copyfile(pdf, final)
    print(f'PDF 生成完成：{pdf}  {size:.1f} MB')
    print(f'投递版：{final}')
    return final

def main():
    m = prep_media()
    html = build_html(m)
    print_pdf(html)

if __name__ == '__main__':
    main()
