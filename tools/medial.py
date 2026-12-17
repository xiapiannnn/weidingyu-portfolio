"""中轴提取 v2：不只要一条中心线，而是把每笔墨迹拆成「带半径的分支链」。

为什么 v1 不够：她的签名是毛笔字，描摹后有的笔粘成一大块（波浪线、回锋），单一
中心线盖不住；而且 SVG 描边没法变宽，做不成笔锋。所以改成：

  墨迹区域 = 一串圆盘的并集（圆心在中轴上、半径=该处半笔宽）
  动画     = 圆盘按书写顺序依次出现（用 mask 里逐段 dashoffset 生长实现）

这样最终画面就是原始填充形状（笔锋全保留），播放过程沿真实笔路推进。

输出：每笔若干条 chain，每条 chain 有 采样点序列 和 固定宽度（取该链最大半宽），
链与链在时间上首尾相接。宽度不够精细的代价由「宽度取链内最大值×安全系数」兜底，
圆头笔帽互相重叠，视觉上是平滑的。
"""
import math
from collections import defaultdict

import numpy as np

from centerline import path_to_polylines  # noqa: F401


def ring_to_medial(ring, sample_step=None):
    """闭合环 → (中轴点 M[n,2], 半径 r[n])。失败返回 (None, None)"""
    pts = np.asarray(ring, dtype=float)
    if math.dist(pts[0], pts[-1]) < 1e-6:
        pts = pts[:-1]
    seg = np.diff(np.vstack([pts, pts[0]]), axis=0)
    seglen = np.hypot(seg[:, 0], seg[:, 1])
    cum = np.concatenate([[0.0], np.cumsum(seglen)])
    total = cum[-1]
    if sample_step is None:
        sample_step = max(0.4, min(1.2, total / 900))
    n = int(np.clip(total / sample_step, 40, 2600))
    targets = np.linspace(0, total, n, endpoint=False)
    idx = np.clip(np.searchsorted(cum, targets, side='right') - 1, 0, len(seg) - 1)
    t = (targets - cum[idx]) / np.maximum(seglen[idx], 1e-12)
    P = pts[idx] + seg[idx] * t[:, None]
    S = targets

    a = np.abs(S[:, None] - S[None, :])
    sep = np.minimum(a, total - a)
    ok = (sep > 0.16 * total) & (sep < 0.84 * total)
    dx = P[:, 0][:, None] - P[:, 0][None, :]
    dy = P[:, 1][:, None] - P[:, 1][None, :]
    dist = np.where(ok, np.hypot(dx, dy), np.inf)
    j = np.argmin(dist, axis=1)
    best = dist[np.arange(n), j]
    r = best / 2.0
    M = (P + P[j]) / 2.0

    finite = np.isfinite(r) & (r > 1e-6)
    if finite.sum() < 12:
        return None, None
    med = float(np.median(r[finite]))
    # 只剔极端坏点：假配对（半径异常大）与噪点（半径异常小）
    good = finite & (r < med * 3.2) & (r > med * 0.05)
    return M[good], r[good]


