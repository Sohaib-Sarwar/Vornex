"""The scenes, as the buttons a person would press. `learn` finds where each one is, `record` films it.
usage: python flows.py learn|record <flow> [flow ...]   (Android phone on USB, sample account, Home open)"""
import subprocess, sys, json, re, html, os, time
S = ['-s', os.environ['PHONE']] if os.environ.get('PHONE') else []
adb = lambda *a: subprocess.run(['adb', *S, *a], capture_output=True).stdout.decode('utf8', 'replace')
FLOWS = {
  'home': [('', 3.4), ('Assets', 2.0), ('One day', 1.3), ('Seven days', 1.6)],
  'send': [('', .8), ('Send to Ammi', 1.4), ('5', .3), ('0', 1.0), ('Review', 1.5), ('By link', 1.1), ('Send by link', 3.6), ('Act out a claim', 3.2)],
  'scam': [('', .5), ('Account', 1.4), ('Security', 1.6), ('Test the scam block', 4.5)],
  'receive': [('', .6), ('Receive', 1.8), ('USDT', 3.2)],
  'swap': [('', .6), ('Swap', 1.6), ('1', .25), ('0', .25), ('0', 1.6), ('Swap', 3.0)],
  'activity': [('', .4), ('Activity', 1.8), ('Received', 1.4), ('All', 1.6)],
}
def boxes():
    for _ in range(4):
        x = adb('exec-out', 'uiautomator dump /dev/tty')
        if '<hierarchy' in x: break
    return [(html.unescape(m[1] or m[0]), *map(int, m[2:6])) for m in re.findall(r'<node[^>]*? text="([^"]*)"[^>]*? content-desc="([^"]*)"[^>]*? bounds="\[(-?\d+),(-?\d+)\]\[(-?\d+),(-?\d+)\]"', x) if m[0] or m[1]]
def find(label):
    b = boxes(); hit = [x for x in b if x[0] == label and x[3] > x[1]] or [x for x in b if x[0].startswith(label) and x[3] > x[1]]
    if not hit: raise SystemExit(f'no "{label}" in {[x[0] for x in b][:40]}')
    x = hit[-1] if label in ('Swap', 'Assets') and len(hit) > 1 else hit[0]
    return (x[1] + x[3]) // 2, (x[2] + x[4]) // 2
P = 'work/raw/places.json'; places = json.load(open(P)) if os.path.exists(P) else {}
def learn(name):
    out = []
    for label, wait in FLOWS[name]:
        if label: x, y = find(label); adb('shell', f'input tap {x} {y}'); out.append([x, y]); time.sleep(min(wait, 1.6)); print(name, label, x, y)
    places[name] = out; json.dump(places, open(P, 'w'))
def record(name):
    at = iter(places[name]); s = [f'screenrecord --bit-rate 16000000 /sdcard/v-{name}.mp4 & P=$!', 'sleep 1.6', 'echo S $(date +%s%N)']
    for label, wait in FLOWS[name]:
        if label: x, y = next(at); s += [f'echo T $(date +%s%N) {x} {y}', f'input tap {x} {y}']
        s.append(f'sleep {wait}')
    out = adb('shell', '\n'.join([*s, 'kill -2 $P; wait $P; echo E'])); t = re.findall(r'T (\d+) (\d+) (\d+)', out); z = int(re.search(r'S (\d+)', out)[1]) - 1_600_000_000
    subprocess.run(['adb', *S, 'pull', f'/sdcard/v-{name}.mp4', f'work/raw/{name}.mp4'], capture_output=True); adb('shell', 'rm', f'/sdcard/v-{name}.mp4')
    json.dump([[round((int(a) - z) / 1e9, 3), int(x), int(y)] for a, x, y in t], open(f'work/raw/{name}.json', 'w')); print(name, len(t), 'taps')
if __name__ == '__main__':
    for n in sys.argv[2:]: {'learn': learn, 'record': record}[sys.argv[1]](n)
