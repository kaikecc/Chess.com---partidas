#!/usr/bin/env python3
"""
Gerador de relatórios da pipeline QA de Minhas Partidas:
- report.html (paleta escura solicitada)
- report.json
- report.md
- metrics.csv
- environment.json
"""
from __future__ import annotations

import csv
import html
import json
from datetime import datetime
from pathlib import Path
from typing import Any, Dict, List


STATUS_COLORS = {
    "PASS": "#21B092",
    "FAIL": "#FF4057",
    "BLOCKED": "#F5B942",
    "NOT RUN": "#C9D1D9",
    "N/A": "#7C8A99",
}


def _count_statuses(tests: List[Dict[str, Any]]) -> Dict[str, int]:
    counts = {"PASS": 0, "FAIL": 0, "BLOCKED": 0, "NOT RUN": 0, "N/A": 0}
    for t in tests:
        st = t.get("status", "NOT RUN")
        counts[st] = counts.get(st, 0) + 1
    return counts


def generate_reports(
    report_dir: Path,
    config: Dict[str, Any],
    env_info: Dict[str, Any],
    tests: List[Dict[str, Any]],
    metrics: List[Dict[str, Any]],
    build_status: str,
    build_notes: str,
) -> Dict[str, str]:
    report_dir.mkdir(parents=True, exist_ok=True)
    counts = _count_statuses(tests)
    generated_at = datetime.now().isoformat(timespec="seconds")

    overall = "PASS"
    if counts["FAIL"] > 0:
        overall = "FAIL"
    elif counts["BLOCKED"] > 0 or counts["NOT RUN"] > 0:
        overall = "PARTIAL (COM BLOQUEIOS)"

    payload = {
        "generatedAt": generated_at,
        "project": config["project"]["name"],
        "packageName": config["project"]["packageName"],
        "overallStatus": overall,
        "buildStatus": build_status,
        "buildNotes": build_notes,
        "summary": counts,
        "tests": tests,
        "metrics": metrics,
        "environment": env_info,
    }

    # 1. environment.json
    env_path = report_dir / "environment.json"
    env_path.write_text(json.dumps(env_info, ensure_ascii=False, indent=2), encoding="utf-8")

    # 2. report.json
    json_path = report_dir / "report.json"
    json_path.write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")

    # 3. metrics.csv
    csv_path = report_dir / "metrics.csv"
    with csv_path.open("w", newline="", encoding="utf-8") as fh:
        writer = csv.DictWriter(fh, fieldnames=["metric", "value", "unit", "context"])
        writer.writeheader()
        for m in metrics:
            writer.writerow({
                "metric": m.get("metric", ""),
                "value": m.get("value", ""),
                "unit": m.get("unit", ""),
                "context": m.get("context", ""),
            })

    # 4. report.md
    md_lines = [
        f"# Relatório QA — {config['project']['name']}",
        "",
        f"- **Gerado em:** `{generated_at}`",
        f"- **Status geral:** **{overall}**",
        f"- **Build:** **{build_status}** — {build_notes}",
        f"- **Totais:** PASS={counts['PASS']} | FAIL={counts['FAIL']} | BLOCKED={counts['BLOCKED']} | NOT RUN={counts['NOT RUN']} | N/A={counts['N/A']}",
        "",
        "## Resultados dos Testes",
        "",
        "| ID | Categoria | Teste | Status | Detalhes |",
        "| :--- | :--- | :--- | :--- | :--- |",
    ]
    for t in tests:
        md_lines.append(
            f"| `{t['id']}` | `{t['category']}` | {t['name']} | **{t['status']}** | {t['details']} |"
        )
    if metrics:
        md_lines += ["", "## Métricas", "", "| Métrica | Valor | Unidade | Contexto |", "| :--- | ---: | :--- | :--- |"]
        for m in metrics:
            md_lines.append(f"| `{m['metric']}` | {m['value']} | {m['unit']} | {m['context']} |")
    md_path = report_dir / "report.md"
    md_path.write_text("\n".join(md_lines) + "\n", encoding="utf-8")

    # 5. report.html (paleta escura exata)
    rows_html = []
    for t in tests:
        color = STATUS_COLORS.get(t["status"], "#C9D1D9")
        rows_html.append(
            f"<tr>"
            f"<td><code>{html.escape(t['id'])}</code></td>"
            f"<td>{html.escape(t['category'])}</td>"
            f"<td>{html.escape(t['name'])}</td>"
            f"<td><span class='badge' style='border-color:{color};color:{color}'>{html.escape(t['status'])}</span></td>"
            f"<td class='muted'>{html.escape(t['details'])}</td>"
            f"</tr>"
        )

    metrics_html = ""
    if metrics:
        m_rows = "".join(
            f"<tr><td><code>{html.escape(str(m.get('metric','')))}</code></td>"
            f"<td>{html.escape(str(m.get('value','')))}</td>"
            f"<td>{html.escape(str(m.get('unit','')))}</td>"
            f"<td class='muted'>{html.escape(str(m.get('context','')))}</td></tr>"
            for m in metrics
        )
        metrics_html = f"""
        <section class="card">
          <h2>Métricas</h2>
          <table>
            <thead><tr><th>Métrica</th><th>Valor</th><th>Unidade</th><th>Contexto</th></tr></thead>
            <tbody>{m_rows}</tbody>
          </table>
        </section>
        """

    blockers_html = ""
    if env_info.get("blockers"):
        items = "".join(f"<li>{html.escape(b)}</li>" for b in env_info["blockers"])
        blockers_html = f"<section class='card'><h2>Bloqueios de Ambiente</h2><ul>{items}</ul></section>"

    doc = f"""<!doctype html>
<html lang="pt-BR">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>Relatório QA — {html.escape(config['project']['name'])}</title>
  <style>
    body {{
      margin: 0; font-family: system-ui, -apple-system, Segoe UI, Roboto, sans-serif;
      background: #1E1E1B; color: #FFFFFF; line-height: 1.45;
    }}
    header {{
      background: #192738; border-bottom: 1px solid #2A3E5D; padding: 20px 24px;
    }}
    header h1 {{ margin: 0 0 6px 0; color: #BCCBDE; font-size: 22px; }}
    header p {{ margin: 0; color: #C9D1D9; font-size: 13px; }}
    main {{ max-width: 1120px; margin: 0 auto; padding: 20px; display: grid; gap: 16px; }}
    .kpi-grid {{ display: grid; grid-template-columns: repeat(auto-fit, minmax(140px, 1fr)); gap: 12px; }}
    .kpi {{
      background: #242928; border: 1px solid #2A3E5D; border-radius: 10px; padding: 14px;
    }}
    .kpi .label {{ color: #C9D1D9; font-size: 12px; text-transform: uppercase; letter-spacing: .04em; }}
    .kpi .val {{ font-size: 26px; font-weight: 700; margin-top: 4px; }}
    .card {{
      background: #242928; border: 1px solid #2A3E5D; border-radius: 10px; padding: 16px; overflow-x: auto;
    }}
    h2 {{ margin: 0 0 12px 0; color: #BCCBDE; font-size: 16px; }}
    table {{ width: 100%; border-collapse: collapse; font-size: 13px; }}
    th, td {{ text-align: left; padding: 9px 10px; border-bottom: 1px solid #2A3E5D; vertical-align: top; }}
    th {{ color: #BCCBDE; font-weight: 600; }}
    .muted {{ color: #C9D1D9; }}
    .badge {{
      display: inline-block; padding: 2px 8px; border-radius: 999px;
      border: 1px solid #2A3E5D; font-weight: 700; font-size: 11px; white-space: nowrap;
    }}
    code {{ color: #BCCBDE; }}
  </style>
</head>
<body>
  <header>
    <h1>Relatório QA — {html.escape(config['project']['name'])}</h1>
    <p>Pacote: <code>{html.escape(config['project']['packageName'])}</code> · Gerado em {html.escape(generated_at)} · Status geral: <strong>{html.escape(overall)}</strong></p>
  </header>
  <main>
    <section class="kpi-grid">
      <div class="kpi"><div class="label">PASS</div><div class="val" style="color:#21B092">{counts['PASS']}</div></div>
      <div class="kpi"><div class="label">FAIL</div><div class="val" style="color:#FF4057">{counts['FAIL']}</div></div>
      <div class="kpi"><div class="label">BLOCKED</div><div class="val" style="color:#F5B942">{counts['BLOCKED']}</div></div>
      <div class="kpi"><div class="label">NOT RUN</div><div class="val" style="color:#C9D1D9">{counts['NOT RUN']}</div></div>
      <div class="kpi"><div class="label">BUILD</div><div class="val" style="font-size:16px;margin-top:10px;color:#BCCBDE">{html.escape(build_status)}</div></div>
    </section>
    {blockers_html}
    <section class="card">
      <h2>Build</h2>
      <p class="muted">{html.escape(build_notes)}</p>
    </section>
    <section class="card">
      <h2>Resultados dos Testes</h2>
      <table>
        <thead><tr><th>ID</th><th>Categoria</th><th>Teste</th><th>Status</th><th>Detalhes</th></tr></thead>
        <tbody>{''.join(rows_html)}</tbody>
      </table>
    </section>
    {metrics_html}
  </main>
</body>
</html>
"""
    html_path = report_dir / "report.html"
    html_path.write_text(doc, encoding="utf-8")

    return {
        "html": str(html_path),
        "json": str(json_path),
        "md": str(md_path),
        "csv": str(csv_path),
        "environment": str(env_path),
    }
