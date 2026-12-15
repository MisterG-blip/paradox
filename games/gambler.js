/* ════════════════════════════════════════
   GAME 2 — GAMBLER'S FALLACY
   Deterministic physics roulette.

   Phases:
     'idle'        — waiting for bet
     'wheel-spin'  — wheel accelerates & cruises (no ball yet)
     'ball-roll'   — ball launched, physics runs freely
     'settled'     — ball at rest, result read from position
   ════════════════════════════════════════ */
GameModules.gambler = (() => {

  /* ── Pocket layout (authentic European sequence) ── */
  const POCKET_ORDER = [
    0,32,15,19,4,21,2,25,17,34,6,27,13,36,11,30,8,23,10,
    5,24,16,33,1,20,14,31,9,22,18,29,7,28,12,35,3,26
  ];
  const POCKET_COLOR = {
    0:'green',32:'red',15:'black',19:'red',4:'black',21:'red',2:'black',
    25:'red',17:'black',34:'red',6:'black',27:'red',13:'black',36:'red',
    11:'black',30:'red',8:'black',23:'red',10:'black',5:'red',24:'black',
    16:'red',33:'black',1:'red',20:'black',14:'red',31:'black',9:'red',
    22:'black',18:'red',29:'black',7:'red',28:'black',12:'red',35:'black',
    3:'red',26:'black'
  };
  const N      = POCKET_ORDER.length; // 37
  const TWO_PI = Math.PI * 2;

  /* ── Layout (fraction of canvas width) ── */
  const R_RIM    = 0.498;
  const R_TRACK  = 0.455;  // outer ball track
  const R_WHEEL  = 0.415;  // wheel outer edge
  const R_POCKET = 0.335;  // pocket resting radius
  const R_INNER  = 0.270;
  const R_HUB    = 0.095;

  /* ── Physics constants (calibrated via headless simulation) ── */
  const WHEEL_CRUISE   = 0.045;  // rad/frame cruise speed
  const ACCEL_FRAMES   = 30;     // wheel spin-up duration
  const CRUISE_FRAMES  = 50;     // cruise before ball launch
  const DECEL_FRAMES   = 160;    // wheel deceleration duration

  const BALL_V0         = 0.25;  // initial ball angular speed (counter-clockwise)
  const BALL_V0_RAND    = 0.06;  // randomness on top
  const BALL_FRIC       = 0.0042; // angular friction per frame
  const BALL_DROP_THRESH= 0.10;  // speed below which ball starts dropping
  const BALL_DROP_ACCEL = 0.0040; // radial inward acceleration

  /* ── State ── */
  let canvas, ctx, animId = null;
  let history = [], bet = null, spinning = false;
  let stats = { total: 0, correct: 0 };

  let wAngle = 0, wOmega = 0;            // wheel
  let bAngle = 0, bOmega = 0;            // ball angular
  let bRadius = 0, bRadV = 0;            // ball radial
  let phase = 'idle';
  let frameCount = 0;

  function colorOf(n) { return POCKET_COLOR[n] || 'green'; }

  /* Which pocket is the ball sitting in (relative to wheel) */
  function ballPocketIndex() {
    const slice = TWO_PI / N;
    const rel   = ((bAngle - wAngle) % TWO_PI + TWO_PI) % TWO_PI;
    return Math.round(rel / slice) % N;
  }

  /* ════════════════════════════════════════
     RENDER HTML
     ════════════════════════════════════════ */
  function render(container) {
    container.innerHTML =
      '<div class="game-header">' +
        '<div class="phase-label" id="gPhaseLabel">Gambler\'s Fallacy</div>' +
        '<div class="instruction" id="gInstruct">Setze auf eine Farbe — dann dreht sich das Rad.</div>' +
      '</div>' +
      '<div class="stats-bar">' +
        '<div class="stat-pill"><span class="lbl">Runden</span><span class="val" id="gTotal">0</span></div>' +
        '<div class="stat-pill"><span class="lbl">Richtig</span><span class="val green" id="gCorrect">0</span></div>' +
        '<div class="stat-pill"><span class="lbl">Quote</span><span class="val gold" id="gRate">—</span></div>' +
      '</div>' +
      '<div style="display:flex;flex-direction:column;align-items:center;gap:.75rem;width:100%;max-width:420px">' +
        '<canvas id="rouletteCanvas" width="420" height="420" style="width:min(420px,90vw);height:min(420px,90vw);display:block"></canvas>' +
        '<div style="text-align:center">' +
          '<div class="streak-counter" id="gStreakNum" style="font-size:1.6rem">—</div>' +
          '<div class="streak-label" id="gStreakLabel">Noch keine Runden gespielt</div>' +
        '</div>' +
      '</div>' +
      '<div class="roulette-history" id="gHistory"></div>' +
      '<div class="bet-area">' +
        '<div style="font-size:.75rem;color:var(--muted);letter-spacing:.1em;text-transform:uppercase">Dein Tipp:</div>' +
        '<div class="bet-row">' +
          '<button class="bet-btn red-btn"   id="betRed"   onclick="GameModules.gambler.placeBet(\'red\')">🔴 Rot</button>' +
          '<button class="bet-btn black-btn" id="betBlack" onclick="GameModules.gambler.placeBet(\'black\')">⚫ Schwarz</button>' +
        '</div>' +
        '<button class="btn btn-primary" id="gSpinBtn" onclick="GameModules.gambler.doSpin()" disabled>🎡 Drehen</button>' +
      '</div>' +
      '<div class="action-area hidden" id="gResult"></div>' +
      '<div class="prob-section">' +
        '<div class="prob-title">Echte Wahrscheinlichkeiten — immer gleich</div>' +
        UI.probRow('Rot (18/37)',      'fill-danger', 'gRed',   49) +
        UI.probRow('Schwarz (18/37)', 'fill-mint',   'gBlack', 49) +
        UI.probRow('Grün — 0 (1/37)', 'fill-violet', 'gGreen',  3) +
      '</div>' +
      '<div class="theory-box">' +
        '<h3>Der Spielerfehlschluss</h3>' +
        '<p>Jede Runde ist unabhängig. Das Rad hat kein Gedächtnis. Zehn Mal Rot ändert die Chance für Schwarz nicht — sie bleibt bei 48,6%. Trotzdem schreit unser Gehirn "Ausgleich!". Das nennt man Gambler\'s Fallacy.</p>' +
      '</div>';

    canvas = document.getElementById('rouletteCanvas');
    ctx    = canvas.getContext('2d');
    resetPhysics();
    draw();
  }

  function resetPhysics() {
    if (animId) { cancelAnimationFrame(animId); animId = null; }
    wAngle = 0; wOmega = 0;
    bAngle = 0; bOmega = 0; bRadius = 0; bRadV = 0;
    phase  = 'idle';
    frameCount = 0;
  }

  function resetUI() {
    history = []; bet = null; spinning = false;
    UI.setText('gTotal', 0); UI.setText('gCorrect', 0); UI.setText('gRate', '—');
    UI.setText('gStreakNum', '—'); UI.setText('gStreakLabel', 'Noch keine Runden gespielt');
    UI.setHTML('gHistory', '');
    document.getElementById('betRed')?.classList.remove('selected');
    document.getElementById('betBlack')?.classList.remove('selected');
    document.getElementById('gSpinBtn').disabled = true;
    const res = document.getElementById('gResult');
    if (res) res.classList.add('hidden');
  }

  function placeBet(color) {
    if (spinning) return;
    bet = color;
    document.getElementById('betRed')?.classList.toggle('selected',   color === 'red');
    document.getElementById('betBlack')?.classList.toggle('selected', color === 'black');
    document.getElementById('gSpinBtn').disabled = false;
  }

  /* ════════════════════════════════════════
     SPIN — two-phase: wheel first, then ball
     ════════════════════════════════════════ */
  function doSpin() {
    if (!bet || spinning) return;
    spinning = true;
    document.getElementById('gSpinBtn').disabled = true;
    document.getElementById('betRed').disabled   = true;
    document.getElementById('betBlack').disabled = true;
    const res = document.getElementById('gResult');
    if (res) res.classList.add('hidden');

    resetPhysics();
    phase      = 'wheel-spin';
    frameCount = 0;

    // Randomise ball start so result is unpredictable
    const ballStartAngle = Math.random() * TWO_PI;
    const ballStartSpeed = BALL_V0 + (Math.random() - 0.5) * BALL_V0_RAND;

    UI.setText('gInstruct', '🎡 Rad dreht sich...');
    UI.setText('gPhaseLabel', 'Phase 1 — Rad');

    function loop() {
      frameCount++;

      /* ── PHASE 1: wheel-spin ──
         Wheel accelerates, cruises, then ball is launched. */
      if (phase === 'wheel-spin') {
        if (frameCount <= ACCEL_FRAMES) {
          // Ease-in acceleration
          const t = frameCount / ACCEL_FRAMES;
          wOmega = WHEEL_CRUISE * t * t;
        } else {
          wOmega = WHEEL_CRUISE;
        }
        wAngle = (wAngle + wOmega) % TWO_PI;

        // Launch ball after cruise
        if (frameCount === ACCEL_FRAMES + CRUISE_FRAMES) {
          phase  = 'ball-roll';
          bAngle = ballStartAngle;
          bOmega = -ballStartSpeed;   // counter-clockwise
          bRadius = canvas.width * R_TRACK;
          bRadV   = 0;
          UI.setText('gInstruct', '⚪ Kugel rollt...');
          UI.setText('gPhaseLabel', 'Phase 2 — Kugel');
        }
      }

      /* ── PHASE 2: ball-roll ──
         Wheel decelerates. Ball runs on its own physics. */
      else if (phase === 'ball-roll') {
        const ballFrame = frameCount - (ACCEL_FRAMES + CRUISE_FRAMES);

        // Wheel decelerates smoothly
        if (ballFrame <= DECEL_FRAMES) {
          const t = ballFrame / DECEL_FRAMES;
          // Ease-out deceleration
          wOmega = Math.max(0, WHEEL_CRUISE * (1 - t * t));
        } else {
          wOmega = 0;
        }
        wAngle = (wAngle + wOmega) % TWO_PI;

        // Ball angular friction
        if (Math.abs(bOmega) > 0.001) {
          bOmega += bOmega > 0 ? -BALL_FRIC : BALL_FRIC;
        } else {
          bOmega = 0;
        }
        bAngle = (bAngle + bOmega + TWO_PI) % TWO_PI;

        // Ball drops inward once it slows below threshold
        const spd = Math.abs(bOmega);
        if (spd < BALL_DROP_THRESH) {
          // Inward pull grows as ball slows (centrifugal force fades)
          const pull = BALL_DROP_ACCEL * (1 - spd / BALL_DROP_THRESH);
          bRadV  -= pull;

          // Small divider bumps: brief radial bounce on pocket edges
          const W       = canvas.width;
          const slice   = TWO_PI / N;
          const relAng  = ((bAngle - wAngle) % TWO_PI + TWO_PI) % TWO_PI;
          const inSlice = (relAng % slice) / slice; // 0=divider 0.5=centre
          if (inSlice < 0.05 && bRadius < W * R_TRACK * 0.97 && bRadV < -0.3) {
            bRadV *= -0.18; // small outward bump
          }

          bRadius += bRadV;
        }

        // Clamp
        const W   = canvas.width;
        const rMin = W * R_POCKET;
        const rMax = W * R_TRACK;
        if (bRadius < rMin) { bRadius = rMin; bRadV = 0; }
        if (bRadius > rMax) { bRadius = rMax; bRadV = 0; }

        // Settle condition: ball in pocket, nearly stopped
        const ballStopped  = Math.abs(bOmega) < 0.003 && bRadius <= rMin + 1;
        const wheelStopped = wOmega < 0.001;

        if (ballStopped && wheelStopped) {
          bRadius = rMin;
          bOmega  = 0;
          wOmega  = 0;
          phase   = 'settled';
          cancelAnimationFrame(animId);
          animId  = null;
          draw();
          onResult();
          return;
        }
      }

      draw();
      animId = requestAnimationFrame(loop);
    }

    animId = requestAnimationFrame(loop);
  }

  /* ════════════════════════════════════════
     RESULT — read from ball position
     ════════════════════════════════════════ */
  function onResult() {
    spinning = false;
    const pIdx   = ballPocketIndex();
    const num    = POCKET_ORDER[pIdx];
    const result = colorOf(num);
    const won    = result === bet;

    history.push(result);
    stats.total++;
    if (won) stats.correct++;

    document.getElementById('betRed').disabled   = false;
    document.getElementById('betBlack').disabled = false;

    // History bubble
    const hEl = document.getElementById('gHistory');
    if (hEl) {
      const ball       = document.createElement('div');
      ball.className   = 'rh-ball ' + result;
      ball.textContent = num;
      hEl.appendChild(ball);
      if (hEl.children.length > 28) hEl.removeChild(hEl.firstChild);
    }

    // Streak
    const last  = history[history.length - 1];
    let streak  = 1;
    for (let i = history.length - 2; i >= 0 && history[i] === last; i--) streak++;
    const cEmoji = last === 'red' ? '🔴' : last === 'black' ? '⚫' : '🟢';
    const cName  = last === 'red' ? 'Rot' : last === 'black' ? 'Schwarz' : 'Grün';
    UI.setText('gStreakNum',   streak + '× ' + cEmoji);
    UI.setText('gStreakLabel', streak >= 3
      ? streak + '× ' + cName + ' in Folge — fühlt sich "überfällig" an?'
      : 'Nächste Runde — gleiche Chancen wie immer');

    // Result panel
    const res = document.getElementById('gResult');
    if (res) {
      res.classList.remove('hidden');
      const betName = bet === 'red' ? 'Rot' : 'Schwarz';
      const resName = result === 'red' ? 'Rot' : result === 'black' ? 'Schwarz' : 'Grün';
      res.innerHTML =
        '<div class="result-panel" style="max-width:320px">' +
          '<div class="result-emoji">' + (won ? '✅' : '❌') + '</div>' +
          '<div class="result-title ' + (won ? 'win' : 'lose') + '">' + (won ? 'Richtig!' : 'Falsch.') + '</div>' +
          '<div class="result-desc">Kugel auf <strong>' + num + ' — ' + resName + '</strong>. Du hast auf ' + betName + ' gesetzt.</div>' +
        '</div>';
    }

    UI.setText('gPhaseLabel', 'Ergebnis');
    UI.setText('gInstruct', won ? 'Richtig getippt! Aber das war Zufall.' : 'Daneben — das Rad entscheidet jedes Mal neu.');
    UI.setText('gTotal',   stats.total);
    UI.setText('gCorrect', stats.correct);
    UI.setText('gRate',    Math.round(stats.correct / stats.total * 100) + '%');

    bet = null;
    document.getElementById('betRed')?.classList.remove('selected');
    document.getElementById('betBlack')?.classList.remove('selected');
    document.getElementById('gSpinBtn').disabled = true;
  }

  /* ════════════════════════════════════════
     DRAW
     3D pocket illusion:
     - R_WHEEL  = top of fret walls  (bright rim)
     - R_POCKET = sunken pocket floor (dark)
     - R_INNER  = inner fret wall
     Each pocket is drawn in 3 layers: floor → outer shadow wall → fret tops
     ════════════════════════════════════════ */
  function draw() {
    if (!canvas || !ctx) return;
    const W = canvas.width, CX = W / 2, CY = W / 2;
    ctx.clearRect(0, 0, W, W);

    // ── Gold outer rim ──
    const rimG = ctx.createRadialGradient(CX, CY, W * 0.43, CX, CY, W * R_RIM);
    rimG.addColorStop(0,    '#1e1608');
    rimG.addColorStop(0.25, '#8a6e28');
    rimG.addColorStop(0.55, '#e8c84a');
    rimG.addColorStop(0.75, '#c9a83c');
    rimG.addColorStop(1,    '#5a4810');
    ctx.beginPath(); ctx.arc(CX, CY, W * R_RIM, 0, TWO_PI);
    ctx.fillStyle = rimG; ctx.fill();

    // ── Ball track channel (dark groove between rim and wheel) ──
    ctx.beginPath(); ctx.arc(CX, CY, W * R_TRACK + W * 0.013, 0, TWO_PI);
    ctx.fillStyle = '#060710'; ctx.fill();

    // Subtle track inner edge shine
    ctx.beginPath(); ctx.arc(CX, CY, W * R_TRACK - W * 0.004, 0, TWO_PI);
    ctx.strokeStyle = 'rgba(255,255,255,0.07)'; ctx.lineWidth = 1; ctx.stroke();

    const slice  = TWO_PI / N;
    const R_FLOOR = R_POCKET + 0.005;  // pocket floor radius (slightly inside pocket centre)
    const R_FRET  = R_WHEEL;           // fret top (outer wall)
    const R_FRET_IN = R_INNER;         // fret top (inner wall)

    // ── Pass 1: pocket floors (sunken, dark) ──
    for (let i = 0; i < N; i++) {
      const midA   = wAngle + i * slice;
      const startA = midA - slice / 2;
      const endA   = midA + slice / 2;
      const col    = colorOf(POCKET_ORDER[i]);

      // Sunken floor — darker than fret walls
      ctx.beginPath();
      ctx.arc(CX, CY, W * R_FRET,    startA, endA);
      ctx.arc(CX, CY, W * R_FRET_IN, endA, startA, true);
      ctx.closePath();
      ctx.fillStyle = col === 'red' ? '#6a140c' : col === 'black' ? '#080910' : '#0c3a16';
      ctx.fill();
    }

    // ── Pass 2: outer fret shadow wall (gives depth — darker band at outer edge) ──
    for (let i = 0; i < N; i++) {
      const midA   = wAngle + i * slice;
      const startA = midA - slice / 2;
      const endA   = midA + slice / 2;
      const col    = colorOf(POCKET_ORDER[i]);

      // Outer wall of pocket (bright top → dark shadow = depth)
      const outerW = W * 0.028; // fret wall visual thickness
      const rOuter = W * R_FRET;
      const rFloor = rOuter - outerW;

      ctx.beginPath();
      ctx.arc(CX, CY, rOuter, startA, endA);
      ctx.arc(CX, CY, rFloor, endA, startA, true);
      ctx.closePath();
      // Gradient: bright gold-lit top, dark shadow bottom = 3D wall
      const wallG = ctx.createRadialGradient(CX, CY, rFloor, CX, CY, rOuter);
      wallG.addColorStop(0,    'rgba(0,0,0,0.7)');
      wallG.addColorStop(0.5,  col === 'red' ? 'rgba(180,40,20,0.85)' : col === 'black' ? 'rgba(30,30,50,0.9)' : 'rgba(20,100,40,0.85)');
      wallG.addColorStop(1,    col === 'red' ? 'rgba(220,80,50,0.95)' : col === 'black' ? 'rgba(60,60,90,0.9)' : 'rgba(40,160,70,0.9)');
      ctx.fillStyle = wallG;
      ctx.fill();

      // Inner wall (inner fret, lit from above)
      const rInner = W * R_FRET_IN;
      const rInnerFloor = rInner + outerW * 0.7;
      ctx.beginPath();
      ctx.arc(CX, CY, rInnerFloor, startA, endA);
      ctx.arc(CX, CY, rInner,      endA, startA, true);
      ctx.closePath();
      const innerG = ctx.createRadialGradient(CX, CY, rInner, CX, CY, rInnerFloor);
      innerG.addColorStop(0,   col === 'red' ? 'rgba(200,60,40,0.9)' : col === 'black' ? 'rgba(50,50,80,0.9)' : 'rgba(30,130,55,0.9)');
      innerG.addColorStop(1,   'rgba(0,0,0,0.6)');
      ctx.fillStyle = innerG;
      ctx.fill();
    }

    // ── Pass 3: fret divider walls (metallic gold pins between pockets) ──
    for (let i = 0; i < N; i++) {
      const divA = wAngle + i * slice - slice / 2;
      const ox   = Math.cos(divA), oy = Math.sin(divA);

      // Fret wall: a small trapezoid — wider at outer edge, tapers inward
      const r1o = W * R_FRET,         r1i = W * (R_FRET - 0.028);   // outer fret top & base
      const r2o = W * (R_FRET_IN + 0.028), r2i = W * R_FRET_IN;     // inner fret base & top
      const perp = slice * 0.12;  // angular half-width of fret

      ctx.beginPath();
      ctx.moveTo(CX + Math.cos(divA - perp) * r1o, CY + Math.sin(divA - perp) * r1o);
      ctx.lineTo(CX + Math.cos(divA + perp) * r1o, CY + Math.sin(divA + perp) * r1o);
      ctx.lineTo(CX + Math.cos(divA + perp * 0.6) * r2o, CY + Math.sin(divA + perp * 0.6) * r2o);
      ctx.lineTo(CX + Math.cos(divA - perp * 0.6) * r2i, CY + Math.sin(divA - perp * 0.6) * r2i);
      ctx.closePath();

      // Metallic gradient: bright centre (light hit), dark edges
      const fretG = ctx.createLinearGradient(
        CX + ox * r2i, CY + oy * r2i,
        CX + ox * r1o, CY + oy * r1o
      );
      fretG.addColorStop(0,    '#c8a030');
      fretG.addColorStop(0.35, '#f0d060');
      fretG.addColorStop(0.6,  '#e0b840');
      fretG.addColorStop(1,    '#7a5810');
      ctx.fillStyle   = fretG;
      ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.4)'; ctx.lineWidth = 0.5; ctx.stroke();
    }

    // ── Pass 4: numbers on pocket floors ──
    for (let i = 0; i < N; i++) {
      const midA = wAngle + i * slice;
      const lr   = W * (R_FRET + R_FRET_IN) / 2;
      ctx.save();
      ctx.translate(CX + Math.cos(midA) * lr, CY + Math.sin(midA) * lr);
      ctx.rotate(midA + Math.PI / 2);
      ctx.fillStyle    = 'rgba(255,255,255,0.88)';
      ctx.font         = 'bold ' + Math.round(W * 0.026) + 'px Bahnschrift,system-ui,sans-serif';
      ctx.textAlign    = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(POCKET_ORDER[i], 0, 0);
      ctx.restore();
    }

    // ── Inner border ring ──
    ctx.beginPath(); ctx.arc(CX, CY, W * R_INNER, 0, TWO_PI);
    ctx.strokeStyle = 'rgba(79,184,184,0.7)'; ctx.lineWidth = 2.5; ctx.stroke();

    // ── Hub ──
    const hg = ctx.createRadialGradient(CX - W*0.02, CY - W*0.02, 0, CX, CY, W * R_HUB);
    hg.addColorStop(0,   '#5a3888');
    hg.addColorStop(0.5, '#221840');
    hg.addColorStop(1,   '#0c0a1c');
    ctx.beginPath(); ctx.arc(CX, CY, W * R_HUB, 0, TWO_PI);
    ctx.fillStyle   = hg; ctx.fill();
    ctx.strokeStyle = 'rgba(79,184,184,0.8)'; ctx.lineWidth = 2; ctx.stroke();

    // ── Spokes ──
    for (let s = 0; s < 8; s++) {
      const a = wAngle + s * TWO_PI / 8;
      ctx.beginPath();
      ctx.moveTo(CX + Math.cos(a) * W * R_HUB,   CY + Math.sin(a) * W * R_HUB);
      ctx.lineTo(CX + Math.cos(a) * W * R_INNER, CY + Math.sin(a) * W * R_INNER);
      ctx.strokeStyle = 'rgba(79,184,184,0.3)'; ctx.lineWidth = 1.5; ctx.stroke();
    }

    // ── Ball ──
    if (phase !== 'idle' && bRadius > 0) {
      const bx = CX + Math.cos(bAngle) * bRadius;
      const by = CY + Math.sin(bAngle) * bRadius;
      const br = W * 0.026;

      // Cast shadow inside pocket when settled
      const shadowOffset = phase === 'settled' ? 1.5 : 2.5;
      ctx.beginPath(); ctx.arc(bx + shadowOffset, by + shadowOffset, br, 0, TWO_PI);
      ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.fill();

      // Sphere
      const bg = ctx.createRadialGradient(bx - br*0.35, by - br*0.38, br*0.04, bx, by, br);
      bg.addColorStop(0,    '#ffffff');
      bg.addColorStop(0.2,  '#f4f4f4');
      bg.addColorStop(0.6,  '#b0b0b0');
      bg.addColorStop(1,    '#686868');
      ctx.beginPath(); ctx.arc(bx, by, br, 0, TWO_PI);
      ctx.fillStyle   = bg; ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.2)'; ctx.lineWidth = 0.5; ctx.stroke();

      // Specular highlight
      ctx.beginPath(); ctx.arc(bx - br*0.28, by - br*0.32, br*0.22, 0, TWO_PI);
      ctx.fillStyle = 'rgba(255,255,255,0.7)'; ctx.fill();
    }

    // ── Gold marker triangle at top ──
    ctx.beginPath();
    ctx.moveTo(CX,               CY - W * R_RIM + 2);
    ctx.lineTo(CX - W * 0.016,  CY - W * R_TRACK + W * 0.012);
    ctx.lineTo(CX + W * 0.016,  CY - W * R_TRACK + W * 0.012);
    ctx.closePath();
    ctx.fillStyle   = '#4fb8b8'; ctx.fill();
    ctx.strokeStyle = '#7a5c10'; ctx.lineWidth = 1; ctx.stroke();
  }

  return {
    init(container) { render(container); resetUI(); },
    placeBet,
    doSpin,
    destroy() {
      if (animId) { cancelAnimationFrame(animId); animId = null; }
      stats = { total: 0, correct: 0 };
    }
  };
})();
