#!/usr/bin/env python3
"""
Automação Android/ADB/Emulator para a pipeline QA de Minhas Partidas.
Regras de segurança:
- Sempre passa `-s SERIAL` em comandos adb quando há dispositivo/emulador selecionado.
- Nunca toca em dispositivos físicos (apenas `emulator-*`).
- Nunca apaga ou recria AVDs existentes sem permissão explícita.
"""
from __future__ import annotations

import os
import platform
import re
import shutil
import subprocess
import time
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple


def _run(
    cmd: List[str],
    timeout: int = 60,
    env: Optional[Dict[str, str]] = None,
    cwd: Optional[Path] = None,
) -> Tuple[int, str, str]:
    try:
        proc = subprocess.run(
            cmd,
            stdout=subprocess.PIPE,
            stderr=subprocess.PIPE,
            text=True,
            encoding="utf-8",
            errors="replace",
            timeout=timeout,
            env=env,
            cwd=str(cwd) if cwd else None,
        )
        return proc.returncode, proc.stdout.strip(), proc.stderr.strip()
    except FileNotFoundError as exc:
        return 127, "", f"Executável não encontrado: {exc}"
    except subprocess.TimeoutExpired:
        return 124, "", f"Timeout após {timeout}s executando: {' '.join(cmd)}"
    except Exception as exc:
        return 1, "", str(exc)


def _find_first(paths: List[Path]) -> Optional[str]:
    for p in paths:
        if p.is_file():
            return str(p)
    return None


