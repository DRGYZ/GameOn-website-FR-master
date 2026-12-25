# GameOn

Page de présentation d’un tournoi de jeux vidéo, avec formulaire d’inscription en JavaScript. Projet réalisé dans le cadre du parcours Développeur d’application JavaScript React d’OpenClassrooms.

[Voir la démo GitHub Pages](https://drgyz.github.io/GameOn-website-FR-master/) · [Guide détaillé](docs/guide.md) · [Tests navigateur](qa/README.md)

![Affiche interactive et six étapes du marathon de jeux vidéo](docs/screenshots/accueil.jpg)

## Démarrage

Depuis la racine du dépôt, lancez le serveur local. Aucun paquet à installer.

```sh
python -m http.server 8000 --bind 127.0.0.1
```

Ouvrez [l’étape de Boston](http://127.0.0.1:8000/#etape-boston). Le tournoi et ses six étapes sont fictifs. Le formulaire fonctionne dans le navigateur, sans transmettre les données.

## Préparer un pass de démonstration

Choisissez Boston, utilisez les données fictives et validez les conditions pour afficher le pass de la cinquième étape. Essayez ensuite de changer de ville avant l’impression.

![Pass de démonstration pour le tournoi universitaire à Boston, au Seaport Lab](docs/screenshots/pass.png)

## Jouer à deux

Faites trois manches avec la touche Espace ou au clic. Téléchargez votre série en PNG ou passez la main au deuxième joueur. Le duel compare les temps médians. Après deux manches, le deuxième joueur voit le temps à viser pour gagner ou égaliser. Les six barres utilisent la même échelle et les manches qui déterminent le résultat sont soulignées. Téléchargez le résultat du duel en PNG sans données personnelles. Vous choisissez si les résultats figurent sur le pass.

## Vérifier

Avec Node.js 24, lancez les tests depuis la racine du dépôt.

```sh
node --test
```

Le [guide](docs/guide.md) détaille les règles, les affiches téléchargeables, l’impression et les vérifications manuelles.
