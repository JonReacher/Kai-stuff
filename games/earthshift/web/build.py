"""Compile both reactors with the Windows project's Zig toolchain, then bundle offline."""
import argparse
from base64 import b64encode
import json
import os
from pathlib import Path
import subprocess
import sys

ROOT = Path(__file__).resolve().parents[1]
WEB = ROOT / "web"
OUT = ROOT / "build"
ASSETS = ROOT / "assets"
WEB_ASSETS = WEB / "assets"
HOST = (
    "engine", "quality", "audio", "mission", "map", "visor", "photograph",
    "profiles", "menu", "input", "main",
)
HARNESS = ("engine", "mission", "test/driver")


def compile_modules():
    subprocess.run([sys.executable, "pack.py"], check=True)
    for src, dest in (("browser", "game"), ("mixer", "mix")):
        subprocess.run(
            [
                sys.executable, "-m", "ziglang", "c++", "-target", "wasm32-wasi",
                "-mexec-model=reactor", "-std=c++17", "-O3", "-fno-exceptions",
                "-fno-rtti", "-nostdlib++", "-Wno-c++11-narrowing", "-s",
                "-o", f"build/{dest}.wasm", f"web/{src}.cpp",
            ],
            check=True,
        )


def data(path):
    return b64encode(path.read_bytes()).decode("ascii")


def text(path):
    return path.read_text(encoding="utf-8")


def bundle(test):
    assets = {name: data(OUT / f"{name}.wasm") for name in ("game", "mix")}
    assets.update({name: data(ASSETS / f"{name}.jpg") for name in ("mare", "hardware")})
    assets.update({p.stem: data(p) for p in sorted(WEB_ASSETS.glob("*.mp3"))})
    assets["worklet"] = text(WEB / "worklet.js")
    payload = json.dumps(assets, separators=(",", ":"))
    script = ['"use strict";', "const embedded=" + payload + ";"]
    for file in (HARNESS if test else HOST):
        script.append(text(WEB / f"{file}.js"))

    css = text(WEB / "style.css")
    for font in ("inter", "dm", "barlow", "ink"):
        css = css.replace(f"@{font}@", data(WEB_ASSETS / f"{font}.woff2"))
    css = css.replace("@relay@", data(ASSETS / "relay.jpg"))

    html = text(WEB / "index.html")
    notices = "\n\n".join(
        "\n".join(line.rstrip() for line in text(p).splitlines())
        for folder in (ASSETS, WEB_ASSETS)
        for p in sorted(folder.glob("*LICENSE*"))
    )
    html = html.replace("<!--NOTICES-->", "<!--\n" + notices + "\n-->")
    html = html.replace("/*STYLE*/", css).replace("/*GAME*/", "\n".join(script))

    target = OUT / "test.html" if test else ROOT / "Earthshift.html"
    target.write_bytes(html.encode("utf-8"))
    print(f"{target.relative_to(ROOT)}: {target.stat().st_size / 1e6:.2f} MB (single file)")


def main():
    args = argparse.ArgumentParser(description=__doc__)
    args.add_argument("--bundle-only", action="store_true", help="reuse existing WASM for JS/CSS work")
    args.add_argument("--test", action="store_true", help="build a separate local test harness")
    options = args.parse_args()
    os.chdir(ROOT)
    OUT.mkdir(exist_ok=True)
    if not options.bundle_only:
        compile_modules()
    bundle(options.test)


if __name__ == "__main__":
    main()
