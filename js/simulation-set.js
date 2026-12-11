"use strict";

const entier = new Intl.NumberFormat("fr-CA");
const decimal = new Intl.NumberFormat("fr-CA", { minimumFractionDigits: 4, maximumFractionDigits: 4 });
const pourcentage = new Intl.NumberFormat("fr-CA", { style: "percent", maximumFractionDigits: 2 });
const esperanceTheorique = (12 * 11 * 10 / 6) / 79;

async function charger(chemin) {
  const reponse = await fetch(chemin);
  if (!reponse.ok) throw new Error(chemin + " (" + reponse.status + ")");
  return reponse;
}

async function lireDistribution(chemin) {
  const reponse = await charger(chemin);
  const lignes = (await reponse.text()).trim().split(/\r?\n/).slice(1);
  return lignes.map(ligne => ligne.split(",").map(Number));
}

async function afficherTableauFinal(tableau) {
  const corps = tableau.tBodies[0];
  const format = new Intl.NumberFormat("fr-CA", { style: "percent", maximumFractionDigits: 4 });
  try {
    const valeurs = await lireDistribution(tableau.dataset.csv);
    const total = valeurs.reduce((somme, [, effectif]) => somme + effectif, 0);
    const lignes = document.createDocumentFragment();
    for (const [cartes, effectif, probabilite] of [...valeurs, ["Total", total, 1]]) {
      const ligne = document.createElement("tr");
      const libelle = document.createElement("th");
      libelle.scope = "row";
      libelle.textContent = cartes;
      ligne.append(libelle);
      ligne.insertCell().textContent = entier.format(effectif);
      ligne.insertCell().textContent = format.format(probabilite);
      lignes.append(ligne);
    }
    corps.replaceChildren(lignes);
  } catch (erreur) {
    corps.rows[0].cells[0].textContent = "Impossible de charger les résultats.";
    console.error(erreur);
  }
}
async function afficherDistribution(element) {
  try {
    const valeurs = await lireDistribution(element.dataset.csv);
    const categories = valeurs.map(([valeur]) => valeur);
    await Plotly.newPlot(element, [{
      type: "bar",
      x: categories,
      y: valeurs.map(([, , proba]) => proba),
      customdata: valeurs.map(([, effectif]) => entier.format(effectif)),
      marker: { color: "#2d6383" },
      hovertemplate: "%{x} · %{y:.2%}<br>Effectif : %{customdata}<extra></extra>"
    }], {
      autosize: false,
      width: 940,
      height: 405,
      separators: ",\u202f",
      font: { family: "Source Sans Pro, sans-serif", size: 23, color: "#172936" },
      margin: { l: 111, r: 26, b: 82, t: 20 },
      xaxis: { title: { text: element.dataset.axe }, tickmode: "array", tickvals: categories, fixedrange: true },
      yaxis: { title: { text: "Probabilité" }, tickformat: ".0%", rangemode: "tozero", fixedrange: true },
      bargap: 0.24
    }, { displayModeBar: false, displaylogo: false });
  } catch (erreur) {
    element.textContent = "Impossible de charger la distribution. Pour consulter la présentation en local, utilisez un serveur HTTP.";
    console.error(erreur);
  }
}

async function afficherStatistiques() {
  try {
    const reponse = await charger("data/statistiques.json");
    const statistiques = await reponse.json();
    const valeurs = {
      essais: entier.format(statistiques.configuration_initiale.essais),
      parties: entier.format(statistiques.fin_de_partie.essais),
      graine: entier.format(statistiques.graine),
      theorie: decimal.format(statistiques.configuration_initiale.esperance_theorique),
      moyenne: decimal.format(statistiques.configuration_initiale.esperance_simulee),
      zero: pourcentage.format(statistiques.configuration_initiale.probabilite_zero)
    };
    for (const element of document.querySelectorAll("[data-stat-set]")) {
      element.textContent = valeurs[element.dataset.statSet];
    }
  } catch (erreur) {
    for (const element of document.querySelectorAll("[data-stat-set]")) {
      element.textContent = "indisponible";
    }
    console.error(erreur);
  }
}

function construireTable() {
  const table = new Uint8Array(81 * 81);
  for (let a = 0; a < 81; a++) {
    for (let b = 0; b < 81; b++) {
      let c = 0;
      for (let poids = 1; poids < 81; poids *= 3) {
        const x = Math.floor(a / poids) % 3;
        const y = Math.floor(b / poids) % 3;
        c += ((6 - x - y) % 3) * poids;
      }
      table[81 * a + b] = c;
    }
  }
  return table;
}

