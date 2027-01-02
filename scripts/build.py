"""build.py <project dir> new|login|map|phone|capture|voice|check|stills|render|script|approve script|approve pictures [video id ...]
"capture" takes an optional session name instead of video ids. "phone" takes check|apps|open|look|tap|type|swipe|back|record|stop|restore."""
import hashlib, json, os, re, subprocess, sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent)); sys.dont_write_bytecode = True
import setup
HERE = Path(__file__).parent; proj = Path(sys.argv[1]).resolve(); cmd = sys.argv[2]
for d in ("work", "script", "screens", "final") if cmd == "new" else ("work",): (proj / d).mkdir(parents=True, exist_ok=True)
if cmd == "new":
    if not (proj / ".gitignore").exists(): (proj / ".gitignore").write_text("# screens can show private data, and work holds sign-ins\nwork/\nscreens/\n*.mp4\n", "utf8")
    sys.exit(print("Ready:", proj))
if cmd in ("login", "map"): sys.exit(subprocess.run(["node", str(HERE / "explore.js"), cmd, str(proj), *sys.argv[3:]]).returncode)      # no project.json needed yet
ENV = {**os.environ, "PRODUCT_VIDEO_LIB": str(HERE / "capture-lib.js"), "PRODUCT_VIDEO_HOME": str(setup.HOME), "PRODUCT_VIDEO_ADB": setup.adb() or "", "PRODUCT_VIDEO_FFMPEG": str(setup.ffmpeg() or "")}
if cmd == "phone": sys.exit(subprocess.run(["node", str(HERE / "phone.js"), str(proj), *sys.argv[3:]], env=ENV).returncode)
P = json.loads((proj / "project.json").read_text("utf8")); W = proj / "work"; W.mkdir(exist_ok=True); OUT = proj / ("output" if (proj / "output").exists() else "final")      # older projects used "output"
SC = proj / "screens"; SC.mkdir(exist_ok=True)
# Two stops for a person: the script, then the pictures with a voice sample. Any later change to either needs a new yes
def state(what):
    h = hashlib.sha256(json.dumps([[v["id"], v["scenes"]] for v in P["videos"]] + [P.get("pronounce"), P.get("voice")][:0 if what == "script" else 2], ensure_ascii=False, sort_keys=True).encode())
    if what == "pictures":
        for f in sorted(W.glob("shots-*.json")): h.update(f.read_bytes()); [h.update((W / x["img"]).read_bytes()) for x in json.loads(f.read_text("utf8"))]
    return h.hexdigest()
approved = lambda what: (W / f"approved-{what}.txt").exists() and (W / f"approved-{what}.txt").read_text() == state(what)
if cmd in ("voice", "render") and not approved("script"): sys.exit("STOP: the script is not approved in its current wording. Run script, show script/script.md to the user, and run 'approve script' only after they say yes.")
if cmd == "render" and not approved("pictures"): sys.exit("STOP: the pictures are not approved as they are now. Run stills, show the storyboards and voice sample in screens/ to the user, and run 'approve pictures' only after they say yes.")
vids = [v for v in P["videos"] if cmd in ("capture", "approve") or not sys.argv[3:] or v["id"] in sys.argv[3:]]
if not vids: sys.exit("No such video id")
cores = os.cpu_count() or 4
FF = str(setup.ffmpeg()); run = lambda *a, **k: subprocess.run([str(x) for x in a], check=True, **k)
ff = lambda *a: run(FF, "-y", "-loglevel", "error", *a)
probe = lambda f, af: subprocess.run([FF, "-hide_banner", "-i", str(f), "-af", af, "-f", "null", "-"], capture_output=True, text=True, encoding="utf8", errors="replace").stderr
def each(fn, jobs, n):
    with ThreadPoolExecutor(n) as ex: return list(ex.map(fn, jobs))
timing = lambda v: json.loads((W / f"{v['id']}.json").read_text("utf8"))

def spans(c, q):      # when each picture of a scene is on screen
    at = [c["sent"][int(x["at"])][0] + x["at"] % 1 * (c["sent"][int(x["at"])][1] - c["sent"][int(x["at"])][0]) for x in q]
    return list(zip([c["t0"] + .3] + [a - .25 for a in at[1:]], [a - .25 for a in at[1:]] + [c["t1"]]))

def merge():
    s = {}
    for f in sorted(W.glob("shots-*.json")):
        for x in json.loads(f.read_text("utf8")): s.setdefault(x["scene"], []).append(x)
    for x in s.values(): x.sort(key=lambda y: y["at"])
    (W / "shots.json").write_text(json.dumps(s), "utf8"); return s

