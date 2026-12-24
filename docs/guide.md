# GameOn · Guide

[Retour au projet](../README.md) · [Tests navigateur](../qa/README.md)

## Étapes et affiches

Depuis l’affiche, le nom de chaque ville mène à sa fiche dans le programme, sans ouvrir de formulaire. Les six liens sont construits à partir des étapes affichées.

Dans « Partager une étape sans créer de pass » ou depuis le pass, téléchargez l’affiche de la ville au format PNG (1 080 × 1 350). Si le navigateur bloque la création du PNG, le lien public reste utilisable. Refermez puis rouvrez le panneau pour réessayer. La page la dessine localement à partir du programme public. Chaque étape reprend la couleur et la silhouette de sa ville en pixel art sur la fiche et sur l’affiche. Après le chargement des polices, le programme et le pass réutilisent la même affiche pour chaque ville pendant la visite. Elle indique que le tournoi est fictif et ne contient ni informations du formulaire ni temps de jeu.

![Les six affiches générées depuis le programme](screenshots/affiches.png)

Pour partager une ville sans remplir le formulaire, ouvrez « Partager une étape sans créer de pass » sous le programme. Vérifiez les dates, la salle et le format avant de copier le lien. Si vous ouvrez un autre lien d’étape dans le même onglet, la ville et le récapitulatif suivent la nouvelle destination. « Créer mon pass démo » dans ce panneau reprend la ville affichée. Modifier le pass laisse le lien et l’affiche intacts. Le bouton de l’en-tête conserve la destination du lien d’origine.

Un lien d’étape inconnu propose de revenir aux six villes. Le formulaire s’ouvre sans ville cochée et la zone de partage attend un choix explicite.

« Imprimer le programme » réunit les six étapes sur une feuille. Le programme utilise les mêmes cartes que le site et reste disponible avant de remplir le formulaire.

Les boutons Précédent et Suivant retrouvent la ville choisie dans le panneau de partage, même entre deux étapes du programme. Une actualisation reprend la ville du lien. Seuls son identifiant public et l’ouverture de ce panneau sont conservés dans l’entrée d’historique. Le formulaire et le pass sont effacés en quittant la page.

Si le partage des étapes ne se charge pas, « Réessayer · Partage des étapes » le relance sans recharger la page. Les six cartes et la commande d’impression restent disponibles.

Si le pass ou le défi met plus de trois secondes à charger, un message signale l’attente. En cas d’échec du téléchargement, « Réessayer » relance seulement le module concerné. Sur un pass déjà créé, « Réessayer le défi sans fermer mon pass » conserve la ville et la saisie pendant le nouvel essai. Sur mobile, les liens de navigation restent accessibles pendant le chargement du formulaire, si son script échoue ou si JavaScript est désactivé. Le lien « Défi réflexes » mène au jeu quand JavaScript est actif. Le repère de navigation et l’avertissement de ville introuvable fonctionnent même si le formulaire ne se charge pas. Échap ferme le menu actif et rend le focus au bouton Menu.

## Préparer un pass de démonstration

Dans « Votre pass en trois étapes », « Essayer avec Camille » ouvre directement le profil fictif. Choisissez une ville et vérifiez les informations avant de valider. La case du pass démo est obligatoire. Le rappel est facultatif. Aucune case n’est précochée.

Les dates de chaque étape sont visibles dans le formulaire. Choisissez Boston pour les 12, 13 et 14 décembre. « Compléter avec un exemple » remplit les champs vides avec les informations fictives de Camille. Les valeurs déjà saisies restent intactes. Validez les conditions pour afficher le pass de la cinquième étape. Essayez ensuite de changer de ville avant l’impression.

Le formulaire est une démo : les données sont validées dans le navigateur, sans envoi ni enregistrement. Le formulaire reprend les villes des cartes de tournoi dans leur ordre d’affichage. Les flèches du clavier changent la ville et actualisent les dates, le lieu et le format avant validation. « Modifier » permet de corriger les champs et de changer de ville. « Annuler les modifications » rétablit le dernier pass validé, même si la saisie en cours contient des erreurs. « Mettre à jour le pass » valide la nouvelle version. Un clic hors de la fenêtre conserve la saisie et le pass terminé. Utilisez Échap ou le bouton de fermeture pour les effacer. Fermer la fenêtre ou quitter la page efface les champs et le pass. Changer d’onglet conserve la saisie. Le bouton d’exemple complète uniquement les champs personnels vides et laisse le choix de la ville et des deux cases au joueur.

