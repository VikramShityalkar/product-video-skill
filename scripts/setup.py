"""Check or install what the video tools need.   setup.py check | setup.py install | setup.py install phone
Everything lives in one folder: $PRODUCT_VIDEO_HOME, or the path in the skill's home.txt, or ~/.cache/product-video"""
import os, shutil, subprocess, sys, urllib.request, zipfile
from pathlib import Path
_saved = Path(__file__).resolve().parent.parent / "home.txt"
HOME = Path(os.environ.get("PRODUCT_VIDEO_HOME") or (_saved.read_text("utf8").strip() if _saved.exists() else "") or Path.home() / ".cache" / "product-video")
os.environ["PRODUCT_VIDEO_HOME"] = str(HOME)      # the scripts started from here use the same folder
PY = HOME / "venv" / ("Scripts/python.exe" if os.name == "nt" else "bin/python")
URL = "https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0/"
MODELS = {"kokoro-v1.0.onnx": 325532387, "voices-v1.0.bin": 28214398}

def ffmpeg():
    d = HOME / "node_modules" / "ffmpeg-static"
    return next((d / n for n in ("ffmpeg.exe", "ffmpeg") if (d / n).exists()), None)

def adb():
    "Only needed to film an Android phone. Uses the Android SDK's copy if there is one"
    n = "adb.exe" if os.name == "nt" else "adb"; h = Path.home()
    sdk = [os.environ.get("ANDROID_HOME"), os.environ.get("ANDROID_SDK_ROOT"), h / "AppData/Local/Android/Sdk", h / "Library/Android/sdk", h / "Android/Sdk", HOME]
    return next((str(p) for p in (Path(s) / "platform-tools" / n for s in sdk if s) if p.exists()), None) or shutil.which("adb")

def install_adb():
    system = {"win32": "windows", "darwin": "darwin"}.get(sys.platform, "linux"); HOME.mkdir(parents=True, exist_ok=True); z = HOME / "platform-tools.zip"
    print("downloading Android platform-tools", flush=True); urllib.request.urlretrieve(f"https://dl.google.com/android/repository/platform-tools-latest-{system}.zip", z)
    with zipfile.ZipFile(z) as f: f.extractall(HOME)
    z.unlink()
    if os.name != "nt": (HOME / "platform-tools" / "adb").chmod(0o755)

def missing():
    m = []
    for f, size in MODELS.items():
        p = HOME / f
        if not p.exists() or p.stat().st_size != size: m.append((f, f"{size/1e6:.0f} MB from github.com/thewh1teagle/kokoro-onnx"))
    if not PY.exists() or subprocess.run([str(PY), "-c", "import kokoro_onnx"], capture_output=True).returncode: m.append(("python packages", "about 50 MB from PyPI (kokoro-onnx, onnxruntime)"))
    if not (HOME / "node_modules" / "playwright-core").exists() or not ffmpeg(): m.append(("node packages", "about 90 MB from npm and GitHub (playwright-core, ffmpeg-static)"))
    return m

def install():
    HOME.mkdir(parents=True, exist_ok=True)
    names = [m[0] for m in missing()]
    for f in MODELS:
        if f in names:
            print("downloading", f, flush=True); part = HOME / (f + ".part")
            urllib.request.urlretrieve(URL + f, part); part.replace(HOME / f)
    if "python packages" in names:
        subprocess.run([sys.executable, "-m", "venv", str(HOME / "venv")], check=True)
        subprocess.run([str(PY), "-m", "pip", "install", "-q", "--disable-pip-version-check", "kokoro-onnx"], check=True)
    if "node packages" in names:
        subprocess.run([shutil.which("npm"), "install", "--prefix", str(HOME), "--no-audit", "--no-fund", "playwright-core", "ffmpeg-static"], check=True)

if __name__ == "__main__":
    if sys.argv[1:] == ["install"]: install()
    if sys.argv[1:] == ["install", "phone"] and not adb(): install_adb()
    m = missing()
    print("Folder:", HOME); [print("MISSING", a, "-", b) for a, b in m]
    if not shutil.which("node"): print("MISSING Node.js - install it first"); m.append(1)
    if not m: print("Ready.")
    print("For filming an Android phone:", adb() or "adb is not installed. 'setup.py install phone' downloads Android platform-tools, under 20 MB from dl.google.com, under Google's Android SDK licence")
    sys.exit(1 if m else 0)
