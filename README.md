# GameOn

Page de présentation d’un tournoi de jeux vidéo, avec formulaire d’inscription en JavaScript. Projet réalisé dans le cadre du parcours Développeur d’application JavaScript React d’OpenClassrooms.

[Voir la démo GitHub Pages](https://drgyz.github.io/GameOn-website-FR-master/)

Au retour avec le bouton Précédent, le programme retrouve la ville choisie dans le panneau de partage. Seuls son identifiant public et l’ouverture de ce panneau sont conservés dans l’entrée d’historique. Le formulaire et le pass sont effacés en quittant la page.

Depuis l’affiche, le nom de chaque ville mène à sa fiche dans le programme, sans ouvrir de formulaire. Les six liens sont construits à partir des étapes affichées.

Dans « Partager une étape sans créer de pass » ou depuis le pass, téléchargez l’affiche de la ville au format PNG (1 080 × 1 350). La page la dessine localement à partir du programme public. Elle indique que le tournoi est fictif et ne contient ni informations du formulaire ni temps de jeu.

![Les six affiches générées depuis le programme](docs/screenshots/affiches.png)

## Démarrage

Depuis la racine du dépôt, lancer `python -m http.server 8000 --bind 127.0.0.1` puis ouvrir `http://127.0.0.1:8000`. Aucun paquet ni build nécessaire.

La page utilise une seule police variable pour les graisses de DM Sans (Fontsource 5.3.1, sous-ensemble latin). Sa licence est dans `fonts/dm-sans-OFL.txt`.

Un lien d’étape inconnu propose de revenir aux six villes. Le formulaire s’ouvre sans ville cochée et la zone de partage attend un choix explicite.

Pour partager une ville sans remplir le formulaire, ouvrez « Partager une étape sans créer de pass » sous le programme. Vérifiez les dates, la salle et le format avant de copier le lien. Si vous ouvrez un autre lien d’étape dans le même onglet, la ville et le récapitulatif suivent la nouvelle destination. Le choix du pass reste indépendant.

Si le pass ou le défi met plus de trois secondes à charger, un message signale l’attente. En cas d’échec du téléchargement, « Réessayer » relance seulement le module concerné. Sur mobile, les liens de navigation restent accessibles pendant le chargement du formulaire, si son script échoue ou si JavaScript est désactivé. Échap ferme le menu actif et rend le focus au bouton Menu.

## Préparer un pass de démonstration

Choisissez Boston, utilisez les données fictives et validez les conditions pour afficher le pass de la cinquième étape. Essayez ensuite de changer de ville avant l’impression.

![Pass de démonstration pour le tournoi universitaire à Boston, au Seaport Lab](docs/screenshots/pass.png)

Les noms demandent au moins deux caractères visibles. Les navigateurs compatibles regroupent les accents et les caractères composés avec `Intl.Segmenter`. Le pass conserve l’écriture saisie et normalise les accents.

Le formulaire est une démo : les données sont validées dans le navigateur, sans envoi ni enregistrement. Le formulaire reprend les villes des cartes de tournoi dans leur ordre d’affichage. Les flèches du clavier changent la ville et actualisent les dates, le lieu et le format avant validation. Le joueur peut corriger sa sélection avant fermeture. Fermer la fenêtre ou quitter la page efface les champs et le pass. Changer d’onglet conserve la saisie. Le bouton d’exemple complète uniquement les champs personnels vides et laisse le choix de la ville et des deux cases au joueur.

Sans sélecteur de date natif, la date de naissance accepte les formats JJ/MM/AAAA et AAAA-MM-JJ.

Après une tentative invalide, le récapitulatif des champs à corriger permet de rejoindre chaque erreur au clavier. Une correction retire le raccourci correspondant. Le choix de rappel est affiché sur le pass à titre de simulation, sans abonnement.

Pour proposer la même étape à un autre joueur, ouvrez « Partager cette étape » sur le pass et copiez le lien sélectionné. Une adresse comme `#etape-boston` met en évidence la carte de Boston. Le bouton principal reprend alors la ville partagée. Les champs personnels restent vierges et le destinataire peut choisir une autre étape. Le lien exclut les paramètres de recherche et les données du pass.

« Imprimer le programme » réunit les six étapes sur une feuille. Le programme utilise les mêmes cartes que le site et reste disponible avant de remplir le formulaire.

Le pass imprimable indique le nom saisi, l’étape, le lieu, les dates et le format du tournoi. Il porte la mention démo. Cochez « Masquer mon nom » pour voir le pass anonyme à l’écran avant de l’imprimer. Même après un changement de ville, le pass masque aussi les participations et le rappel. Les champs restent disponibles dans « Modifier » jusqu’à la fermeture du pass. L’impression masque le formulaire, le nombre de participations et le choix de rappel. Aucune réservation réelle n’est créée.

## Échauffement arcade

Le signal sonore est facultatif et désactivé par défaut. Si le navigateur prend en charge Web Audio, cochez « Bip au signal » avant la manche. Le bip dure un dixième de seconde. La latence audio dépend du matériel. La page libère le contexte audio quand vous décochez la case ou quittez la page.

Après une série complète, le pass propose d’ajouter la médiane solo ou les deux médianes du duel à l’impression. C’est facultatif et décoché à chaque nouveau pass. Le résultat ne figure jamais dans le lien de la ville. Pendant une nouvelle partie, cette option disparaît. « Annuler la reprise » rétablit la série précédente, son éventuel tableau de duel et le résultat disponible sur le pass. Terminer trois nouvelles manches remplace la série précédente.

**Duel sur le même écran** — Après trois manches, « Défier un ami sur cet écran » prend la dernière médiane comme cible. Passez la main avant de lancer le compte à rebours. Les trois manches de chacun restent visibles côte à côte après le duel. La médiane la plus basse gagne, avec égalité possible. Si vous relancez un défi, le dernier joueur devient J1. Annuler rétablit le tableau précédent. « Rejouer » revient au jeu solo. Aucun nom ni compte nécessaire.

« Annuler le défi » rétablit les trois temps précédents et le résultat disponible sur le pass tant que le deuxième joueur n’a pas fini.

Trois manches au clic ou au clavier (Espace ou Entrée). Le jeu affiche la médiane et le meilleur temps de la série. La meilleure médiane reste visible pour les séries suivantes et disparaît au rechargement de la page. Un faux départ ou une perte de focus annule la manche en cours. Le chrono démarre lors de la mise à jour visuelle qui affiche « GO ! » et mesure le début de la pression. Quand le navigateur le permet, le calcul utilise l’horodatage de la touche ou du pointeur pour exclure le délai de traitement de l’événement. Pour une souris ou un écran tactile, il faut relâcher sur le bouton pour valider la tentative. Maintenir le bouton enfoncé avant « GO ! » puis le relâcher après le signal compte comme un faux départ. Les temps sont indicatifs, dépendent du navigateur et ne quittent pas la page. En cas d’échec réseau, « Réessayer » recharge uniquement le script manquant. Les temps déjà obtenus restent disponibles. Les scripts du défi et de l’inscription se chargent en parallèle. Vous pouvez commencer une partie pendant le chargement du formulaire, et inversement.

## Fichiers et polices

- `index.html` : page, menu mobile et formulaire.
- `modal.css` : styles de la page et de la fenêtre d’inscription.
- `modal.js` : ouverture, navigation et validation du formulaire.
- `warmup.js` gère les manches, les faux départs et les chronos.
- `fonts/` contient les polices utilisées et leurs licences. Le dossier `DM_Sans/` conserve les fichiers d’origine.

Les polices variables Space Grotesk, JetBrains Mono proviennent de Fontsource 5.3.1 (sous-ensemble latin). Les fichiers WOFF2 et leurs licences SIL OFL 1.1 sont dans `fonts/`. Le navigateur charge les polices depuis le site.

## Vérifier

Pour vérifier le JavaScript : `node --check modal.js`. Dans le navigateur, tester un formulaire vide, une inscription valide et la fermeture avec Échap. Sur mobile, vérifier aussi l’ouverture du menu au clavier.

Tests du chronomètre avec horloge simulée : `node --test`.

Le calendrier s’arrête à la date locale du jour. Le parcours de test couvre une date future, le 29 février 2000, un nom saisi avec un accent décomposé et les limites de 0 à 99 participations.

### Test de régression du pass

Ouvrir New York, vérifier Pier 57, remplir avec des données fictives et 0 tournoi. Valider, choisir « Modifier », passer à Boston et vérifier le nouveau lieu sur le pass. Fermer avec Échap puis vérifier que le bouton principal ouvre un formulaire vide et que le pass précédent a été effacé.

## Parcours navigateur facultatif

Avec Node.js 24, depuis la racine du dépôt, Playwright vérifie le parcours à 320 et 1366 px sans serveur ni requêtes externes. Le moteur de test reste séparé de l’application.

```sh
npm install --prefix qa --no-save --package-lock=false playwright-core@1.66.1
node qa/node_modules/playwright-core/cli.js install chromium --only-shell
node qa/browser.cjs
```

Pour contrôler aussi l’accessibilité de quatre écrans à chaque largeur de bureau, ajoutez `axe-core@4.13.0` à la commande d’installation de Playwright et lancez `node qa/browser.cjs chromium --axe`. Un échec indique la règle et les éléments concernés. Ces contrôles automatiques ne remplacent pas un essai au clavier et au lecteur d’écran.

Si Chromium est déjà installé, définissez `CHROMIUM_PATH` avec le chemin de son exécutable et ignorez la commande d’installation du navigateur.

Pour exécuter le même parcours dans Firefox ou WebKit, installez les moteurs souhaités après Playwright.

```sh
node qa/node_modules/playwright-core/cli.js install firefox webkit
node qa/browser.cjs firefox
node qa/browser.cjs webkit
```

Chromium génère en mémoire des PDF A4 et Letter pour le programme et les deux versions du pass. Le test vérifie la pagination des exemples avec des marges de 12 mm. Les résultats peuvent varier selon les réglages de l’imprimante.

Le test utilise les fichiers locaux. Chromium vérifie aussi un parcours tactile émulé à 360 pixels de largeur. Les vérifications sur les moteurs de bureau ne couvrent pas les appareils mobiles réels. Sous Windows, WebKit ignore certains liens avec Tab. Le test place alors directement le focus sur ces liens.
