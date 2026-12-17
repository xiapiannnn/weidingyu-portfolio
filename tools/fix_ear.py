"""修复「耳朵」色块：她的 SVG 第 10 笔被图像描摹填成了实心三角，
但原稿（public/media/signature-white.png）那里是细线轮廓。

做法：把原稿 PNG 对齐到 SVG 坐标系 → 抠出第 10 笔包围盒附近的像素 →
按连通域拆成几笔 → 每个连通域给「边界轮廓(填充) + 骨架轨迹(遮罩)」→
替换掉原第 10 笔，时间窗按长度分配。
"""
import json
import os
import sys
from collections import deque

import numpy as np
from PIL import Image, ImageDraw

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from centerline import path_to_polylines, rdp, to_cubic_path  # noqa: E402
from medial import _polylen  # noqa: E402
from raster_skel import distance_transform, order_chains, skeleton_chains, thinning  # noqa: E402

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
INK = os.path.join(ROOT, 'tools', 'ink.json')
REF = os.path.join(ROOT, 'public', 'media', 'signature-white.png')
NB8 = [(-1, -1), (-1, 0), (-1, 1), (0, -1), (0, 1), (1, -1), (1, 0), (1, 1)]


def all_rings():
    d = json.load(open(INK, encoding='utf-8'))
    rings = []
    for rd in d['regions']:
        polys = sorted(path_to_polylines(rd), key=_polylen, reverse=True)
        rings.append(np.asarray(polys[0], dtype=float))
    return d, rings


def moore_trace(mask):
    """Moore 邻域边界跟踪（标准版）：bool 数组 → 有序边界点列（像素坐标）"""
    dirs = [(-1, 0), (-1, 1), (0, 1), (1, 1), (1, 0), (1, -1), (0, -1), (-1, -1)]  # 顺时针
    ys, xs = np.nonzero(mask)
    start = (int(ys[0]), int(xs[0]))
    H, W = mask.shape
    contour = [start]
    cur = start
    back = 6  # 扫描按行优先，起点西侧必为背景 → 回退方向 = W
    for _ in range(100000):
        found = False
        for k in range(1, 9):
            di = (back + k) % 8
            ni = (cur[0] + dirs[di][0], cur[1] + dirs[di][1])
            if 0 <= ni[0] < H and 0 <= ni[1] < W and mask[ni]:
                back = (di + 6) % 8
                cur = ni
                contour.append(cur)
                found = True
                break
        if not found:
            break
        if cur == start and len(contour) > 3:
            break
    return np.array(contour[:-1] if len(contour) > 3 else contour, dtype=float)


def components(mask):
    """4 连通域标记，纯 BFS（crop 很小，够用）"""
    lab = np.zeros(mask.shape, dtype=np.int32)
    comps = []
    n = 0
    ys, xs = np.nonzero(mask)
    for y0, x0 in zip(ys, xs):
        if lab[y0, x0]:
            continue
        n += 1
        q = deque([(int(y0), int(x0))])
        lab[y0, x0] = n
        pix = []
        while q:
            y, x = q.popleft()
            pix.append((y, x))
            for dy, dx in ((-1, 0), (1, 0), (0, -1), (0, 1)):
                ny, nx_ = y + dy, x + dx
                if 0 <= ny < mask.shape[0] and 0 <= nx_ < mask.shape[1] and mask[ny, nx_] and not lab[ny, nx_]:
                    lab[ny, nx_] = n
                    q.append((ny, nx_))
        comps.append(np.array(pix))
    return comps


