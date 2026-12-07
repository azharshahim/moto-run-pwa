# Moto Run

Jeu de course infinie à moto en pseudo-3D, installable comme une application (PWA) sur Android, et jouable hors ligne.

## Contenu
- 4 pistes de jour avec fonds photo : forêt tropicale (pont de pierre, temples), ville (autoroute, bus, camions), canyon désertique, route côtière (mer, falaises, palmiers)
- 3 difficultés : facile, normal, difficile
- 4 motos à débloquer avec les pièces ramassées : Falcon (sportive rouge), Storm (roadster bleu), Viper (motocross verte n°78), Shadow (cruiser noire, aimant à pièces) ; chacune a sa maniabilité
- Pistes à débloquer avec les pièces
- Obstacles variés (caisses, barrières, camions, voitures, rochers), pièces, nitro (se recharge avec les pièces)
- Sons et musique générés dans le navigateur, vibration au crash
- Records et pièces sauvegardés sur l'appareil

## Commandes
- Mobile : glisser à gauche / droite pour changer de voie, glisser vers le haut ou toucher le bouton NITRO
- Clavier : ← → (ou A / D), ↑ ou Maj pour le nitro, Espace pour la pause, M pour couper le son

## Tester en local
```bash
python3 -m http.server 8080
```
Puis ouvrir `http://localhost:8080` (une PWA doit être servie en HTTPS ou sur localhost).

## Publier
Dans les paramètres du dépôt GitHub : Pages, branche `main`, dossier `/ (root)`.
Ouvrir ensuite l'adresse dans Chrome sur le téléphone, puis « Installer l'application » ou « Ajouter à l'écran d'accueil ».

## Visuel
`assets/moto-run-promo.png` : affiche générée avec Microsoft Copilot.
