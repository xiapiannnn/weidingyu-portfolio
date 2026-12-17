# -*- coding: utf-8 -*-
# 给 2026-11 重做的「养老服务中心」新版展板（7 张）批量加平铺签名水印。
# 参数与根目录 watermark_batch.py 完全一致，保证新旧图水印深浅/密度统一。
# 改密度改下面的旋钮；改顺序改 ORDER。
import os
from PIL import Image

ROOT = r'C:/Users/26816/WorkBuddy/2026-10-07-20-38-34/weidingyu-portfolio/public/media/projects/elderly-2026'
ORIG = r'C:/Users/26816/WorkBuddy/2026-10-07-20-38-34/media-originals-backup/elderly-2026-originals'
SIG = r'C:/Users/26816/.workbuddy/blobs/b5/b5546fccca02414e0e88927936c3631b144bb451e5341becbd4dc8f6ea8c200a.png'

# ---- 旋钮 ----
SIG_W = 166                 # 签名宽度（像素）
GRAY_RGBA = (168, 168, 168, 148)  # 浅灰半透明
STEP_X_FACTOR = 1.85        # 横向步距 = 签名宽 × 这个数
STEP_Y_FACTOR = 1.5         # 纵向步距 = 签名高 × 这个数
JPEG_QUALITY = 90
# -------------

# 按展板叙事顺序：06 封面 → 07 场地/总平 → 08 平面 → 09 三层/庭院
#                → 10 剖面 → 11 立面/居室 → 12 轴测
ORDER = [f'作品集-{n:02d}.jpg' for n in range(6, 13)]


def build_tile():
    sig = Image.open(SIG).convert('RGBA')
    sig = sig.crop(sig.split()[3].getbbox())
    sig = sig.resize((SIG_W, round(sig.height * SIG_W / sig.width)), Image.LANCZOS)
    gray = Image.new('RGBA', sig.size, GRAY_RGBA)
    colored = Image.new('RGBA', sig.size, (0, 0, 0, 0))
    colored.paste(gray, (0, 0), sig.split()[3])

    step_x = round(SIG_W * STEP_X_FACTOR)
    step_y = round(sig.height * STEP_Y_FACTOR)
    tile = Image.new('RGBA', (step_x, step_y), (0, 0, 0, 0))
    for px, py in [(0, 0), (step_x // 2, step_y // 2)]:
        for dx in (-step_x, 0, step_x):
            for dy in (-step_y, 0, step_y):
                tile.paste(colored, (px + dx, py + dy), colored)
    return tile, step_x, step_y


def add_watermark(path, tile, step_x, step_y):
    with Image.open(path) as im:
        im.load()
        base = im.convert('RGBA')
    w, h = base.size
    tiled = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    for yy in range(0, h, step_y):
        for xx in range(0, w, step_x):
            tiled.paste(tile, (xx, yy), tile)
    base.alpha_composite(tiled)
    return base.convert('RGB')


def main():
    os.makedirs(ROOT, exist_ok=True)
    tile, sx, sy = build_tile()
    for i, name in enumerate(ORDER, 1):
        src = os.path.join(ORIG, name)
        dst = os.path.join(ROOT, f'g{i:02d}.jpg')
        out = add_watermark(src, tile, sx, sy)
        out.save(dst, 'JPEG', quality=JPEG_QUALITY)
        print(f'{name}  →  g{i:02d}.jpg  {out.size[0]}x{out.size[1]}  {os.path.getsize(dst)//1024} KB')
    print('完成，共', len(ORDER), '张')


if __name__ == '__main__':
    main()
