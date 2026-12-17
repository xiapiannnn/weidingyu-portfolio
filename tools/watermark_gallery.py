# -*- coding: utf-8 -*-
# 通用灯箱水印工具：给一批新展板/效果图铺上虾片的手绘签名水印。
# 参数与根目录 watermark_batch.py 完全一致，保证全站水印深浅/密度统一。
#
# 用法（一条命令换一个项目的灯箱图）：
#   python tools/watermark_gallery.py \
#     --src  "…/media-originals-backup/项目名-originals" \
#     --out  "…/public/media/projects/项目名-2026" \
#     --order "封面.jpg,图纸1.jpg,效果图.png"     # 顺序 = 灯箱阅读顺序
#     --start 8                                  # 追加到已有灯箱后面时，从 g08 开始编号
#
# 输出固定为 gNN.jpg；改完记得同步 content.js 里的 gallery。
import argparse
import os
from PIL import Image

SIG = r'C:/Users/26816/.workbuddy/blobs/b5/b5546fccca02414e0e88927936c3631b144bb451e5341becbd4dc8f6ea8c200a.png'

# ---- 旋钮（一般不用动，动了就会跟全站其它图不一致）----
SIG_W = 166
GRAY_RGBA = (168, 168, 168, 148)
STEP_X_FACTOR = 1.85
STEP_Y_FACTOR = 1.5
JPEG_QUALITY = 90
# --------------------------------------------------------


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
    with Image.open(path) as im:  # 按内容识别格式，扩展名是 .png 但实际是 JPEG 也没关系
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
    ap = argparse.ArgumentParser()
    ap.add_argument('--src', required=True, help='无水印原图目录')
    ap.add_argument('--out', required=True, help='输出目录（网站 public/media 下）')
    ap.add_argument('--order', required=True, help='逗号分隔的文件名，顺序即灯箱顺序')
    ap.add_argument('--start', type=int, default=1, help='起始编号，默认 1；追加时填已有张数+1')
    args = ap.parse_args()

    names = [n.strip() for n in args.order.split(',') if n.strip()]
    for n in names:
        if not os.path.exists(os.path.join(args.src, n)):
            raise SystemExit(f'找不到原图：{os.path.join(args.src, n)}')

    os.makedirs(args.out, exist_ok=True)
    tile, sx, sy = build_tile()
    for i, name in enumerate(names, args.start):
        out = add_watermark(os.path.join(args.src, name), tile, sx, sy)
        dst = os.path.join(args.out, f'g{i:02d}.jpg')
        out.save(dst, 'JPEG', quality=JPEG_QUALITY)
        print(f'{name:34s} → g{i:02d}.jpg  {out.size[0]}x{out.size[1]}  {os.path.getsize(dst)//1024} KB')
    print(f'完成，共 {len(names)} 张（g{args.start:02d} 起）→ {args.out}')


if __name__ == '__main__':
    main()
