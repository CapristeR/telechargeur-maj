# Téléchargeur — mises à jour

Ce dépôt ne sert qu'à publier les versions du raccourci iOS « Téléchargeur ».

| Fichier | Rôle |
| --- | --- |
| `Telechargeur.shortcut` | le raccourci signé, dans sa dernière version |
| `VERSION` | le numéro de cette version et ses nouveautés |

Le bouton « 🔄 Vérifier les mises à jour » du raccourci lit `VERSION` : si le numéro diffère de la version installée, il propose d'installer `Telechargeur.shortcut`.

## Installation manuelle

Sur l'iPhone, ouvrir ce lien dans Safari :

```
shortcuts://import-shortcut?url=https%3A%2F%2Fraw.githubusercontent.com%2FCapristeR%2Ftelechargeur-maj%2Fmain%2FTelechargeur.shortcut&name=T%C3%A9l%C3%A9chargeur
```

Applications nécessaires pour les liens X : Scriptable et a-Shell mini.
