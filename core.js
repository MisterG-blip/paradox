/* ════════════════════════════════════════
   STARS
   ════════════════════════════════════════ */
(function initStars() {
  const el = document.getElementById('stars');
  for (let i = 0; i < 80; i++) {
    const s = document.createElement('div');
    s.className = 'star';
    const size = Math.random() * 1.5 + 0.5;
    s.style.cssText = `width:${size}px;height:${size}px;left:${Math.random()*100}%;top:${Math.random()*100}%;--dur:${2+Math.random()*4}s;--delay:${Math.random()*4}s;--op:${0.2+Math.random()*0.5};`;
    el.appendChild(s);
  }
})();

/* ════════════════════════════════════════
   GAMES REGISTRY
   To add a new game: add one object here,
   create games/yourId.js, link it in index.html.
   ════════════════════════════════════════ */
const GAMES = [
  {
    id: 'monty',
    title: 'Das Monty Hall Problem',
    icon: '🚪',
    tag: 'live',
    tagLabel: 'Live',
    desc: 'Drei Türen. Ein Auto. Zwei Ziegen. Wechseln oder bleiben — was sagt dein Bauchgefühl?',
    featured: true,
  },
  {
    id: 'gambler',
    title: "Gambler's Fallacy",
    icon: '🎡',
    tag: 'live',
    tagLabel: 'Live',
    desc: 'Nach 10× Rot kommt doch Schwarz — oder? Das Roulette weiß es besser.',
    featured: false,
  },
  {
    id: 'bayes',
    title: "Bayes'sches Urteil",
    icon: '⚖️',
    tag: 'live',
    tagLabel: 'Live',
    desc: 'Ein Test ist 99% genau. Du testest positiv. Wie krank bist du wirklich?',
    featured: false,
  },
  {
    id: 'birthday',
    title: 'Das Geburtstagsproblem',
    icon: '🎂',
    tag: 'live',
    tagLabel: 'Live',
    desc: 'Ab wie vielen Personen teilen zwei denselben Geburtstag? Die Antwort überrascht.',
    featured: false,
  },
];

/* ════════════════════════════════════════
   ROUTER
   ════════════════════════════════════════ */
const Router = {
  current: null,

  goPortal() {
    if (this.current && GameModules[this.current]?.destroy) {
      GameModules[this.current].destroy();
    }
    this.current = null;
    document.getElementById('gameShell').classList.remove('active');
    document.getElementById('portal').classList.add('active');
  },

  goGame(id) {
    const game = GAMES.find(g => g.id === id);
    if (!game || !GameModules[id]) return;
    document.getElementById('portal').classList.remove('active');
    document.getElementById('shellTitle').textContent = game.title;
    document.getElementById('gameShell').classList.add('active');
    this.current = id;
    GameModules[id].init(document.getElementById('shellBody'));
  }
};

/* ════════════════════════════════════════
   PORTAL RENDERER
   ════════════════════════════════════════ */
(function renderPortal() {
  const grid = document.getElementById('gamesGrid');
  grid.innerHTML = GAMES.map(g => {
    const tagClass  = 'tag-' + g.tag;
    const cardClass = g.featured ? 'featured' : (g.tag === 'soon' ? 'locked' : 'playable');
    const clickable = g.tag !== 'soon';
    return (
      '<div class="game-card ' + cardClass + '" ' + (clickable ? 'onclick="Router.goGame(\'' + g.id + '\')"' : '') + '>' +
        '<span class="card-tag ' + tagClass + '">' + g.tagLabel + '</span>' +
        '<span class="card-icon">' + g.icon + '</span>' +
        '<div class="card-title">' + g.title + '</div>' +
        '<p class="card-desc">' + g.desc + '</p>' +
        (clickable ? '<div class="card-arrow">→</div>' : '') +
      '</div>'
    );
  }).join('');
})();

/* ════════════════════════════════════════
   SHARED UI HELPERS
   Available to all game modules as UI.*
   ════════════════════════════════════════ */
const UI = {
  probRow(label, fillClass, id, pct) {
    return (
      '<div class="prob-row">' +
        '<span class="prob-label">' + label + '</span>' +
        '<div class="prob-bar-track"><div class="prob-bar-fill ' + fillClass + '" id="' + id + 'Bar" style="width:' + pct + '%"></div></div>' +
        '<span class="prob-pct" id="' + id + 'Pct">' + pct + '%</span>' +
      '</div>'
    );
  },

  setBar(id, pct) {
    const b = document.getElementById(id + 'Bar');
    const p = document.getElementById(id + 'Pct');
    if (b) b.style.width = pct + '%';
    if (p) p.textContent = pct + '%';
  },

  setText(id, txt) {
    const el = document.getElementById(id);
    if (el) el.textContent = txt;
  },

  setHTML(id, html) {
    const el = document.getElementById(id);
    if (el) el.innerHTML = html;
  },

  resultPanel(won, emoji, title, desc, onReplay) {
    return (
      '<div class="result-panel">' +
        '<div class="result-emoji">' + emoji + '</div>' +
        '<div class="result-title ' + (won ? 'win' : 'lose') + '">' + title + '</div>' +
        '<div class="result-desc">' + desc + '</div>' +
        '<div class="choice-btns">' +
          '<button class="btn btn-primary" onclick="(' + onReplay.toString() + ')()">Nochmal spielen</button>' +
        '</div>' +
      '</div>'
    );
  }
};

/* Namespace for game modules — populated by each games/*.js file */
const GameModules = {};
