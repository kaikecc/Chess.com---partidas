#!/usr/bin/env python3
"""Pipeline local de Minhas Partidas. Requer macOS, Xcode e Node.js."""
import argparse
import fcntl
import hashlib
import json
import os
import plistlib
import subprocess
import sys
import time
from datetime import datetime, timedelta
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urlsplit

IOS = Path(__file__).resolve().parent
ROOT = IOS.parent
WWW = IOS / "www"
CACHE = IOS / ".deploy"
PROJECT = "MinhasPartidas"
os.environ["PATH"] += ":/opt/homebrew/bin:/usr/local/bin"


def run(*cmd, **kwargs):
    return subprocess.run(cmd, cwd=ROOT, check=True, **kwargs)


class Page(HTMLParser):
    def __init__(self):
        super().__init__()
        self.assets = set()
        self.inline = []
        self.script = False

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        src = None
        if tag == "script":
            src = attrs.get("src")
            self.script = not src and attrs.get("type", "") in ("", "text/javascript")
        elif tag == "link" and attrs.get("rel") == "stylesheet":
            src = attrs.get("href")
        if src:
            url = urlsplit(src)
            path = Path(url.path)
            if url.scheme or url.netloc or path.is_absolute() or ".." in path.parts:
                raise SystemExit(f"Referência fora do pacote offline: {src}")
            self.assets.add(path)

    def handle_data(self, data):
        if self.script:
            self.inline.append(data)

    def handle_endtag(self, tag):
        if tag == "script":
            self.script = False


def sync(validate=True):
    html = (ROOT / "Visualizar partidas.html").read_text()
    page = Page()
    page.feed(html)
    if "</head>" not in html or not (WWW / "ios.css").is_file():
        raise SystemExit("Verifique o cabeçalho HTML e www/ios.css.")
    html = html.replace("</head>", '<link rel="stylesheet" href="ios.css"></head>', 1)
    pieces = {Path("pecas-neo", color + piece + ".png")
              for color in "wb" for piece in "kqrbnp"}
    assets = page.assets | pieces | {Path(f) for f in ("LICENSE", "THREE-LICENSE", "revisao-dados.js")}
    files = {p: (ROOT / p).read_bytes() for p in assets}
    files[Path("index.html")] = html.encode()
    if validate:
        for path in sorted(assets):
            if path.suffix == ".js":
                run("node", "--check", ROOT / path)
        for script in page.inline:
            run("node", "--check", input=script.encode())
    changed = []
    for path, data in files.items():
        dest = WWW / path
        if not dest.exists() or dest.read_bytes() != data:
            dest.parent.mkdir(parents=True, exist_ok=True)
            temp = dest.with_name(dest.name + ".tmp")
            temp.write_bytes(data)
            temp.replace(dest)
            changed.append(str(path))
    print("Web atualizado:", ", ".join(sorted(changed)) or "sem alterações")


def validate():
    result = run(sys.executable, "qa/run_validation.py", "--regression", "--report",
                 stdout=subprocess.PIPE)
    report = Path(json.loads(result.stdout)["outputs"]["json"])
    data = json.loads(report.read_text())
    print("QA:", data["summary"], report)
    for test in data["tests"]:
        if test["status"] == "PASS":
            continue
        print(test["status"], test["id"], test["details"])
        if test["id"] in ("INT-04", "INT-05") and test["status"] == "BLOCKED":
            continue  # APK Android e Stockfish 19 opcional
        if test["status"] != "N/A" or test["id"] == "UNIT-JS-01":
            raise SystemExit("Validação interrompida. Consulte o relatório.")
    if not data["tests"]:
        raise SystemExit("Relatório sem testes.")


def device_json(*args):
    output = CACHE / "device.json"
    run("xcrun", "devicectl", *args, "--timeout", "45", "--json-output", output,
        stdout=subprocess.DEVNULL)
    return json.loads(output.read_text())["result"]


def phone(requested):
    phones = {}
    for item in device_json("list", "devices")["devices"]:
        hw = item["hardwareProperties"]
        if (hw.get("reality") == "physical" and hw.get("deviceType") == "iPhone"
                and item["connectionProperties"].get("pairingState") == "paired"):
            phones[hw["udid"]] = item["deviceProperties"]["name"]
    if requested is None and len(phones) == 1:
        requested = next(iter(phones))
    if requested not in phones:
        for udid, name in phones.items():
            print(name, udid)
        raise SystemExit("Conecte e pareie o iPhone. Se houver vários, use --device UDID.")
    print("Destino:", phones[requested])
    return requested


def build(device):
    destination = f"platform=iOS,id={device}" if device else "generic/platform=iOS Simulator"
    args = ["xcodebuild", "-project", IOS / (PROJECT + ".xcodeproj"), "-scheme", PROJECT,
            "-configuration", "Debug", "-destination", destination,
            "-derivedDataPath", CACHE / "DerivedData"]
    if device:
        args.extend(["-allowProvisioningUpdates", "-allowProvisioningDeviceRegistration"])
    else:
        args.append("ONLY_ACTIVE_ARCH=YES")
    log = CACHE / "build.log"
    print("Compilação incremental:", log)
    with log.open("w") as stream:
        try:
            run(*args, "build", stdout=stream, stderr=subprocess.STDOUT)
        except subprocess.CalledProcessError:
            lines = log.read_text(errors="replace").splitlines()
            print("\n".join([line for line in lines if "error:" in line] + lines[-12:]))
            raise
    platform = "iphoneos" if device else "iphonesimulator"
    app = CACHE / "DerivedData/Build/Products" / ("Debug-" + platform) / (PROJECT + ".app")
    for path in WWW.rglob("*"):
        if path.is_file() and not path.name.startswith("."):
            if (app / "www" / path.relative_to(WWW)).read_bytes() != path.read_bytes():
                raise SystemExit(f"Recurso divergente no app: {path}")
    print("Build e recursos offline verificados.")
    return app


