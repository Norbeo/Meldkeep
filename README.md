# Meldkeep — projet Capacitor (étape 4)

Le jeu (HTML5/Canvas) est emballé en application Android et iOS avec Capacitor.
Pubs récompensées : AdMob. Achats : RevenueCat. Consentement RGPD : UMP (inclus dans le plugin AdMob).
Sur le web (`npm run dev`), tout reste simulé, comme dans le prototype.

## Ce qui est vérifié, ce qui ne l'est pas
- Vérifié : le build Vite, le jeu en mode web avec la couche plateforme, la synchronisation Capacitor
  (`cap add android`, `cap add ios`, `cap sync`), la validité du manifeste Android et du Info.plist.
- NON vérifié (aucun Android SDK ni Xcode dans l'environnement de création) : la compilation Gradle/Xcode,
  les vraies pubs, les vrais achats. Premier test à faire sur un vrai téléphone, avec les identifiants de TEST.

## Installation (une seule fois)
1. Node.js 24 ou plus récent (exigé par Capacitor 9).
2. Android : Android Studio (SDK 37 installé via le SDK Manager). iOS : un Mac avec Xcode (impossible sans Mac ;
   alternative : un Mac loué dans le cloud ou un service de build comme Codemagic).
3. `npm install`

## Lancer
- `npm run dev` : jeu dans le navigateur (pubs et achats simulés)
- `npm run android` : build web + synchronisation + ouvre Android Studio, puis bouton « Run » sur un téléphone branché
- `npm run ios` : idem pour Xcode
- `npm run sim` : simulation d'équilibrage (le bot joue des centaines de parties)

## À personnaliser avant la sortie (rien de tout cela n'est secret sauf mention)
1. `capacitor.config.json` : `appId` (défini : `com.norbeo.meldkeep`). Il ne pourra plus changer après publication.
2. `src/platform.js` : `testing` -> `false`, vos identifiants d'unité de pub AdMob, vos clés publiques RevenueCat,
   les identifiants de produits (`pack_conquerant`, `cendres_150`, `cendres_600`, `pass_seigneur`).
3. `android/app/src/main/AndroidManifest.xml` : l'identifiant d'APPLICATION AdMob (celui de test est en place).
4. `ios/App/App/Info.plist` : `GADApplicationIdentifier` et la liste complète des SKAdNetworkItems (liste Google).
5. Icône et écran de lancement (outil : `@capacitor/assets`).
6. Polices : le jeu utilise Georgia par défaut hors ligne ; embarquer Cinzel dans `public/` si vous la voulez.

## Configuration RevenueCat
1. Créer le projet, ajouter l'app Android et/ou iOS, coller les clés SDK dans `platform.js`.
2. Créer 4 produits dans Google Play Console / App Store Connect : `cendres_150` et `cendres_600`
   (consommables), `pass_seigneur` et `pack_conquerant` (non consommables ; ce dernier est l'offre de bienvenue à 1,99 €).
3. Dans RevenueCat : un « entitlement » `vip` rattaché à `pass_seigneur`, et une « offering » courante contenant les 3 produits.
Note : le jeu crédite les Cendres localement après l'achat. La sauvegarde étant dans l'appareil, elle est modifiable
par un joueur déterminé ; une sauvegarde serveur vérifiée est un chantier ultérieur.

## Publication — Google Play
1. Compte développeur Google Play (frais d'inscription uniques, à vérifier au moment de l'inscription).
2. Générer un AAB signé : Android Studio > Build > Generate Signed Bundle. Garder la clé de signature en lieu sûr.
3. Exigence au 31 août 2026 : toute nouvelle app doit cibler l'API 36 ou plus. Ce projet cible 37.
4. Compte personnel créé après le 13 nov. 2023 : test fermé obligatoire avec au moins 12 testeurs
   inscrits en continu pendant 14 jours avant de pouvoir demander l'accès à la production. Les comptes
   « organisation » en sont exemptés. Prévoir environ 3 semaines pour une première sortie.
5. Fiche : description, captures d'écran, icône 512 px, classification du contenu, déclaration des pubs,
   formulaire « Sécurité des données », URL de politique de confidentialité.

## Publication — App Store
1. Apple Developer Program : 99 USD par an (TestFlight inclus). Compte « particulier » : votre nom légal
   apparaît comme vendeur.
2. Archive dans Xcode, envoi vers App Store Connect, test via TestFlight, puis soumission à la revue.
3. Fiche : captures, « App Privacy » (pubs + achats), URL de politique de confidentialité, produits intégrés
   rattachés à la version soumise, bouton « Restaurer mes achats » (présent dans la boutique du jeu).

## Politique de confidentialité (obligatoire des deux côtés)
Elle doit mentionner : AdMob (pub, identifiant publicitaire), RevenueCat (achats), les données stockées localement,
et le contact. Un générateur ou un modèle suffit pour démarrer, à relire avec soin.

## Application téléchargeable sans Android Studio (GitHub Actions)
1. Créez un dépôt GitHub privé et poussez-y ce dossier (le fichier `.github/workflows/android.yml` est déjà prêt).
2. Onglet « Actions » > « Android APK » > « Run workflow ».
3. Au bout de quelques minutes, téléchargez l'artefact `merge-and-tower-debug-apk` : c'est un fichier APK.
4. Sur le téléphone Android : ouvrez le fichier, autorisez l'installation depuis cette source, installez.
Cet APK est signé avec la clé de debug : parfait pour des testeurs, pas pour le Play Store (il faudra un AAB signé,
voir plus haut). Non testé ici : ni GitHub Actions ni Gradle n'ont pu tourner dans l'environnement de création.

## Icône et écrans de lancement
- Déposez `assets/icon-only.png` (1024 x 1024, sans transparence) : le workflow et `npm run assets` génèrent toutes les
  tailles Android et iOS. Facultatif : `assets/splash.png` (2732 x 2732, sujet au centre).
- Illustration du menu : `public/assets/menu.jpg` (affichée automatiquement derrière le menu).