def check():
    s, bad, ids = merge(), [], [c["id"] for v in P["videos"] for c in v["scenes"]]
    bad += [f"scene id used twice: {i}" for i in {i for i in ids if ids.count(i) > 1}] + [f"shots for unknown scene: {i}" for i in s if i not in ids]
    for v in vids:
        for c in v["scenes"]:
            if c["kind"] not in ("app", "card", "list", "columns"): bad.append(f"{c['id']}: unknown kind {c['kind']}")
            if c["kind"] != "app": continue
            q = s.get(c["id"], [])
            if not q or q[0]["at"] != 0: bad.append(f"{c['id']}: needs a shot at sentence 0")
            bad += [f"{c['id']}: shot at {x['at']} but only {len(c['say'])} sentences" for x in q if x["at"] >= len(c["say"])]
            if len({json.dumps([x.get("phone"), round(x["size"][0] / x["size"][1], 2) if x.get("size") else 0]) for x in q}) > 1: bad.append(f"{c['id']}: mixes web and phone, or upright and sideways; use separate scenes")
        if not (W / f"{v['id']}.json").exists(): bad.append(f"{v['id']}: no voice yet; run voice")
        elif [c["say"] for c in timing(v)["scenes"]] != [c["say"] for c in v["scenes"]]: bad.append(f"{v['id']}: script changed since the voice was made; run voice again")
        else:
            for c in timing(v)["scenes"]:
                q = [x for x in s.get(c["id"], []) if x["at"] < len(c["say"])]
                if c["kind"] == "app" and q: bad += [f"{c['id']}: a {x['clip']['dur']:.1f} s recording has only {b - a:.1f} s to play; shorten it, or give it more sentences" for x, (a, b) in zip(q, spans(c, q)) if x.get("clip") and x["clip"]["dur"] > 1.6 * (b - a)]
    print("\n".join(bad) or "Check passed."); return not bad

