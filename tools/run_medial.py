"""中轴 v2 运行器：生成 chain 数据 + 检查图 + 模拟动画的关键帧。"""
import json
import os
import re
import sys

import numpy as np
from PIL import Image, ImageDraw

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from centerline import path_to_polylines, rdp, to_cubic_path  # noqa: E402
from medial import _polylen, extract_chains  # noqa: E402

HERE = os.path.dirname(os.path.abspath(__file__))
SRC = r'C:/Users/26816/Desktop/时尚小垃圾/开屏动画图案-01.svg'


def load_ds():
    s = open(SRC, encoding='utf-8').read()
    return re.findall(r'<path[^>]*?\sd="([^"]+)"', s, re.S)


def main():
    ds = load_ds()
    strokes = []
    total_len = 0.0
    for i, d in enumerate(ds):
        polys = sorted(path_to_polylines(d), key=_polylen, reverse=True)
        ring = np.asarray(polys[0], dtype=float)
        chains = extract_chains(ring)
        for c in chains:
            c['simp'] = rdp(c['pts'], eps=max(0.55, c['width'] * 0.09))
            if len(c['simp']) < 2:
                c['simp'] = c['pts']
            c['len'] = _polylen(c['simp'])
            c['d'] = to_cubic_path(c['simp'])
        cov = sum(c['len'] for c in chains)
        total_len += cov
        strokes.append({'ring': ring, 'chains': chains})
        print(f'[{i+1:>2}] chains={len(chains):>2}  覆盖长度={cov:7.1f}  '
              f'宽度范围={min([c["width"] for c in chains], default=0):5.1f}~{max([c["width"] for c in chains], default=0):5.1f}')

    print(f'\n总笔路长度 {total_len:.0f}')

    # 全局匀速：先算每条 chain 的时间窗
    WRITE = 1.7  # 秒，起笔前留 0.25，收笔后接文字
    t = 0.0
    for st in strokes:
        for c in st['chains']:
            c['dur'] = max(0.06, WRITE * c['len'] / total_len)
            c['t0'] = t
            t += c['dur']
    print(f'书写总时长 {t:.2f}s + 起笔 0.25s')

    allp = np.vstack([st['ring'] for st in strokes])
    x0, y0 = allp.min(axis=0)
    x1, y1 = allp.max(axis=0)

    def make_canvas(W, H, pad=30):
        k = min((W - 2 * pad) / (x1 - x0), (H - 2 * pad) / (y1 - y0))
        ox = pad + ((W - 2 * pad) - (x1 - x0) * k) / 2
        oy = pad + ((H - 2 * pad) - (y1 - y0) * k) / 2
        sc = lambda p: (np.asarray(p, dtype=float) - [x0, y0]) * k + [ox, oy]
        return sc, k

    # ---- 检查图：底=墨迹区域（淡棕），上层=chain 白线 ----
    W = H = 900
    sc, k = make_canvas(W, H)
    img = Image.new('RGB', (W, H), '#2b2622')
    dr = ImageDraw.Draw(img, 'RGBA')
    for st in strokes:
        rp = sc(st['ring'])
        dr.polygon([tuple(p) for p in rp] + [tuple(rp[0])], fill='#8a6a4855')
    for st in strokes:
        for c in st['chains']:
            pts = sc(c['simp'])
            dr.line([tuple(p) for p in pts], fill='#f6f2ec',
                    width=max(2, int(round(c['width'] * k))), joint='curve')
    img.save(os.path.join(HERE, 'medial-check.png'))

    # ---- 关键帧模拟 ----
    FR = [(0.2, 'f1'), (0.5, 'f2'), (0.8, 'f3'), (1.01, 'f4')]
    TW = 420
    scf, kf = make_canvas(TW, TW * 2, pad=24)
    sheet = Image.new('RGB', (TW * len(FR), TW * 2), '#241f1b')
    for fi, (frac, _) in enumerate(FR):
        t_now = 0.25 + frac * WRITE
        tile = Image.new('RGB', (TW, TW * 2), '#241f1b')
        dr = ImageDraw.Draw(tile, 'RGBA')
        for st in strokes:
            rp = scf(st['ring'])
            dr.polygon([tuple(p) for p in rp] + [tuple(rp[0])], fill='#8a6a4833')
        for st in strokes:
            for c in st['chains']:
                if t_now <= c['t0']:
                    continue
                f = min(1.0, (t_now - c['t0']) / c['dur'])
                pts = scf(c['simp'])
                npt = max(2, int(len(pts) * f))
                seg = pts[:npt]
                dr.line([tuple(p) for p in seg], fill='#f6f2ec',
                        width=max(2, int(round(c['width'] * kf))), joint='curve')
        sheet.paste(tile, (fi * TW, 0))
    sheet.save(os.path.join(HERE, 'medial-frames.png'))

    # ---- 导出 js ----
    out = {'viewBox': f'{x0:.1f} {y0:.1f} {x1 - x0:.1f} {y1 - y0:.1f}',
           't0offset': 0.25, 'write': WRITE, 'strokes': []}
    for st in strokes:
        out['strokes'].append({
            'region': None,  # 原始轮廓 d 直接从源 svg 拿
            'chains': [{'d': c['d'], 'w': round(c['width'], 1),
                        't0': round(0.25 + c['t0'], 2), 'dur': round(c['dur'], 2)}
                       for c in st['chains']],
        })
    out['regions'] = [re.sub(r'\s+', ' ', d).strip() for d in ds]
    jp = os.path.join(HERE, 'ink.json')
    json.dump(out, open(jp, 'w', encoding='utf-8'), ensure_ascii=False)
    print('数据 →', jp, f'({os.path.getsize(jp) / 1024:.0f} KB)')


if __name__ == '__main__':
    main()