def verify(app, device):
    # O Finder pode anexar metadados ao produto entre builds incrementais.
    # Limite a limpeza ao pacote gerado, sem tocar nos arquivos-fonte.
    for attr in ("com.apple.FinderInfo", "com.apple.ResourceFork"):
        subprocess.run(["/usr/bin/xattr", "-rd", attr, app], stderr=subprocess.DEVNULL)
    run("codesign", "--verify", "--strict", app)
    bundle = plistlib.loads((app / "Info.plist").read_bytes())["CFBundleIdentifier"]
    profile = app / "embedded.mobileprovision"
    info = plistlib.loads(run("security", "cms", "-D", "-i", profile, stdout=subprocess.PIPE).stdout)
    expiry = info["ExpirationDate"]
    print("Perfil válido até", expiry, "UTC")
    if device not in info.get("ProvisionedDevices", []) or expiry <= datetime.utcnow():
        raise SystemExit("Perfil expirado ou incompatível. Confira Signing & Capabilities.")
    if expiry - datetime.utcnow() < timedelta(days=1):
        print("Atenção: o perfil expira em menos de 24 horas.")
    return bundle


def deploy(app, device, force, bundle):
    profile = app / "embedded.mobileprovision"
    # O CodeResources assinado inclui as assinaturas dos recursos e bibliotecas.
    digest = hashlib.sha256()
    for path in (app / PROJECT, app / "_CodeSignature/CodeResources", profile, app / "Info.plist"):
        digest.update(path.read_bytes())
    state = CACHE / (device + ".sha256")
    same = state.exists() and state.read_text() == digest.hexdigest()
    if not force and same and device_json("device", "info", "apps", "--device", device,
                                         "--bundle-id", bundle)["apps"]:
        print("Mesmo pacote já instalado. Use --force para reinstalar.")
        return
    run("xcrun", "devicectl", "device", "install", "app", "--device", device, app, "--timeout", "120")
    state.write_text(digest.hexdigest())
    try:
        run("xcrun", "devicectl", "device", "process", "launch", "--terminate-existing",
            "--device", device, bundle, "--timeout", "45")
    except subprocess.CalledProcessError:
        state.unlink(missing_ok=True)
        raise SystemExit("App instalado, mas não abriu. Desbloqueie o iPhone e confira a confiança "
                         "em Ajustes → Geral → VPN e Gerenciamento de Dispositivo.")
    print("App instalado e aberto no iPhone.")


def snapshot():
    # Observe apenas fontes, sem reagir aos relatórios e produtos gerados.
    paths = {ROOT / "Visualizar partidas.html", WWW / "ios.css", ROOT / "LICENSE",
             ROOT / "THREE-LICENSE", IOS / (PROJECT + ".xcodeproj/project.pbxproj")}
    page = Page()
    try:
        page.feed((ROOT / "Visualizar partidas.html").read_text())
    except (OSError, SystemExit):
        pass  # A sincronização informa o erro e aguarda o próximo salvamento.
    paths.update(ROOT / path for path in page.assets)
    for pattern in ("*.js", "*.css", "pecas-neo/*.png", "tests/*.js", "ios-app/*.swift",
                    "ios-app/Assets.xcassets/**/*"):
        paths.update(ROOT.glob(pattern))
    return {path: (path.stat().st_mtime_ns, path.stat().st_size)
            for path in paths if path.is_file() and not path.name.startswith(".")}


def pipeline(args):
    sync(not args.sync)
    if args.sync:
        return
    validate()
    device = None if args.check else phone(args.device)
    app = build(device)
    if device:
        bundle = verify(app, device)
        if not args.build:
            deploy(app, device, args.force, bundle)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    modes = parser.add_mutually_exclusive_group()
    modes.add_argument("--sync", action="store_true", help="Somente sincronizar o conteúdo web")
    modes.add_argument("--check", action="store_true", help="Validar e compilar para simulador")
    modes.add_argument("--build", action="store_true", help="Assinar sem instalar")
    parser.add_argument("--watch", action="store_true", help="Repetir ao salvar as fontes")
    parser.add_argument("--device", help="UDID do iPhone pareado")
    parser.add_argument("--force", action="store_true", help="Reinstalar mesmo sem alterações")
    args = parser.parse_args()
    CACHE.mkdir(exist_ok=True)
    with (CACHE / "lock").open("w") as lock:
        try:
            fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
        except BlockingIOError:
            raise SystemExit("Já existe uma execução da pipeline.")
        if not args.watch:
            pipeline(args)
            return
        if not (args.check or args.sync):
            args.device = phone(args.device)
        previous = None
        while True:
            current = snapshot()
            if current != previous:
                time.sleep(1)
                if current != snapshot():
                    continue
                previous = current
                try:
                    pipeline(args)
                except (SystemExit, OSError, subprocess.CalledProcessError, KeyError, ValueError) as error:
                    print("Execução interrompida:", error, file=sys.stderr)
                print("Aguardando alterações. Ctrl+C encerra.")
            time.sleep(2)


if __name__ == "__main__":
    try:
        main()
    except KeyboardInterrupt:
        sys.exit(130)
    except (OSError, subprocess.CalledProcessError, KeyError, ValueError) as error:
        sys.exit(f"Pipeline interrompida: {error}")
