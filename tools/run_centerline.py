"""跑一遍中心线提取，并把「我们想要的（骨架）」和「原始填色（真迹）」拼成对照图肉眼验收。"""
import json
import os
import re
import sys

import numpy as np
from PIL import Image, ImageDraw

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from centerline import (  # noqa: E402
    centerline_of_ring,
    orient,
    path_to_polylines,
    rdp,
    to_cubic_path,
)

HERE = os.path.dirname(os.path.abspath(__file__))
SRC = r'C:/Users/26816/Desktop/时尚小垃圾/开屏动画图案-01.svg'
OUT_PNG = os.path.join(HERE, 'centerline-check.png')
OUT_JSON = os.path.join(HERE, 'centerline.json')


def load_ds():
    s = open(SRC, encoding='utf-8').read()
    return re.findall(r'<path[^>]*?\sd="([^"]+)"', s, re.S)


def plen(pts):
    pts = np.asarray(pts, dtype=float)
    if len(pts) < 2:
        return 0.0
    return float(np.hypot(np.diff(pts[:, 0]), np.diff(pts[:, 1])).sum())


def main():
    ds = load_ds()
    results = []
    print(f'共 {len(ds)} 条路径，开始提中心线：')
    for i, d in enumerate(ds):
        polys = sorted(path_to_polylines(d), key=plen, reverse=True)
        if not polys:
            continue
        ring = polys[0]
        line, half = centerline_of_ring(ring)
        if line is None:
            print(f'  [{i+1:>2}] ✗ 提取失败')
            results.append((None, np.asarray(ring), 0.0))
            continue
        line = orient(line)
        simp = rdp(line, eps=max(0.7, half * 0.25))
        if len(simp) < 2:
            simp = np.asarray(line, dtype=float)
        results.append((simp, np.asarray(ring), half))
        print(f'  [{i+1:>2}] ✓ 骨架 {len(simp):>3} 点 | 弧长 {plen(line):7.1f} | 笔宽 {2*half:5.2f}')

    ok = [r for r in results if r[0] is not None]
    if not ok:
        print('全失败')
        return
    allp = np.vstack([r[0] for r in ok])
    x0, y0 = allp.min(axis=0)
    x1, y1 = allp.max(axis=0)
    print(f'\n包围盒 x[{x0:.1f},{x1:.1f}] y[{y0:.1f},{y1:.1f}]')

    W = H = 640
    pad = 30
    k = min((W - 2 * pad) / max(x1 - x0, 1e-6), (H - 2 * pad) / max(y1 - y0, 1e-6))
    ox = pad + ((W - 2 * pad) - (x1 - x0) * k) / 2
    oy = pad + ((H - 2 * pad) - (y1 - y0) * k) / 2

    def sc(pts):
        return (np.asarray(pts, dtype=float) - np.array([x0, y0])) * k + np.array([ox, oy])

    def render(mode):
        img = Image.new('RGB', (W, H), '#2b2622')
        dr = ImageDraw.Draw(img)
        for line, ring, half in results:
            if mode == 'skel':
                if line is None:
                    continue
                pts = sc(line)
                dr.line([tuple(p) for p in pts], fill='#f6f2ec',
                        width=max(1, int(round(2 * half * k))), joint='curve')
            else:
                pts = sc(ring)
                dr.polygon([tuple(p) for p in pts] + [tuple(pts[0])], fill='#f6f2ec')
        return img

    canvas = Image.new('RGB', (W * 2 + 24, H), '#1f1b17')
    canvas.paste(render('skel'), (0, 0))
    canvas.paste(render('fill'), (W + 24, 0))
    canvas.save(OUT_PNG)
    print('对照图（左=新骨架 / 右=原填色）→', OUT_PNG)

    data = {
        'viewBox': f'{x0:.1f} {y0:.1f} {x1 - x0:.1f} {y1 - y0:.1f}',
        'strokes': [
            {'d': to_cubic_path(r[0]) if r[0] is not None else None,
             'half': float(r[2]),
             'len': plen(r[0]) if r[0] is not None else 0.0}
            for r in results
        ],
    }
    json.dump(data, open(OUT_JSON, 'w', encoding='utf-8'), ensure_ascii=False)
    print('数据 →', OUT_JSON, f"（{(os.path.getsize(OUT_JSON))/1024:.0f} KB）")


if __name__ == '__main__':
    main()
