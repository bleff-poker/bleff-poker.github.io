# Портреты без фона для стола: python3 nobg.py <client/img>. Из p-/q- (520 точек) получаются c-/d- (320 точек, прозрачные)
import glob, os, sys, numpy as np
from PIL import Image
from rembg import remove, new_session
from pymatting import estimate_foreground_ml
out = sys.argv[1]; s = new_session('isnet-general-use')
for f in sorted(glob.glob(f'{out}/[pq]-*-*.webp')):
    n = os.path.basename(f); im = Image.open(f).convert('RGB')
    a = np.asarray(remove(im.resize((1040, 1040), Image.BICUBIC), session=s, only_mask=True).convert('L').resize((520, 520), Image.LANCZOS)) / 255.
    a = np.clip((a - .06) / .88, 0, 1); rgb = np.asarray(im) / 255.
    # предмет, срезанный краем кадра, растворяется, а не обрывается линейкой
    r = np.clip(np.arange(520) / 34., 0, 1); a = a * np.minimum(r, r[::-1])[None, :] * np.clip(np.arange(520) / 14., 0, 1)[:, None]
    fg = estimate_foreground_ml(rgb, a)  # снимаем цвет старого фона с кромки
    r = Image.fromarray((np.dstack([fg, a]).clip(0, 1) * 255).round().astype('uint8'), 'RGBA').resize((320, 320), Image.LANCZOS)
    r.save(f"{out}/{'c' if n[0] == 'p' else 'd'}{n[1:]}", quality=84, method=6, alpha_quality=90); print(n, flush=True)
print('END')
