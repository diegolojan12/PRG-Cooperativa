#!/bin/sh
# Rehace el modelo completo desde los Excel, las specs y el código.
# REEMPLAZA el .eapx: lo que alguien haya editado a mano en él se pierde. Por eso se detiene si cambió.
set -e
cd "$(dirname "$0")"
export PYTHONIOENCODING=utf8
D=entregables/tmp/uml-2026-12-18
MODELO=../../SUMA-Diagramas_Actualizados_2026-12-18.eapx
huella() { sha256sum "$MODELO" | cut -d' ' -f1; }
if [ -f "$MODELO" ] && [ "$(huella)" != "$(cat modelo.sha256 2>/dev/null)" ] && [ "$1" != "--reemplazar" ]; then
  echo "El modelo se editó después de generarlo. No se tocó nada."
  echo "Para reemplazarlo y perder esos cambios: sh todo.sh --reemplazar"
  exit 1
fi
[ -f snapshot.json ] || sh ps32.sh $D/snapshot.ps1 > /dev/null
python extract_current.py > /dev/null
node inspect_modules.mjs modulos.json > /dev/null
python build_classes_update.py; python build_updated.py
sh ps32.sh $D/apply_updated.ps1 | tail -1
snap() { sh ps32.sh $D/snapshot.ps1 -Source entregables/SUMA-Diagramas_Actualizados_2026-12-18.eapx -Destination $D/updated > /dev/null; }
snap; python route_classes.py | tail -1; sh ps32.sh $D/apply_layout_updated.ps1
python finalize_semantics.py; sh ps32.sh $D/apply_layout_updated.ps1 -Queries final-semantics.sql.json
huella > modelo.sha256
snap; python verify_updated.py updated --sources sources.json --expected expected.json
