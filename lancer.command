#!/bin/zsh
# Deux Mains — double-clique sur ce fichier pour lancer l'app dans Chrome.
# Il démarre le petit serveur local (s'il ne tourne pas déjà) puis ouvre la page.
# Ferme la fenêtre du Terminal pour arrêter le serveur.
cd "$(dirname "$0")" || exit 1
PORT=4173
URL="http://localhost:$PORT"

if lsof -iTCP:$PORT -sTCP:LISTEN >/dev/null 2>&1; then
  open -a "Google Chrome" "$URL" 2>/dev/null || open "$URL"
  exit 0
fi

if command -v node >/dev/null 2>&1; then
  node serveur.js &
else
  python3 -m http.server "$PORT" --bind 127.0.0.1 &
fi
sleep 1
open -a "Google Chrome" "$URL" 2>/dev/null || open "$URL"
wait