def diagnose_environment(config: Dict[str, Any]) -> Dict[str, Any]:
    tc = config.get("toolchain", {})
    sdk_dir = Path(tc.get("androidSdk", ""))
    jdk_dir = Path(tc.get("jdk17", ""))
    gradle_dir = Path(tc.get("gradle", ""))
    studio_exe = Path(tc.get("androidStudioExe", ""))
    root_dir = Path(config["project"]["root"])

    java_bin = shutil.which("java") or _find_first([jdk_dir / "bin" / "java.exe", jdk_dir / "bin" / "java"])
    gradle_bin = shutil.which("gradle") or _find_first([gradle_dir / "bin" / "gradle.bat", gradle_dir / "bin" / "gradle"])
    node_bin = shutil.which("node") or _find_first([
        Path(r"C:\Program Files\nodejs\node.exe"),
        Path(r"C:\Program Files (x86)\nodejs\node.exe"),
    ])
    adb_bin = shutil.which("adb") or _find_first([sdk_dir / "platform-tools" / "adb.exe"])
    emu_bin = _find_first([sdk_dir / "emulator" / "emulator.exe"])
    avd_mgr = _find_first([sdk_dir / "cmdline-tools" / "latest" / "bin" / "avdmanager.bat"])

    env_info: Dict[str, Any] = {
        "os": platform.platform(),
        "system": platform.system(),
        "release": platform.release(),
        "arch": platform.machine(),
        "python": platform.python_version(),
        "projectRoot": str(root_dir),
        "androidDir": str(root_dir / config["project"]["androidDir"]),
        "tools": {
            "java": java_bin,
            "gradle": gradle_bin,
            "node": node_bin,
            "git": shutil.which("git"),
            "adb": adb_bin,
            "emulator": emu_bin,
            "avdmanager": avd_mgr,
            "androidStudio": str(studio_exe) if studio_exe.is_file() else None,
        },
        "versions": {},
        "androidSdk": {
            "path": str(sdk_dir),
            "exists": sdk_dir.is_dir(),
            "platforms": [],
            "buildTools": [],
            "systemImages": [],
            "hasNdk": (sdk_dir / "ndk").is_dir(),
        },
        "avds": [],
        "adbDevices": [],
        "gitStatus": "",
        "blockers": [],
    }

    if java_bin:
        rc, out, err = _run([java_bin, "-version"], timeout=15)
        env_info["versions"]["java"] = (err or out).splitlines()[0] if (err or out) else f"exit {rc}"
    else:
        env_info["blockers"].append("Java/JDK 17 não encontrado.")

    if gradle_bin:
        gradle_env = os.environ.copy()
        if java_bin:
            jdk_home = str(Path(java_bin).resolve().parent.parent)
            gradle_env["JAVA_HOME"] = jdk_home
            gradle_env["PATH"] = f"{Path(java_bin).resolve().parent}{os.pathsep}{gradle_env.get('PATH', '')}"
        rc, out, err = _run([gradle_bin, "--version"], timeout=30, env=gradle_env)
        line = next((ln for ln in (out or err).splitlines() if "Gradle " in ln), None)
        env_info["versions"]["gradle"] = line or (out or err)[:120]

    if node_bin:
        rc, out, err = _run([node_bin, "--version"], timeout=15)
        env_info["versions"]["node"] = out or err

    if env_info["tools"]["git"]:
        rc, out, _ = _run([env_info["tools"]["git"], "status", "--short"], timeout=15, cwd=root_dir)
        env_info["gitStatus"] = out if rc == 0 else "erro ao consultar git status"

    if sdk_dir.is_dir():
        if (sdk_dir / "platforms").is_dir():
            env_info["androidSdk"]["platforms"] = sorted(p.name for p in (sdk_dir / "platforms").iterdir() if p.is_dir())
        if (sdk_dir / "build-tools").is_dir():
            env_info["androidSdk"]["buildTools"] = sorted(p.name for p in (sdk_dir / "build-tools").iterdir() if p.is_dir())
        sys_img_dir = sdk_dir / "system-images"
        if sys_img_dir.is_dir():
            imgs = []
            for p in sys_img_dir.rglob("system.img"):
                imgs.append(str(p.parent.relative_to(sdk_dir)))
            env_info["androidSdk"]["systemImages"] = sorted(imgs)

    if emu_bin:
        rc, out, err = _run([emu_bin, "-list-avds"], timeout=20)
        if rc == 0:
            env_info["avds"] = [ln.strip() for ln in out.splitlines() if ln.strip()]
        else:
            env_info["blockers"].append(f"emulator -list-avds falhou: {err or out}")
    else:
        env_info["blockers"].append("Android Emulator não encontrado no SDK.")

    if adb_bin:
        rc, out, err = _run([adb_bin, "version"], timeout=15)
        if rc == 0 and out:
            env_info["versions"]["adb"] = out.splitlines()[0]
        rc, out, err = _run([adb_bin, "devices", "-l"], timeout=20)
        if rc == 0:
            devs = []
            for ln in out.splitlines()[1:]:
                ln = ln.strip()
                if not ln:
                    continue
                parts = ln.split()
                devs.append({"serial": parts[0], "state": parts[1] if len(parts) > 1 else "unknown", "raw": ln})
            env_info["adbDevices"] = devs
        else:
            env_info["blockers"].append(f"ADB não conseguiu conectar/iniciar daemon: {err or out}")
    else:
        env_info["blockers"].append("ADB não encontrado.")

    return env_info


def get_running_emulators(adb_bin: str) -> List[str]:
    rc, out, _ = _run([adb_bin, "devices"], timeout=15)
    if rc != 0:
        return []
    serials: List[str] = []
    for ln in out.splitlines()[1:]:
        parts = ln.strip().split()
        if len(parts) >= 2 and parts[0].startswith("emulator-") and parts[1] == "device":
            serials.append(parts[0])
    return serials


def wait_for_boot(adb_bin: str, serial: str, timeout_sec: int = 180) -> bool:
    deadline = time.time() + timeout_sec
    _run([adb_bin, "-s", serial, "wait-for-device"], timeout=min(timeout_sec, 90))
    while time.time() < deadline:
        rc, out, _ = _run([adb_bin, "-s", serial, "shell", "getprop", "sys.boot_completed"], timeout=15)
        if rc == 0 and out.strip() == "1":
            return True
        time.sleep(3)
    return False


