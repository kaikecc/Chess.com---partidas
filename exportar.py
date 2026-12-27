#!/usr/bin/env python3
"""Exporta partidas publicas Live e Daily do Chess.com em JSON."""
import argparse
import json
import sys
import time
from datetime import datetime
from pathlib import Path
from urllib.error import HTTPError, URLError
from urllib.parse import quote
from urllib.request import Request, urlopen

def obter_json(url):
    pedido = Request(url, headers={"User-Agent": "ChessExport/1.0 (exportacao pessoal)"})
    for tentativa in range(3):
        try:
            with urlopen(pedido, timeout=60) as resposta:
                return json.load(resposta)
        except HTTPError as erro:
            if (erro.code != 429 and erro.code < 500) or tentativa == 2:
                raise
        except URLError:
            if tentativa == 2:
                raise
        time.sleep(3 * (tentativa + 1))

def main():
    parser = argparse.ArgumentParser(description="Exporta arquivos publicos do Chess.com para JSON.")
    parser.add_argument("usuario", nargs="?", default="kaikecc")
    args = parser.parse_args()
    usuario = args.usuario.lower()
    base = "https://api.chess.com/pub/player/" + quote(usuario, safe="") + "/games"
    arquivos = obter_json(base + "/archives")["archives"]
    partidas = []
    for arquivo in arquivos:
        if not arquivo.startswith(base + "/"):
            raise ValueError("URL de arquivo inesperada: " + arquivo)
        dados = obter_json(arquivo)
        jogos = dados["games"]
        if not isinstance(jogos, list):
            raise ValueError("Resposta invalida: " + arquivo)
        partidas.extend(jogos)
        print(arquivo, len(jogos), "partidas", flush=True)
    momento = datetime.now().astimezone()
    nome = "partidas_" + usuario + "_" + momento.strftime("%Y%m%d_%H%M%S") + ".json"
    destino = Path(__file__).resolve().parent / nome
    resultado = {"usuario": usuario, "exportado_em": momento.isoformat(), "arquivos": arquivos, "partidas": partidas}
    with destino.open("x", encoding="utf-8") as saida:
        json.dump(resultado, saida, ensure_ascii=False, indent=2)
    print("Salvo:", destino, "-", len(partidas), "partidas")
    print("A API publica cobre partidas Live e Daily concluidas; nao inclui chat privado.")

if __name__ == "__main__":
    try:
        main()
    except (HTTPError, URLError, OSError, ValueError, KeyError) as erro:
        print("Falha na exportacao:", erro, file=sys.stderr)
        sys.exit(1)

