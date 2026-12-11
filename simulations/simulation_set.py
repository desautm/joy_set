"""Simulations reproductibles du jeu SET, indépendantes du rendu Quarto."""
import argparse
import csv
import json
from pathlib import Path

import numpy as np
from numba import njit

TAILLE_PAQUET = 81
TAILLE_INITIALE = 12
PUISSANCES = np.array([1, 3, 9, 27])
CARTES = (np.arange(TAILLE_PAQUET)[:, None] // PUISSANCES) % 3
TROISIEME = ((-CARTES[:, None] - CARTES[None, :]) % 3 @ PUISSANCES).astype(np.int8)


@njit
def tirer_configuration(paquet):
    """Place un échantillon uniforme de 12 cartes en tête du paquet."""
    for i in range(TAILLE_INITIALE):
        j = np.random.randint(i, TAILLE_PAQUET)
        paquet[i], paquet[j] = paquet[j], paquet[i]


@njit
def repertorier_sets(table, troisieme, choix, positions):
    """Enregistre une fois chaque SET, avec ses indices dans l'ordre croissant."""
    positions.fill(-1)
    for i in range(len(table)):
        positions[table[i]] = i

    nombre = 0
    for i in range(len(table)):
        for j in range(i + 1, len(table)):
            k = positions[troisieme[table[i], table[j]]]
            if k > j:
                choix[nombre, 0] = i
                choix[nombre, 1] = j
                choix[nombre, 2] = k
                nombre += 1
    return nombre


@njit
def jouer_partie(paquet, troisieme, choix, positions):
    """Partitionne le paquet en SET retirés, cartes sur la table et pioche."""
    retirees, revelees = 0, TAILLE_INITIALE
    while True:
        nombre = repertorier_sets(paquet[retirees:revelees], troisieme, choix, positions)
        if nombre:
            set_choisi = choix[np.random.randint(nombre)]
            for offset in range(3):
                i = retirees + offset
                j = retirees + set_choisi[offset]
                paquet[i], paquet[j] = paquet[j], paquet[i]
            retirees += 3
            # Après avoir dépassé 12 cartes, on laisse la table se réduire.
            if revelees - retirees < TAILLE_INITIALE:
                revelees = min(TAILLE_PAQUET, revelees + 3)
        elif revelees < TAILLE_PAQUET:
            revelees += 3
        else:
            return retirees


@njit
def simuler(essais, graine, troisieme, parties_completes):
    np.random.seed(graine)
    paquet = np.arange(TAILLE_PAQUET, dtype=np.int8)
    # Chaque paire du paquet appartient à un seul SET et chaque SET a trois paires.
    maximum = TAILLE_PAQUET * (TAILLE_PAQUET - 1) // 6
    choix = np.empty((maximum, 3), dtype=np.int8)
    positions = np.empty(TAILLE_PAQUET, dtype=np.int8)
    effectifs = np.zeros(maximum + 1, dtype=np.int64)
    for _ in range(essais):
        if parties_completes:
            np.random.shuffle(paquet)
            valeur = TAILLE_PAQUET - jouer_partie(paquet, troisieme, choix, positions)
        else:
            tirer_configuration(paquet)
            valeur = repertorier_sets(paquet[:TAILLE_INITIALE], troisieme, choix, positions)
        effectifs[valeur] += 1
    return effectifs


def exporter_distribution(chemin, effectifs, colonne, essais, pas=1):
    maximum = int(np.flatnonzero(effectifs)[-1])
    with chemin.open("w", encoding="utf-8", newline="") as fichier:
        auteur = csv.writer(fichier)
        auteur.writerow([colonne, "effectif", "probabilite"])
        for valeur in range(0, max(pas, maximum) + 1, pas):
            effectif = int(effectifs[valeur])
            auteur.writerow([valeur, effectif, effectif / essais])


def resumer(effectifs, essais):
    return {
        "essais": essais,
        "esperance_simulee": float(np.dot(np.arange(len(effectifs)), effectifs) / essais),
        "probabilite_zero": int(effectifs[0]) / essais,
    }


def main():
    analyseur = argparse.ArgumentParser(description=__doc__)
    analyseur.add_argument("--essais", type=int, default=1_000_000, help="essais par simulation")
    analyseur.add_argument("--graine", type=int, default=2027, help="graine aléatoire")
    analyseur.add_argument("--sortie", type=Path, default=Path(__file__).resolve().parents[1] / "data")
    arguments = analyseur.parse_args()
    if arguments.essais <= 0 or arguments.graine < 0:
        analyseur.error("Les essais doivent être positifs et la graine doit être non négative.")

    graines = np.random.SeedSequence(arguments.graine).generate_state(2)
    initiales = simuler(arguments.essais, graines[0], TROISIEME, False)
    finales = simuler(arguments.essais, graines[1], TROISIEME, True)
    if finales[3] != 0:
        raise RuntimeError("Une partie s'est terminée avec trois cartes.")
    arguments.sortie.mkdir(parents=True, exist_ok=True)
    exporter_distribution(arguments.sortie / "configuration_initiale.csv", initiales, "nombre_set", arguments.essais)
    exporter_distribution(arguments.sortie / "fin_de_partie.csv", finales, "cartes_restantes", arguments.essais, pas=3)
    statistiques = {
        "graine": arguments.graine,
        "configuration_initiale": resumer(initiales, arguments.essais),
        "fin_de_partie": resumer(finales, arguments.essais),
    }
    statistiques["configuration_initiale"]["esperance_theorique"] = (12 * 11 * 10 // 6) / 79
    (arguments.sortie / "statistiques.json").write_text(
        json.dumps(statistiques, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
    )


if __name__ == "__main__":
    main()
