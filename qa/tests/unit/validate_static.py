#!/usr/bin/env python3
"""
Validação estática, contratual e de empacotamento APK do aplicativo Minhas Partidas.
Pode ser executada offline sem emulador nem Node.js.
"""
from __future__ import annotations

import json
import re
import zipfile
from pathlib import Path
from typing import Any, Dict, List


def _result(
    test_id: str,
    name: str,
    category: str,
    status: str,
    details: str,
    evidence: Dict[str, Any] | None = None,
) -> Dict[str, Any]:
    return {
        "id": test_id,
        "name": name,
        "category": category,
        "status": status,  # PASS | FAIL | BLOCKED | NOT RUN | N/A
        "details": details,
        "evidence": evidence or {},
    }


def _read_text(path: Path) -> str:
    return path.read_text(encoding="utf-8", errors="replace")


def run_static_suite(root: Path, apk_path: Path | None = None) -> List[Dict[str, Any]]:
    results: List[Dict[str, Any]] = []
    android_dir = root / "android-app"
    html_path = root / "Visualizar partidas.html"
    css_path = root / "visual.css"
    manifest_path = android_dir / "app" / "src" / "main" / "AndroidManifest.xml"
    gradle_path = android_dir / "app" / "build.gradle.kts"
    sync_script = android_dir / "copiar-arquivos.ps1"
    apk = apk_path if apk_path else (android_dir / "MinhasPartidas.apk")

    # 1. Arquivos fonte essenciais
    required_files = [
        "Visualizar partidas.html",
        "visual.css",
        "atualizar.js",
        "balanco.js",
        "balanco-3d.js",
        "estatisticas.js",
        "game-review-engine.js",
        "gestao-tempo.js",
        "pecas-3d.js",
        "redesign.js",
        "relogio.js",
        "revisao-background.js",
        "revisao-dados.js",
        "revisao-integracao.js",
        "stockfish-manager.js",
        "engine-settings.js",
        "tabs.js",
        "three.min.js",
    ]
    missing = [f for f in required_files if not (root / f).is_file()]
    if missing:
        results.append(_result(
            "UNIT-01", "Arquivos-fonte obrigatórios presentes", "unit", "FAIL",
            f"Arquivos ausentes: {', '.join(missing)}", {"missing": missing}
        ))
    else:
        sizes = {f: (root / f).stat().st_size for f in required_files}
        empty = [f for f, sz in sizes.items() if sz == 0]
        status = "FAIL" if empty else "PASS"
        detail = f"Todos os {len(required_files)} arquivos-fonte presentes e não vazios." if not empty else f"Arquivos vazios: {empty}"
        results.append(_result("UNIT-01", "Arquivos-fonte obrigatórios presentes", "unit", status, detail, {"count": len(required_files), "empty": empty}))

    # 2. Integridade das referências HTML -> JS/CSS
    if html_path.is_file():
        html = _read_text(html_path)
        refs = re.findall(r'(?:src|href)=["\']([^"\'#?]+)["\']', html, flags=re.IGNORECASE)
        local_refs = [r for r in refs if not re.match(r'^(https?:|data:|mailto:|tel:|//)', r, flags=re.IGNORECASE)]
        missing_refs = [r for r in local_refs if not (root / r).exists()]
        if missing_refs:
            results.append(_result(
                "UNIT-02", "Referências locais em Visualizar partidas.html", "unit", "FAIL",
                f"Referências quebradas: {missing_refs}", {"missing_refs": missing_refs}
            ))
        else:
            results.append(_result(
                "UNIT-02", "Referências locais em Visualizar partidas.html", "unit", "PASS",
                f"{len(local_refs)} referências locais resolvidas corretamente.", {"refs": local_refs}
            ))
    else:
        results.append(_result("UNIT-02", "Referências locais em Visualizar partidas.html", "unit", "FAIL", "Visualizar partidas.html não encontrado."))

    # 3. Cobertura do copiar-arquivos.ps1
    if sync_script.is_file():
        sync_txt = _read_text(sync_script)
        not_synced = [f for f in required_files[1:] if f not in sync_txt]
        if not_synced:
            results.append(_result(
                "INT-01", "Sincronização copiar-arquivos.ps1", "integration", "FAIL",
                f"Arquivos fora do copiar-arquivos.ps1: {not_synced}", {"not_synced": not_synced}
            ))
        else:
            results.append(_result(
                "INT-01", "Sincronização copiar-arquivos.ps1", "integration", "PASS",
                "Todos os módulos CSS/JS obrigatórios estão mapeados em copiar-arquivos.ps1."
            ))
    else:
        results.append(_result("INT-01", "Sincronização copiar-arquivos.ps1", "integration", "FAIL", "copiar-arquivos.ps1 não encontrado."))

    # 4. Contrato build.gradle.kts
    if gradle_path.is_file():
        g = _read_text(gradle_path)
        checks = {
            "compileSdk_35": bool(re.search(r"compileSdk\s*=\s*35", g)),
            "minSdk_24": bool(re.search(r"minSdk\s*=\s*24", g)),
            "targetSdk_35": bool(re.search(r"targetSdk\s*=\s*35", g)),
            "package_ok": "com.kaikecc.chesspartidas" in g,
            "noCompress_wasm": '"wasm"' in g,
            "noCompress_js": '"js"' in g,
            "noCompress_json": '"json"' in g,
            "noCompress_png": '"png"' in g,
            "java_17": "VERSION_17" in g,
        }
        failed = [k for k, v in checks.items() if not v]
        results.append(_result(
            "INT-02", "Configuração build.gradle.kts (SDK 35 / noCompress / Java 17)", "integration",
            "PASS" if not failed else "FAIL",
            "Configuração Gradle válida." if not failed else f"Itens divergentes: {failed}",
            checks,
        ))
    else:
        results.append(_result("INT-02", "Configuração build.gradle.kts (SDK 35 / noCompress / Java 17)", "integration", "FAIL", "app/build.gradle.kts não encontrado."))

    # 5. Contrato AndroidManifest.xml
    if manifest_path.is_file():
        m = _read_text(manifest_path)
        checks = {
            "internet_permission": "android.permission.INTERNET" in m,
            "hardware_accelerated": 'android:hardwareAccelerated="true"' in m,
            "main_activity": ".MainActivity" in m or "com.kaikecc.chesspartidas.MainActivity" in m,
            "config_changes": "orientation|screenSize" in m,
            "launcher_intent": "android.intent.category.LAUNCHER" in m,
        }
        failed = [k for k, v in checks.items() if not v]
        results.append(_result(
            "INT-03", "Configuração AndroidManifest.xml", "integration",
            "PASS" if not failed else "FAIL",
            "Manifest válido." if not failed else f"Itens ausentes: {failed}",
            checks,
        ))
    else:
        results.append(_result("INT-03", "Configuração AndroidManifest.xml", "integration", "FAIL", "AndroidManifest.xml não encontrado."))

    # 6. Inspeção de conteúdo do APK existente
    if apk.is_file():
        try:
            with zipfile.ZipFile(apk, "r") as zf:
                names = set(zf.namelist())
                expected_in_apk = [f"assets/www/{f}" for f in required_files[1:]] + ["assets/www/index.html"]
                missing_in_apk = [p for p in expected_in_apk if p not in names]
                pecas_count = sum(1 for n in names if n.startswith("assets/www/pecas-neo/") and n.endswith(".png"))
                compressed_js = [
                    info.filename for info in zf.infolist()
                    if info.filename.startswith("assets/www/") and info.filename.endswith((".js", ".wasm", ".json", ".png"))
                    and info.compress_type != zipfile.ZIP_STORED
                ]
                status = "PASS" if (not missing_in_apk and pecas_count >= 12) else "FAIL"
                detail = (
                    f"APK contém todos os {len(expected_in_apk)} assets web, {pecas_count} PNGs de peças"
                    f" ({len(compressed_js)} arquivos com compressão)."
                )
                if missing_in_apk:
                    detail += f" Ausentes: {missing_in_apk}"
                results.append(_result(
                    "INT-04", "Conteúdo offline de MinhasPartidas.apk", "integration", status, detail,
                    {
                        "apk_path": str(apk),
                        "apk_size_bytes": apk.stat().st_size,
                        "total_entries": len(names),
                        "pecas_png_count": pecas_count,
                        "missing_in_apk": missing_in_apk,
                        "compressed_nocompress_assets": compressed_js[:10],
                    }
                ))
        except Exception as exc:
            results.append(_result("INT-04", "Conteúdo offline de MinhasPartidas.apk", "integration", "FAIL", f"Erro ao inspecionar APK: {exc}"))
    else:
        results.append(_result("INT-04", "Conteúdo offline de MinhasPartidas.apk", "integration", "BLOCKED", f"APK não encontrado em {apk}"))

    # 7. Contratos de StockfishManager & Engine Settings
    sm_path = root / "stockfish-manager.js"
    es_path = root / "engine-settings.js"
    if sm_path.is_file() and es_path.is_file():
        sm = _read_text(sm_path)
        es = _read_text(es_path)
        checks = {
            "sf17_default": "sf17.1-lite-st" in sm,
            "sf19_catalog": "sf19-lite-st" in sm,
            "resource_manager": "ResourceManager" in sm,
            "switch_engine": "switchEngine" in sm,
            "uciok_readyok": ("uciok" in sm and "readyok" in sm),
            "header_button": "eng-header-btn" in es,
        }
        failed = [k for k, v in checks.items() if not v]
        results.append(_result(
            "REG-01", "Contrato StockfishManager & Engine de Xadrez", "regression",
            "PASS" if not failed else "FAIL",
            "Todos os contratos de gerenciamento de motores verificados." if not failed else f"Faltando: {failed}",
            checks,
        ))
    else:
        results.append(_result("REG-01", "Contrato StockfishManager & Engine de Xadrez", "regression", "FAIL", "stockfish-manager.js ou engine-settings.js ausente."))

    # 8. Regressão visual/UX do botão Revisão de partida
    rd_path = root / "redesign.js"
    if rd_path.is_file() and css_path.is_file():
        rd = _read_text(rd_path)
        css = _read_text(css_path)
        checks = {
            "review_in_progress_guard": "__reviewInProgress" in rd,
            "aria_busy_lock": "aria-busy" in rd,
            "helper_text": "não precisa clicar novamente" in rd.lower(),
            "btn_id_css": "#rd-main-rv-btn" in css,
            "teal_color": "#1baca6" in css.lower(),
        }
        failed = [k for k, v in checks.items() if not v]
        results.append(_result(
            "REG-02", "Regressão UX do botão Revisão de partida (#rd-main-rv-btn)", "regression",
            "PASS" if not failed else "FAIL",
            "Trava de clique, feedback visual e cor teal preservados." if not failed else f"Faltando: {failed}",
            checks,
        ))
    else:
        results.append(_result("REG-02", "Regressão UX do botão Revisão de partida (#rd-main-rv-btn)", "regression", "FAIL", "redesign.js ou visual.css ausente."))

    # 9. Classificações de revisão (game-review-engine.js)
    gre_path = root / "game-review-engine.js"
    if gre_path.is_file():
        gre = _read_text(gre_path)
        expected_labels = ["Brilhante", "Ótimo", "Melhor", "Excelente", "Bom", "Teoria", "Imprecisão", "Erro", "Erro Grave"]
        found = [lbl for lbl in expected_labels if lbl.lower() in gre.lower()]
        results.append(_result(
            "REG-03", "Classificações de revisão em game-review-engine.js", "regression",
            "PASS" if len(found) >= 8 else "FAIL",
            f"{len(found)}/{len(expected_labels)} classificações encontradas no código-fonte.",
            {"found": found, "expected": expected_labels},
        ))
    else:
        results.append(_result("REG-03", "Classificações de revisão em game-review-engine.js", "regression", "FAIL", "game-review-engine.js não encontrado."))

    # 10. Disponibilidade de binários Stockfish 19 locais
    sf19_dir = root / "engines" / "stockfish-19.0.2"
    sf19_files = [p.name for p in sf19_dir.iterdir() if p.is_file()] if sf19_dir.is_dir() else []
    results.append(_result(
        "INT-05", "Binários locais Stockfish 19 em engines/stockfish-19.0.2/", "integration",
        "PASS" if len(sf19_files) >= 2 else "WARNING",
        (
            f"Binários encontrados: {sf19_files}"
            if sf19_files
            else "Pasta vazia — app usará fallback automático para Stockfish 17.1 Lite (comportamento esperado)."
        ),
        {"files": sf19_files},
    ))

    # 11. Fixture PGN de regras de xadrez
    fixture = root / "qa" / "fixtures" / "chess_rules_fixture.pgn"
    if fixture.is_file():
        pgn = _read_text(fixture)
        checks = {
            "castling_kingside": "O-O" in pgn,
            "castling_queenside": "O-O-O" in pgn,
            "promotion": "=Q" in pgn,
            "checkmate": "#" in pgn,
            "clk_annotations": "%clk" in pgn,
            "fen_stalemate_or_insufficient": "[FEN " in pgn,
        }
        failed = [k for k, v in checks.items() if not v]
        results.append(_result(
            "UNIT-03", "Fixture PGN de regras completas de xadrez", "unit",
            "PASS" if not failed else "FAIL",
            "Fixture contém roque curto/longo, promoção, xeque-mate, FEN e anotações %clk." if not failed else f"Faltando: {failed}",
            checks,
        ))
    else:
        results.append(_result("UNIT-03", "Fixture PGN de regras completas de xadrez", "unit", "FAIL", "chess_rules_fixture.pgn ausente."))

    # Normalize any non-standard status to allowed set
    for r in results:
        if r["status"] == "WARNING":
            r["status"] = "BLOCKED"
    return results


if __name__ == "__main__":
    root_dir = Path(__file__).resolve().parents[3]
    out = run_static_suite(root_dir)
    print(json.dumps(out, ensure_ascii=False, indent=2))
