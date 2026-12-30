# Vidéo en Live Photo

Page web pour iPhone : choisir une vidéo, en garder 1,5 à 3 secondes, la cadrer à l'écran et l'enregistrer comme Live Photo. Tout se passe dans Safari, la vidéo n'est envoyée nulle part.

- `index.html`, `style.css`, `app.js` : la page, sans étape de construction.
- `live-photo.js` : écrit le MOV, le JPEG et le paquet `.pvt.zip`. Il n'y a ni marque, ni modèle, ni relevé de capteur inventés, donc le fond d'écran verrouillé restera sans doute fixe.
- `lib/mediabunny.min.mjs` : lecture des vidéos ([mediabunny](https://github.com/Vanilagy/mediabunny) 1.66.2, MPL-2.0, texte dans `lib/mediabunny.LICENSE`).
- `tests/format.mjs` : contrôle du format avec ffmpeg, `node live-photo/tests/format.mjs /tmp/sortie`.

La vidéo produite n'a pas de son. L'encodage HEVC demande Safari sur un iPhone à jour.