def main():
    data, rings = all_rings()
    svg_all = np.vstack(rings)
    sbx0, sby0 = svg_all.min(axis=0)
    sbx1, sby1 = svg_all.max(axis=0)

    ref = Image.open(REF).convert('RGBA')
    a = np.asarray(ref)[:, :, 3] > 128
    py0, px0 = np.nonzero(a)[0].min(), np.nonzero(a)[1].min()
    py1 = np.nonzero(a)[0].max()
    px1 = np.nonzero(a)[1].max()
    sx = (px1 - px0) / (sbx1 - sbx0)
    sy = (py1 - py0) / (sby1 - sby0)
    print(f'缩放核对 sx={sx:.4f} sy={sy:.4f}（应接近）')
    scale = (sx + sy) / 2
    to_px = lambda x, y: ((x - sbx0) * scale + px0, (y - sby0) * scale + py0)
    to_svg = lambda i, j: (sbx0 + (j - px0) / scale, sby0 + (i - py0) / scale)

    # 目标：ink.json 里第 10 笔（索引 9）的包围盒，稍放宽
    target = rings[9]
    tx0, ty0 = target.min(axis=0) - 12
    tx1, ty1 = target.max(axis=0) + 12
    X0, Y0 = to_px(tx0, ty0)
    X1, Y1 = to_px(tx1, ty1)
    X0, Y0, X1, Y1 = int(X0) - 2, int(Y0) - 2, int(X1) + 2, int(Y1) + 2
    print(f'第10笔 SVG bbox x[{tx0:.0f},{tx1:.0f}] y[{ty0:.0f},{ty1:.0f}] → PNG[{X0}:{X1},{Y0}:{Y1}]')

    crop = np.zeros_like(a)
    crop[Y0:Y1, X0:X1] = a[Y0:Y1, X0:X1]
    comps = [c for c in components(crop) if len(c) >= 12]
    print(f'连通域：{len(comps)} 个（像素数 {[len(c) for c in comps]}）')

    # 画布核查图
    chk = Image.new('RGB', (crop.shape[1], crop.shape[0]), '#2b2622')
    drc = ImageDraw.Draw(chk, 'RGBA')
    palette = ['#e05c5c', '#e0a05c', '#d4c95c', '#7ec95c', '#5cc9a0', '#5cb8e0', '#5c6ee0', '#a05ce0']

    groups_new = []
    gmin = [np.inf, np.inf]
    gmax = [-np.inf, -np.inf]
    for ci, comp in enumerate(comps):
        m = np.zeros(crop.shape, dtype=bool)
        m[comp[:, 0], comp[:, 1]] = True
        # 骨架
        sk = thinning(m)
        if sk.sum() < 4:
            continue
        dt = distance_transform(m)
        chains_px = [c['px'] for c in skeleton_chains(
            sk, dt, 1.0, prune_px=max(3, int(0.3 * float(dt[m].max()))))]
        chains_px = [c for c in chains_px if len(c) >= 2]
        if not chains_px:
            continue
        pts_chains = [np.array([(i, j) for (i, j) in c], dtype=float) for c in chains_px]
        ordered = order_chains(pts_chains)
        line_px = np.vstack(ordered)
        r_max = float(dt[m].max())
        width = 2.0 * r_max * 1.2
        # 方向：她要求耳朵从上往下、从左往右 —— 起笔取更靠上（再靠左）的那端
        a_pt, b_pt = line_px[0], line_px[-1]
        if (a_pt[0], a_pt[1]) > (b_pt[0], b_pt[1]):
            line_px = line_px[::-1]
        # 两端延伸
        ext = width * 0.5
        for end in (0, -1):
            dd = line_px[end] - line_px[end - 1 if end == 0 else -2]
            nn = np.linalg.norm(dd)
            if nn > 1e-9:
                tip = line_px[end] + dd / nn * ext
                line_px = np.vstack([tip, line_px]) if end == 0 else np.vstack([line_px, tip])
        # 填充轮廓
        contour = moore_trace(m)
        poly = rdp(contour, eps=1.0)
        if len(poly) < 3:
            continue
        poly_svg = np.array([to_svg(i, j) for (i, j) in poly], dtype=float)
        d_poly = 'M' + ' L'.join(f'{p[0]:.1f},{p[1]:.1f}' for p in poly_svg) + 'Z'
        chain_svg = np.array([to_svg(i, j) for (i, j) in line_px], dtype=float)
        simp = rdp(chain_svg, eps=min(2.2, max(0.6, width * 0.045 * scale)))
        d_chain = to_cubic_path(simp)
        groups_new.append({
            'r': d_poly,
            'c': [{'d': d_chain, 'w': round(width / scale, 1), 'len': _polylen(simp)}],
        })
        for p in np.vstack([poly_svg, chain_svg]):
            gmin[0] = min(gmin[0], p[0]); gmin[1] = min(gmin[1], p[1])
            gmax[0] = max(gmax[0], p[0]); gmax[1] = max(gmax[1], p[1])
        col = palette[ci % len(palette)]
        pts = np.array([(j - X0, i - Y0) for (i, j) in comp])
        drc.point(pts, fill=col + '88')
        lp = np.array([(j - X0, i - Y0) for (i, j) in line_px])
        drc.line([tuple(p) for p in lp], fill='#ffffff', width=max(1, int(round(width * 0.35))), joint='curve')
        s0 = to_svg(*line_px[0])
        s1 = to_svg(*line_px[-1])
        print(f'  域{ci}: 像素{len(comp):>6} 骨架长{_polylen(line_px)/scale:6.1f}units 宽{width/scale:5.1f}units '
              f'起笔({s0[0]:.0f},{s0[1]:.0f}) → 收笔({s1[0]:.0f},{s1[1]:.0f})')

    chk.save(os.path.join(HERE, 'ear-fix-check.png'))
    print('核查图 → tools/ear-fix-check.png')

    # 组装：strokes → groups（每笔一组；第 10 笔被多组替换）
    out_groups = []
    for i, st in enumerate(data['strokes']):
        if i == 9:
            out_groups.extend(groups_new)
            continue
        ch = st['chains'][0]
        out_groups.append({'r': data['regions'][i],
                           'c': [{'d': ch['d'], 'w': ch['w'], 't0': ch['t0'], 'dur': ch['dur']}]})

    # 时间窗重排：旧时长本来就是按长度匀速分配的，直接当权重用；
    # 新耳朵组的权重 = 长度 / 旧全局总长 × 旧总时长，然后把所有权重归一化到 WRITE 秒
    old_grand_len = 13254.0  # run_raster 最后一次的全局链总长
    WRITE = 1.7
    weights = []
    for i, g in enumerate(out_groups):
        c = g['c'][0]
        if 9 <= i < 9 + len(groups_new):
            weights.append(c['len'] / old_grand_len * WRITE)
        else:
            weights.append(c['dur'])
    s = sum(weights)
    t = 0.25
    for g, wgt in zip(out_groups, weights):
        dur = max(0.05, WRITE * wgt / s)
        g['c'][0]['t0'] = round(t, 2)
        g['c'][0]['dur'] = round(dur, 2)
        t += dur
    print(f'时间重排完成：末笔收于 {t:.2f}s（目标 1.95s）')

    # 时间整体压缩：她要短 20%~40%，取 ~30% → 全时间线 ×0.68（含起笔前的停顿）
    SPEED = 0.68
    for g in out_groups:
        c = g['c'][0]
        c['t0'] = round(c['t0'] * SPEED, 2)
        c['dur'] = round(max(0.045, c['dur'] * SPEED), 2)
    end_t = max(g['c'][0]['t0'] + g['c'][0]['dur'] for g in out_groups)
    print(f'压缩后：书写收于 {end_t:.2f}s（约省 30% 时长）')

    # 取景框重算：按"实际可见内容"（各组的填充轮廓）重新取 bbox——
    # 旧 viewBox 是给已被替换的实心色块预留的，右侧空一截，把整个签名挤左了
    old_pts = np.vstack([r for i, r in enumerate(rings) if i != 9])
    bx0, by0 = old_pts.min(axis=0)
    bx1, by1 = old_pts.max(axis=0)
    x0 = min(bx0, gmin[0]); y0 = min(by0, gmin[1])
    x1 = max(bx1, gmax[0]); y1 = max(by1, gmax[1])
    w, h = x1 - x0, y1 - y0
    ext = 0.02 * max(w, h)
    data['viewBox'] = f'{x0 - ext:.1f} {y0 - ext:.1f} {w + 2 * ext:.1f} {h + 2 * ext:.1f}'
    print(f'新取景框：{data["viewBox"]}（原 {json.load(open(INK, encoding="utf-8"))["viewBox"]}）')

    lines = ['/* 自动生成，勿手改 —— tools/run_raster.py + tools/fix_ear.py',
             '   SIGN_GROUPS：每组的填充轮廓 r（保真笔锋）+ 书写轨迹 c（遮罩，t0/dur 秒）',
             '   第 10 笔的实心三角已替换为原稿中真实的细线轮廓 */',
             f"export const SIGN_VIEWBOX = '{data['viewBox']}'",
             '',
             'export const SIGN_GROUPS = [']
    for g in out_groups:
        cs = ', '.join("{d: %s, w: %s, t0: %s, dur: %s}" % (
            json.dumps(c['d']), c['w'], c['t0'], c['dur']) for c in g['c'])
        lines.append(f'  {{ r: {json.dumps(g["r"])}, c: [{cs}] }},')
    lines.append(']')
    dst = os.path.join(ROOT, 'src', 'splash', 'signatureInk.js')
    open(dst, 'w', encoding='utf-8').write('\n'.join(lines) + '\n')
    json.dump({'viewBox': data['viewBox'], 'groups': out_groups},
              open(os.path.join(HERE, 'ear-groups.json'), 'w', encoding='utf-8'), ensure_ascii=False)
    print(f'→ {dst}（{os.path.getsize(dst) // 1024} KB，{len(out_groups)} 组）')


if __name__ == '__main__':
    main()