def ensure_emulator(config: Dict[str, Any], env_info: Dict[str, Any], avd_override: Optional[str] = None) -> Dict[str, Any]:
    adb_bin = env_info["tools"].get("adb")
    emu_bin = env_info["tools"].get("emulator")
    if not adb_bin:
        return {"status": "BLOCKED", "serial": None, "reason": "ADB indisponível."}

    existing = get_running_emulators(adb_bin)
    if existing:
        serial = existing[0]
        booted = wait_for_boot(adb_bin, serial, timeout_sec=60)
        return {"status": "PASS" if booted else "BLOCKED", "serial": serial, "reason": "Emulador já estava ativo."}

    if not emu_bin:
        return {"status": "BLOCKED", "serial": None, "reason": "emulator.exe não encontrado."}

    avds = env_info.get("avds", [])
    target_avd = avd_override or config["emulator"]["preferredAvd"]
    if target_avd not in avds:
        if avds:
            target_avd = avds[0]
        else:
            return {
                "status": "BLOCKED",
                "serial": None,
                "reason": (
                    f"Nenhum AVD encontrado (preferido: {target_avd}). "
                    "Crie o AVD no Android Studio (Device Manager) com Android 15 / API 35."
                ),
            }

    emu_cfg = config["emulator"]
    cmd = [
        emu_bin,
        "-avd", target_avd,
        "-gpu", str(emu_cfg.get("gpu", "auto")),
        "-cores", str(emu_cfg.get("cores", 4)),
        "-memory", str(emu_cfg.get("ramMb", 4096)),
        "-no-boot-anim",
        "-no-snapshot-load",
    ]
    subprocess.Popen(cmd, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)

    timeout_sec = int(emu_cfg.get("bootTimeoutSec", 180))
    deadline = time.time() + timeout_sec
    while time.time() < deadline:
        running = get_running_emulators(adb_bin)
        if running:
            serial = running[0]
            if wait_for_boot(adb_bin, serial, timeout_sec=int(deadline - time.time())):
                return {"status": "PASS", "serial": serial, "avd": target_avd, "reason": f"AVD {target_avd} iniciado."}
        time.sleep(4)

    return {"status": "BLOCKED", "serial": None, "avd": target_avd, "reason": f"Timeout ao aguardar boot do AVD {target_avd}."}


