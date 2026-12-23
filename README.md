# Téléchargeur — mises à jour

Ce dépôt ne sert qu'à publier les versions du raccourci iOS « Téléchargeur ».

| Fichier | Rôle |
| --- | --- |
| `Téléchargeur.shortcut` | le raccourci signé, dans sa dernière version (`Telechargeur.shortcut` en est une copie, pour l'ancien lien) |
| `VERSION` | le numéro de cette version et ses nouveautés |
| `moteurs.json` | les moteurs (scripts, sites reconnus), que le raccourci met à jour tout seul, sans réinstallation |

Le bouton « 🔄 Vérifier les mises à jour » du raccourci lit `VERSION` : s'il est plus récent que la version installée, il propose d'installer `Téléchargeur.shortcut`.

## Installation manuelle

Sur l'iPhone, ouvrir ce lien dans Safari, puis ouvrir le fichier téléchargé :

```
https://raw.githubusercontent.com/CapristeR/telechargeur-maj/main/T%C3%A9l%C3%A9chargeur.shortcut
```

Applications nécessaires pour les liens X : Scriptable et a-Shell mini.
