#!/usr/bin/env bash
# One frame every 0.5 s with its timestamp, tiled 10 across.  tools/contact_sheet.sh <video> <out.jpg>
set -euo pipefail
IN=$1; OUTJ=$2
D=$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$IN")
N=$(python3 -c "import math;print(math.ceil($D/0.5))"); ROWS=$(( (N + 9) / 10 ))
ffmpeg -loglevel error -y -i "$IN" -vf "fps=2,scale=216:384,drawtext=fontfile=/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf:text='%{pts\:hms}':x=4:y=4:fontsize=16:fontcolor=white:box=1:boxcolor=black@0.6,tile=10x${ROWS}:padding=4:color=0x111111" -frames:v 1 -q:v 3 "$OUTJ"