def _dedupe(M, r, gap):
    """中轴点按空间去重（同一处两侧壁会产生重合点），保留半径较大者"""
    order = np.argsort(M[:, 0] * 1e6 + M[:, 1])
    used = np.zeros(len(M), dtype=bool)
    keep = []
    # 网格哈希加速
    cell = defaultdict(list)
    gs = gap
    for i in order:
        key = (int(M[i, 0] // gs), int(M[i, 1] // gs))
        near = False
        for ox in (-1, 0, 1):
            for oy in (-1, 0, 1):
                for jj in cell[(key[0] + ox, key[1] + oy)]:
                    if math.dist(M[i], M[jj]) < gap:
                        near = True
                        break
                if near:
                    break
            if near:
                break
        if not near:
            keep.append(i)
            cell[key].append(i)
    keep = np.array(sorted(keep))
    return M[keep], r[keep]


def _chains_from_graph(M, r):
    """近邻图 → 分支链列表（每条是点索引序列）"""
    n = len(M)
    d = np.hypot(M[:, 0][:, None] - M[:, 0][None, :],
                 M[:, 1][:, None] - M[:, 1][None, :])
    reach = (r[:, None] + r[None, :]) * 1.35  # 两圆盘明显重叠才算连通
    reach = np.maximum(reach, 2.2)
    cand = np.where((d < reach) & (d > 1e-9), d, np.inf)
    adj = defaultdict(set)
    for i in range(n):
        js = np.argsort(cand[i])[:7]
        for jj in js:
            if np.isfinite(cand[i][jj]):
                adj[i].add(int(jj))
                adj[int(jj)].add(i)
    for i in range(n):
        adj[i]  # 确保键存在

    deg = {i: len(adj[i]) for i in range(n)}
    seen_edge = set()
    chains = []
    visited_node = set()

    def walk(start, first_step):
        """从 start 沿 first_step 走到头，返回节点序列"""
        path = [start, first_step]
        seen = {start, first_step}
        cur, prev = first_step, start
        while True:
            nxts = [w for w in adj[cur] if w != prev and (min(cur, w), max(cur, w)) not in seen_edge
                    and w not in seen or (len(adj[cur]) > 2)]
            nxts = [w for w in adj[cur] if w != prev and (min(cur, w), max(cur, w)) not in seen_edge]
            if not nxts:
                break
            w = max(nxts, key=lambda x: -d[cur][x])
            seen_edge.add((min(cur, w), max(cur, w)))
            path.append(w)
            seen.add(w)
            prev, cur = cur, w
            if deg[cur] != 2:
                break
        return path

    # 先从端点（度<=1）出发，链更长、顺序更自然；随后兜底扫剩余的边（交叉点分支、闭环）
    for s in sorted(range(n), key=lambda i: deg[i]):
        if deg[s] >= 2:
            continue
        for w in sorted(adj[s], key=lambda x: d[s][x]):
            e = (min(s, w), max(s, w))
            if e in seen_edge:
                continue
            seen_edge.add(e)
            chains.append(walk(s, w))
    for u in range(n):
        for w in sorted(adj[u], key=lambda x: d[u][x]):
            e = (min(u, w), max(u, w))
            if e in seen_edge:
                continue
            seen_edge.add(e)
            chains.append(walk(u, w))
    return chains


def _polylen(pts):
    pts = np.asarray(pts, dtype=float)
    if len(pts) < 2:
        return 0.0
    return float(np.hypot(np.diff(pts[:, 0]), np.diff(pts[:, 1])).sum())


def extract_chains(ring):
    """一笔的闭合环 → chains: [{pts: (m,2), width, length}]，已按书写顺序排好"""
    M, r = ring_to_medial(ring)
    if M is None:
        return []
    med_r = float(np.median(r))
    M, r = _dedupe(M, r, gap=max(1.0, med_r * 0.55))
    if len(M) < 4:
        return []
    chains_idx = _chains_from_graph(M, r)

    chains = []
    for idxs in chains_idx:
        pts = M[idxs]
        rr = r[idxs]
        # 链内点按相邻关系本来有序；宽度取链内最大半宽 × 安全系数
        w = 2.0 * float(np.max(rr)) * 1.18
        chains.append({'idx': idxs, 'pts': pts, 'width': w, 'len': _polylen(pts)})

    # 书写顺序：贪心——起点选"最靠上（再靠左）"的链端，之后每次接转角最小的链
    def ends(c):
        return c['pts'][0], c['pts'][-1]

    unused = list(range(len(chains)))
    order = []
    cur_pt = None
    while unused:
        if cur_pt is None:
            # 全局起点：所有链端中 y 最小（再 x 最小）者
            best, be = None, None
            for ci in unused:
                for e, p in ((0, ends(chains[ci])[0]), (1, ends(chains[ci])[1])):
                    if best is None or (p[1], p[0]) < (be[1], be[0]):
                        best, be = (ci, e), p
            ci, e = best
            order.append(ci)
            cur_pt = ends(chains[ci])[1 - e]
            unused.remove(ci)
            continue
        # 找起点离 cur_pt 最近的链，且偏好顺笔方向
        cands = []
        for ci in unused:
            p0, p1 = ends(chains[ci])
            d0 = math.dist(cur_pt, p0)
            d1 = math.dist(cur_pt, p1)
            cands.append((min(d0, d1), ci, 0 if d0 <= d1 else 1))
        cands.sort()
        _, ci, e = cands[0]
        if e == 1:
            chains[ci]['pts'] = chains[ci]['pts'][::-1]
        order.append(ci)
        cur_pt = ends(chains[ci])[1]
        unused.remove(ci)

    ordered = [chains[ci] for ci in order]
    # 丢掉被大链完全盖住的碎链（长度 < 自身宽度的一半且离别的链很近就并入忽略）
    kept = []
    for c in ordered:
        if c['len'] < c['width'] * 0.4:
            continue
        kept.append(c)
    return kept
