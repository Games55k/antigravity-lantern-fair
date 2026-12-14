#!/bin/bash
# Offline production pipeline for the macOS / Metal film, separate from the plugin.
set -euo pipefail
cd "$(dirname "$0")/.."
mkdir -p film/out
case ${1:-all} in
    all)
        uv run --no-project --python 3.11 --with bpy==4.5.3 python -B film/scene.py
        uv run film/score.py
        node film/product.mjs
        ;;
    movie|frames) ;;
    *) echo 'Usage: bash film/render.sh [all|movie|frames 39 421 …]' >&2; exit 2 ;;
esac
swiftc -module-cache-path film/out/swift-cache -O film/*.swift -o film/out/render
if [[ ${1:-all} == frames ]]; then
    shift
    film/out/render --full "$@"
    exit
fi
film/out/render --movie | ffmpeg -hide_banner -loglevel warning -y \
    -f rawvideo -pixel_format rgba -video_size 1920x1080 -framerate 30 -i pipe:0 \
    -i film/out/score.wav -map 0:v:0 -map 1:a:0 \
    -vf 'scale=out_color_matrix=bt709:in_range=full:out_range=tv,format=yuv420p' \
    -color_primaries bt709 -color_trc bt709 -colorspace bt709 \
    -c:v libx264 -preset medium -crf 15 -profile:v high -g 60 \
    -c:a aac -b:a 320k -movflags +faststart \
    -metadata title='上元灯市 · Antigravity Lantern Fair' \
    -metadata comment='原创配乐《桥上月》' film/out/master.mp4
count=$(ffprobe -v error -select_streams v:0 -show_entries stream=nb_frames -of csv=p=0 film/out/master.mp4)
[[ $count == 1200 ]] || { echo "Only $count frames were encoded" >&2; exit 1; }
mv film/out/master.mp4 film/lantern-fair.mp4
ffmpeg -loglevel error -y -ss 1.3 -i film/lantern-fair.mp4 -frames:v 1 -q:v 2 film/cover.jpg
# Smaller distribution copy. Preserve the original audio and frame cadence.
ffmpeg -loglevel error -y -i film/lantern-fair.mp4 -c:a copy \
    -c:v libx264 -preset medium -crf 22 -maxrate 5M -bufsize 8M \
    -movflags +faststart film/lantern-fair-share.mp4
