"""栅格骨架 v3：每笔填充成位图 → Zhang-Suen 细化 → 距离变换求半径 → 像素图拆链。

v2（点配对中轴）在毛笔字+粘连块上会碎成之字链，v3 是处理这类图形的标准做法：
  1. 把闭合环填成位图（scale 倍超采样）
  2. Zhang-Suen 细化到单像素骨架
  3. 倒角距离变换：每个骨架像素的 DT ≈ 该处内切圆半径
  4. 骨架像素建 8 邻接图，度!=2 的点是节点，两点之间是一条链
  5. 链 = 书写的最小单位：中心线位置 + 恒定宽度(链内最大半径×2×安全系数)
"""
import math
from collections import defaultdict

import numpy as np
from PIL import Image, ImageDraw

NB8 = [(-1, -1), (-1, 0), (-1, 1), (0, -1), (0, 1), (1, -1), (1, 0), (1, 1)]


def rasterize(ring, scale, pad_px=4):
    """环 → 布尔位图 + 把 SVG 坐标映到像素的仿射参数"""
    ring = np.asarray(ring, dtype=float)
    x0, y0 = ring.min(axis=0)
    x1, y1 = ring.max(axis=0)
    W = int(math.ceil((x1 - x0) * scale)) + 2 * pad_px
    H = int(math.ceil((y1 - y0) * scale)) + 2 * pad_px
    img = Image.new('1', (W, H), 0)
    dr = ImageDraw.Draw(img)
    poly = [((px[0] - x0) * scale + pad_px, (px[1] - y0) * scale + pad_px) for px in ring]
    dr.polygon(poly, fill=1)
    return np.asarray(img, dtype=bool), (x0, y0, scale, pad_px)


def thinning(bw):
    """Zhang-Suen 细化，返回单像素宽骨架"""
    img = bw.astype(np.uint8)
    changed = True
    while changed:
        changed = False
        for step in (0, 1):
            P = np.pad(img, 1)
            p2 = P[:-2, 1:-1]; p3 = P[:-2, 2:]; p4 = P[1:-1, 2:]
            p5 = P[2:, 2:];   p6 = P[2:, 1:-1]; p7 = P[2:, :-2]
            p8 = P[1:-1, :-2]; p9 = P[:-2, :-2]
            B = p2 + p3 + p4 + p5 + p6 + p7 + p8 + p9
            seq = (p2, p3, p4, p5, p6, p7, p8, p9, p2)
            A = np.zeros(img.shape, dtype=np.uint8)
            for i in range(8):
                A += ((seq[i] == 0) & (seq[i + 1] == 1)).astype(np.uint8)
            if step == 0:
                cond = (img == 1) & (B >= 2) & (B <= 6) & (A == 1) & ((p2 * p4 * p6) == 0) & ((p4 * p6 * p8) == 0)
            else:
                cond = (img == 1) & (B >= 2) & (B <= 6) & (A == 1) & ((p2 * p4 * p8) == 0) & ((p2 * p6 * p8) == 0)
            if cond.any():
                img[cond] = 0
                changed = True
    return img.astype(bool)


def distance_transform(bw):
    """倒角 3-4 距离变换（内点到边界的大致距离）"""
    d = np.where(bw, 1e9, 0.0)
    rows, cols = d.shape
    idx = np.arange(cols, dtype=float)
    for _pass in (0, 1):
        rng = range(1, rows) if _pass == 0 else range(rows - 2, -1, -1)
        for i in rng:
            if _pass == 0:
                up = d[i - 1]
                d[i] = np.minimum(d[i], up + 1.0)
                d[i, 1:] = np.minimum(d[i, 1:], up[:-1] + 1.4)
                d[i, :-1] = np.minimum(d[i, :-1], up[1:] + 1.4)
            else:
                dn = d[i + 1]
                d[i] = np.minimum(d[i], dn + 1.0)
                d[i, 1:] = np.minimum(d[i, 1:], dn[:-1] + 1.4)
                d[i, :-1] = np.minimum(d[i, :-1], dn[1:] + 1.4)
            f = d[i] - idx
            d[i] = np.minimum.accumulate(f) + idx
            g = d[i] + idx
            d[i] = np.minimum.accumulate(g[::-1])[::-1] - idx
    return d


