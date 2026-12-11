(() => {
    "use strict";

    const cx = 170;
    const cy = 146;
    const radius = 105;
    const needleLength = 76;
    const positionRadius = 25;
    const duration = 600;
    const pause = 250;
    const values = [0, 1, 2];

    function mod3(n) {
        return ((n % 3) + 3) % 3;
    }

    function direction(operation) {
        return operation === "+" ? 1 : -1;
    }

    function getCurrentPosition(a, operation, step) {
        return mod3(a + direction(operation) * step);
    }

    function getResult(a, operation, b) {
        return getCurrentPosition(a, operation, b);
    }

    function getPosition(k, r = radius) {
        const angle = k * 2 * Math.PI / 3;
        return { x: cx + r * Math.sin(angle), y: cy - r * Math.cos(angle) };
    }

    function getArc(a, operation, step) {
        // Les extrémités arrondies restent à distance des pastilles.
        const sign = direction(operation);
        const start = getPosition(a + sign * (step + 18 / 120));
        const end = getPosition(a + sign * (step + 102 / 120));
        const sweep = operation === "+" ? 1 : 0;
        return `M ${start.x} ${start.y} A ${radius} ${radius} 0 0 ${sweep} ${end.x} ${end.y}`;
    }

    function svgElement(name, attributes) {
        const element = document.createElementNS("http://www.w3.org/2000/svg", name);
        for (const [key, value] of Object.entries(attributes)) {
            element.setAttribute(key, value);
        }
        return element;
    }

    function initialize(clock) {
        if (clock.hasAttribute("data-f3-initialized")) return;
        clock.setAttribute("data-f3-initialized", "");

        const options = values.map((n) => `<option value="${n}">${n}</option>`).join("");
        clock.setAttribute("lang", "fr");
        clock.setAttribute("role", "group");
        clock.setAttribute("aria-label", "Horloge arithmétique modulo 3");
        clock.tabIndex = -1;
        clock.innerHTML = `
            <div class="f3-expression">
                <select aria-label="Premier opérande">${options}</select>
                <div class="f3-operators" role="group" aria-label="Opération">
                    <button type="button" aria-label="Addition" data-operation="+">+</button>
                    <button type="button" aria-label="Soustraction" data-operation="-">−</button>
                </div>
                <select aria-label="Deuxième opérande">${options}</select>
                <span>=</span><span class="f3-answer">?</span>
            </div>
            <svg viewBox="0 0 340 300" role="img"
                 aria-label="Cadran. 0 à 12 heures, 1 à 4 heures, 2 à 8 heures."></svg>
            <div class="f3-direction"></div>
            <div class="f3-progress" role="status" aria-atomic="true">
                <span class="f3-count"></span>
                <span class="f3-position"></span>
            </div>
            <div class="f3-route"></div>
            <div class="f3-actions">
                <button type="button">Réinitialiser</button>
                <button type="button">Étape suivante</button>
                <button type="button">Animer</button>
            </div>
            <div class="f3-result" role="status" aria-atomic="true" hidden>
                <div>
                    <math><mn>0</mn><mo>+</mo><mn>0</mn><mo>=</mo><mn>0</mn></math>
                    dans <math><msub><mi>&#x1D53D;</mi><mn>3</mn></msub></math>
                </div>
                <div>
                    <math><mn>0</mn><mo>+</mo><mn>0</mn><mo>≡</mo><mn>0</mn>
                    <mspace width="0.6em"></mspace><mo>(</mo><mtext>mod</mtext><mspace width="0.25em"></mspace><mn>3</mn><mo>)</mo></math>
                </div>
            </div>`;

        const [first, second] = clock.querySelectorAll("select");
        const [plus, minus, resetButton, next, play] = clock.querySelectorAll("button");
        const answer = clock.querySelector(".f3-answer");
        const directionLabel = clock.querySelector(".f3-direction");
        const count = clock.querySelector(".f3-count");
        const currentPosition = clock.querySelector(".f3-position");
        const route = clock.querySelector(".f3-route");
        const result = clock.querySelector(".f3-result");
        const resultExpressions = result.querySelectorAll("math:first-child");
        const svg = clock.querySelector("svg");

        const arcs = svgElement("g", { class: "f3-arcs" });
        const handTip = getPosition(0, needleLength);
        const hand = svgElement("line", {
            class: "f3-hand", x1: cx, y1: cy, x2: handTip.x, y2: handTip.y
        });
        svg.append(
            svgElement("circle", { class: "f3-ring", cx, cy, r: radius }),
            arcs,
            hand,
            svgElement("circle", { class: "f3-hub", cx, cy, r: 9 })
        );
        const positions = values.map((value) => {
            const { x, y } = getPosition(value);
            const marker = svgElement("g", { class: "f3-marker" });
            const label = svgElement("text", { x, y });
            label.textContent = value;
            marker.append(svgElement("circle", { cx: x, cy: y, r: positionRadius }), label);
            svg.append(marker);
            return marker;
        });

        first.value = /^[012]$/.test(clock.dataset.a) ? clock.dataset.a : "2";
        second.value = /^[012]$/.test(clock.dataset.b) ? clock.dataset.b : "2";
        let operation = clock.dataset.operation === "-" ? "-" : "+";
        let a;
        let b;
        let steps;
        let busy;
        let finished;
        let frameId;
        let timerId;

        function rotate(angle) {
            hand.setAttribute("transform", `rotate(${angle} ${cx} ${cy})`);
        }

        function updateProgress() {
            const position = getCurrentPosition(a, operation, steps);
            positions.forEach((marker, value) => marker.classList.toggle("f3-current", value === position));
            count.textContent = `Déplacements effectués : ${steps} sur ${b}`;
            currentPosition.textContent = `Position actuelle : ${position}`;
            const visited = Array.from({ length: steps + 1 }, (_, step) => getCurrentPosition(a, operation, step));
            route.textContent = `Trajet : ${visited.join(" → ")}`;
        }

        function updateControls() {
            for (const control of [first, second, plus, minus]) control.disabled = busy;
            next.disabled = play.disabled = busy || finished;
        }

        function reset() {
            cancelAnimationFrame(frameId);
            clearTimeout(timerId);
            a = Number(first.value);
            b = Number(second.value);
            steps = 0;
            busy = finished = false;
            rotate(a * 120);
            arcs.replaceChildren();
            answer.textContent = "?";
            result.hidden = true;
            plus.setAttribute("aria-pressed", operation === "+");
            minus.setAttribute("aria-pressed", operation === "-");
            directionLabel.textContent = operation === "+" ? "↻ Sens horaire" : "↺ Sens antihoraire";
            updateProgress();
            updateControls();
        }

        function showResult() {
            const value = getResult(a, operation, b);
            const sign = operation === "+" ? "+" : "−";
            for (const expression of resultExpressions) {
                const terms = expression.children;
                terms[0].textContent = a;
                terms[1].textContent = sign;
                terms[2].textContent = b;
                terms[4].textContent = value;
            }
            answer.textContent = value;
            result.hidden = false;
        }

        function run(automatic, trigger) {
            if (busy || finished) return;

            busy = true;
            if (document.activeElement === trigger) clock.focus({ preventScroll: true });
            updateControls();

            function stop() {
                finished = steps === b;
                if (finished) showResult();
                busy = false;
                updateControls();
                if (document.activeElement === clock) {
                    (finished ? resetButton : trigger).focus({ preventScroll: true });
                }
            }

            function move() {
                const startAngle = 120 * (a + direction(operation) * steps);
                const delta = 120 * direction(operation);
                const path = svgElement("path", {
                    d: getArc(a, operation, steps),
                    pathLength: 1,
                    "stroke-dasharray": 1,
                    "stroke-dashoffset": 1
                });
                arcs.append(path);
                const started = performance.now();

                function frame(now) {
                    const progress = Math.min(1, (now - started) / duration);
                    const eased = progress * progress * (3 - 2 * progress);
                    rotate(startAngle + delta * eased);
                    path.setAttribute("stroke-dashoffset", 1 - eased);
                    if (progress < 1) {
                        frameId = requestAnimationFrame(frame);
                        return;
                    }

                    steps += 1;
                    updateProgress();
                    if (automatic && steps < b) {
                        timerId = setTimeout(move, pause);
                    } else {
                        stop();
                    }
                }

                frameId = requestAnimationFrame(frame);
            }

            if (steps === b) stop();
            else move();
        }

        for (const select of [first, second]) select.addEventListener("change", reset);
        for (const button of [plus, minus]) {
            button.addEventListener("click", () => {
                operation = button.dataset.operation;
                reset();
            });
        }
        resetButton.addEventListener("click", reset);
        next.addEventListener("click", () => run(false, next));
        play.addEventListener("click", () => run(true, play));
        for (const eventName of ["keydown", "keypress", "keyup"]) {
            clock.addEventListener(eventName, (event) => {
                if (event.target.matches("button, select") && event.key !== "Tab" && event.key !== "Escape") {
                    event.stopPropagation();
                }
            });
        }
        reset();
    }

    function initializeAll() {
        document.querySelectorAll(".f3-clock").forEach(initialize);
    }

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", initializeAll, { once: true });
    } else {
        initializeAll();
    }
})();
