# Usage: python scripts/shots_json.py src/videos/<name>/story.ts out/<name>/shots.json
# Writes shots.json (shot frame ranges, crossfade windows, flash) from story.ts for scripts/short_qa.py.
import json, re, sys
src = open(sys.argv[1] if len(sys.argv) > 1 else "src/videos/korkyt/story.ts", encoding="utf-8").read()
shots = [{"id": int(i), "a": int(a), "b": int(b) if b != "TOTAL" else int(re.search(r"TOTAL = (\d+)", src).group(1))}
         for i, a, b in re.findall(r"\{ id: (\d+), a: (\d+), b: (\w+),", src)]
xf = {int(k): int(v) for k, v in re.findall(r"(\d+): (\d+)", re.search(r"XFADE[^=]*= \{([^}]*)\}", src).group(1))}
fl = re.search(r"FLASHES = \[([\d, ]+)\]", src) or re.search(r"FLASH_AT = (\d+)", src)
flashes = [int(x) for x in fl.group(1).split(",")] if fl else []
xfade = [[s["a"] - xf[s["id"]] // 2, s["a"] + xf[s["id"]] // 2] for s in shots if s["id"] in xf]
# planned hard cuts inside shots, and 7-frame flip kicks (SNAP / DROP1 / hammer blows)
cuts = [[int(f), int(f)] for f in re.findall(r"\{ f: (\d+), cut: true", src)]
consts = {k: float(v) for k, v in re.findall(r"\b([A-Z][A-Z0-9_]*) = ([\d.]+)\b", src)}
wm = re.search(r"export const W = \{(.*?)\};", src, re.S)
if wm: consts.update({"W." + k: float(v) for k, v in re.findall(r"(\w+): ([\d.]+)", wm.group(1))})
kicks = []
m = re.search(r"const KICKS[^=]*= \[(.*?)\];", src)
if m:
    for t0, _ in re.findall(r"\[([\w.]+), ([\d.]+)\]", m.group(1)):
        try: f0 = round((consts[t0] if t0 in consts else float(t0)) * 30)
        except ValueError: continue  # an expression the parser cannot read: skip that kick
        kicks.append([f0, f0 + 8])
out = sys.argv[2] if len(sys.argv) > 2 else "out/shots.json"
import os; os.makedirs(os.path.dirname(out) or ".", exist_ok=True)
json.dump({"shots": shots, "xfade": xfade, "planned": cuts + kicks + [[f, f + 4] for f in flashes]}, open(out, "w"), indent=1)
print(len(shots), "shots", xfade, flashes, "cuts", [c[0] for c in cuts], "kicks", kicks)
