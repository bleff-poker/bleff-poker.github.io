# Собирает client/snd/cards.wav и client/src/snd.json из набора Kenney «Casino Audio» (CC0, kenney.nl/assets/casino-audio)
# Запуск: python3 tools/sounds.py ПАПКА_С_OGG
import sys, json, subprocess, wave
import numpy as np
R = 24000
# имя: (файл, с какой мс, по какую, плавный вход, плавный выход, срез верхов Гц)
CUT = {
  'slide1': ('card-slide-1', 90, 300, 40, 110, 3600), 'slide2': ('card-slide-3', 20, 210, 40, 100, 3400), 'slide3': ('card-slide-5', 50, 260, 45, 110, 3400), 'slide4': ('card-slide-6', 90, 300, 50, 110, 3200),
  'lay1': ('card-place-1', 100, 320, 35, 120, 3400), 'lay2': ('card-slide-2', 20, 200, 35, 110, 3400), 'lay3': ('card-slide-8', 190, 380, 40, 120, 3200),
  'away1': ('card-shove-1', 125, 480, 90, 230, 2600), 'away2': ('card-shove-4', 205, 480, 60, 190, 2600), 'lift': ('card-shove-3', 125, 370, 90, 150, 2400),
  'chip1': ('chip-lay-1', 38, 165, 4, 90, 3000), 'chip2': ('chips-stack-1', 76, 250, 4, 120, 3000), 'chip3': ('chips-collide-1', 76, 230, 4, 110, 3000), 'chips': ('chips-stack-3', 14, 360, 6, 160, 3000), 'knock': ('chip-lay-3', 82, 240, 3, 100, 1400),
}
src, out, at, sp = sys.argv[1], [], 0, {}
for n, (f, a, b, i, o, lp) in CUT.items():
  x = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', f'{src}/{f}.ogg', '-af', f'highpass=f={110 if 'chip' in f else 280},lowpass=f={lp}:p=2,lowpass=f={lp*1.5}:p=1', '-ac', '1', '-ar', str(R), '-f', 'f32le', '-'], capture_output=True).stdout, np.float32)
  x = x[int(a * R / 1000):int(b * R / 1000)].copy(); k = int(i * R / 1000); m = int(o * R / 1000)
  x[:k] *= np.sin(np.linspace(0, np.pi / 2, k)) ** 2; x[-m:] *= np.cos(np.linspace(0, np.pi / 2, m)) ** 2
  w = int(.02 * R); loud = np.sqrt(np.convolve(x ** 2, np.ones(w) / w, 'same').max()); x *= .16 / loud; x = np.tanh(x * 1.4) / 1.4  # одинаковая громкость, острые пики сглажены
  sp[n] = [round(at / R, 4), round(len(x) / R, 4), round(float(np.argmax(np.convolve(x ** 2, np.ones(w) / w, 'same'))) / R, 3)]
  out += [x, np.zeros(int(.02 * R))]; at += len(x) + int(.02 * R)
y = np.concatenate(out)
with wave.open('client/snd/cards.wav', 'wb') as h: h.setnchannels(1); h.setsampwidth(2); h.setframerate(R); h.writeframes((np.clip(y, -1, 1) * 32767).astype('<i2').tobytes())
json.dump(sp, open('client/src/snd.json', 'w'))
