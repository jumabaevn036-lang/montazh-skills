#!/usr/bin/env python3
"""DENI · проверка компьютера перед работой: что установлено, чего не хватает и какой командой поставить.
Ничего не устанавливает сам — только показывает. Запуск:  python3 doctor.py [2d3d|8bit|blender]

Ключ Gemini проверяется только на наличие (значение не печатается и никуда не отправляется).
"""
import os, platform, shutil, subprocess, sys

STYLE = (sys.argv[1] if len(sys.argv) > 1 else "all").lower()
OS = platform.system()  # Darwin / Windows / Linux
MAC, WIN = OS == "Darwin", OS == "Windows"


def ver(cmd):
    try:
        return subprocess.run(cmd, capture_output=True, text=True, timeout=20).stdout.strip().splitlines()[0]
    except Exception:
        return None


def pyhas(mod):
    try:
        __import__(mod); return True
    except Exception:
        return False


def blender_path():
    p = shutil.which("blender")
    if p: return p
    for c in ["/Applications/Blender.app/Contents/MacOS/Blender", r"C:\Program Files\Blender Foundation"]:
        if os.path.exists(c): return c
    return None


inst = {
    "brew": ('/bin/bash -c "$(curl -fsSL https://raw.githubusercontent.com/Homebrew/install/HEAD/install.sh)"', None),
    "node": ("brew install node", "winget install OpenJS.NodeJS.LTS"),
    "ffmpeg": ("brew install ffmpeg", "winget install Gyan.FFmpeg"),
    "git": ("xcode-select --install", "winget install Git.Git"),
    "blender": ("brew install --cask blender", "winget install BlenderFoundation.Blender"),
    "chrome": ("brew install --cask google-chrome", "winget install Google.Chrome"),
    "uv": ("brew install uv", "winget install astral-sh.uv"),
}
rows, missing = [], []


def row(name, ok, info, key=None, need=True):
    rows.append(("OK " if ok else ("-- " if not need else "XX ")) + f"{name:<22} {info or ''}")
    if not ok and need and key:
        cmd = inst[key][1 if WIN else 0]
        if cmd: missing.append(f"{name}: {cmd}")


if MAC:
    row("Homebrew", bool(shutil.which("brew")), ver(["brew", "--version"]), "brew")
nv = ver(["node", "--version"])
row("Node.js >= 22", bool(nv) and int(nv.lstrip("v").split(".")[0]) >= 22, nv, "node")
row("ffmpeg / ffprobe", bool(shutil.which("ffmpeg") and shutil.which("ffprobe")), ver(["ffmpeg", "-version"]), "ffmpeg")
row("git", bool(shutil.which("git")), ver(["git", "--version"]), "git")
row(f"Python {sys.version.split()[0]}", sys.version_info >= (3, 10), "нужен 3.10+")
row("numpy + Pillow", pyhas("numpy") and pyhas("PIL"), "pip install numpy pillow")
if not (pyhas("numpy") and pyhas("PIL")): missing.append("numpy + Pillow: python3 -m pip install --user numpy pillow")
wh = pyhas("mlx_whisper") or pyhas("faster_whisper")
row("Whisper (тайминги)", wh, "mlx-whisper (Mac M) или faster-whisper")
if not wh: missing.append("Whisper: python3 -m pip install --user " + ("mlx-whisper" if MAC and platform.machine() == "arm64" else "faster-whisper"))
chrome = shutil.which("google-chrome") or os.path.exists("/Applications/Google Chrome.app")
row("Google Chrome", chrome, "Remotion/HyperFrames могут скачать свой браузер сами", "chrome", need=False)
if STYLE in ("blender", "all", "8bit"):
    bp = blender_path()
    row("Blender 4.2+", bool(bp), ver([bp, "--version"]) if bp and os.path.isfile(bp) else bp, "blender", need=STYLE == "blender")
    row("uv (для Blender MCP)", bool(shutil.which("uvx")), "необязательно: живой Blender через MCP", "uv", need=False)
row("GEMINI_API_KEY", bool(os.environ.get("GEMINI_API_KEY")), "необязательно: Nano Banana (нужен биллинг Google)", need=False)

print(f"DENI doctor · {OS} {platform.machine()} · стиль: {STYLE}\n")
print("\n".join(rows))
print("\nOK = есть · XX = нужно поставить · -- = необязательно")
if missing:
    print("\nПоставить:")
    for m in missing: print("  " + m)
else:
    print("\nВсё обязательное на месте.")
