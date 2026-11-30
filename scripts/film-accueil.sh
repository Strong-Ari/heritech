#!/usr/bin/env bash
# Monte le film d'accueil du site à partir du fichier du reportage « Au cœur de LEA » (In'Tech Challenge).
# À lancer une fois le fichier obtenu auprès d'In'Tech ou de LEA :
#   bash scripts/film-accueil.sh chemin/vers/reportage.mp4
# Résultat : apps/site/public/media/lea-drone.mp4 (boucle muette, ~32 s, 1920 px, fondus enchaînés).
set -euo pipefail
SRC="$1"; OUT="apps/site/public/media/lea-drone.mp4"; TMP="$(mktemp -d)"
# Plans sans personnes au premier plan : début, durée (secondes dans le reportage)
SCENES=(
  "79.0 5.0"     # collines boisées dans la brume (sans les titres)
  "8.1 1.2"      # forêt et clairière vues du drone
  "111.0 6.5"    # le camp dans la forêt, vu du drone
  "490.3 5.0"    # la fosse au milieu de la forêt, vue du drone
  "334.6 5.0"    # les fosses et leurs bassins, vus du ciel
  "381.5 5.0"    # les tas de déblais au bord de la forêt
  "476.3 3.9"    # les pelles hydrauliques
  "1133.3 2.3"   # Abidjan et la lagune (avant le générique)
  "5.4 2.5"      # le Plateau, Abidjan, vu du ciel
)
FADE=0.6; i=0; inputs=(); for s in "${SCENES[@]}"; do
  set -- $s
  # recadrage : retire le logo en haut à gauche et le titre en haut à droite, 25 i/s, sans son
  ffmpeg -v error -y -ss "$1" -i "$SRC" -t "$2" -an -vf "crop=iw*0.84:ih*0.84:iw*0.16:ih*0.08,scale=1920:-2,fps=25,format=yuv420p" -c:v libx264 -crf 18 -preset medium "$TMP/$i.mp4"
  inputs+=(-i "$TMP/$i.mp4"); i=$((i+1))
done
# fondus enchaînés entre les plans ; le dernier plan se fond dans le début du premier,
# puis on retire ce début : la boucle repart sans coupure visible.
ffmpeg -v error -y -i "$TMP/0.mp4" -t 1.2 -c copy "$TMP/$i.mp4"; inputs+=(-i "$TMP/$i.mp4")
filter=""; prev="0:v"; offset=0
for ((k=1; k<=i; k++)); do
  d=$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$TMP/$((k-1)).mp4")
  offset=$(python3 -c "print(round($offset + $d - $FADE, 3))")
  filter+="[$prev][$k:v]xfade=transition=fade:duration=$FADE:offset=$offset[v$k];"; prev="v$k"
done
filter+="[$prev]trim=start=$FADE,setpts=PTS-STARTPTS[out]"
ffmpeg -v error -y "${inputs[@]}" -filter_complex "$filter" -map "[out]" -c:v libx264 -crf 29 -preset slow -tune film -pix_fmt yuv420p -movflags +faststart "$OUT"
ffmpeg -v error -y -ss 1.5 -i "$OUT" -frames:v 1 -q:v 4 apps/site/public/media/drone.jpg
rm -rf "$TMP"; ls -la "$OUT"
