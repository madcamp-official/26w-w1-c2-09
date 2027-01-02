"""Unity가 찍은 고양이 RGBA 원본(.park-cat-portraits)을 시작 화면 그림(src/assets/village/*.webp)으로 바꾼다.

Unity SkytrailCatPortraits.Render를 먼저 돌린 뒤 저장소 루트에서 실행한다.
여덟 품종을 모두 담는 한 정사각형으로 똑같이 잘라, 품종끼리 크기 비율이 그대로 남게 한다.
"""
from pathlib import Path
from PIL import Image

SIZE, OUT, MARGIN = 1280, 640, .05
root = Path(__file__).resolve().parent.parent
source = root / '.park-cat-portraits'
raws = sorted(source.glob('*.rgba'))
# Unity는 아래 줄부터 담으므로 뒤집는다.
images = {raw.stem: Image.frombytes('RGBA', (SIZE, SIZE), raw.read_bytes()).transpose(Image.FLIP_TOP_BOTTOM) for raw in raws}
boxes = [image.getchannel('A').getbbox() for image in images.values()]
left, top = min(b[0] for b in boxes), min(b[1] for b in boxes)
right, bottom = max(b[2] for b in boxes), max(b[3] for b in boxes)
side = max(right - left, bottom - top) * (1 + 2 * MARGIN)
# 가로는 가운데에, 세로는 발이 아래 여백에 닿게 둔다.
x = (left + right - side) / 2
y = bottom + (bottom - top) * MARGIN - side
crop = tuple(round(v) for v in (x, y, x + side, y + side))
for name, image in images.items():
    image.crop(crop).resize((OUT, OUT), Image.LANCZOS).save(root / 'src/assets/village' / f'{name}.webp', 'WEBP', quality=90, method=6)
for raw in raws:
    raw.unlink()
source.rmdir()
