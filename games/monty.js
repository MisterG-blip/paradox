/* ════════════════════════════════════════
   GAME 1 — MONTY HALL
   ════════════════════════════════════════ */
GameModules.monty = (() => {
  let winDoor, firstChoice, eliminatedDoor, phase = 0;
  let stats = { total: 0, wins: 0, swTotal: 0, swWins: 0, stTotal: 0, stWins: 0 };
  const GOAT = '🐐', CAR = '🚗';

  function render(container) {
    container.innerHTML =
      '<div class="game-header">' +
        '<div class="phase-label" id="mPhase">Phase 1 — Erste Wahl</div>' +
        '<div class="instruction" id="mInstruct">Wähle eine der drei Türen. Hinter einer wartet ein Auto.</div>' +
      '</div>' +
      '<div class="stats-bar">' +
        '<div class="stat-pill"><span class="lbl">Spiele</span><span class="val" id="mTotal">0</span></div>' +
        '<div class="stat-pill"><span class="lbl">Gewonnen</span><span class="val green" id="mWins">0</span></div>' +
        '<div class="stat-pill"><span class="lbl">Gewechselt ✓</span><span class="val gold" id="mSw">0/0</span></div>' +
        '<div class="stat-pill"><span class="lbl">Geblieben ✓</span><span class="val" id="mSt">0/0</span></div>' +
      '</div>' +
      '<div class="doors-stage">' +
        [0, 1, 2].map(i =>
          '<div class="door-wrap">' +
            '<div class="door-num">Tür ' + (i + 1) + '</div>' +
            '<div class="door" id="mDoor' + i + '" onclick="GameModules.monty.choose(' + i + ')">' +
              '<div class="door-front" id="mFront' + i + '">' +
                '<div class="door-number-big">' + (i + 1) + '</div>' +
                '<div class="door-handle"></div>' +
              '</div>' +
              '<div class="door-back" id="mBack' + i + '">' +
                '<div class="reveal-emoji" id="mEmoji' + i + '"></div>' +
                '<div class="reveal-label" id="mLabel' + i + '"></div>' +
              '</div>' +
            '</div>' +
          '</div>'
        ).join('') +
      '</div>' +
      '<div class="action-area" id="mAction"></div>' +
      '<div class="prob-section">' +
        '<div class="prob-title">Statistik — deine bisherigen Spiele</div>' +
        UI.probRow('Bleiben gewinnt',   'fill-gold', 'mStay',   33) +
        UI.probRow('Wechseln gewinnt',  'fill-mint', 'mSwitch', 67) +
      '</div>' +
      '<div class="theory-box">' +
        '<h3>Warum ist Wechseln besser?</h3>' +
        '<p>Bei deiner ersten Wahl hast du 1/3 Chance. Der Moderator öffnet immer eine Ziegen-Tür — kein Zufall. Dadurch kondensiert sich die 2/3-Wahrscheinlichkeit auf die verbleibende Tür. Wechseln gewinnt in 2 von 3 Fällen.</p>' +
      '</div>';
  }

  function reset() {
    winDoor = Math.floor(Math.random() * 3);
    firstChoice = eliminatedDoor = null;
    phase = 0;
    for (let i = 0; i < 3; i++) {
      document.getElementById('mDoor' + i)?.classList.remove('open', 'disabled', 'chosen-glow', 'door-eliminated');
      const f = document.getElementById('mFront' + i);
      if (f) { f.classList.remove('winner-hint'); if (i === winDoor) f.classList.add('winner-hint'); }
      const b = document.getElementById('mBack' + i);
      if (b) b.classList.remove('is-car', 'is-goat');
      UI.setText('mEmoji' + i, '');
      UI.setText('mLabel' + i, '');
    }
    UI.setText('mPhase',    'Phase 1 — Erste Wahl');
    UI.setText('mInstruct', 'Wähle eine der drei Türen. Hinter einer wartet ein Auto.');
    UI.setHTML('mAction',   '');
    updateStats();
  }

  function choose(i) {
    if (phase !== 0) return;
    firstChoice = i;
    phase = 1;
    document.getElementById('mDoor' + i).classList.add('chosen-glow');
    [0, 1, 2].forEach(j => document.getElementById('mDoor' + j).classList.add('disabled'));

    const cands = [0, 1, 2].filter(d => d !== firstChoice && d !== winDoor);
    eliminatedDoor = cands[Math.floor(Math.random() * cands.length)];

    setTimeout(() => {
      document.getElementById('mEmoji' + eliminatedDoor).textContent = GOAT;
      document.getElementById('mLabel' + eliminatedDoor).textContent = 'Ziege';
      document.getElementById('mBack'  + eliminatedDoor).classList.add('is-goat');
      document.getElementById('mDoor'  + eliminatedDoor).classList.add('open', 'door-eliminated');

      setTimeout(() => {
        UI.setText('mPhase',    'Phase 2 — Bleiben oder Wechseln?');
        UI.setText('mInstruct', 'Der Moderator öffnet eine Ziegen-Tür. Ändere jetzt deine Wahl?');
        const other = [0, 1, 2].find(d => d !== firstChoice && d !== eliminatedDoor);
        UI.setHTML('mAction',
          '<div class="choice-btns">' +
            '<button class="btn btn-secondary" onclick="GameModules.monty.resolve(false)">🔒 Bleiben — Tür ' + (firstChoice + 1) + '</button>' +
            '<button class="btn btn-primary"   onclick="GameModules.monty.resolve(true)">🔄 Wechseln — Tür ' + (other + 1) + '</button>' +
          '</div>' +
          '<div style="font-size:.75rem;color:var(--muted);text-align:center">Wechseln gewinnt statistisch 2× öfter.</div>'
        );
      }, 500);
    }, 800);
  }

  function resolve(switched) {
    const finalChoice = switched
      ? [0, 1, 2].find(d => d !== firstChoice && d !== eliminatedDoor)
      : firstChoice;
    const won = finalChoice === winDoor;

    stats.total++;
    if (won) stats.wins++;
    if (switched) { stats.swTotal++; if (won) stats.swWins++; }
    else          { stats.stTotal++; if (won) stats.stWins++; }

    [0, 1, 2].forEach(i => {
      if (i === eliminatedDoor) return;
      document.getElementById('mEmoji' + i).textContent = i === winDoor ? CAR  : GOAT;
      document.getElementById('mLabel' + i).textContent = i === winDoor ? 'Auto!' : 'Ziege';
      document.getElementById('mBack'  + i).classList.add(i === winDoor ? 'is-car' : 'is-goat');
      setTimeout(() => document.getElementById('mDoor' + i)?.classList.add('open'), i * 120);
    });

    document.getElementById('mDoor' + firstChoice)?.classList.remove('chosen-glow');

    setTimeout(() => {
      UI.setText('mPhase', 'Ergebnis');
      UI.setText('mInstruct', won
        ? (switched ? 'Gewechselt — und gewonnen! Die Statistik bestätigt sich.' : 'Geblieben — und Glück gehabt! (1/3 Chance)')
        : (switched ? 'Gewechselt — diesmal Pech. Statistisch richtig entschieden.'  : 'Geblieben — verloren. Wechseln hätte 2/3-Chance gebracht.')
      );
      UI.setHTML('mAction', UI.resultPanel(
        won,
        won ? '🏆' : '🐐',
        won ? 'Gewonnen!' : 'Verloren.',
        (switched ? 'Gewechselt zu Tür ' + (finalChoice + 1) + '.' : 'Bei Tür ' + (firstChoice + 1) + ' geblieben.') +
          ' Das Auto war hinter Tür ' + (winDoor + 1) + '.',
        () => GameModules.monty.reset()
      ));
      updateStats();
    }, 600);
  }

  function updateStats() {
    UI.setText('mTotal', stats.total);
    UI.setText('mWins',  stats.wins);
    UI.setText('mSw', stats.swWins + '/' + stats.swTotal);
    UI.setText('mSt', stats.stWins + '/' + stats.stTotal);
    UI.setBar('mStay',   stats.stTotal > 0 ? Math.round(stats.stWins / stats.stTotal * 100) : 33);
    UI.setBar('mSwitch', stats.swTotal > 0 ? Math.round(stats.swWins / stats.swTotal * 100) : 67);
  }

  return {
    init(container) { render(container); reset(); },
    reset,
    choose,
    resolve,
    destroy() {}
  };
})();
