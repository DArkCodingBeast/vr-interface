# Espace d'étude VR

Un espace de travail complet dans le casque : cours, recherche, notes, données, graphiques 3D que l'on saisit avec les mains, et plusieurs lieux où travailler. Tout se règle depuis l'intérieur du casque.

## Lancer l'application sur l'ordinateur

1. Double-clique sur **Lancer.bat**. Une petite fenêtre noire s'ouvre (le serveur local) et le navigateur affiche l'application à l'adresse `http://localhost:8080/`.
2. Laisse la fenêtre noire ouverte pendant que tu travailles. La fermer arrête l'application.
3. Dans le menu : **Voir à l'écran** pour essayer à l'écran, ou **Entrer en VR** avec un casque relié à l'ordinateur (Quest Link / Air Link, ou tout casque compatible WebXR).

Ouvrir `index.html` en double-cliquant directement ne marche pas : les navigateurs bloquent les modules JavaScript ouverts comme fichiers. C'est le rôle de Lancer.bat.

Si Windows affiche un avertissement SmartScreen, choisis « Informations complémentaires » puis « Exécuter quand même » : le script ne fait que servir les fichiers de ce dossier sur ton ordinateur, sans rien installer.

## Ouvrir directement dans le Quest, sans PC

L'application est en ligne : **https://darkcodingbeast.github.io/vr-interface/**

1. Dans le casque, ouvre le **Navigateur** Meta, tape l'adresse ci-dessus.
2. Ajoute-la en favori (icône étoile / « Ajouter aux favoris ») pour la retrouver en un geste.
3. Menu → « Assistant Claude » : colle ta clé API (`sk-ant-…`) → « Enregistrer la clé ». À faire une seule fois par appareil.
4. Menu → **Entrer en VR**, puis accepte la demande d'accès au mode immersif.

Chaque envoi sur la branche `main` de ce dépôt met l'adresse à jour en une à deux minutes.

## Claude (assistant, création de cours, recherche)

- Dans claude.ai, Claude marche tout seul avec ton compte.
- Ici, sur ton ordinateur, il faut une clé API Anthropic : Menu → « Assistant Claude » → colle la clé (elle commence par `sk-ant-`) → « Enregistrer la clé ». Elle reste uniquement dans ce navigateur, n'est jamais exportée avec les projets, et « Retirer la clé » l'efface.
- Sans clé, tout le reste fonctionne : cours intégrés, exercices, lecteur Wikipédia et articles scientifiques, notes, données, graphiques, outils.

## Parler pour écrire (dictée)

- Chaque champ de texte a un **bouton micro** au bout : appuie dessus pour dicter. Le clavier virtuel a aussi « 🎤 Parler ». Sans champ choisi, la dictée écrit dans la note ouverte.
- **Dans le Quest (navigateur Meta)** : le bouton micro ouvre le clavier du casque ; appuie sur **son micro** et parle, puis « Terminé ». Le texte arrive dans le champ visé. Le clavier du casque est aussi proposé dans le clavier virtuel (« Clavier du casque »).
- **Sur l'ordinateur avec Chrome ou Edge** : la dictée est directe, sans clavier. Maintiens **B ou Y** sur la manette pendant que tu parles, ou touche **F2**. Ponctuation à dire : « virgule », « point », « point d'interrogation », « à la ligne », « nouveau paragraphe »… Commandes : « efface ça », « efface le dernier mot », « efface tout », « valider », « arrête la dictée ». Langue : Réglages → Clavier et dictée.

## Créer un cours depuis le casque : le Studio

Dans n'importe quel lieu, le bouton **＋ Nouveau cours** du dock ouvre le Studio, en trois étapes :

1. **Trouver des sources** et les mettre dans le panier :
   - **Mes fichiers** : PDF, texte, Markdown, CSV, JSON, photos de pages, depuis l'appareil (sur le Quest, les fichiers téléchargés avec le navigateur du casque sont dans Téléchargements).
   - **Wikipédia** (FR/EN), **Articles scientifiques** (OpenAlex : résumé, et le PDF quand il est en accès libre), **Données publiques** (data.gouv.fr : description et fichiers CSV).
   - **Lien de partage** : Google Sheets (devient un tableau de données), Google Docs et Slides, Dropbox, GitHub, page web ou PDF en ligne. Le fichier doit être partagé « à toute personne disposant du lien ».
   - **Mes sites** : ta liste de sites (Moodle, ENT, Drive, OneDrive…). Un appui ouvre le site hors VR pour y télécharger tes fichiers ; de retour dans l'espace, « Importer un fichier téléchargé ».
   - **Dans l'appli** : note ouverte ou toutes les notes, jeux de données, page du lecteur web, favoris, cours ouvert.
   - **Recherche Claude** et **Texte libre**.
2. **Panier** : coche ou décoche chaque source. Le panier est partagé avec le Menu : ce que tu ajoutes dans « Tes documents » hors du casque y arrive aussi.
3. **Plan et création** : « Claude propose un plan » lit le panier, conseille de créer un nouveau cours ou d'enrichir un de tes cours, et propose les parties ; tu décoches celles que tu ne veux pas. Puis **Créer le cours**, ou **Ajouter à « … »** pour compléter un cours existant (un cours intégré est d'abord copié). Sans Claude, « Créer sans Claude » transforme le panier en cours de lecture.