function configurerSimulateur(racine) {
  const troisieme = construireTable();
  const paquet = Uint8Array.from({ length: 81 }, (_, carte) => carte);
  const positions = new Int8Array(81);
  const effectifs = new Uint32Array(23);
  const boutons = [...racine.querySelectorAll("[data-essais]")];
  const graphique = racine.querySelector("svg");
  let essais = 0;
  let total = 0;
  let animation = 0;

  function tirerEtCompter() {
    positions.fill(-1);
    for (let i = 0; i < 12; i++) {
      const j = i + Math.floor(Math.random() * (81 - i));
      const carte = paquet[j];
      paquet[j] = paquet[i];
      paquet[i] = carte;
      positions[carte] = i;
    }

    let nombre = 0;
    for (let i = 0; i < 12; i++) {
      for (let j = i + 1; j < 12; j++) {
        if (positions[troisieme[81 * paquet[i] + paquet[j]]] > j) nombre++;
      }
    }
    return nombre;
  }

  function tracer() {
    const maximumObserve = effectifs.findLastIndex(effectif => effectif > 0);
    const classes = Math.max(8, maximumObserve + 1);
    const maximumProba = essais ? Math.max(...effectifs) / essais : 0;
    const plafond = Math.max(0.1, Math.ceil(maximumProba * 10) / 10);
    const pas = 810 / classes;
    const positionX = indice => 75 + (indice + 0.5) * pas;
    const morceaux = [
      '<title>Distribution simulée du nombre de SET par configuration</title>',
      '<path d="M75 15 V215 H885" fill="none" stroke="#475569"/>'
    ];

    for (let i = 0; i <= 4; i++) {
      const y = 215 - i * 50;
      morceaux.push('<path d="M75 ' + y + ' H885" stroke="#cbd5e1"/>');
      morceaux.push('<text x="66" y="' + (y + 5) + '" text-anchor="end">' +
        pourcentage.format(plafond * i / 4) + '</text>');
    }

    for (let i = 0; i < classes; i++) {
      const proba = essais ? effectifs[i] / essais : 0;
      const hauteur = 200 * proba / plafond;
      morceaux.push('<rect x="' + (positionX(i) - pas * 0.34) + '" y="' + (215 - hauteur) +
        '" width="' + (pas * 0.68) + '" height="' + hauteur + '" fill="#2d6383"><title>' +
        i + ' SET : ' + entier.format(effectifs[i]) + ' essais (' + pourcentage.format(proba) + ')</title></rect>');
      morceaux.push('<text x="' + positionX(i) + '" y="238" text-anchor="middle">' + i + '</text>');
    }

    const reference = positionX(esperanceTheorique);
    morceaux.push('<path d="M' + reference + ' 15 V215" stroke="#a15220" stroke-width="2" stroke-dasharray="6 4"/>');
    morceaux.push('<text x="480" y="267" text-anchor="middle">Nombre de SET</text>');
    graphique.innerHTML = morceaux.join("");
  }

  function actualiser() {
    const valeurs = {
      essais: entier.format(essais),
      moyenne: essais ? decimal.format(total / essais) : "—",
      zero: essais ? pourcentage.format(effectifs[0] / essais) : "—",
      theorie: decimal.format(esperanceTheorique)
    };
    for (const element of racine.querySelectorAll("[data-simulation]")) {
      element.textContent = valeurs[element.dataset.simulation];
    }
    tracer();
  }

  function simuler(nombre) {
    boutons.forEach(bouton => { bouton.disabled = true; });
    let restants = nombre;
    function avancer() {
      const tranche = Math.min(restants, 500);
      for (let i = 0; i < tranche; i++) {
        const sets = tirerEtCompter();
        effectifs[sets]++;
        total += sets;
      }
      essais += tranche;
      restants -= tranche;
      actualiser();
      if (restants) {
        animation = requestAnimationFrame(avancer);
      } else {
        animation = 0;
        boutons.forEach(bouton => { bouton.disabled = false; });
      }
    }
    animation = requestAnimationFrame(avancer);
  }

  for (const bouton of boutons) {
    bouton.addEventListener("click", () => simuler(Number(bouton.dataset.essais)));
  }
  racine.querySelector("[data-reinitialiser]").addEventListener("click", () => {
    cancelAnimationFrame(animation);
    animation = 0;
    essais = total = 0;
    effectifs.fill(0);
    boutons.forEach(bouton => { bouton.disabled = false; });
    actualiser();
  });
  // Les raccourcis Reveal restent actifs ailleurs sur la diapositive.
  racine.addEventListener("keydown", evenement => {
    if (evenement.target instanceof HTMLButtonElement && [" ", "Enter"].includes(evenement.key)) {
      evenement.stopPropagation();
    }
  });
  actualiser();
}

for (const graphique of document.querySelectorAll(".distribution-set")) {
  afficherDistribution(graphique);
}
for (const tableau of document.querySelectorAll(".tableau-fin-set")) {
  afficherTableauFinal(tableau);
}
afficherStatistiques();
for (const simulateur of document.querySelectorAll(".simulation-set")) {
  configurerSimulateur(simulateur);
}