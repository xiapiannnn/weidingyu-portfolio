"""从「图像描摹得到的闭合轮廓」里反推出单笔中心线（skeleton / centerline）。

背景：AI 图像描摹（Illustrator Image Trace）会把每一笔 model 成"笔画两侧的轮廓"，
所以导出的 path 是一个闭合环（137 条里 13 条带 Z）。用 stroke 去画闭合环，画出来的就是
空心描红；要把字写出来，必须拿到这一笔的"骨架中心线"。

做法（对每个闭合环）：
  1. 把路径密集采样成点列 P，累计弧长 s，周长 L
  2. 对每个点 i，在"环路另一侧"（弧长间距在 0.2L~0.8L 之外）找欧氏距离最近的 j
     —— 这一对就是笔画两壁上正对着的两个点
  3. 中点 m=(P_i+P_j)/2 即骨架点；半个笔画宽 w=|P_i-P_j|/2
  4. 用 w 的中位数剔掉笔两端胶囊处的乱码点，剩下的按 i 升序排就是中心线走向
  5. 起笔方向用汉字通则（先上后下、先左后右）定，避免写成倒笔
"""
import math
import re

import numpy as np

NUM = r'-?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?'
TOKEN = re.compile(r'([MmLlHhVvCcSsQqTtAaZz])|(' + NUM + r')')
ARGS = {
    'M': 2, 'L': 2, 'H': 1, 'V': 1, 'C': 6, 'S': 4, 'Q': 4, 'T': 2, 'A': 7,
}


def _cubic(p0, c1, c2, p3, steps):
    """三次贝塞尔按弦长自适应采样，返回不含起点的点列表"""
    chord = math.dist(p0, c1) + math.dist(c1, c2) + math.dist(c2, p3)
    n = max(2, min(64, int(chord / 0.6) + 2))
    out = []
    for k in range(1, n + 1):
        t = k / n
        u = 1 - t
        x = u * u * u * p0[0] + 3 * u * u * t * c1[0] + 3 * u * t * t * c2[0] + t * t * t * p3[0]
        y = u * u * u * p0[1] + 3 * u * u * t * c1[1] + 3 * u * t * t * c2[1] + t * t * t * p3[1]
        out.append((x, y))
    return out


def path_to_polylines(d):
    """解析 SVG path 的 d，返回若干条子路径的点列表（已把所有曲线打散）"""
    toks = [(m.group(1), m.group(2)) for m in TOKEN.finditer(d)]
    polys, cur = [], []
    pos = (0.0, 0.0)
    start = (0.0, 0.0)
    cmd = None
    prev_c2 = None
    i = 0
    n = len(toks)

    def flush():
        nonlocal cur
        if len(cur) > 1:
            polys.append(cur)
        cur = []

    while i < n:
        c, num = toks[i]
        if c:
            cmd = c
            i += 1
        elif cmd is None:
            i += 1
            continue

        up = cmd.upper()
        if up == 'Z':
            if len(cur) > 1:
                cur.append(cur[0])
                polys.append(cur)
                cur = []
            pos = start
            prev_c2 = None
            i += 1
            continue

        need = ARGS[up]
        vals = []
        while len(vals) < need and i < n and toks[i][0] is None:
            vals.append(float(toks[i][1]))
            i += 1
        if len(vals) < need:
            break
        rel = cmd.islower()

        while True:
            v = vals[:need]
            vals = vals[need:]
            if up == 'M':
                flush()
                pos = (pos[0] + v[0], pos[1] + v[1]) if rel else (v[0], v[1])
                start = pos
                cur = [pos]
                prev_c2 = None
                cmd = 'l' if rel else 'L'
            elif up == 'L':
                target = (pos[0] + v[0], pos[1] + v[1]) if rel else (v[0], v[1])
                steps = max(1, int(math.dist(pos, target) / 0.6))
                for k in range(1, steps + 1):
                    cur.append((pos[0] + (target[0] - pos[0]) * k / steps,
                                pos[1] + (target[1] - pos[1]) * k / steps))
                pos = target
                prev_c2 = None
            elif up == 'H':
                target = (pos[0] + v[0], pos[1]) if rel else (v[0], pos[1])
                steps = max(1, int(abs(target[0] - pos[0]) / 0.6))
                for k in range(1, steps + 1):
                    cur.append((pos[0] + (target[0] - pos[0]) * k / steps, pos[1]))
                pos = target
                prev_c2 = None
            elif up == 'V':
                target = (pos[0], pos[1] + v[0]) if rel else (pos[0], v[1])
                steps = max(1, int(abs(target[1] - pos[1]) / 0.6))
                for k in range(1, steps + 1):
                    cur.append((pos[0], pos[1] + (target[1] - pos[1]) * k / steps))
                pos = target
                prev_c2 = None
            elif up == 'C':
                c1 = (pos[0] + v[0], pos[1] + v[1]) if rel else (v[0], v[1])
                c2 = (pos[0] + v[2], pos[1] + v[3]) if rel else (v[2], v[3])
                end = (pos[0] + v[4], pos[1] + v[5]) if rel else (v[4], v[5])
                cur += _cubic(pos, c1, c2, end, 0)
                prev_c2 = c2
                pos = end
            elif up == 'S':
                c1 = (2 * pos[0] - prev_c2[0], 2 * pos[1] - prev_c2[1]) if prev_c2 else pos
                c2 = (pos[0] + v[0], pos[1] + v[1]) if rel else (v[0], v[1])
                end = (pos[0] + v[2], pos[1] + v[3]) if rel else (v[2], v[3])
                cur += _cubic(pos, c1, c2, end, 0)
                prev_c2 = c2
                pos = end
            else:
                raise NotImplementedError('command ' + up)

            if len(vals) < need:
                break

    flush()
    return [p for p in polys if len(p) > 3]