def skeleton_chains(bw, dt, scale, prune_px=None):
    """骨架像素图 → 链列表 [{px: [(i,j)...], r_max_px}]"""
    sk = np.argwhere(bw)
    pset = set(map(tuple, sk))
    adj = defaultdict(list)
    for (i, j) in pset:
        for di, dj in NB8:
            q = (i + di, j + dj)
            if q in pset:
                adj[(i, j)].append(q)
    deg = {p: len(adj[p]) for p in pset}

    if prune_px is None:
        max_r = dt[sk[:, 0], sk[:, 1]].max()
        prune_px = max(4, int(0.28 * max_r))
    # 剪小毛刺：反复摘端点
    endpoints = [p for p in pset if deg[p] <= 1]
    for _ in range(prune_px):
        if not endpoints:
            break
        nxt = []
        removed = set()
        for p in endpoints:
            if p in removed or deg[p] > 1:
                continue
            removed.add(p)
            for q in adj[p]:
                if q in removed:
                    continue
                deg[q] -= 1
                if deg[q] <= 1:
                    nxt.append(q)
        removed_atoms = removed
        for p in removed_atoms:
            pset.discard(p)
        endpoints = [p for p in nxt if p in pset and deg[p] <= 1]
        if not pset:
            break
    if not pset:
        return []

    used_edge = set()
    chains = []

    def walk(a, b):
        path = [a, b]
        used_edge.add((a, b))
        prev, cur = a, b
        while True:
            nbrs = [q for q in adj[cur] if q != prev and (cur, q) not in used_edge and (q, cur) not in used_edge]
            if len(nbrs) != 1:
                break
            q = nbrs[0]
            used_edge.add((cur, q))
            path.append(q)
            prev, cur = cur, q
            if deg[cur] != 2:
                break
        return path

    starts = [p for p in pset if deg[p] != 2]
    for s in starts:
        for q in adj[s]:
            if (s, q) in used_edge or (q, s) in used_edge:
                continue
            used_edge.add((s, q))
            chains.append(walk(s, q))
    for s in list(pset):
        for q in adj[s]:
            if (s, q) in used_edge or (q, s) in used_edge:
                continue
            used_edge.add((s, q))
            chains.append(walk(s, q))
    return [{'px': c, 'r_max_px': float(dt[np.array([p[0] for p in c]), np.array([p[1] for p in c])].max())}
            for c in chains if len(c) >= 2]


def smooth_ring(ring, win=4.0):
    """沿弧长滑动平均，抹掉图像描摹留下的边界毛刺（毛刺会让细化长出大量小刺）"""
    pts = np.asarray(ring, dtype=float)
    closed = math.dist(pts[0], pts[-1]) < 1e-6
    seg = np.diff(np.vstack([pts, pts[0]]) if closed else pts, axis=0)
    cum = np.concatenate([[0.0], np.cumsum(np.hypot(seg[:, 0], seg[:, 1]))])
    total = cum[-1]
    n = max(24, int(total / 1.0))
    targets = np.linspace(0, total, n, endpoint=False)
    idx = np.clip(np.searchsorted(cum, targets, side='right') - 1, 0, len(seg) - 1)
    seglen = np.hypot(seg[idx, 0], seg[idx, 1])
    t = ((targets - cum[idx]) / np.maximum(seglen, 1e-12))[:, None]
    P = pts[idx] + seg[idx] * t
    w = max(1, int(win))
    k = 2 * w + 1
    kernel = np.ones(k) / k
    ext_x = np.r_[P[-w:, 0], P[:, 0], P[:w, 0]]
    ext_y = np.r_[P[-w:, 1], P[:, 1], P[:w, 1]]
    sx = np.convolve(ext_x, kernel, 'valid')
    sy = np.convolve(ext_y, kernel, 'valid')
    return np.column_stack([sx, sy])


def _tangent_out(c, e):
    """链在端点 e(0=首,1=尾) 处指向外侧的切线"""
    c = np.asarray(c, dtype=float)
    if len(c) < 2:
        return np.zeros(2)
    return c[-1] - c[-2] if e == 1 else c[0] - c[1]


def _tangent_in(c, e):
    """链在端点 e 处从端点往链身里走的切线（即接上后链的前进方向）"""
    c = np.asarray(c, dtype=float)
    if len(c) < 2:
        return np.zeros(2)
    return c[1] - c[0] if e == 0 else c[-2] - c[-1]


