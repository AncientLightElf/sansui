#!/usr/bin/env bash
# Membangun ulang semua GLB mentah + .blend. PY = python dengan bpy; SRC = folder sumber npm (docs/ASSETS.md)
set -euo pipefail; cd "$(dirname "$0")/.."; PY=${PY:-python3}; mkdir -p art/raw; pids=()
run() { "$PY" "$@" > "art/raw/$(basename "$1" .py)_${2##*/}.log" 2>&1 & pids+=($!); }
run tools/blender/props.py all; run tools/blender/nature.py "$SRC/mav/package/Rocks/Mossy"; run tools/blender/trunk.py outer levels crown; run tools/blender/trunk.py inner branches roots
run tools/blender/gate.py gate guild; run tools/blender/zones.py portal paviliun jembatan_selatan; run tools/blender/zones.py dark_elf sungai lift tebing
for p in "${pids[@]}"; do wait "$p"; done; node tools/trees/build.mjs; echo "GLB: $(ls art/raw/*.glb | wc -l)"
