"""栅格骨架 v3 运行器：生成 chain 数据 + 检查图 + 动画关键帧模拟 + ink.json"""
import json
import os
import re
import sys

import numpy as np
from PIL import Image, ImageDraw

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from centerline import rdp, to_cubic_path  # noqa: E402
from raster_skel import order_chains, stroke_chains  # noqa: E402

HERE = os.path.dirname(os.path.abspath(__file__))
SRC = r'C:/Users/26816/Desktop/时尚小垃圾/开屏动画图案-01.svg'
SCALE = 2.0
WRITE = 1.7
T0 = 0.25


def load_ds():
    s = open(SRC, encoding='utf-8').read()
    return re.findall(r'<path[^>]*?\sd="([^"]+)"', s, re.S)


def main():
    ds = load_ds()
    strokes = []
    for i, d in enumerate(ds):
        from centerline import path_to_polylines
        from medial import _polylen
        ring = np.asarray(sorted(path_to_polylines(d), key=_polylen, reverse=True)[0], dtype=float)
        chains = stroke_chains(ring, scale=SCALE)
        total = sum(c['len'] for c in chains)
        print(f'[{i+1:>2}] chains={len(chains):>2}  总长={total:7.1f}  '
              f'宽={min([c["width"] for c in chains], default=0):5.1f}~{max([c["width"] for c in chains], default=0):5.1f}')
        strokes.append({'ring': d, 'chains': chains})

    grand = sum(c['len'] for st in strokes for c in st['chains'])
    print(f'\n全部链总长 {grand:.0f} → 书写 {WRITE}s，起笔 {T0}s')

    t = 0.0
    for st in strokes:
        for c in st['chains']:
            c['dur'] = max(0.05, WRITE * c['len'] / grand)
            c['t0'] = t
            t += c['dur']

    # 收集几何
    allpts = []
    simplified = []
    for st in strokes:
        sc = []
        for c in st['chains']:
            simp = rdp(c['pts'], eps=min(2.2, max(0.6, c['width'] * 0.045)))
            if len(simp) < 2:
                simp = c['pts']
            sc.append({'simp': simp, 'width': c['width'], 't0': c['t0'], 'dur': c['dur']})
            allpts.append(simp)
        simplified.append(sc)
    allp = np.vstack(allpts)
    x0, y0 = allp.min(axis=0)
    x1, y1 = allp.max(axis=0)
    pad_all = 40
    # 包围盒往外扩一点，避免贴边
    ext = 0.02 * max(x1 - x0, y1 - y0)
    x0 -= ext; y0 -= ext; x1 += ext; y1 += ext

    def make(W, H, pad):
        k = min((W - 2 * pad) / (x1 - x0), (H - 2 * pad) / (y1 - y0))
        ox = pad + ((W - 2 * pad) - (x1 - x0) * k) / 2
        oy = pad + ((H - 2 * pad) - (y1 - y0) * k) / 2
        return lambda p: (np.asarray(p, dtype=float) - [x0, y0]) * k + [ox, oy], k

    # 检查图
    W = H = 880
    sc, k = make(W, H, 30)
    img = Image.new('RGB', (W, H), '#2b2622')
    dr = ImageDraw.Draw(img)
    for st, scl in zip(strokes, simplified):
        pass
    # 用原始轮廓填充做底（近似墨迹）
    from raster_skel import rasterize
    from centerline import path_to_polylines
    from medial import _polylen
    for st in strokes:
        polys = sorted(path_to_polylines(st['ring']), key=_polylen, reverse=True)
        ring = np.asarray(polys[0], dtype=float)
        rp = sc(ring)
        dr.polygon([tuple(p) for p in rp] + [tuple(rp[0])], fill='#8a6a48')
    for scl in simplified:
        for c in scl:
            pts = sc(c['simp'])
            dr.line([tuple(p) for p in pts], fill='#2034ff',
                    width=max(1, int(round(c['width'] * k))), joint='curve')
    img.save(os.path.join(HERE, 'raster-check.png'))

    # 关键帧
    FR = [0.15, 0.4, 0.7, 1.0]
    TW = 300
    scf, kf = make(TW, TW * 2, 22)
    sheet = Image.new('RGB', (TW * len(FR), TW * 2), '#241f1b')
    for fi, frac in enumerate(FR):
        t_now = T0 + frac * WRITE
        tile = Image.new('RGB', (TW, TW * 2), '#241f1b')
        dr = ImageDraw.Draw(tile)
        for st in strokes:
            polys = sorted(path_to_polylines(st['ring']), key=_polylen, reverse=True)
            ring = np.asarray(polys[0], dtype=float)
            rp = scf(ring)
            dr.polygon([tuple(p) for p in rp] + [tuple(rp[0])], fill='#3d322a')
        for scl in simplified:
            for c in scl:
                if t_now <= c['t0']:
                    continue
                f = min(1.0, (t_now - c['t0']) / c['dur'])
                pts = scf(c['simp'])
                npt = max(2, int(round(len(pts) * f)))
                dr.line([tuple(p) for p in pts[:npt]], fill='#f6f2ec',
                        width=max(2, int(round(c['width'] * kf))), joint='curve')
        sheet.paste(tile, (fi * TW, 0))
    sheet.save(os.path.join(HERE, 'raster-frames.png'))
    print('检查图 → raster-check.png（底=墨迹,蓝=链）  关键帧 → raster-frames.png')

    out = {
        'viewBox': f'{x0:.1f} {y0:.1f} {x1 - x0:.1f} {y1 - y0:.1f}',
        't0': T0, 'write': WRITE,
        'strokes': [
            {'chains': [{'d': to_cubic_path(c['simp']), 'w': round(c['width'], 1),
                         't0': round(T0 + c['t0'], 2), 'dur': round(c['dur'], 2)}
                        for c in scl]}
            for scl in simplified
        ],
        'regions': [re.sub(r'\s+', ' ', d).strip() for d in ds],
    }
    jp = os.path.join(HERE, 'ink.json')
    json.dump(out, open(jp, 'w', encoding='utf-8'), ensure_ascii=False)
    print('数据 → ink.json', f'({os.path.getsize(jp) / 1024:.0f} KB)')


if __name__ == '__main__':
    main()
