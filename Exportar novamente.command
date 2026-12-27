#!/bin/bash
cd "$(dirname "$0")" || exit 1
python3 ./exportar.py
status=$?
echo
if [ "$status" -ne 0 ]; then
    echo "A exportacao falhou (codigo $status)."
fi
read -r -p "Pressione Enter para fechar..." _
exit "$status"

