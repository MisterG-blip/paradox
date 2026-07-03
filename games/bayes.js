/* ════════════════════════════════════════
   GAME 3 — BAYES'SCHES URTEIL
   ════════════════════════════════════════ */
GameModules.bayes = (() => {

  const SCENARIOS = [
    {
      title:        'Krankheitstest',
      desc:         'Ein Test erkennt eine seltene Krankheit mit hoher Genauigkeit. Du testest positiv. Wie wahrscheinlich bist du wirklich krank?',
      priorLabel:   'Prävalenz (wie viele Menschen sind krank)',
      priorDefault: 1,
      sensLabel:    'Sensitivität (Test erkennt Kranke)',
      sensDefault:  99,
      specLabel:    'Spezifität (Test erkennt Gesunde)',
      specDefault:  95,
    },
    {
      title:        'E-Mail Spamfilter',
      desc:         'Ein Spamfilter markiert eine E-Mail als Spam. Wie wahrscheinlich ist sie wirklich Spam?',
      priorLabel:   'Anteil Spam in deinem Postfach',
      priorDefault: 30,
      sensLabel:    'Filter erkennt Spam',
      sensDefault:  97,
      specLabel:    'Filter erkennt echte Mails',
      specDefault:  99,
    },
  ];

  let scenarioIdx = 0;
  let prior, sens, spec;

  function computePostBayes(p, se, sp) {
    const pSick = p / 100;
    const pPos  = (se / 100) * pSick + (1 - sp / 100) * (1 - pSick);
    return pPos > 0 ? (se / 100) * pSick / pPos * 100 : 0;
  }

  function render(container) {
    const sc = SCENARIOS[scenarioIdx];
    prior = sc.priorDefault;
    sens  = sc.sensDefault;
    spec  = sc.specDefault;

    container.innerHTML =
      '<div class="game-header">' +
        '<div class="phase-label">Bayes\'sches Urteil</div>' +
        '<div class="instruction">Verstehe, warum Testergebnisse täuschen.</div>' +
      '</div>' +
      '<div class="bayes-scenario">' +
        '<div class="scenario-title">' + sc.title + '</div>' +
        '<div class="scenario-desc">'  + sc.desc  + '</div>' +
      '</div>' +
      '<div class="slider-group">' +
        '<div class="slider-row">' +
          '<label>' + sc.priorLabel + '<span id="bPriorVal">' + prior + '%</span></label>' +
          '<input type="range" id="bPrior" min="0.1" max="50" step="0.1" value="' + prior + '" oninput="GameModules.bayes.update()">' +
        '</div>' +
        '<div class="slider-row">' +
          '<label>' + sc.sensLabel + '<span id="bSensVal">' + sens + '%</span></label>' +
          '<input type="range" id="bSens" min="50" max="100" step="1" value="' + sens + '" oninput="GameModules.bayes.update()">' +
        '</div>' +
        '<div class="slider-row">' +
          '<label>' + sc.specLabel + '<span id="bSpecVal">' + spec + '%</span></label>' +
          '<input type="range" id="bSpec" min="50" max="100" step="1" value="' + spec + '" oninput="GameModules.bayes.update()">' +
        '</div>' +
      '</div>' +
      '<div class="bayes-result-big" id="bResult">—</div>' +
      '<div class="bayes-result-label">Wahrscheinlichkeit, dass du wirklich positiv bist</div>' +
      '<div class="prob-section">' +
        '<div class="prob-title">Wahrscheinlichkeiten</div>' +
        UI.probRow('Tatsächlich krank', 'fill-danger', 'bPost',     0) +
        UI.probRow('Falsch positiv',    'fill-gold',   'bFalsePos', 0) +
      '</div>' +
      '<div style="display:flex;gap:0.75rem;flex-wrap:wrap;justify-content:center">' +
        SCENARIOS.map((s, i) =>
          '<button class="btn ' + (i === scenarioIdx ? 'btn-primary' : 'btn-ghost') + '" onclick="GameModules.bayes.switchScenario(' + i + ')">' + s.title + '</button>'
        ).join('') +
      '</div>' +
      '<div class="theory-box">' +
        '<h3>Warum ist das Ergebnis so niedrig?</h3>' +
        '<p>Wenn eine Krankheit sehr selten ist (z. B. 1%), gibt es in einer Population viele Gesunde. Selbst ein guter Test erzeugt dann mehr Falsch-Positive als Richtig-Positive — weil es einfach so viele Gesunde gibt, auf die der Test zufällig anschlägt. Das ist Bayes\' Theorem in Aktion.</p>' +
      '</div>';

    update();
  }

  function update() {
    prior = parseFloat(document.getElementById('bPrior')?.value ?? prior);
    sens  = parseFloat(document.getElementById('bSens')?.value  ?? sens);
    spec  = parseFloat(document.getElementById('bSpec')?.value  ?? spec);
    UI.setText('bPriorVal', prior.toFixed(1) + '%');
    UI.setText('bSensVal',  sens + '%');
    UI.setText('bSpecVal',  spec + '%');
    const post     = computePostBayes(prior, sens, spec);
    const falsePos = 100 - post;
    UI.setText('bResult',   post.toFixed(1) + '%');
    UI.setBar('bPost',      Math.round(post));
    UI.setBar('bFalsePos',  Math.round(falsePos));
  }

  function switchScenario(i) {
    scenarioIdx = i;
    render(document.getElementById('shellBody'));
  }

  return {
    init(container) { scenarioIdx = 0; render(container); },
    update,
    switchScenario,
    destroy() {}
  };
})();
