# Jamais deux sans trois

Présentation Quarto Reveal.js sur les mathématiques du jeu SET.

## Compiler et consulter la présentation

```sh
quarto render index.qmd
python -m http.server 8000
```

Ouvrir `http://localhost:8000/`. En consultation locale, le serveur HTTP permet au navigateur de lire les CSV et le JSON. Sur GitHub Pages, publier `index.html`, `index_files/`, `css/`, `images/`, `js/` et `data/` en conservant cette arborescence. Plotly est inclus dans `js/plotly.min.js` (version fournie par Plotly.py 6.6.0). La simulation interactive est réalisée dans le navigateur.

La compilation Quarto lit les ressources existantes et ne lance aucune simulation Python. Pour reconstruire aussi les figures TikZ, `pdflatex`, Inkscape et le style `setcards.sty` doivent être accessibles au filtre `diagram`.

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