Certains sites (Google Drive, OneDrive, beaucoup de PDF d'éditeurs) refusent d'être lus directement par une page web : le Studio le dit, et il suffit alors de télécharger le fichier puis de passer par « Mes fichiers ».

## Pourquoi un « lecteur web » et pas un vrai navigateur

En réalité virtuelle immersive (WebXR), une page ne peut pas afficher un autre site web à l'intérieur de la scène 3D : c'est une limite des navigateurs, pour la sécurité. L'application a donc son propre lecteur, conçu pour l'étude :

- **Wikipédia** (français et anglais) : recherche, article mis en page, formules lisibles, liens à suivre, tableaux importables dans Données.
- **Articles scientifiques** (OpenAlex) : titres, auteurs, résumé, citations, lien vers le PDF libre.
- **Adresse web** : lit une page précise quand le site l'autorise.
- **Recherche Claude** : Claude cherche sur le web et répond avec ses sources.
- **Ouvrir hors VR** : quitte le mode VR et ouvre la page dans le vrai navigateur du casque ou de l'ordinateur.
- Favoris par projet, extrait ou résumé envoyés dans tes notes, « Créer un cours » à partir de la page.

## Ce qu'il y a dans l'espace

Le **dock** (sous ton regard) ouvre et ferme chaque fenêtre.

| Fenêtre | Ce qu'elle fait |
|---|---|
| Plan, Explication, Illustration, Exercices | Le cours : parties, explication lue à voix haute, illustration 3D que l'on peut détacher et saisir, quiz avec révision des erreurs |
| Assistant | Questions libres à Claude, avec le contexte choisi : cours, page web, données ou note ; « Vérifier ma note », « Analyser données », recherche web |
| ＋ Nouveau cours (Studio) | Réunir fichiers, sites, liens, articles, données et notes, laisser Claude proposer un plan, créer un cours ou enrichir un cours existant |
| Cours (bibliothèque) | Changer de cours, en créer un nouveau sur n'importe quel sujet, en supprimer |
| Web | Le lecteur décrit plus haut |
| Notes | Plusieurs notes par projet, clavier virtuel, dictée vocale, export en .md |
| Données | Tableaux importés (CSV, JSON, Wikipédia) ou simulés (loi normale, dés, TCL…), statistiques, colonnes calculées par formule, export CSV |
| Graphiques | Histogramme, nuage de points 2D/3D, courbe, barres, boîte à moustaches ; couleurs, classes, axes ; export PNG |
| Outils | Calculatrice scientifique (C(n;k), Φ, factorielle…), minuteur Pomodoro |
| Projets | Un projet par sujet : chaque projet garde ses notes, données, graphiques, favoris et la place de ses fenêtres ; export et import en fichier |
| Lieux | Cinq lieux réalistes avec ambiance sonore : bureau lumineux (parquet, briques, affiches, bibliothèque, plantes, vue sur les arbres), clairière en forêt (terrasse en bois, herbe au vent, étang, cabane), bord de mer au couchant (vagues, palmiers, chaise longue, cabane de surf), toit-terrasse de nuit (ville illuminée, guirlandes, oliviers, télescope), studio feutré (béton ciré, bois, plantes) |
| Réglages | Hauteur, assis ou debout, distance et taille des fenêtres et du texte, thème de couleurs, rotation par crans, son, lumière, couleur du rayon, main dominante |
| Aide | Gestes et astuces |

## Gestes

- **Viser + gâchette** (ou pincer les doigts) : appuyer sur un bouton.
- **Saisir une fenêtre** : viser la barre du haut et maintenir la gâchette, ou maintenir sur le fond de la fenêtre. Le joystick avance ou recule l'objet tenu.
- **Saisir un graphique ou l'illustration** : bouton de préhension (sur le côté de la manette) ou poing fermé.
- **Étirer** : saisir avec les deux mains et écarter. Le coin en bas à droite d'une fenêtre la redimensionne.
- **Tourner sur soi-même** : joystick gauche ou droite (par crans).
- **Recentrer** (dock) remet tout devant toi ; **Ranger** remet la disposition par défaut.
- Sans casque : glisser pour regarder, clic droit + glisser pour tourner un graphique, molette pour défiler ou changer la taille.

## Organisation du dossier

- `Lancer.bat`, `serveur.ps1` : lancement sur Windows
- `index.html`, `css/` : la page et le menu
- `js/core/` : réglages, projets, données, calculs, liaison avec Claude
- `js/content/` : les cours
- `js/three/` : scène 3D, lieux, graphiques, illustration
- `js/three/env/` : chaque lieu (`bureau.js`, `clairiere.js`, `mer.js`, `nuit.js`, `studio.js`) et leurs outils communs : textures peintes par le code, végétation, mobilier et affiches
- `js/ui/` : fenêtres, gestes, manettes et mains
- `js/windows/` : chaque fenêtre de l'espace
- `lib/` : bibliothèques incluses (Three.js, SDK Anthropic), rien à télécharger

Tes projets, notes et réglages sont enregistrés dans le navigateur. Pour les sauvegarder ou les passer d'un appareil à l'autre : Projets → Exporter.
