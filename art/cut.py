# Нарезка картинок: python3 cut.py <art> <client/img>. Свечение вокруг предметов срезается, белых каёмок не остаётся
import sys, numpy as np
from PIL import Image
from scipy import ndimage as nd
art, out = sys.argv[1:3]
def cut(im, _):
    a = np.asarray(im.convert('RGBA')).astype(float); al = a[..., 3]
    # Альфа уже есть, вокруг предмета лишь слабое свечение: срезаем его, кромку красим цветом предмета
    lb, n = nd.label(al > 128); sz = nd.sum(al > 128, lb, range(1, n + 1)); keep = np.isin(lb, 1 + np.flatnonzero(sz > sz.max() * .02))
    al = np.where(nd.binary_dilation(keep, iterations=2), np.clip((al - 70) / 165, 0, 1), 0)
    idx = nd.distance_transform_edt(al < .98, return_distances=False, return_indices=True)
    rgb = a[..., :3][idx[0], idx[1]]
    r = Image.fromarray(np.dstack([rgb, al * 255]).round().astype('uint8'), 'RGBA')
    return r.crop(r.getchannel('A').point(lambda v: 255 * (v > 8)).getbbox())
def sheet(f, cols, rows, names, holes, H):
    im = Image.open(f'{art}/{f}'); w, h = im.width / cols, im.height / rows
    for i, n in enumerate(names):
        if n == '-': continue
        x, y = i % cols, i // cols
        c = cut(im.crop((round(x * w), round(y * h), round((x + 1) * w), round((y + 1) * h))), holes); c.thumbnail(H, Image.LANCZOS)
        c.save(f'{out}/{n}.webp', quality=84, method=6, alpha_quality=90); print(n, c.size)
sheet('cups.png', 3, 2, ['cup-1', 'cup-2', 'cup-3', 'tickets', 'band'], 150, (400, 400))
sheet('chips.png', 3, 2, ['chip-0', 'chip-1', 'chip-2', 'chip-3', 'chip-4', 'chip-5'], 0, (360, 360))
# Портреты: центр лица и сторона квадрата в исходнике
P = [(190,178,300),(577,172,300),(958,168,300),(192,596,330),(577,604,300),(960,597,300),(190,166,300),(577,164,300),(960,164,300),(192,592,262),(573,602,310),(960,604,320)]
for i, (x, y, s) in enumerate(P):
    im = Image.open(f'{art}/ava{i // 6 + 1}.png').convert('RGB'); y0 = max((i % 6) // 3 * 432, round(y - s / 2)); x0 = x - s // 2
    im.crop((x0, y0, x0 + s, y0 + s)).resize((288, 288), Image.LANCZOS).save(f'{out}/a-{i}.webp', quality=82, method=6)
# Высокий портрет для кабинета, 1:1,4 как у карты. У астронавта срез выше эмблемы и уже шеврона
for i in range(12):
    im = Image.open(f'{art}/ava{i // 6 + 1}.png').convert('RGB'); cx, cy = i % 3 * 384, (i % 6) // 3 * 432
    x0, w, h = (50, 286, 400) if i == 9 else (P[i][0] - cx - 154, 308, 431)
    x0 = min(max(x0, 0), 384 - w); im.crop((cx + x0, cy + 1, cx + x0 + w, cy + 1 + h)).resize((308, 431), Image.LANCZOS).save(f'{out}/p-{i}.webp', quality=82, method=6)
# Кубки с фишками и новые наборы: предметы в ряд, каждый целым пятном, по порядку слева направо
def row(f, names, H):
    im = Image.open(f'{art}/{f}').convert('RGBA'); a = np.asarray(im); lb, n = nd.label(a[..., 3] > 150); sz = nd.sum(a[..., 3] > 150, lb, range(1, n + 1)); top = np.argsort(sz)[::-1][:len(names)] + 1; print(sz[top - 1])
    top = sorted(top, key=lambda k: np.flatnonzero((lb == k).any(0)).mean())
    for k, n in zip(top, names):
        m = nd.binary_dilation(lb == k, iterations=3); b = a.copy(); b[..., 3] = np.where(m, a[..., 3], 0); c = Image.fromarray(b); c = cut(c.crop(c.getbbox()), 0)
        c.thumbnail(H, Image.LANCZOS); c.save(f'{out}/{n}.webp', quality=86, method=6, alpha_quality=92); print(n, c.size)
if __name__ == '__main__':
    row('cups2.png', ['cup-1', 'cup-2', 'cup-3'], (400, 440))
    row('packs2.png', ['chip-6', 'chip-7', 'chip-8'], (400, 360))
# Крупные наборы: переполненный кейс, сундук, гора. В каждом следующем фишек заметно больше
sheet('chips-big.png', 2, 2, ['-', 'chip-9', 'chip-10', 'chip-11'], 0, (420, 420))
# Особые эмоции за столом
sheet('react.png', 4, 2, ['e-face', 'e-clown', 'e-fish', 'e-snail', 'e-popcorn', 'e-duck', 'e-money', 'e-tea'], 0, (200, 200))
# Сейф на полтора миллиона, рубашки «Медуза» и «Горизонт», мрамор для «Кинцуги»
c = cut(Image.open(f'{art}/vault.png'), 0); c.thumbnail((440, 440), Image.LANCZOS); c.save(f'{out}/chip-11.webp', quality=88, method=6, alpha_quality=92); print('vault', c.size)
def full(f, n, size, inset=0):
    im = Image.open(f'{art}/{f}.png').convert('RGB'); w, h = im.size; w2 = min(w, h * size[0] / size[1]) - inset * 2; h2 = w2 * size[1] / size[0]
    im.crop((round((w - w2) / 2), round((h - h2) / 2), round((w + w2) / 2), round((h + h2) / 2))).resize(size, Image.LANCZOS).save(f'{out}/{n}.webp', quality=82, method=6)
full('bk-medusa', 'bk-medusa', (320, 448)); full('bk-hole', 'bk-hole', (320, 448)); full('fc-kintsugi', 'fc-kin', (240, 336))
# Эмблемы рангов, хромовые масти «Голограммы», золотой стол: змея кусает свой хвост
sheet('ranks.png', 4, 3, [f'rk-{i}' for i in (0, 1, 2, 3, 4, 6, 5, 8, 7, 9, 10, 11)], 0, (220, 220))
sheet('holo-suits.png', 2, 2, ['hs-0', 'hs-1', 'hs-2', 'hs-3'], 0, (200, 200))
for f, n, w in (('au-snake', 'au', 1000), ('au-snake-wide', 'au-wide', 1600)):
    c = cut(Image.open(f'{art}/{f}.png'), 0); c.thumbnail((w, w), Image.LANCZOS); c.save(f'{out}/{n}.webp', quality=86, method=6, alpha_quality=95)