def voice(v): run(setup.PY, HERE / "voice.py", proj, v["id"], max(1, cores // min(len(vids), 4)))
def stills(v):
    d, s, t = timing(v), json.loads((W / "shots.json").read_text("utf8")), []
    for c in d["scenes"]:
        at = [c["sent"][int(x["at"])][0] + x["at"] % 1 * (c["sent"][int(x["at"])][1] - c["sent"][int(x["at"])][0]) for x in s.get(c["id"], [])] if c["kind"] == "app" else []
        q = s.get(c["id"], []) if c["kind"] == "app" else []; t += [a + (b - a) * k for x, (a, b) in zip(q, spans(c, q)) if x.get("clip") for k in (.1, .4)]      # a recording also gets two pictures on the way
        t += [max(a, b - .35) for a, b in zip(at, at[1:])] + [c["t1"] - (.9 if c is d["scenes"][-1] else .5)]     # just before each change of picture
    for f in (W / "stills" / v["id"]).glob("*.jpg"): f.unlink()
    run("node", HERE / "render.js", proj, v["id"], "stills", ",".join(f"{x:.2f}" for x in sorted(t)))
    for f in SC.glob(f"storyboard-{v['id']}-*.jpg"): f.unlink()
    ff("-framerate", 1, "-i", W / "stills" / v["id"] / "%03d.jpg", "-vf", "scale=800:-1,tile=3x4", SC / f"storyboard-{v['id']}-%d.jpg"); print("look at", *sorted(SC.glob(f"storyboard-{v['id']}-*.jpg")))

def subtitles(v, d):
    st = lambda x: "%02d:%02d:%02d,%03d" % (x // 3600, x // 60 % 60, x % 60, int(x % 1 * 1000)); o = []
    for c in d["scenes"]:
        for a, b, line in c["sent"]:
            w = line.split(); k = max(1, -(-len(line) // 84)); parts = [" ".join(w[len(w) * i // k:len(w) * (i + 1) // k]) for i in range(k)]
            for p in parts: e = a + (b - a) * len(p) / sum(map(len, parts)) if k > 1 else b; o.append(f"{len(o)+1}\n{st(a)} --> {st(min(e, b))}\n{p}\n"); a = e if k > 1 else a
    (OUT / f"{v['id']}.srt").write_text("\n".join(o), "utf8")

def mix(v):
    d = timing(v); T = d["total"]; fr = W / "frames" / v["id"]; pic = W / f"{v['id']}-picture.mp4"
    (fr / "all.txt").write_text("".join((fr / f"list-{i}.txt").read_text() for i in range(WORK)))
    ff("-f", "concat", "-safe", 0, "-i", fr / "all.txt", "-vf", "fps=30,format=yuv420p", "-c:v", "libx264", "-preset", "fast", "-crf", 18, "-threads", 3, pic)
    m = f"atrim=0:{T},afade=t=in:d=1,afade=t=out:st={T-2.5}:d=2.5"; end = ["-map", "0:v", "-map", "[a]", "-c:v", "copy", "-c:a", "aac", "-b:a", "192k", "-t", f"{T:.2f}", "-movflags", "+faststart"]
    lv = float(re.findall(r"I:\s+(-?[\d.]+) LUFS", probe(W / f"{v['id']}.wav", "ebur128"))[-1])
    # one gentle gain and a safety limiter. Loudness "normalisers" squash the voice and make it harsh
    ff("-i", pic, "-i", W / f"{v['id']}.wav", "-stream_loop", -1, "-i", W / "music.wav", "-filter_complex",
       f"[1:a]aresample=48000,volume={-19.6-lv:.1f}dB,alimiter=limit=0.8:level=false,asplit[v][k];[v]pan=stereo|c0=c0|c1=c0[s];[2:a]volume={P.get('music', .1)},{m}[m];[m][k]sidechaincompress=threshold=0.03:ratio=3:attack=80:release=600[d];[s][d]amix=inputs=2:normalize=0:duration=longest[a]", *end, OUT / f"{v['id']}.mp4")
    ff("-i", pic, "-stream_loop", -1, "-i", W / "music.wav", "-filter_complex", f"[1:a]volume=0.35,{m}[a]", *end, OUT / f"{v['id']}-no-voice.mp4")
    subtitles(v, d); r = probe(OUT / f"{v['id']}.mp4", "ebur128=peak=true"); h, mi, s = re.search(r"Duration: (\d+):(\d+):([\d.]+)", r).groups(); got = int(h) * 3600 + int(mi) * 60 + float(s)
    lo, pk = float(re.findall(r"I:\s+(-?[\d.]+) LUFS", r)[-1]), float(re.findall(r"Peak:\s+(-?[\d.]+)", r)[-1])
    ok = abs(got - T) < .3 and -18.5 < lo < -14 and pk < -.5
    print(f"{'OK ' if ok else 'BAD'} {v['id']}: {got:.1f} s, planned {T:.1f}, loudness {lo} LUFS, peak {pk} dB"); return ok

if cmd == "capture": sys.exit(subprocess.run(["node", str(proj / "capture.js"), *sys.argv[3:]], env=ENV).returncode)
elif cmd == "voice": each(voice, vids, 4)
elif cmd == "check": sys.exit(not check())
elif cmd == "stills":
    if not check(): sys.exit(1)
    each(stills, vids, 4)
    ff("-i", W / f"{vids[0]['id']}.wav", "-t", 20, "-af", "afade=t=out:st=19:d=1", "-c:a", "aac", "-b:a", "160k", SC / "voice-sample.m4a"); print("voice sample:", SC / "voice-sample.m4a")
elif cmd == "render":
    if not check(): sys.exit(1)
    OUT.mkdir(exist_ok=True); WORK = 4 if len(vids) == 1 else 2
    if not (W / "music.wav").exists(): run(setup.PY, HERE / "music.py", W / "music.wav")
    for v in vids:
        for f in (W / "frames" / v["id"]).glob("*"): f.unlink()
    each(lambda j: run("node", HERE / "render.js", proj, j[0]["id"], "frames", j[1], WORK), [(v, i) for v in vids for i in range(WORK)], max(2, min(8, cores * 2 // 3)))
    sys.exit(not all(each(mix, vids, 3)))
elif cmd == "script":
    (proj / "script").mkdir(exist_ok=True); o = [f"# {P.get('brand', {}).get('name', '')} video scripts", "", "Change anything you like. Nothing is recorded until you approve this.", ""]
    for v in P["videos"]:
        o += [f"## {v['id']}: {v['title']}", "", f"About {round(sum(len(l.split()) for c in v['scenes'] for l in c['say']) / 2.6 + 1.6 * len(v['scenes']))} seconds" + (f" · For: {v['for']}" if v.get("for") else ""), "", "| # | On screen | The voice says |", "|---|---|---|"]
        for n, c in enumerate(v["scenes"], 1):
            show = [f"**{c['head']}**", c.get("show") and f"Screen: {c['show']}", c.get("sub"), c.get("do") and f"You do: {c['do']}", c.get("get") and f"You get: {c['get']}", *("✓ " + x for x in c.get("items", [])), *(f"{k['title']}: {k.get('text') or ', '.join(k.get('items', []))}" for k in c.get("columns", []))]
            o.append(f"| {n} | {'<br>'.join(x.replace('|', '/') for x in show if x)} | {' '.join(c['say']).replace('|', '/')} |")
        o.append("")
    (proj / "script" / "script.md").write_text("\n".join(o), "utf8"); print("wrote", proj / "script" / "script.md", "" if approved("script") else "- show it to the user, and run 'approve script' only after they say yes")
elif cmd == "approve":
    what = (sys.argv[3:] or [""])[0]
    if what not in ("script", "pictures"): sys.exit("approve script, or approve pictures")
    if what == "pictures" and not (approved("script") and check()): sys.exit("Approve the script and pass the check first.")
    (W / f"approved-{what}.txt").write_text(state(what)); print(what, "approved")
else: sys.exit(__doc__)
