# Jamais deux sans trois

Présentation Quarto Reveal.js sur les mathématiques du jeu SET.

## Compiler et consulter la présentation

Installer Quarto 1.9.36, LaTeX avec TikZ et la classe `standalone`, ainsi
qu’Inkscape. Sous Ubuntu, les paquets utilisés en CI sont
`texlive-latex-extra`, `texlive-pictures` et `inkscape`.
Le dépôt contient le filtre `diagram` 1.2.0, avec le correctif amont de conversion PDF en SVG sous Windows, ainsi que le style TikZ.

Sous Linux ou macOS :

```sh
TEXINPUTS="$PWD/tex:" quarto render index.qmd
```

Sous Windows, dans PowerShell :

```powershell
$env:TEXINPUTS = "$PWD\tex;"
quarto render index.qmd
```

Le séparateur final laisse TeX chercher aussi dans ses répertoires habituels.
La copie locale de `setcards.sty` prend en charge l’opacité et les couleurs de
fond utilisées par les figures existantes.

```sh
python tools/verifier_publication.py
python -m http.server 8000
```

Ouvrir `http://localhost:8000/`. Le serveur HTTP permet au navigateur de lire
les CSV et le JSON. Plotly est inclus dans `js/plotly.min.js` (version fournie
par Plotly.py 6.6.0). Quarto réutilise les résultats préproduits. Le simulateur de
la diapositive interactive s’exécute dans le navigateur.

## Valider et publier

1. Après une modification de la présentation, compiler localement et inclure
   dans la pull request les fichiers générés dont le site a besoin. La version
   publiée est le contenu de `main` sous `/`. Conserver `.nojekyll`,
   `index.html`, `index_files/`, `css/`, `images/`, `js/` et `data/` dans
   cette arborescence.
2. Sur une pull request vers `main`, **Validation Quarto** vérifie les ressources
   déjà présentes, installe les outils et dépendances, exécute les tests
   unitaires Python, puis lance `quarto render`. Le contrôle vérifie aussi que
   les CSV et le JSON conservent leur contenu.
3. Après intégration à `main`, GitHub déclenche son workflow **pages build and
   deployment**. Dans **Settings → Pages**, conserver **Deploy from a branch**,
   branche **main**, dossier **/ (root)**. Le déploiement utilise les fichiers
   versionnés.
4. Pour republier le contenu de `main`, ouvrir **Actions → Relancer la
   publication Pages → Run workflow** et choisir `main`. Ce workflow demande
   un nouveau déploiement au service Pages. Pour reprendre une exécution
   échouée, ouvrir cette exécution et choisir **Re-run failed jobs**.

Dependabot ouvre des pull requests hebdomadaires pour les actions du dépôt et
`requirements.txt`. Examiner les mises à jour, en particulier les versions
majeures, et attendre la validation avant de les fusionner manuellement.
L’action d’envoi d’artefact du workflow Pages intégré relève de GitHub.

### Rendre la validation obligatoire

Après la première exécution du contrôle, ouvrir **Settings → Rules → Rulesets**,
créer un *branch ruleset* actif ciblant `main`, puis activer **Require a pull
request before merging** et **Require status checks to pass**. Ajouter le
contrôle **Rendu Quarto et ressources** avec **GitHub Actions** comme source.
Ce réglage requiert un accès d’administration au dépôt.

### Diagnostiquer un échec

- Dans **Actions**, ouvrir l’exécution et repérer la première étape en échec.
  Si l’envoi de l’artefact a réussi, consulter le journal de **Deploy to GitHub
  Pages**. Un avertissement indiquant qu’une action Node 20 a tourné sous
  Node 24 peut apparaître même si cette étape réussit.
- Si le déploiement échoue après la création de l’artefact, vérifier l’état de
  GitHub Pages sur [GitHub Status](https://www.githubstatus.com/) et relancer le
  job en échec. Vérifier aussi la source dans **Settings → Pages**.
- Si la page s’ouvre mais que des figures, des scripts ou des données manquent,
  exécuter `python tools/verifier_publication.py`, vérifier la casse des noms et
  inspecter les erreurs 404 dans l’onglet Réseau du navigateur.
- Si la validation Python échoue après une mise à jour, exécuter
  `python -m pip check` et les tests avec Python 3.14 avant d’accepter la PR.

## Régénérer les résultats

Avec Python 3.14, installer les dépendances, exécuter les tests, puis lancer explicitement les simulations.

```sh
python -m pip install -r requirements.txt
python -m unittest discover -s simulations -v
python simulations/simulation_set.py --essais 1000000 --graine 2027
```

L’argument `--essais` fixe le nombre d’essais par expérience. L’argument facultatif `--sortie` permet d’écrire les résultats ailleurs pour un essai rapide. Les trois fichiers de `data/` font partie des sources à versionner et sont utilisés directement par la présentation.

- `configuration_initiale.csv` donne la distribution du nombre de SET parmi 12 cartes.
- `fin_de_partie.csv` donne la distribution du nombre de cartes restantes.
- `statistiques.json` contient la graine, les nombres d’essais, les espérances et les probabilités de la valeur zéro.

Pour les parties complètes, le paquet est mélangé uniformément et chaque SET disponible a la même probabilité d’être choisi. Après un retrait, on complète la table jusqu’à 12 cartes si la pioche le permet. En l’absence de SET, on ajoute trois cartes. Quand la pioche est vide et qu’aucun SET ne subsiste, on compte les cartes restantes.