def run_functional_and_perf(
    config: Dict[str, Any],
    adb_bin: str,
    serial: str,
    apk_path: Path,
    report_dir: Path,
    capture_screenshots: bool = True,
) -> Dict[str, Any]:
    pkg = config["project"]["packageName"]
    activity = config["project"]["mainActivity"]
    tests: List[Dict[str, Any]] = []
    metrics: List[Dict[str, Any]] = []

    def add_test(tid: str, name: str, cat: str, status: str, details: str) -> None:
        tests.append({"id": tid, "name": name, "category": cat, "status": status, "details": details, "evidence": {}})

    # Limpa logcat
    _run([adb_bin, "-s", serial, "logcat", "-c"], timeout=15)

    # Instala APK
    if apk_path.is_file():
        rc, out, err = _run([adb_bin, "-s", serial, "install", "-r", str(apk_path)], timeout=120)
        if rc == 0 and "Success" in out:
            add_test("FUNC-01", "Instalação do APK no emulador", "functional", "PASS", f"APK instalado em {serial}.")
        else:
            add_test("FUNC-01", "Instalação do APK no emulador", "functional", "FAIL", f"Falha ao instalar: {err or out}")
            return {"tests": tests, "metrics": metrics}
    else:
        add_test("FUNC-01", "Instalação do APK no emulador", "functional", "BLOCKED", f"APK não encontrado: {apk_path}")
        return {"tests": tests, "metrics": metrics}

    # Inicia Activity principal e mede tempo de start
    rc, out, err = _run([adb_bin, "-s", serial, "shell", "am", "start", "-W", "-n", f"{pkg}/{activity}"], timeout=45)
    total_time_match = re.search(r"TotalTime:\s*(\d+)", out)
    launch_ms = int(total_time_match.group(1)) if total_time_match else None
    if rc == 0 and "Error" not in out:
        add_test("FUNC-02", "Abertura inicial do aplicativo (MainActivity)", "functional", "PASS", f"App iniciado em {launch_ms}ms." if launch_ms else "App iniciado.")
        if launch_ms is not None:
            metrics.append({"metric": "cold_start_ms", "value": launch_ms, "unit": "ms", "context": serial})
    else:
        add_test("FUNC-02", "Abertura inicial do aplicativo (MainActivity)", "functional", "FAIL", f"Falha ao abrir: {err or out}")

    time.sleep(5)

    # Captura screenshot
    if capture_screenshots:
        shots_dir = report_dir / "screenshots"
        shots_dir.mkdir(parents=True, exist_ok=True)
        local_png = shots_dir / "01_startup.png"
        remote_png = "/sdcard/qa_startup.png"
        rc_sc, _, _ = _run([adb_bin, "-s", serial, "shell", "screencap", "-p", remote_png], timeout=20)
        if rc_sc == 0:
            _run([adb_bin, "-s", serial, "pull", remote_png, str(local_png)], timeout=20)
            _run([adb_bin, "-s", serial, "shell", "rm", "-f", remote_png], timeout=10)

    # Ciclo de vida Android (HOME -> volta ao app)
    _run([adb_bin, "-s", serial, "shell", "input", "keyevent", "KEYCODE_HOME"], timeout=15)
    time.sleep(2)
    rc_res, out_res, _ = _run([adb_bin, "-s", serial, "shell", "am", "start", "-n", f"{pkg}/{activity}"], timeout=20)
    time.sleep(2)
    add_test(
        "FUNC-15", "Ciclo de vida Android (background / foreground)", "functional",
        "PASS" if rc_res == 0 else "FAIL",
        "Retorno do background executado sem erro." if rc_res == 0 else f"Erro ao retomar: {out_res}",
    )

    # Métricas de memória (dumpsys meminfo)
    rc_mem, out_mem, _ = _run([adb_bin, "-s", serial, "shell", "dumpsys", "meminfo", pkg], timeout=20)
    if rc_mem == 0:
        m = re.search(r"TOTAL PSS:\s*(\d+)", out_mem) or re.search(r"TOTAL\s+(\d+)", out_mem)
        if m:
            metrics.append({"metric": "mem_total_pss_kb", "value": int(m.group(1)), "unit": "KB", "context": pkg})
            add_test("PERF-01", "Coleta de memória (dumpsys meminfo)", "performance", "PASS", f"TOTAL PSS: {m.group(1)} KB.")
        else:
            add_test("PERF-01", "Coleta de memória (dumpsys meminfo)", "performance", "BLOCKED", "TOTAL PSS não encontrado na saída.")
    else:
        add_test("PERF-01", "Coleta de memória (dumpsys meminfo)", "performance", "BLOCKED", "dumpsys meminfo indisponível.")

    # Coleta logcat e checa crashes / ANRs
    rc_log, out_log, _ = _run([adb_bin, "-s", serial, "logcat", "-d", "-v", "time"], timeout=30)
    log_file = report_dir / "logcat.txt"
    log_file.write_text(out_log or "", encoding="utf-8", errors="replace")
    has_crash = ("FATAL EXCEPTION" in out_log) and (pkg in out_log)
    has_anr = ("ANR in " in out_log) and (pkg in out_log)
    if has_crash or has_anr:
        add_test("FUNC-16", "Estabilidade (sem crash / ANR no logcat)", "functional", "FAIL", f"Detectado crash={has_crash}, ANR={has_anr}.")
    else:
        add_test("FUNC-16", "Estabilidade (sem crash / ANR no logcat)", "functional", "PASS", "Nenhum FATAL EXCEPTION ou ANR detectado para o pacote.")

    return {"tests": tests, "metrics": metrics}
