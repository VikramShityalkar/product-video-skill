"""Narrate one video. Run by build.py inside the tools' own Python.   voice.py <project dir> <video id> <threads>"""
import json, sys, wave
from pathlib import Path
import numpy as np, onnxruntime as ort
from kokoro_onnx import Kokoro
home = Path(sys.executable).parents[2]; proj, vid, th = Path(sys.argv[1]), sys.argv[2], int(sys.argv[3])
P = json.loads((proj / "project.json").read_text("utf8")); v = next(x for x in P["videos"] if x["id"] == vid); V = P.get("voice", {})
o = ort.SessionOptions(); o.intra_op_num_threads = th
k = Kokoro.from_session(ort.InferenceSession(str(home / "kokoro-v1.0.onnx"), o, providers=["CPUExecutionProvider"]), str(home / "voices-v1.0.bin"))
SR = 24000; n = 0; track = []; scenes = []
def push(a):
    global n; track.append(a.astype(np.float32)); n += len(a)
push(np.zeros(SR // 2))
for s in v["scenes"]:
    t0 = n / SR; sent = []
    for j, line in enumerate(s["say"]):
        said = line
        for a, b in P.get("pronounce", []): said = said.replace(a, b)
        a, _ = k.create(said, voice=V.get("name", "af_heart"), speed=V.get("speed", 1.0) * (1 if len(line) > 25 else .94), lang=V.get("lang", "en-us"))
        i = np.where(np.abs(a) > .006)[0]; a = a[max(0, i[0] - 480):i[-1] + 1400]
        sent.append([n / SR, (n + len(a)) / SR, line]); push(a); push(np.zeros(int((.34 if j < len(s["say"]) - 1 else .95) * SR)))
    scenes.append({**s, "t0": t0, "t1": n / SR, "sent": sent})
push(np.zeros(int(1.2 * SR))); scenes[-1]["t1"] = n / SR
out = proj / "work"; x = np.concatenate(track)
w = wave.open(str(out / f"{vid}.wav"), "wb"); w.setparams((1, 2, SR, 0, "NONE", "")); w.writeframes((np.clip(x, -1, 1) * 32000).astype("<i2").tobytes()); w.close()
(out / f"{vid}.json").write_text(json.dumps({"total": n / SR, "scenes": scenes, "brand": P.get("brand", {}), "labels": P.get("labels", {})}), "utf8")
print(f"voice {vid}: {n/SR:.0f} s")