Les noms demandent au moins deux caractères visibles. Les navigateurs compatibles regroupent les accents et les caractères composés avec `Intl.Segmenter`. Le pass conserve l’écriture saisie et normalise les accents.

Sans sélecteur de date natif, la date de naissance accepte les formats JJ/MM/AAAA et AAAA-MM-JJ.

Après une tentative invalide, le récapitulatif des champs à corriger permet de rejoindre chaque erreur au clavier. Une correction retire le raccourci correspondant. Le choix de rappel est affiché sur le pass à titre de simulation, sans abonnement.

Pour proposer la même étape à un autre joueur, ouvrez « Partager cette étape » sur le pass puis « Copier le lien ». Si la copie est bloquée, le champ reste disponible pour copier l’adresse manuellement. Une adresse comme `#etape-boston` met en évidence la carte de Boston. Le bouton principal reprend alors la ville partagée. Les champs personnels restent vierges et le destinataire peut choisir une autre étape. Le lien exclut les paramètres de recherche et les données du pass.

Le pass imprimable indique le nom saisi, l’étape, le lieu, les dates et le format du tournoi. Le pass reprend la silhouette de la ville choisie au bas du billet. Elle passe en noir et blanc à l’impression, comme la manette. La mention « PASS DÉMO · SANS VALEUR D’ENTRÉE » reste dans le cadre après découpe. Cochez « Masquer mon nom » pour voir le pass anonyme à l’écran avant de l’imprimer. Même après un changement de ville, le pass masque aussi les participations et le rappel. Les champs restent disponibles dans « Modifier » jusqu’à la fermeture du pass. L’impression masque le formulaire, le nombre de participations et le choix de rappel. Aucune réservation réelle n’est créée.

## Échauffement arcade

Lancez une manche au clic ou au clavier (Espace ou Entrée). Les trois cases correspondent aux trois manches. Un trait jaune indique la prochaine case à remplir. Quand « GO ! » apparaît, appuyez de nouveau.

Après trois manches, le jeu affiche la médiane et le meilleur temps de la série. Les trois barres suivent la même échelle. La plus courte correspond au meilleur temps. La case jaune souligne le temps du milieu après classement. En cas d’égalité, seule la première manche correspondante est marquée. La meilleure médiane reste visible pour les séries suivantes et disparaît au rechargement de la page. Pour passer l’appareil à un autre groupe, « Effacer tous les temps » annule la manche et retire les scores, le record et le résultat proposé sur le pass.

Échap, un faux départ, l’ouverture de l’aperçu avant impression ou la perte du focus annulent la manche en cours. La manche s’arrête aussi si le défilement masque plus du quart du bouton. Les temps déjà validés restent disponibles.

Le chrono démarre lors de la mise à jour visuelle qui affiche « GO ! » et mesure le début de la pression. Quand le navigateur le permet, le calcul utilise l’horodatage de la touche ou du pointeur pour exclure le délai de traitement de l’événement. Pour une souris ou un écran tactile, il faut relâcher sur le bouton pour valider la tentative. Maintenir le bouton enfoncé avant « GO ! » puis le relâcher après le signal compte comme un faux départ. Les temps sont indicatifs, dépendent du navigateur et ne quittent pas la page.

En cas d’échec réseau, « Réessayer » recharge uniquement le script manquant. Les temps déjà obtenus restent disponibles. Les scripts du défi et de l’inscription se chargent en parallèle. Vous pouvez commencer une partie pendant le chargement du formulaire, et inversement.

Le signal sonore est facultatif et désactivé par défaut. Si le navigateur prend en charge Web Audio, cochez « Bip au signal » avant la manche. Le bip dure un dixième de seconde. La latence audio dépend du matériel. La page libère le contexte audio quand vous décochez la case ou quittez la page.

