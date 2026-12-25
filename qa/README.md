# GameOn · Tests navigateur

[Retour au projet](../README.md)

Avec Node.js 24, depuis la racine du dépôt, Playwright vérifie le parcours à 320 et 1366 px sans serveur ni requêtes externes. Le moteur de test reste séparé de l’application.

```sh
npm install --prefix qa --no-save --package-lock=false playwright-core@1.66.1
node qa/node_modules/playwright-core/cli.js install chromium --only-shell
node qa/browser.cjs
```

Le parcours réduit les animations par défaut. Pour tester avec les animations habituelles, lancez `node qa/browser.cjs chromium --motion`. Dans les deux modes, le test change aussi la préférence en cours de navigation et vérifie la transition du bouton de création du pass.

Pour contrôler aussi l’accessibilité de quatre écrans à chaque largeur de bureau, ajoutez `axe-core@4.13.0` à la commande d’installation de Playwright et lancez `node qa/browser.cjs chromium --axe`. Un échec indique la règle et les éléments concernés. Ces contrôles automatiques ne remplacent pas un essai au clavier et au lecteur d’écran.

Si Chromium est déjà installé, définissez `CHROMIUM_PATH` avec le chemin de son exécutable et ignorez la commande d’installation du navigateur.

Pour exécuter le même parcours dans Firefox ou WebKit, installez les moteurs souhaités après Playwright.

```sh
node qa/node_modules/playwright-core/cli.js install firefox webkit
node qa/browser.cjs firefox
node qa/browser.cjs webkit
```

Chromium génère en mémoire des PDF A4 et Letter pour le programme et les deux versions du pass. Le test vérifie la pagination des exemples avec des marges de 12 mm. Les résultats peuvent varier selon les réglages de l’imprimante.

Le test double aussi la taille de police racine et vérifie que les choix de ville dans le formulaire ne provoquent pas de défilement horizontal.

Si le moteur propose `OfflineAudioContext`, le test calcule le signal de départ en mémoire. Il vérifie les 66 cycles du bip de 100 ms, son amplitude et le silence qui suit, sans activer les haut-parleurs. Ce contrôle ne mesure pas la latence du matériel.

Chaque moteur vérifie aussi un parcours tactile à 360 px. Pour exécuter ce parcours seul, lancez `node qa/browser.cjs webkit --touch` ou remplacez `webkit` par `chromium` ou `firefox`. Firefox simule les gestes sur une fenêtre de bureau. Chromium et WebKit utilisent la fenêtre mobile émulée. Les vérifications sur les moteurs de bureau ne couvrent pas les appareils mobiles réels. Sous Windows, WebKit ignore certains liens avec Tab. Le test place alors directement le focus sur ces liens.
