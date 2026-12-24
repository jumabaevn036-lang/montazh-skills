#!/bin/bash
# Готовые файлы для площадки (Linux/облако). bash export.sh <папка рендера> <папка вывода> [youtube|tiktok|instagram]
set -e
IN="$1"; OUT="$2"; P="${3:-instagram}"; mkdir -p "$OUT"
case "$P" in
  youtube)   V="-b:v 12M -maxrate 14M -bufsize 24M"; A=192k;;
  tiktok)    V="-crf 18 -maxrate 10M -bufsize 20M"; A=160k;;
  instagram) V="-b:v 4500k -maxrate 5000k -bufsize 10M"; A=160k;;
  *) echo "Площадка: youtube, tiktok или instagram"; exit 1;;
esac
for f in "$IN"/short_*.mp4; do
  o="$OUT/$(basename "$f")"
  ffmpeg -y -v error -i "$f" -c:v libx264 -preset slow $V -profile:v high -pix_fmt yuv420p \
    -af loudnorm=I=-14:TP=-1:LRA=11 -c:a aac -b:a "$A" -ar 48000 -movflags +faststart "$o"
  echo "$o $(du -h "$o" | cut -f1)"
done
