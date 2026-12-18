#!/bin/sh
# EA y Jet son de 32 bits: usar siempre este lanzador.
cd "$(dirname "$0")/../../.." && /c/Windows/SysWOW64/WindowsPowerShell/v1.0/powershell.exe -NoProfile -ExecutionPolicy Bypass -File "$@"
