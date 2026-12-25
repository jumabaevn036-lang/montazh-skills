#!/bin/bash
# bash build.sh         full video
# bash build.sh again   re-render after changing words only (keeps prepared frames)
# bash build.sh sheet   quick contact sheet only (work/sheet.jpg)
set -e; cd "$(dirname "$0")"; g(){ python3 -c "import json;c=json.load(open('config.json'));print($1)"; }
[ "$1" = again ] || ${PY:-python3} prep.py; rm -f work/o/*
if [ "$1" = sheet ]; then node render.cjs 0 1 30; ffmpeg -v error -y -pattern_type glob -i 'work/o/*.jpg' -vf "scale=270:-1,tile=7x$(( ($(ls work/o | wc -l)+6)/7 ))" -frames:v 1 work/sheet.jpg; echo work/sheet.jpg; exit; fi
python3 audio.py & for k in 0 1 2; do node render.cjs $k 3 & done; wait
[ "$(ls work/o | wc -l)" = "$(ls work/r | wc -l)" ] || { echo "ERROR: some frames were not rendered"; exit 1; }
S=$(g "c['start']"); D=$(g "round(c['end']-c['start'],3)"); V=$(g "c['video']"); O=$(g "c['output']")
ffmpeg -v error -y -ss $S -t $D -i "$V" -i work/sfx.wav -i work/mus.wav -filter_complex "[0:a]aresample=48000,aformat=channel_layouts=stereo,afade=t=in:d=0.05,afade=t=out:st=$(g "c['end']-c['start']-.15"):d=0.15,highpass=f=80,loudnorm=I=-15:TP=-1.5:LRA=7,aresample=48000,asplit=3[v][k1][k2];[1:a][k1]sidechaincompress=threshold=0.03:ratio=3:attack=5:release=120[s];[2:a]volume=0.32[m0];[m0][k2]sidechaincompress=threshold=0.02:ratio=4:attack=15:release=350[m];[v][s][m]amix=3:normalize=0,alimiter=limit=0.9:level=0[o]" -map "[o]" work/mix.wav
ffmpeg -v error -y -framerate 30 -i work/o/%05d.jpg -i work/mix.wav -vf "scale=in_range=pc:out_range=tv:in_color_matrix=bt601:out_color_matrix=bt709,format=yuv420p,setsar=1" -c:v libx264 -crf 18 -maxrate 18M -bufsize 36M -color_range tv -colorspace bt709 -color_primaries bt709 -color_trc bt709 -c:a aac -b:a 192k -shortest -movflags +faststart "$O"
ffprobe -v error -show_entries stream=codec_name,nb_frames,duration -of csv=p=0 "$O"; ls -lh "$O"