def _runtime():
    try:
        import time
        return time.time()
    except Exception:
        return 0


def centerline_of_ring(ring, sample_step=0.5):
    """闭合环 → (中心线点集, 半宽中位数)；失败返回 (None, None)"""
    pts = np.asarray(ring, dtype=float)
    closed = math.dist(pts[0], pts[-1]) < 1e-6
    if closed:
        pts = pts[:-1]

    # 按弧长重采样，步长尽量均匀
    seg = np.diff(np.vstack([pts, pts[0]]), axis=0)
    seglen = np.hypot(seg[:, 0], seg[:, 1])
    cum = np.concatenate([[0.0], np.cumsum(seglen)])
    total = cum[-1]
    n = int(total / sample_step)
    n = max(24, min(3000, n))
    targets = np.linspace(0, total, n, endpoint=False)
    idx = np.searchsorted(cum, targets, side='right') - 1
    idx = np.clip(idx, 0, len(seg) - 1)
    t = (targets - cum[idx]) / np.maximum(seglen[idx], 1e-12)
    P = pts[idx] + seg[idx] * t[:, None]
    S = targets

    # 环路上弧长间距（取较短那一侧）
    a = np.abs(S[:, None] - S[None, :])
    sep = np.minimum(a, total - a)
    ok = (sep > 0.18 * total) & (sep < 0.82 * total)

    # 欧氏距离矩阵，遮蔽掉"沿环路相邻"的点
    dx = P[:, 0][:, None] - P[:, 0][None, :]
    dy = P[:, 1][:, None] - P[:, 1][None, :]
    dist = np.hypot(dx, dy)
    dist = np.where(ok, dist, np.inf)

    j = np.argmin(dist, axis=1)
    best = dist[np.arange(n), j]
    half = best / 2.0
    mid = (P + P[j]) / 2.0

    med = float(np.median(half[np.isfinite(half)]))
    if not np.isfinite(med) or med <= 0:
        return None, None

    good = np.isfinite(half) & (half < med * 2.2) & (half > med * 0.35)
    if good.sum() < max(8, int(0.12 * n)):
        good = np.isfinite(half) & (half < med * 3.2)

    # 取最长的一段连续有效区间作为中心线（两端是笔帽，剔除）
    idxs = np.flatnonzero(good)
    if idxs.size < 6:
        return None, None
    brk = np.flatnonzero(np.diff(idxs) > 1)
    bounds = np.concatenate([[0], brk + 1, [idxs.size]])
    runs = [(bounds[k], bounds[k + 1]) for k in range(len(bounds) - 1)]
    a0, a1 = max(runs, key=lambda r: r[1] - r[0])

    line = mid[idxs[a0:a1]]
    return line, med


def rdp(points, eps):
    """Ramer–Douglas–Peucker 抽稀"""
    pts = np.asarray(points, dtype=float)
    keep = np.zeros(len(pts), dtype=bool)
    stack = [(0, len(pts) - 1)]
    keep[0] = keep[-1] = True
    while stack:
        i0, i1 = stack.pop()
        if i1 <= i0 + 1:
            continue
        p0, p1 = pts[i0], pts[i1]
        d = p1 - p0
        nrm = math.hypot(d[0], d[1])
        if nrm < 1e-12:
            dist = np.hypot(pts[i0 + 1:i1, 0] - p0[0], pts[i0 + 1:i1, 1] - p0[1])
        else:
            dist = np.abs((pts[i0 + 1:i1, 0] - p0[0]) * d[1] - (pts[i0 + 1:i1, 1] - p0[1]) * d[0]) / nrm
        k = int(np.argmax(dist)) + i0 + 1
        if dist.max() > eps:
            keep[k] = True
            stack.append((i0, k))
            stack.append((k, i1))
    return pts[keep]


def to_cubic_path(pts, tension=0.5):
    """Catmull-Rom → 三次贝塞尔，输出 SVG d 字符串"""
    p = np.asarray(pts, dtype=float)
    if len(p) < 2:
        return ''
    if len(p) == 2:
        return f'M{p[0][0]:.1f},{p[0][1]:.1f}L{p[1][0]:.1f},{p[1][1]:.1f}'
    def f(v):
        return f'{v:.1f}'
    out = [f'M{f(p[0][0])},{f(p[0][1])}']
    ext = np.vstack([p[0] * 2 - p[1], p, p[-1] * 2 - p[-2]])
    for i in range(1, len(ext) - 2):
        p0, p1, p2, p3 = ext[i - 1], ext[i], ext[i + 1], ext[i + 2]
        c1 = p1 + (p2 - p0) * (tension / 3.0)
        c2 = p2 - (p3 - p1) * (tension / 3.0)
        out.append(f'C{f(c1[0])},{f(c1[1])} {f(c2[0])},{f(c2[1])} {f(p2[0])},{f(p2[1])}')
    return ''.join(out)


def orient(line):
    """汉字通则定走向：优先从上往下、从左往右"""
    a, b = line[0], line[-1]
    dy = b[1] - a[1]
    dx = b[0] - a[0]
    if abs(dy) > abs(dx) * 0.5:
        return line if dy > 0 else line[::-1]
    return line if dx > 0 else line[::-1]
