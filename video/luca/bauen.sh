#!/usr/bin/env bash
# Baut einen Video-Teil: Folien rendern, Stimme erzeugen, zusammenschneiden.
# Aufruf (im Repo-Ordner läuft vorher: python -m http.server 8000):
#   bash video/vorlage/bauen.sh 03-claudia-reihe
# Braucht: Chrome, ffmpeg, Node. Stimme: Windows «Hedda» (sprechen.ps1) oder macOS «say -v Anna».
set -e
cd "$(dirname "$0")"
NAME="${1:-mein-teil}"
BASIS="${BASIS:-http://localhost:8000/video/vorlage}"
if [ -z "$CHROME" ]; then
  for c in "/c/Program Files/Google/Chrome/Application/chrome.exe" "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" "$(command -v google-chrome || true)"; do
    [ -x "$c" ] && CHROME="$c" && break
  done
fi
pfad() { command -v cygpath >/dev/null && cygpath -w "$1" || echo "$1"; }

N=$(node -e "console.log(require('./drehbuch.js').length)")
rm -rf ton teile liste.txt bilder/folie-*.png
mkdir -p bilder ton teile

# 1. Folien als Bilder (1920x1080)
for i in $(seq 0 $((N-1))); do
  "$CHROME" --headless=new --disable-gpu --hide-scrollbars --user-data-dir="$(pfad "${TMPDIR:-$TEMP}/chr-$i-$RANDOM")" \
    --window-size=1920,1080 --virtual-time-budget=2000 \
    --screenshot="$(pfad "$PWD/bilder/folie-$(printf %02d $i).png")" "$BASIS/folien.html?n=$i" 2>/dev/null
done

# 2. Stimme
node -e "const f=require('./drehbuch.js');require('fs').writeFileSync('ton/texte.json', JSON.stringify(f.map(x=>x.sprechen)),'utf8')"
if command -v say >/dev/null; then
  i=0
  node -e "require('./drehbuch.js').forEach((f)=>console.log(f.sprechen.replace(/\n/g,' ')))" | while IFS= read -r t; do
    say -v Anna -r 190 -o "ton/folie-$(printf %02d $i).aiff" "$t"; ffmpeg -v error -y -i "ton/folie-$(printf %02d $i).aiff" "ton/folie-$(printf %02d $i).wav"; i=$((i+1)); done
else
  powershell -NoProfile -ExecutionPolicy Bypass -File sprechen.ps1
fi

# 3. Pro Folie ein Clip, dann alles aneinander
for i in $(seq -f %02g 0 $((N-1))); do
  D=$(ffprobe -v error -show_entries format=duration -of csv=p=0 ton/folie-$i.wav)
  T=$(node -e "console.log(($D+0.9).toFixed(2))"); FO=$(node -e "console.log(($T-0.35).toFixed(2))")
  ffmpeg -v error -y -loop 1 -framerate 30 -i bilder/folie-$i.png -i ton/folie-$i.wav -af "adelay=300|300,apad" -t $T \
    -vf "fade=in:0:9,fade=out:st=$FO:d=0.35,format=yuv420p" -c:v libx264 -preset medium -crf 20 \
    -c:a aac -b:a 160k -ar 48000 -ac 2 teile/t$i.mp4
  echo "file 'teile/t$i.mp4'" >> liste.txt
done
ffmpeg -v error -y -f concat -safe 0 -i liste.txt -c copy -movflags +faststart "../teile/$NAME.mp4"
echo "Fertig: video/teile/$NAME.mp4, Länge $(ffprobe -v error -show_entries format=duration -of csv=p=0 "../teile/$NAME.mp4") Sekunden"
