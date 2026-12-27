"""Build the offline Android application with JDK and stock Android SDK tools."""
import os
from pathlib import Path
import secrets
import shutil
import subprocess
import tempfile
from zipfile import ZipFile, ZIP_DEFLATED


ROOT = Path(__file__).resolve().parents[1]
ANDROID = ROOT / "android"
DIST = ROOT / "dist"
SDK = Path(os.environ.get("ANDROID_HOME") or os.environ.get("ANDROID_SDK_ROOT") or
           Path.home() / "Android" / "Sdk")
PLATFORM = SDK / "platforms" / "android-35" / "android.jar"
TOOLS = SDK / "build-tools" / os.environ.get("BAYLINE_BUILD_TOOLS", "35.0.0")
OUTPUT = ROOT / "Bayline.apk"


def tool(name):
    ext = (".bat" if name in ("d8", "apksigner") else ".exe") if os.name == "nt" else ""
    return TOOLS / (name + ext)


def run(*args):
    subprocess.run([str(arg) for arg in args], check=True)


def signing_key():
    alias = os.environ.get("BAYLINE_ALIAS", "bayline")
    if "BAYLINE_KEYSTORE" in os.environ:
        path = Path(os.environ["BAYLINE_KEYSTORE"]).expanduser()
        if not path.is_file() or not os.environ.get("BAYLINE_STORE_PASS"):
            raise SystemExit("Set BAYLINE_KEYSTORE and BAYLINE_STORE_PASS for your existing key.")
    else:
        keys = Path.home() / ".android" / "bayline"
        keys.mkdir(parents=True, mode=0o700, exist_ok=True)
        path = keys / "signing.p12"
        password = keys / "signing.password"
        if not path.exists() and not password.exists():
            with open(password, "x", opener=lambda name, flags: os.open(name, flags, 0o600)) as stream:
                stream.write(secrets.token_urlsafe(36))
        if not password.exists():
            raise SystemExit("Missing password file for " + str(path))
        os.environ["BAYLINE_STORE_PASS"] = password.read_text().strip()
        if not path.exists():
            run("keytool", "-genkeypair", "-keyalg", "RSA", "-keysize", "3072",
                "-storetype", "PKCS12", "-keystore", path, "-alias", alias,
                "-validity", "10000", "-storepass:env", "BAYLINE_STORE_PASS",
                "-dname", "CN=Bayline Android,O=Bayline")
            path.chmod(0o600)
        print("Keep this private signing directory for updates:", keys)
    return path, alias


def main():
    if not PLATFORM.exists() or not tool("aapt2").exists():
        raise SystemExit("Install the Android 35 platform and build-tools 35.0.0, then set ANDROID_HOME.")
    if not (DIST / "index.html").is_file():
        raise SystemExit("Run npm run build first.")
    with tempfile.TemporaryDirectory(dir=DIST) as tmp:
        build = Path(tmp)
        assets = build / "assets"
        classes = build / "classes"
        dex = build / "dex"
        for folder in [assets, classes, dex]:
            folder.mkdir()
        shutil.copyfile(DIST / "index.html", assets / "index.html")
        run(tool("aapt2"), "compile", "--dir", ANDROID / "res", "-o", build / "resources.zip")
        run(tool("aapt2"), "link", "-I", PLATFORM, "-A", assets,
            "--manifest", ANDROID / "AndroidManifest.xml", "-o", build / "base.apk",
            build / "resources.zip")
        compiler = ["javac"] if shutil.which("javac") else ["java", "-m", "jdk.compiler/com.sun.tools.javac.Main"]
        run(*compiler, "-source", "8", "-target", "8", "-Xlint:-options", "-encoding", "UTF-8",
            "-bootclasspath", os.pathsep.join(map(str, [PLATFORM, TOOLS / "core-lambda-stubs.jar"])),
            "-d", classes, *sorted((ANDROID / "src").rglob("*.java")))
        run(tool("d8"), "--release", "--min-api", "26", "--lib", PLATFORM,
            "--output", dex, *sorted(classes.rglob("*.class")))
        with ZipFile(build / "base.apk", "a") as apk:
            apk.write(dex / "classes.dex", "classes.dex", ZIP_DEFLATED)
        run(tool("zipalign"), "-f", "4", build / "base.apk", build / "aligned.apk")
        key, alias = signing_key()
        args = ["--key-pass", "env:BAYLINE_KEY_PASS"] if "BAYLINE_KEY_PASS" in os.environ else []
        signed = build / "signed.apk"
        run(tool("apksigner"), "sign", "--ks", key, "--ks-key-alias", alias,
            "--ks-pass", "env:BAYLINE_STORE_PASS", *args, "--v4-signing-enabled", "false",
            "--out", signed, build / "aligned.apk")
        run(tool("apksigner"), "verify", "--verbose", "--print-certs", signed)
        run(tool("zipalign"), "-c", "4", signed)
        with ZipFile(signed) as apk:
            if apk.testzip() is not None or apk.read("assets/index.html") != (ROOT / "Bayline.html").read_bytes():
                raise SystemExit("APK integrity check failed.")
        signed.replace(OUTPUT)
        print("Ready:", OUTPUT)


if __name__ == "__main__":
    main()
