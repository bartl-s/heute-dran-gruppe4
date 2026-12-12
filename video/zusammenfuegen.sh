#!/usr/bin/env bash
# Hängt alle Teile aus video/teile/ in Namensreihenfolge aneinander (01-…, 02-…, …).
# Aufruf: bash video/zusammenfuegen.sh
# Alle Teile werden auf 1920x1080, 30 fps und Stereo-Ton gebracht, darum passen auch anders gebaute Videos.
set -e
cd "$(dirname "$0")"
TEILE=(teile/*.mp4)
[ -e "${TEILE[0]}" ] || { echo "Keine Teile in video/teile/"; exit 1; }
EIN=(); FILTER=""
for i in "${!TEILE[@]}"; do
  EIN+=(-i "${TEILE[$i]}")
  FILTER+="[$i:v]scale=1920:1080:force_original_aspect_ratio=decrease,pad=1920:1080:(ow-iw)/2:(oh-ih)/2,fps=30,format=yuv420p,setsar=1[v$i];"
  FILTER+="[$i:a]aresample=48000,aformat=channel_layouts=stereo[a$i];"
done
for i in "${!TEILE[@]}"; do FILTER+="[v$i][a$i]"; done
FILTER+="concat=n=${#TEILE[@]}:v=1:a=1[v][a]"
ffmpeg -v error -y "${EIN[@]}" -filter_complex "$FILTER" -map "[v]" -map "[a]" \
  -c:v libx264 -preset medium -crf 20 -c:a aac -b:a 160k -movflags +faststart heute-dran-entstehung.mp4
printf 'Fertig: video/heute-dran-entstehung.mp4 (%s Teile, %s Sekunden)\n' "${#TEILE[@]}" \
  "$(ffprobe -v error -show_entries format=duration -of csv=p=0 heute-dran-entstehung.mp4)"
