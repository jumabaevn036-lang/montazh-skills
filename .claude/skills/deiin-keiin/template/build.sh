#!/bin/bash
# bash build.sh prep            видеоны дайындау (cuts немесе video өзгерсе)
# bash build.sh sheet 0.5,2,4   тексеру парағы -> frames/sheet.jpg
# bash build.sh full            ДЕЙІН/КЕЙІН ролигі -> out/deiin-keiin.mp4
# bash build.sh solo            тек КЕЙІН ролигі, толық экран -> out/keiin.mp4
set -e; cd "$(dirname "$0")"; mkdir -p frames out
case "$1" in
prep) python3 prep.py;;
sheet) rm -f frames/still_*; node render.cjs "${3:-full}" 0 1 "$2"
  ffmpeg -v error -y -pattern_type glob -i 'frames/still_*.jpg' -vf "scale=480:-1,tile=4x$(( ($(ls frames/still_*|wc -l)+3)/4 ))" -frames:v 1 frames/sheet.jpg; echo frames/sheet.jpg;;
full|solo) rm -f frames/f*.jpg; P=(); for k in 0 1 2; do node render.cjs $1 $k 3 & P+=($!); done; for p in "${P[@]}"; do wait $p; done
  python3 audio.py; O=out/$([ $1 = full ] && echo deiin-keiin || echo keiin).mp4
  ffmpeg -v error -y -framerate 30 -i frames/f%05d.jpg -i media/mix.wav -vf "scale=out_color_matrix=bt709:out_range=tv,format=yuv420p" -colorspace bt709 -color_primaries bt709 -color_trc bt709 -c:v libx264 -crf 18 -preset medium -c:a aac -b:a 160k -shortest -movflags +faststart $O; echo "Дайын: $O";;
*) sed -n 2,5p "$0";;
esac
