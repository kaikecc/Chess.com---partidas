#!/usr/bin/env python3
"""
CLI principal da pipeline automatizada QA do aplicativo Minhas Partidas.

Uso típico:
  python qa/run_validation.py --all
  python qa/run_validation.py --diagnose-only
  python qa/run_validation.py --build --report
  python qa/run_validation.py --emulator --functional --performance --report
"""
from __future__ import annotations

import argparse
import json
import os
import subprocess
import sys
from datetime import datetime
from pathlib import Path
from typing import Any, Dict, List

QA_DIR = Path(__file__).resolve().parent
ROOT_DIR = QA_DIR.parent
sys.path.insert(0, str(QA_DIR / "scripts"))
sys.path.insert(0, str(QA_DIR / "tests" / "unit"))

from android_runner import diagnose_environment, ensure_emulator, run_functional_and_perf
from report_generator import generate_reports
from validate_static import run_static_suite


def load_config() -> Dict[str, Any]:
    return json.loads((QA_DIR / "config.json").read_text(encoding="utf-8"))


def run_node_unit_tests(env_info: Dict[str, Any]) -> Dict[str, Any]:
    node_bin = env_info["tools"].get("node")
    test_file = ROOT_DIR / "tests" / "game-review-engine.test.js"
    if not test_file.is_file():
        return {"id": "UNIT-JS-01", "name": "Testes unitários Node (game-review-engine.test.js)", "category": "unit", "status": "N/A", "details": "Arquivo não encontrado.", "evidence": {}}
    if not node_bin:
        return {"id": "UNIT-JS-01", "name": "Testes unitários Node (game-review-engine.test.js)", "category": "unit", "status": "BLOCKED", "details": "Node.js não está instalado/no PATH.", "evidence": {}}
    proc = subprocess.run([node_bin, "--test", str(test_file)], stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True, encoding="utf-8", errors="replace", timeout=60)
    status = "PASS" if proc.returncode == 0 else "FAIL"
    details = (proc.stdout or proc.stderr).strip().splitlines()[-1] if (proc.stdout or proc.stderr) else f"exit {proc.returncode}"
    return {"id": "UNIT-JS-01", "name": "Testes unitários Node (game-review-engine.test.js)", "category": "unit", "status": status, "details": details, "evidence": {"exit_code": proc.returncode}}


def run_gradle_build(config: Dict[str, Any], env_info: Dict[str, Any], variant: str, report_dir: Path) -> Dict[str, Any]:
    android_dir = ROOT_DIR / config["project"]["androidDir"]
    gradle_bin = env_info["tools"].get("gradle")
    jdk_dir = config["toolchain"].get("jdk17")
    sdk_dir = config["toolchain"].get("androidSdk")
    task = "assembleDebug" if variant.lower() == "debug" else "assembleRelease"

    if not gradle_bin or not jdk_dir or not Path(jdk_dir).is_dir():
        return {"status": "BLOCKED", "notes": "Gradle ou JDK 17 portátil não encontrado.", "logPath": None}

    env = os.environ.copy()
    env["JAVA_HOME"] = jdk_dir
    env["ANDROID_HOME"] = sdk_dir
    env["ANDROID_SDK_ROOT"] = sdk_dir
    env["PATH"] = f"{Path(jdk_dir) / 'bin'};{Path(gradle_bin).parent};{env.get('PATH', '')}"

    proc = subprocess.run(
        [gradle_bin, "--no-daemon", task],
        cwd=str(android_dir),
        env=env,
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        text=True,
        encoding="utf-8",
        errors="replace",
        timeout=300,
    )
    log_path = report_dir / "build.log"
    log_path.write_text((proc.stdout or "") + "\n--- STDERR ---\n" + (proc.stderr or ""), encoding="utf-8")

    if proc.returncode == 0:
        return {"status": "PASS", "notes": f"Gradle {task} concluído com sucesso.", "logPath": str(log_path)}
    snippet = (proc.stderr or proc.stdout or "").strip().splitlines()
    reason = snippet[-1] if snippet else f"exit {proc.returncode}"
    return {"status": "FAIL", "notes": f"Gradle {task} falhou (exit {proc.returncode}): {reason}", "logPath": str(log_path)}