**Duel sur le même écran** — Après trois manches, « Défier un ami sur cet écran » prend la dernière médiane comme cible. Passez la main avant de lancer le compte à rebours. Les trois manches de chacun restent visibles côte à côte après le duel. Les barres utilisent la même échelle pour les deux joueurs. Une barre courte indique une réaction rapide. Le temps souligné dans chaque colonne est la valeur du milieu après classement. La médiane la plus basse gagne, avec égalité possible. Le bouton du défi suivant indique la médiane de J2 à battre, même si J1 a gagné. J2 devient alors J1. Annuler rétablit le tableau et l’annonce du résultat, écart ou égalité compris. « Rejouer » revient au jeu solo. Aucun nom ni compte nécessaire.

![Exemple simulé où J1 réalise le meilleur temps et J2 gagne le duel](screenshots/duel.png)

Après la troisième manche en solo, « Série en PNG ↓ » enregistre une affiche des trois temps. La médiane apparaît en jaune et le meilleur temps de cette série figure en bas.

<img src="screenshots/serie.png" width="324" alt="Série simulée de 218, 251 et 189 ms, avec une médiane de 218 ms">

Après le duel, « Duel en PNG ↓ » enregistre une affiche de 1 080 × 1 350 pixels avec les six temps, les médianes et l’écart. Elle est créée sur votre appareil, sans les noms ni les informations du pass. Le téléchargement disparaît pendant une nouvelle partie et revient si vous annulez la reprise.

« Annuler le défi » rétablit les trois temps précédents et le résultat disponible sur le pass tant que le deuxième joueur n’a pas fini.

« Jouer sans fermer mon pass » ouvre le même défi avec les champs et le pass masqués. Échap interrompt la manche en cours. Hors manche, Échap ou « Retour au pass » retrouve le pass. Le résultat reste facultatif.

Après une série complète, le pass propose d’ajouter la médiane solo ou les deux médianes du duel à l’impression. C’est facultatif et décoché à chaque nouveau pass. Le résultat ne figure jamais dans le lien de la ville. Pendant une nouvelle partie, cette option disparaît. « Annuler la reprise » rétablit la série précédente, son éventuel tableau de duel et le résultat disponible sur le pass. Terminer trois nouvelles manches remplace la série précédente et décoche l’option, même si les temps sont identiques.

## Fichiers et polices

- `index.html` : page, menu mobile et formulaire.
- `modal.css` : styles de la page et de la fenêtre d’inscription.
- `programme.js` gère les raccourcis vers les villes, le partage et l’impression du programme, même quand le formulaire ne se charge pas.
- `modal.js` gère le formulaire, sa validation et le pass. Le programme et le pass lisent les six mêmes fiches dans `index.html`.
- `warmup.js` gère les manches, les faux départs et les chronos.
- `poster.js` se charge à la première ouverture du partage ou à la première série complète. Si le réseau échoue, « PNG indisponible · Réessayer » relance le chargement sans effacer le pass ni les temps.
- `fonts/` contient les polices utilisées et leurs licences. Le dossier `DM_Sans/` conserve les fichiers d’origine.

La page utilise une seule police variable pour les graisses de DM Sans (Fontsource 5.3.1, sous-ensemble latin). Sa licence est dans `fonts/dm-sans-OFL.txt`.

Les polices variables Space Grotesk, JetBrains Mono proviennent de Fontsource 5.3.1 (sous-ensemble latin). Les fichiers WOFF2 et leurs licences SIL OFL 1.1 sont dans `fonts/`. Le navigateur charge les polices depuis le site.

## Vérifier

Pour vérifier le JavaScript : `node --check modal.js`. Dans le navigateur, tester un formulaire vide, une inscription valide et la fermeture avec Échap. Sur mobile, vérifier aussi l’ouverture du menu au clavier.

Tests du chronomètre avec horloge simulée : `node --test`.

Le calendrier s’arrête à la date locale du jour. Le parcours de test couvre une date future, le 29 février 2000, un nom saisi avec un accent décomposé et les limites de 0 à 99 participations.

### Test de régression du pass

Ouvrir New York, vérifier Pier 57, remplir avec des données fictives et 0 tournoi. Valider, choisir « Modifier », passer à Boston et vérifier le nouveau lieu sur le pass. Fermer avec Échap puis vérifier que le bouton principal ouvre un formulaire vide et que le pass précédent a été effacé.

La police de titre Anton est servie localement au format WOFF2 (@fontsource/anton@5.3.1, [licence SIL OFL](../fonts/anton-OFL.txt)).
