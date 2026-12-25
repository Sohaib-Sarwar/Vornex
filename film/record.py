"""Records the app on a connected Android phone. Taps run on the phone, so their times are exact.
usage: python record.py <flow> [flow ...]   (start on the demo home screen, currency PKR)"""
import subprocess, sys, json, re
T = lambda x, y, w=.7: ('tap', x, y, w)
HOME = T(270, 2234, 1.2)
FLOWS = {
  'home': [T(440, 596, 1.5), T(890, 1480, 1.6), T(440, 596, 1.2), T(190, 1480, 1.6)],
  'send': [T(146, 1390, 1.5), T(540, 1640, .35), T(540, 2010, 1.3), T(540, 2237, 1.7), T(770, 1045, 1.2), T(540, 2237, 3.2)],
  'claim': [T(780, 2253, 3.0), T(540, 2237, 1.5)],
  'back': [T(450, 2234, 2.6)],
  'scam': [T(810, 2234, 1.6), T(540, 1395, 4.6)],
  'swap': [T(875, 1610, 1.4), T(220, 1460, .35), T(540, 2015, .35), T(540, 2015, 1.6), T(540, 2237, 3.4)],
}
def run(name):
    steps = FLOWS[name]; s = [f'screenrecord --bit-rate 14000000 /sdcard/v-{name}.mp4 & P=$!', 'sleep 1.6', 'echo S $(date +%s%N)']
    for _, x, y, w in steps: s += [f'echo T $(date +%s%N) {x} {y}', f'input tap {x} {y}', f'sleep {w}']
    s += ['kill -2 $P; wait $P; echo E']; out = subprocess.run(['adb', 'shell', '\n'.join(s)], capture_output=True, text=True).stdout
    t = re.findall(r'T (\d+) (\d+) (\d+)', out); z = int(re.search(r'S (\d+)', out)[1]) - 1_600_000_000
    subprocess.run(['adb', 'pull', f'/sdcard/v-{name}.mp4', f'work/raw/{name}.mp4'], capture_output=True, env={**__import__('os').environ, 'MSYS_NO_PATHCONV': '1'}); subprocess.run(['adb', 'shell', 'rm', f'/sdcard/v-{name}.mp4'])
    json.dump([[round((int(a) - z) / 1e9, 3), int(x), int(y)] for a, x, y in t], open(f'work/raw/{name}.json', 'w')); print(name, len(t), 'taps')
for n in sys.argv[1:]: run(n)
