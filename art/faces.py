# Нарезка лиц: python3 faces.py <art> <client/img>. На каждом листе три персонажа по четыре выражения
import sys
from PIL import Image
art, out = sys.argv[1:3]
# x центра, верх и сторона кадра в долях клетки
P = [(.5,.0,.86),(.5,.03,.86),(.5,.03,.80), (.5,.0,.98),(.5,.1,.84),(.5,.02,.84), (.5,.0,.94),(.5,.05,.82),(.5,.0,.92), (.5,.03,.88),(.5,.03,.86),(.5,.01,.90)]
B = [(.5,.0,.86),(.5,.02,.92),(.5,.02,.86), (.5,.0,.88),(.5,.02,.84),(.5,.03,.82), (.5,.0,.92),(.5,.03,.94),(.5,.0,.98), (.5,.04,.86),(.5,.0,.94),(.5,.02,.86)]
tint = []
for kind, boxes, sheets in (('a', P, ['hero1','hero2','hero3','hero4']), ('b', B, ['bot1','bot2','bot3','bot4'])):
    for i, (cx, ty, s) in enumerate(boxes):
        im = Image.open(f'{art}/{sheets[i // 3]}.png').convert('RGB'); w, h = im.width / 4, im.height / 3; r = i % 3
        for m in range(4):
            S = s * w; x = min(max(m * w + cx * w - S / 2, m * w + 4), (m + 1) * w - S - 4); y = min(r * h + ty * h + 4, (r + 1) * h - S - 3)
            c = im.crop((round(x), round(y), round(x + S), round(y + S)))
            c.resize((224, 224), Image.LANCZOS).save(f'{out}/{kind}-{i}-{m}.webp', quality=80, method=6)
            c.resize((520, 520), Image.LANCZOS).save(f"{out}/{'p' if kind == 'a' else 'q'}-{i}-{m}.webp", quality=80, method=6)
            if m == 0 and kind == 'a': tint.append('#%02x%02x%02x' % c.crop((8, round(S * .3), 40, round(S * .5))).resize((1, 1), Image.BOX).getpixel((0, 0)))
print(tint)

# Заставка «Дуэли»: две половины, между ними пустота, поэтому тянется на любую ширину
im = Image.open(f'{art}/duel.png').convert('RGB'); w, h = im.size
for n, a in (('l', 0), ('r', .5)):
    c = im.crop((int(w * a), int(h * .12), int(w * (a + .5)), int(h * .92))); c.resize((620, round(620 * c.height / c.width)), Image.LANCZOS).save(f'{out}/duel-{n}.webp', quality=82, method=6)
