# Téléchargeur — mises à jour

Ce dépôt ne sert qu'à publier les versions du raccourci iOS « Téléchargeur ».

| Fichier | Rôle |
| --- | --- |
| `Téléchargeur.shortcut` | le raccourci signé, dans sa dernière version (`Telechargeur.shortcut` en est une copie, pour l'ancien lien) |
| `VERSION` | le numéro de cette version et ses nouveautés |
| `sites.json` | la liste des sites de téléchargement, que le raccourci lit à chaque lancement, sans réinstallation |
| `moteurs.json` | moteurs de l'ancienne version 1.11, à garder tant qu'elle peut servir |
| `archives/` | l'ancienne version 1.11 (téléchargement direct) |

Le bouton « 🔄 Vérifier les mises à jour » compare la version installée à la version publiée et propose, s'il y en a une plus récente, d'installer `Téléchargeur.shortcut`.

## Installation manuelle

Sur l'iPhone, ouvrir ce lien dans Safari, puis ouvrir le fichier téléchargé :

```
https://raw.githubusercontent.com/CapristeR/telechargeur-maj/main/T%C3%A9l%C3%A9chargeur.shortcut
```

Aucune autre application n'est nécessaire.
