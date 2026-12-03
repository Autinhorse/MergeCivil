# 把 References 里的建筑美术缩小、裁边，输出到 src/v10/art/，并写 meta.json（每张图的地块菱形位置，用来对齐格子）。
# 用法：python scripts/build-art.py [References 目录，默认 ../References]
# 对照表见 docs/art-map.png（2026-12-03 Rex 确认）。Lv7 以上和没有图的，用 NxMBox.png 占位。
import json, os, sys
import numpy as np
from PIL import Image, ImageOps

REF = sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(__file__), '..', '..', 'References')
OUT = os.path.join(os.path.dirname(__file__), '..', 'src', 'v10', 'art')
U = 64  # 输出图里一格的半宽（像素）。屏幕上一格大约 40px，放大 2 倍也够清楚

B = os.path.join(REF, 'Buildings')
# 每项：(等级, 种类) -> {(w, h): 文件}。w = 沿屏幕右下方向的格数，h = 沿左下方向的格数（和 game.ts 的 b.w / b.h 一致）
ART = {}
def put(lv, fam, w, h, path): ART.setdefault((lv, fam), {})[(w, h)] = os.path.join(B, path)

for fam, f in {'core': '3e3bda84-c33d-40bf-8169-02050bbf6bd8', 'field': '08b8462a-c333-4d5b-88b0-afe8d1d50b55',
               'lumber': '401f9b18-2f12-4dcb-bcdb-3e34fc1e03aa', 'house': '006752b9-4a14-4379-891e-44067f0cc4e1',
               'quarry': '55c25c49-ec9c-4e8d-9867-42cbed312f42'}.items():
    put(1, fam, 1, 1, f'Lv01 - New/{f}.png')
for fam, f in {'core': '01-village_hall', 'field': '02-crop_plot', 'lumber': '03-wood_workshop', 'house': '04-housing',
               'quarry': '05-stone_workshop', 'altar': '06-altar'}.items():
    put(2, fam, 1, 2, f'Lv02 - New/1x2/{f}.png'); put(2, fam, 2, 1, f'Lv02 - New/2x1/{f}.png')
for fam, f in {'core': 'c030fcdf-07e5-410a-9067-5ba0a98bc02e', 'field': '243dec94-f6b9-4a08-aad0-2d3355f3c63e',
               'lumber': '63bda712-2a45-42e4-86b3-d71ac93a2db3', 'house': '536122c6-a5b5-4aa1-909e-218a27fc277a',
               'quarry': '3dc32883-0429-4d33-b46b-cca56a1df00e', 'altar': 'f63e52aa-114c-4c77-95b2-d3d58c2a12d4',
               'smelter': '56952870-1270-4d99-aa7c-c2b2a55b9410', 'kiln': '4e2d2ef2-551b-4f43-8dce-bf438d6ccec1',
               'pasture': '983033cc-0800-4210-8127-4ccbaa86de84'}.items():
    put(3, fam, 2, 2, f'Lv03/{f}.png')
# Lv4 / Lv6：单数编号是 (短, 长)，下一个双数是 (长, 短)
for fam, n in {'core': 7, 'field': 21, 'lumber': 9, 'house': 5, 'quarry': 19, 'altar': 17, 'smelter': 23, 'kiln': 3,
               'pasture': 13, 'market': 11, 'herbal': 15}.items():
    put(4, fam, 2, 3, f'Lv04 - New/{n:02d}.png'); put(4, fam, 3, 2, f'Lv04 - New/{n + 1:02d}.png')
for fam, f in {'core': '01_citadel', 'field': '02_manor_farm', 'lumber': '03_carpentry', 'house': '04_stone_house',
               'quarry': '05_iron_mine', 'altar': '06_sanctuary', 'smelter': '07_blacksmith', 'kiln': '08_painted_pottery',
               'pasture': '09_pasture', 'market': '10_market', 'herbal': '11_infirmary', 'academy': '12_academy',
               'theatre': '13_theater', 'textile': '14_textile'}.items():
    put(5, fam, 3, 3, f'Lv05 - New/{f}.png')
for fam, n in {'core': 5, 'field': 1, 'lumber': 7, 'house': 27, 'quarry': 3, 'altar': 11, 'smelter': 15, 'kiln': 13,
               'pasture': 21, 'market': 9, 'herbal': 17, 'academy': 23, 'theatre': 25, 'textile': 19}.items():
    put(6, fam, 3, 4, f'Lv06 - New/{n:02d}.png'); put(6, fam, 4, 3, f'Lv06 - New/{n + 1:02d}.png')

def diamond(img):
    """地块菱形：最左、最右点的 x，最下点的 y（不透明像素）"""
    a = np.array(img)[:, :, 3] > 40
    ys, xs = np.nonzero(a)
    return int(xs.min()), int(xs.max()), int(ys.max())

def export(img, w, h, name, meta):
    l, r, b = diamond(img)
    k = U * (w + h) / (r - l)
    img = img.resize((max(1, round(img.width * k)), max(1, round(img.height * k))), Image.LANCZOS)
    box = img.getbbox()
    img = img.crop(box)
    l, r, b = diamond(img)
    img.save(os.path.join(OUT, name + '.webp'), 'WEBP', quality=82, method=6)
    meta[name] = {'w': w, 'h': h, 'iw': img.width, 'ih': img.height, 'l': l, 'r': r, 'b': b}

os.makedirs(OUT, exist_ok=True)
for f in os.listdir(OUT):
    if f.endswith('.webp'): os.remove(os.path.join(OUT, f))
meta = {}
for (lv, fam), shapes in sorted(ART.items()):
    for (w, h), p in shapes.items():
        export(Image.open(p).convert('RGBA'), w, h, f'{fam}_{lv}_{w}x{h}', meta)
# 占位底座：NxMBox.png 是 (N, M)，左右翻转得到 (M, N)
for n in range(1, 8):
    for m in (n, n + 1):
        p = os.path.join(REF, f'{n}x{m}Box.png')
        if not os.path.exists(p): continue
        img = Image.open(p).convert('RGBA')
        export(img, n, m, f'box_{n}x{m}', meta)
        if m != n: export(ImageOps.mirror(img), m, n, f'box_{m}x{n}', meta)
with open(os.path.join(OUT, 'meta.json'), 'w', encoding='utf-8') as fp:
    json.dump({'u': U, 'images': meta}, fp, ensure_ascii=False, indent=0)
total = sum(os.path.getsize(os.path.join(OUT, f)) for f in os.listdir(OUT))
print(f'{len(meta)} 张，共 {total / 1024:.0f} KB -> {OUT}')
