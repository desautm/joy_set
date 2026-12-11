import itertools
import unittest

import numpy as np

from simulation_set import (
    CARTES, TAILLE_PAQUET, TROISIEME, jouer_partie, repertorier_sets,
    simuler, tirer_configuration,
)


class TestSimulationSet(unittest.TestCase):
    def setUp(self):
        self.choix = np.empty((1080, 3), dtype=np.int8)
        self.positions = np.empty(TAILLE_PAQUET, dtype=np.int8)

    def sets(self, table):
        nombre = repertorier_sets(table, TROISIEME, self.choix, self.positions)
        return {tuple(indices) for indices in self.choix[:nombre]}

    def test_detection(self):
        self.assertEqual(len(self.sets(np.arange(TAILLE_PAQUET))), 1080)
        self.assertEqual(self.sets(np.array([0, 1, 2])), {(0, 1, 2)})
        self.assertEqual(self.sets(np.array([0, 1, 3])), set())
        rng = np.random.default_rng(19)
        for _ in range(100):
            table = rng.choice(TAILLE_PAQUET, 12, replace=False)
            reference = {
                (i, j, k)
                for i, j, k in itertools.combinations(range(12), 3)
                if not np.any(CARTES[table[[i, j, k]]].sum(axis=0) % 3)
            }
            self.assertEqual(self.sets(table), reference)

    def test_tirage_sans_remise(self):
        paquet = np.arange(TAILLE_PAQUET)
        for _ in range(100):
            tirer_configuration(paquet)
            self.assertEqual(len(set(paquet[:12])), 12)
            np.testing.assert_array_equal(np.sort(paquet), np.arange(TAILLE_PAQUET))

    def test_fin_et_conservation(self):
        rng = np.random.default_rng(27)
        for _ in range(500):
            paquet = rng.permutation(TAILLE_PAQUET)
            retirees = jouer_partie(paquet, TROISIEME, self.choix, self.positions)
            restantes = paquet[retirees:]
            np.testing.assert_array_equal(np.sort(paquet), np.arange(TAILLE_PAQUET))
            self.assertEqual(retirees + len(restantes), 81)
            self.assertEqual(retirees % 3, 0)
            self.assertEqual(len(restantes) % 3, 0)
            self.assertNotEqual(len(restantes), 3)
            self.assertEqual(self.sets(restantes), set())
            np.testing.assert_array_equal(CARTES[restantes].sum(axis=0) % 3, np.zeros(4))
            for triplet in paquet[:retirees].reshape(-1, 3):
                np.testing.assert_array_equal(CARTES[triplet].sum(axis=0) % 3, np.zeros(4))

    def test_reproductibilite(self):
        for mode in (False, True):
            effectifs = simuler(100, 8, TROISIEME, mode)
            self.assertEqual(effectifs.sum(), 100)
            np.testing.assert_array_equal(effectifs, simuler(100, 8, TROISIEME, mode))


if __name__ == "__main__":
    unittest.main()
