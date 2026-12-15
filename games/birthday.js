/* ════════════════════════════════════════
   GAME 4 — DAS GEBURTSTAGSPROBLEM
   ════════════════════════════════════════ */
GameModules.birthday = (() => {
  let people = 23;

  function probability(n) {
    if (n <= 1) return 0;
    let p = 1;
    for (let i = 0; i < n; i++) p *= (365 - i) / 365;
    return (1 - p) * 100;
  }

  function render(container) {
    const initPct = Math.round(probability(23));
    container.innerHTML =
      '<div class="game-header">' +
        '<div class="phase-label">Das Geburtstagsproblem</div>' +
        '<div class="instruction">Wieviele Personen braucht es für einen gemeinsamen Geburtstag?</div>' +
      '</div>' +
      '<div class="people-counter" id="bdNum">23</div>' +
      '<div class="people-label">Personen im Raum</div>' +
      '<input type="range" class="people-slider" id="bdSlider" min="2" max="70" value="23" oninput="GameModules.birthday.update()">' +
      '<div class="prob-section" style="max-width:500px">' +
        '<div class="prob-title">Wahrscheinlichkeit für einen geteilten Geburtstag</div>' +
        UI.probRow('Mindestens ein Paar', 'fill-mint', 'bdProb', initPct) +
        UI.probRow('Kein gemeinsamer',    'fill-gold', 'bdNone', 100 - initPct) +
      '</div>' +
      '<div class="birthday-canvas-wrap">' +
        '<canvas id="birthdayChart"></canvas>' +
      '</div>' +
      '<div class="birthday-sim-grid" id="bdDots"></div>' +
      '<div class="theory-box">' +
        '<h3>Schon ab 23 Personen: über 50%</h3>' +
        '<p>Intuitiv denken wir: 365 Tage, 23 Personen — sehr unwahrscheinlich. Aber wir vergleichen <em>jede Person mit jeder</em>: 23 Personen ergeben 253 Paare. Jedes Paar hat 1/365 Chance auf denselben Geburtstag — zusammen addiert sich das enorm schnell auf.</p>' +
      '</div>';

    drawChart();
    update();
  }

  function drawChart() {
    const canvas = document.getElementById('birthdayChart');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    canvas.width  = (canvas.offsetWidth || 500) * (window.devicePixelRatio || 1);
    canvas.height = 220 * (window.devicePixelRatio || 1);
    ctx.scale(window.devicePixelRatio || 1, window.devicePixelRatio || 1);
    const W = canvas.offsetWidth || 500, H = 220;

    ctx.clearRect(0, 0, W, H);

    // Grid lines
    ctx.strokeStyle = 'rgba(255,255,255,0.05)';
    ctx.lineWidth   = 1;
    for (let y = 0; y <= 4; y++) {
      const yp = H - 30 - (H - 50) * y / 4;
      ctx.beginPath(); ctx.moveTo(40, yp); ctx.lineTo(W - 10, yp); ctx.stroke();
      ctx.fillStyle    = 'rgba(107,110,138,0.8)';
      ctx.font         = '10px Bahnschrift,system-ui,sans-serif';
      ctx.textAlign    = 'right';
      ctx.fillText(y * 25 + '%', 36, yp + 4);
    }

    // 50% threshold
    const y50 = H - 30 - (H - 50) * 0.5;
    ctx.strokeStyle = 'rgba(79,184,184,0.3)'; ctx.setLineDash([4, 4]);
    ctx.beginPath(); ctx.moveTo(40, y50); ctx.lineTo(W - 10, y50); ctx.stroke();
    ctx.setLineDash([]);

    // Probability curve
    ctx.beginPath();
    ctx.strokeStyle = '#00FFB3'; ctx.lineWidth = 2.5;
    for (let n = 2; n <= 70; n++) {
      const x = 40 + (W - 50) * (n - 2) / 68;
      const y = H - 30 - (H - 50) * probability(n) / 100;
      n === 2 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
    }
    ctx.stroke();

    // Fill under curve
    ctx.lineTo(W - 10, H - 30); ctx.lineTo(40, H - 30); ctx.closePath();
    ctx.fillStyle = 'rgba(95,180,135,0.05)'; ctx.fill();

    // Current people marker dot
    const cx = 40 + (W - 50) * (people - 2) / 68;
    const cy = H - 30 - (H - 50) * probability(people) / 100;
    ctx.beginPath(); ctx.arc(cx, cy, 6, 0, Math.PI * 2);
    ctx.fillStyle = '#4fb8b8'; ctx.fill();

    // X axis labels
    ctx.fillStyle = 'rgba(107,110,138,0.8)';
    ctx.font      = '10px Bahnschrift,system-ui,sans-serif';
    ctx.textAlign = 'center';
    [10, 20, 30, 40, 50, 60, 70].forEach(n => {
      ctx.fillText(n, 40 + (W - 50) * (n - 2) / 68, H - 8);
    });
  }

  function update() {
    people = parseInt(document.getElementById('bdSlider')?.value ?? 23);
    UI.setText('bdNum', people);
    const pct  = Math.round(probability(people));
    UI.setBar('bdProb', pct);
    UI.setBar('bdNone', 100 - pct);
    drawChart();

    // Dot grid simulation
    const dotsEl = document.getElementById('bdDots');
    if (!dotsEl) return;
    dotsEl.innerHTML = '';
    const birthdays = [];
    const matches   = new Set();
    for (let i = 0; i < people; i++) {
      const b = Math.floor(Math.random() * 365);
      if (birthdays.includes(b)) { matches.add(i); matches.add(birthdays.indexOf(b)); }
      birthdays.push(b);
    }
    for (let i = 0; i < people; i++) {
      const d = document.createElement('div');
      d.className = 'person-dot ' + (matches.has(i) ? 'match' : 'unique');
      dotsEl.appendChild(d);
    }
  }

  return {
    init(container) { people = 23; render(container); },
    update,
    destroy() {}
  };
})();