def main() -> int:
    parser = argparse.ArgumentParser(description="Pipeline QA — Minhas Partidas")
    parser.add_argument("--all", action="store_true", help="Executa todas as etapas")
    parser.add_argument("--diagnose-only", action="store_true", help="Apenas diagnóstico de ambiente")
    parser.add_argument("--build", action="store_true", help="Executa build Gradle")
    parser.add_argument("--emulator", action="store_true", help="Prepara/inicia emulador Android")
    parser.add_argument("--functional", action="store_true", help="Executa testes funcionais no emulador")
    parser.add_argument("--performance", action="store_true", help="Coleta métricas de desempenho no emulador")
    parser.add_argument("--regression", action="store_true", help="Executa suíte estática e regressão")
    parser.add_argument("--report", action="store_true", help="Gera relatório em qa/reports/")
    parser.add_argument("--avd", type=str, default=None, help="Nome do AVD")
    parser.add_argument("--variant", type=str, default="debug", help="Variante de build (debug/release)")
    parser.add_argument("--apk", type=str, default=None, help="Caminho para APK existente")
    parser.add_argument("--runs", type=int, default=1, help="Número de repetições")
    parser.add_argument("--timeout", type=int, default=120, help="Timeout em segundos")
    parser.add_argument("--screenshots", action="store_true", default=True, help="Capturar screenshots")
    parser.add_argument("--no-ide", action="store_true", help="Não abrir Android Studio")
    args = parser.parse_args()

    config = load_config()
    stamp = datetime.now().strftime("%Y-%m-%d_%H-%M-%S")
    report_dir = QA_DIR / "reports" / stamp
    report_dir.mkdir(parents=True, exist_ok=True)

    run_all = args.all or not any([
        args.diagnose_only, args.build, args.emulator, args.functional,
        args.performance, args.regression, args.report
    ])

    env_info = diagnose_environment(config)
    env_cache = QA_DIR / "environment" / "environment.json"
    env_cache.parent.mkdir(parents=True, exist_ok=True)
    env_cache.write_text(json.dumps(env_info, ensure_ascii=False, indent=2), encoding="utf-8")

    if args.diagnose_only:
        print(json.dumps(env_info, ensure_ascii=False, indent=2))
        return 0

    tests: List[Dict[str, Any]] = []
    metrics: List[Dict[str, Any]] = []
    apk_path = Path(args.apk) if args.apk else (ROOT_DIR / config["project"]["defaultApk"])

    # Baseline metrics from real Motorola Edge 40 diagnostic
    baseline = config["referenceDevice"]["baselineDiagnostic"]
    metrics.extend([
        {"metric": "baseline_edge40_init_ms", "value": baseline["initMs"], "unit": "ms", "context": "motorola edge 40 (55 plies)"},
        {"metric": "baseline_edge40_stage1_ms", "value": baseline["stage1Ms"], "unit": "ms", "context": "motorola edge 40 (55 plies)"},
        {"metric": "baseline_edge40_stage2_ms", "value": baseline["stage2Ms"], "unit": "ms", "context": "motorola edge 40 (55 plies)"},
        {"metric": "baseline_edge40_render_ms", "value": baseline["renderMs"], "unit": "ms", "context": "motorola edge 40 (55 plies)"},
        {"metric": "baseline_edge40_total_ms", "value": baseline["totalMs"], "unit": "ms", "context": "motorola edge 40 (55 plies)"},
        {"metric": "baseline_edge40_nps", "value": baseline["lastNps"], "unit": "nps", "context": "sf17.1-lite-st"},
    ])

    # Testes estáticos / unitários / regressão
    if run_all or args.regression:
        tests.extend(run_static_suite(ROOT_DIR, apk_path=apk_path))
        tests.append(run_node_unit_tests(env_info))

    # Build Gradle
    build_status = "NOT RUN"
    build_notes = "Build não solicitado nesta execução."
    if run_all or args.build:
        b = run_gradle_build(config, env_info, args.variant, report_dir)
        build_status = b["status"]
        build_notes = b["notes"]

    # Emulador / Funcional / Performance
    if run_all or args.emulator or args.functional or args.performance:
        emu_res = ensure_emulator(config, env_info, avd_override=args.avd)
        if emu_res["status"] == "PASS" and emu_res.get("serial"):
            adb_bin = env_info["tools"]["adb"]
            fp = run_functional_and_perf(
                config, adb_bin, emu_res["serial"], apk_path, report_dir, capture_screenshots=args.screenshots
            )
            tests.extend(fp["tests"])
            metrics.extend(fp["metrics"])
        else:
            tests.append({
                "id": "EMU-01",
                "name": "Inicialização do Emulador Android e testes instrumentados",
                "category": "functional",
                "status": "BLOCKED",
                "details": emu_res.get("reason", "Emulador indisponível."),
                "evidence": {},
            })

    # Gera relatório
    outputs = {}
    if run_all or args.report:
        outputs = generate_reports(report_dir, config, env_info, tests, metrics, build_status, build_notes)

    print(json.dumps({
        "reportDir": str(report_dir),
        "buildStatus": build_status,
        "outputs": outputs,
        "totalTests": len(tests),
    }, ensure_ascii=False, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
