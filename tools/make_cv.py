# -*- coding: utf-8 -*-
"""
韦丁玉 · 一页简历 CV（A4 竖版，单页）
内容与作品集 PDF 同源同版式，改文案只动下面 DATA 区。
重跑：python tools/make_cv.py
"""
import os, shutil, subprocess
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PUB = os.path.join(ROOT, 'public', 'media')
OUT = os.path.join(ROOT, 'build_pdf')
CHROME = r'C:\Program Files\Google\Chrome\Application\chrome.exe'
AVATAR = 'avatar.png'

# ============ DATA 区：要改内容就改这里 ============
NAME, NAME_EN = '韦丁玉', 'WEI DINGYU'
INTENT = '求职意向：建筑设计实习生 / 建筑设计师助理'
INFO = [
    ('手机', '15676242693'),
    ('邮箱', '3997594907@qq.com'),
    ('坐标', '广西 · 桂林'),
    ('到岗', '可尽快到岗'),          # ← 按实际情况改
]
STATEMENT = ('我是韦丁玉，五年制建筑学应届毕业生。在校期间系统完成建筑设计、建筑构造、中外建筑史等课程训练，'
             '并在养老建筑、高层综合体、绿色建筑与 BIM 方向完成多个全案设计与竞赛项目。'
             '习惯从场地与使用者的真实需求出发，用模型与图纸反复推敲方案；'
             '也乐于借助 AI 工具拓展设计的可能性，探索从概念到表达的完整工作流。')

EDU = [
    ('院校', '大连理工大学城市学院 · 建筑学（五年制本科）· 2027 届'),
    ('主修', '建筑设计 / 建筑构造 / 中外建筑史 / 建筑物理 / 城市规划原理'),
]
# (项目名, 年份·类别, 描述)
PROJECTS = [
    ('社区嵌入式综合养老服务中心', '2025 · 养老建筑 · 全案设计',
     '独立完成前期调研、功能策划、方案深化与展板表达。以退台体量回应城市界面，'
     '将日照最优面让给公共活动，形成每层连续的南向日照面；医护、家属、老人三线动线分流。'),
    ('城市高层商业办公综合体', '2025 · 高层建筑 · 全案设计',
     '从场地分析与城市界面入手推敲塔楼与裙房体量关系，完成由方案生成、总平面'
     '到全套表达图纸的完整推演，含 Revit 基础建模与夜景效果表现。'),
    ('适老化建筑外立面改造装置', '2025 · 东北三省适老化设计竞赛 · 省级三等奖',
     '负责外立面模块化改造装置设计与整体建筑建模。构件工厂预制、现场干挂，'
     '不破坏原结构；立面随四季与使用者持续生长，同步完成竞赛展板。'),
    ('其他项目成果', '2022 — 2026 · 竞赛与实训',
     '绿色建筑设计（斯维尔采光模拟，省级三等奖）· 异型报告厅 BIM 建模与施工工序动画'
     '（省级三等奖）· 幼儿园建筑施工图实训（AutoCAD 平立剖与节点详图）· 幼儿园全案设计'),
]
# (分类, 内容)
SKILLS = [
    ('设计表达', 'SketchUp / D5 渲染'),
    ('工程制图', 'AutoCAD（平立剖·节点详图）/ Revit（异型建模·幕墙）'),
    ('图形排版', 'Photoshop / Illustrator / InDesign'),
    ('性能分析', '斯维尔（采光 · 日照模拟）'),
    ('AI 辅助', 'GPT-Image / Banana Pro 等 AIGC 工作流'),
]
# (年份, 奖项, 等级)
AWARDS = [
    ('2026', '未来设计师·NCDA 数字艺术设计大赛', '辽宁赛区三等奖'),
    ('2026', '工信部 AIGC 初级创作工程师职业能力证书', '职业认证'),
    ('2025', '东北三省第六届适老化建筑设计竞赛', '省级三等奖'),
    ('2024', '辽宁省第三届绿色建筑创新设计大赛', '省级三等奖'),
    ('2024', '辽宁省大学生 BIM 应用技能大赛', '省级三等奖'),
]
SITE = 'xiapian-architectral.com'
# ============================================

