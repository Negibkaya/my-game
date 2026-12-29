#!/usr/bin/env bash
# Сведение: кадры + музыка (Mixkit 364, дроп на 4-й доле) + SFX игры -> два mp4
# запуск из корня репозитория игры: bash promo/mix.sh [папка_вывода]
set -e
OUT=${1:-promo/out}
mkdir -p "$OUT"
[ -f promo/out/music.mp3 ] || curl -s -o promo/out/music.mp3 https://assets.mixkit.co/music/364/364.mp3
DUR=25.8333
ffmpeg -y -loglevel error -ss 12.919 -t $DUR -i promo/out/music.mp3 -f s16le -ar 44100 -ac 1 -i promo/out/sfx.pcm -filter_complex "
[0:a]volume='if(lt(t,1.75),2.6,0.8)':eval=frame,afade=t=in:d=0.05,afade=t=out:st=24.3:d=1.5[m];
[1:a]volume=1.1,aresample=44100,pan=stereo|c0=c0|c1=c0[s];
[m][s]amix=inputs=2:duration=first:normalize=0,alimiter=limit=0.9[a]" -map "[a]" -ar 48000 promo/out/mix.wav
M=$(ffmpeg -hide_banner -i promo/out/mix.wav -af loudnorm=I=-14:TP=-1.5:LRA=11:print_format=json -f null - 2>&1 | sed -n '/^{/,/^}/p')
g() { echo "$M" | grep "\"$1\"" | sed 's/.*: "\(.*\)".*/\1/'; }
ffmpeg -y -loglevel error -i promo/out/mix.wav -af "loudnorm=I=-14:TP=-1.5:LRA=11:measured_I=$(g input_i):measured_TP=$(g input_tp):measured_LRA=$(g input_lra):measured_thresh=$(g input_thresh):offset=$(g target_offset):linear=true" -ar 48000 promo/out/final.wav
ffmpeg -y -loglevel error -framerate 30 -i promo/out/frames/%04d.jpg -i promo/out/final.wav \
  -vf "scale=in_range=pc:out_range=tv:out_color_matrix=bt709,format=yuv420p" -c:v libx264 -preset veryfast -crf 19 -maxrate 14M -bufsize 28M \
  -color_range tv -colorspace bt709 -color_primaries bt709 -color_trc bt709 -c:a aac -b:a 192k -shortest -movflags +faststart "$OUT/mortis-reel.mp4"
ffmpeg -y -loglevel error -i "$OUT/mortis-reel.mp4" -vf scale=540:960:flags=lanczos -c:v libx264 -preset veryfast -crf 26 -c:a aac -b:a 128k -movflags +faststart "$OUT/mortis-reel-preview.mp4"
cp promo/out/frames/0052.jpg "$OUT/poster.jpg"