def merge_chains(chains, max_angle_deg=65.0):
    """在交叉点把方向连续的断链缝合成一条（转角小于阈值的优先接上）"""
    import itertools
    chains = [list(c) for c in chains]
    changed = True
    while changed:
        changed = False
        eps_map = defaultdict(list)
        for ci, c in enumerate(chains):
            eps_map[c[0]].append((ci, 0))
            eps_map[c[-1]].append((ci, 1))
        best = None
        for node, ends in eps_map.items():
            if len(ends) < 2:
                continue
            for (ca, ea), (cb, eb) in itertools.combinations(ends, 2):
                if ca == cb:
                    continue
                fwdA = _tangent_out(chains[ca], ea)   # A 冲出端点的方向
                fwdB = _tangent_in(chains[cb], eb)    # B 从端点继续走的方向
                na, nb = np.linalg.norm(fwdA), np.linalg.norm(fwdB)
                if na < 1e-9 or nb < 1e-9:
                    continue
                cosv = np.dot(fwdA, fwdB) / (na * nb)
                ang = math.degrees(math.acos(max(-1.0, min(1.0, cosv))))
                if ang > max_angle_deg:
                    continue
                if best is None or ang < best[0]:
                    best = (ang, ca, ea, cb, eb)
        if best:
            _, ca, ea, cb, eb = best
            A, B = chains[ca], chains[cb]
            if ea == 0:
                A = A[::-1]
            if eb == 1:
                B = B[::-1]
            merged = A + B
            chains = [c for i, c in enumerate(chains) if i not in (ca, cb)] + [merged]
            changed = True
    return chains


def stroke_chains(ring, scale=2.0, smooth_win=5.0):
    """一笔 → 一条覆盖整个骨架的连续折线。

    关键洞察：遮罩揭示 = 遮罩带 ∩ 墨迹填充，带画宽一点、甚至扫过墨迹外都无害，
    所以骨架链不必精细缝合——按就近端点把所有链串成一条折线即可（在交叉点会
    自然折返，视觉上像笔锋回锋）。宽度取全笔最大内切圆直径 ×1.2，保证盖住。
    """
    pts_smooth = smooth_ring(ring, win=smooth_win)
    bw, (x0, y0, sc, pad) = rasterize(pts_smooth, scale)
    sk = thinning(bw)
    if sk.sum() < 3:
        return []
    dt = distance_transform(bw)
    px_chains = [c['px'] for c in skeleton_chains(sk, dt, sc,
                                                  prune_px=max(5, int(0.3 * float(dt[bw].max()))))]
    px_chains = [c for c in px_chains if len(c) >= 2]
    if not px_chains:
        return []
    # 每条链转成 svg 坐标的点列，再按就近端点串接
    pt_chains = []
    for c in px_chains:
        pts = np.array([(x0 + (j - pad) / sc, y0 + (i - pad) / sc) for (i, j) in c], dtype=float)
        pt_chains.append(pts)
    ordered = order_chains(pt_chains)
    line = np.vstack([c['pts'] if isinstance(c, dict) else c for c in ordered])
    r_max = float(dt[bw].max())
    width = 2.0 * r_max / sc * 1.2
    # 两端沿切线方向延伸一点，盖住被骨架修剪掉的笔锋尖
    ext = width * 0.5
    for end in (0, -1):
        if len(line) >= 2:
            d = line[end] - line[end - 1 if end == 0 else -2]
            n = np.linalg.norm(d)
            if n > 1e-9:
                tip = line[end] + d / n * ext
                line = np.vstack([tip, line]) if end == 0 else np.vstack([line, tip])
    return [{'pts': line,
             'width': width,
             'len': float(np.hypot(np.diff(line[:, 0]), np.diff(line[:, 1])).sum())}]


def order_chains(chains):
    """贪心排序：起点取最靠上（再靠左）的链端，之后每次接最近的端点（输入输出均为点列）"""
    unused = [np.asarray(c, dtype=float) for c in chains]
    order = []
    cur = None
    while unused:
        if cur is None:
            best_i, best_e = 0, 0
            bv = None
            for i, c in enumerate(unused):
                for e, p in ((0, c[0]), (1, c[-1])):
                    v = (p[1], p[0])
                    if bv is None or v < bv:
                        bv, best_i, best_e = v, i, e
            c = unused.pop(best_i)
            if best_e == 1:
                c = c[::-1]
            order.append(c)
            cur = c[-1]
            continue
        cands = []
        for i, c in enumerate(unused):
            d0 = math.dist(cur, c[0])
            d1 = math.dist(cur, c[-1])
            cands.append((min(d0, d1), i, 0 if d0 <= d1 else 1))
        cands.sort(key=lambda t: t[0])
        _, i, e = cands[0]
        c = unused.pop(i)
        if e == 1:
            c = c[::-1]
        order.append(c)
        cur = c[-1]
    return order