CSS = """
@page { size: A4 portrait; margin: 0; }
:root{ --bg:#f7f4ef; --ink:#2e2925; --soft:#4a443d; --brown:#6e5138;
  --deep:#3e362e; --muted:#8a8078; --line:rgba(46,41,37,.16); --sand:#c9b48e; }
*{margin:0;padding:0;box-sizing:border-box}
body{font-family:'Microsoft YaHei','PingFang SC',sans-serif;color:var(--ink);
     font-size:9.2pt;line-height:1.75;-webkit-font-smoothing:antialiased}
.page{width:210mm;height:297mm;position:relative;overflow:hidden;background:var(--bg)}
.band{background:var(--deep);color:#f7f4ef;padding:9mm 14mm 7mm;display:flex;
      justify-content:space-between;align-items:flex-end}
.band h1{font-size:27pt;letter-spacing:.16em;line-height:1.1}
.band .en{font-size:8pt;letter-spacing:.3em;color:var(--sand);margin-top:1.5mm}
.band .intent{font-size:8.5pt;color:rgba(247,244,239,.8);margin-top:2.5mm}
.photo{width:26mm;height:39mm;border-radius:1.5mm;overflow:hidden;border:.5mm solid rgba(247,244,239,.5)}
.photo img{width:100%;height:100%;object-fit:cover;display:block}
.body{position:absolute;top:58mm;left:14mm;right:14mm;bottom:11mm;display:flex;gap:7mm}
.col-l{flex:1.9;min-width:0}
.col-r{flex:1;min-width:0}
.sec{margin-bottom:6mm}
.eyebrow{font-size:7.8pt;letter-spacing:.18em;color:var(--brown);font-weight:bold;
         border-bottom:.35mm solid var(--line);padding-bottom:1.8mm;margin-bottom:3mm}
.stmt{font-size:9.2pt;color:var(--soft);text-align:justify}
.edu div{display:flex;gap:4mm;font-size:9pt;padding:2mm 0}
.edu span{color:var(--muted);min-width:11mm;font-size:8.2pt}
.edu b{font-weight:normal;color:var(--soft)}
.proj{padding:3.2mm 0;border-bottom:.25mm solid rgba(46,41,37,.08)}
.proj:last-child{border-bottom:none}
.proj-top{display:flex;justify-content:space-between;align-items:baseline;gap:3mm}
.proj-top b{font-size:9.8pt;color:var(--deep);font-weight:500}
.proj-top i{font-style:normal;font-size:7.6pt;color:var(--brown);white-space:nowrap}
.proj p{font-size:8.6pt;color:var(--soft);text-align:justify;margin-top:1mm}
.skill{display:flex;gap:3mm;font-size:8.6pt;padding:2mm 0;border-bottom:.25mm solid rgba(46,41,37,.08)}
.skill:last-child{border-bottom:none}
.skill span{color:var(--brown);min-width:16mm;font-size:8.2pt}
.skill b{font-weight:normal;color:var(--soft)}
.aw{padding:2.2mm 0;border-bottom:.25mm solid rgba(46,41,37,.08)}
.aw:last-child{border-bottom:none}
.aw .t{display:flex;justify-content:space-between;gap:2mm;font-size:8.3pt}
.aw .t i{font-style:normal;color:var(--brown);white-space:nowrap}
.aw .t b{font-weight:normal;color:var(--soft)}
.aw .lv{font-size:7.6pt;color:var(--brown);margin-top:.5mm}
.cert{font-size:8.6pt;color:var(--soft);padding:1mm 0}
.info{font-size:8.7pt;padding:2mm 0;border-bottom:.25mm solid rgba(46,41,37,.08)}
.info:last-child{border-bottom:none}
.info span{color:var(--muted);min-width:11mm;font-size:8.2pt;display:inline-block}
.foot{position:absolute;left:14mm;right:14mm;bottom:3mm;display:flex;
      justify-content:space-between;align-items:center;padding-top:2mm;
      border-top:.35mm solid var(--line);font-size:7.8pt;color:var(--muted)}
.foot b{color:var(--brown);font-weight:normal}
"""

