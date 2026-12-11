"""Vérifier les ressources locales d’un rendu Reveal.js destiné à GitHub Pages."""
import re
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import unquote, urlsplit

RACINE = Path(__file__).resolve().parents[1]
ATTRIBUTS = {"src", "href", "data-src", "data-background-image", "data-csv"}
URL_CSS = re.compile(r"""url\(\s*['"]?([^'")]+)['"]?\s*\)""", re.IGNORECASE)
IMPORT_CSS = re.compile(r"""@import\s*['"]([^'"]+)['"]""", re.IGNORECASE)


class RessourcesHTML(HTMLParser):
    def __init__(self):
        super().__init__()
        self.liens = set()

    def handle_starttag(self, tag, attrs):
        self.liens.update(valeur for nom, valeur in attrs if nom in ATTRIBUTS and valeur)


def main():
    html = RessourcesHTML()
    html.feed((RACINE / "index.html").read_text(encoding="utf-8"))
    source = (RACINE / "index.qmd").read_text(encoding="utf-8")
    source = re.sub(r"<!--.*?-->", "", source, flags=re.DOTALL)
    figures = set(re.findall(r"(?m)^%%\|\s*filename:\s*([\w-]+)", source))
    chemins = {
        p.relative_to(RACINE).as_posix(): p for p in RACINE.rglob("*") if p.is_file()
    }
    html.liens.update({".nojekyll", "data/configuration_initiale.csv",
                      "data/fin_de_partie.csv", "data/statistiques.json"})
    attente = [(lien, RACINE) for lien in sorted(html.liens)]
    erreurs = set()
    visites = set()
    while attente:
        lien, dossier = attente.pop()
        url = urlsplit(lien.replace("\\", "/"))
        if url.scheme or url.netloc or not url.path:
            continue
        if url.path.startswith("/"):
            erreurs.add(f"lien absolu incompatible avec le sous-répertoire Pages : {lien}")
            continue
        cible = (dossier / unquote(url.path)).resolve()
        if not cible.is_relative_to(RACINE):
            erreurs.add(f"lien hors de la présentation : {lien}")
            continue
        relatif = cible.relative_to(RACINE).as_posix()
        if relatif in visites:
            continue
        fichier = chemins.get(relatif)
        if fichier is None:
            erreurs.add(f"ressource absente ou casse incorrecte : {relatif}")
            continue
        visites.add(relatif)
        if fichier.suffix == ".css":
            feuille = fichier.read_text(encoding="utf-8")
            liens = URL_CSS.findall(feuille) + IMPORT_CSS.findall(feuille)
            attente.extend((lien, fichier.parent) for lien in liens)

    rendues = {Path(p).stem for p in visites if p.endswith(".svg")}
    erreurs.update(f"figure TikZ absente du HTML : {nom}" for nom in figures - rendues)
    if erreurs:
        raise SystemExit("\n".join(sorted(erreurs)))
    print(f"{len(visites)} ressources locales vérifiées, dont {len(figures)} figures TikZ.")


if __name__ == "__main__":
    main()
