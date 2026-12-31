# Extrait de 3 secondes

Page web pour iPhone qui prépare une vidéo pour le raccourci [Vid to LivePhoto](https://github.com/CapristeR/Projects/tree/main/vid-to-livephoto) : on choisit seulement le début, la durée est fixée à 3 secondes. Tout se passe dans Safari, la vidéo n'est envoyée nulle part.

- `index.html`, `style.css`, `app.js` : la page, sans étape de construction.
- L'extrait garde la résolution et la fréquence d'origine. Il est réencodé en haute qualité pour commencer exactement à l'image choisie.
- Il s'appelle `extrait-3s.mp4` : le raccourci reconnaît ce nom et crée la Live Photo sans rien demander.
- `lib/mediabunny.min.mjs` : lecture et écriture des vidéos ([mediabunny](https://github.com/Vanilagy/mediabunny) 1.66.2, MPL-2.0, texte dans `lib/mediabunny.LICENSE`).