def prep_avatar():
    os.makedirs(OUT, exist_ok=True)
    dst = os.path.join(OUT, 'avatar_cv.jpg')
    im = Image.open(os.path.join(PUB, AVATAR)).convert('RGB')
    im.thumbnail((420, 640), Image.LANCZOS)
    im.save(dst, 'JPEG', quality=82, optimize=True)
    return 'avatar_cv.jpg'

def build(av):
    info_html = ''.join(f'<div class="info"><span>{k}</span>{v}</div>' for k, v in INFO)
    edu_html = ''.join(f'<div><span>{k}</span><b>{v}</b></div>' for k, v in EDU)
    proj_html = ''.join(
        f'<div class="proj"><div class="proj-top"><b>{n}</b><i>{m}</i></div><p>{d}</p></div>'
        for n, m, d in PROJECTS)
    skill_html = ''.join(f'<div class="skill"><span>{k}</span><b>{v}</b></div>' for k, v in SKILLS)
    aw_html = ''.join(
        f'<div class="aw"><div class="t"><i>{y}</i><b>{n}</b></div><div class="lv">{lv}</div></div>'
        for y, n, lv in AWARDS)

    return (f'<!doctype html><html lang="zh-CN"><head><meta charset="utf-8">'
            f'<title>{NAME} · 简历</title><style>{CSS}</style></head><body><div class="page">'
            f'<div class="band"><div><h1>{NAME}</h1><div class="en">{NAME_EN}</div>'
            f'<div class="intent">{INTENT}</div></div>'
            f'<div class="photo"><img src="{av}"></div></div>'
            f'<div class="body">'
            f' <div class="col-l">'
            f'  <div class="sec"><div class="eyebrow">个人陈述</div><p class="stmt">{STATEMENT}</p></div>'
            f'  <div class="sec"><div class="eyebrow">教育背景</div><div class="edu">{edu_html}</div></div>'
            f'  <div class="sec"><div class="eyebrow">项目经历</div>{proj_html}</div>'
            f' </div>'
            f' <div class="col-r">'
            f'  <div class="sec"><div class="eyebrow">基本信息</div>{info_html}</div>'
            f'  <div class="sec"><div class="eyebrow">专业技能</div>{skill_html}</div>'
            f'  <div class="sec"><div class="eyebrow">获奖与认证</div>{aw_html}</div>'
            f' </div>'
            f'</div>'
            f'<div class="foot"><span>在线作品集 · <b>{SITE}</b></span>'
            f'<span>{NAME} · 建筑设计师 · 2026</span></div>'
            f'</div></body></html>')

def main():
    av = prep_avatar()
    html = build(av)
    path = os.path.join(OUT, 'cv.html')
    with open(path, 'w', encoding='utf-8') as f:
        f.write(html)
    pdf = os.path.join(OUT, 'weidingyu-cv-2026.pdf')
    if os.path.exists(pdf): os.remove(pdf)
    subprocess.run([CHROME, '--headless', '--disable-gpu', '--no-pdf-header-footer',
                    '--virtual-time-budget=15000', f'--print-to-pdf={pdf}',
                    'file:///' + path.replace('\\', '/')],
                   capture_output=True, text=True, timeout=120)
    final = os.path.join(ROOT, '韦丁玉-建筑设计实习-简历-2026.pdf')
    shutil.copyfile(pdf, final)
    print(f'简历生成完成：{final}  {os.path.getsize(pdf)/1048576:.2f} MB')

if __name__ == '__main__':
    main()
