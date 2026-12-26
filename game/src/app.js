// BotArena app: Arena live duel, Replay, Leaderboard, Version comparison
// and Developer page — every screen is driven by the real duel engine.
import { allSteps, runDuel } from './duel-engine.js';
import { REFERENCE_BOTS, botById } from './reference-bots.js';
import { exportDuelLogJson, importDuelLogJson, shortHash } from './duel-log.js';
import { runLeaderboard } from './leaderboard.js';
import { compareVersions } from './version-compare.js';

const params = new URLSearchParams(location.search);
const state = {
  screen: params.get('shot') || 'arena',
  botA: params.get('a') || 'marge',
  botB: params.get('b') || 'taktik-v2',
  seed: params.get('seed') || '2026',
  step: Number(params.get('step') || 21),
  playing: false,
  timer: null,
  imported: null,
  compareX: 'taktik',
  compareY: 'taktik-v2',
};
if (state.screen === 'compare') state.step = 0;

const view = document.getElementById('view');
const tabs = document.getElementById('tabs');
const SCREENS = [
  ['arena', 'Arena'], ['replay', 'Replay'], ['leaderboard', 'Leaderboard'],
  ['compare', 'Version comparison'], ['developer', 'Developer'],
];

function esc(text) {
  return String(text).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
}
function bidText(bid, valid, reason) {
  if (bid === null || bid === undefined) return 'pass';
  return valid ? String(bid) : bid + ' ✗ (' + reason + ')';
}
function currentLog() {
  if (state.screen === 'replay' && state.imported) return state.imported;
  return runDuel(botById(state.botA), botById(state.botB), state.seed);
}
function seedBar(log) {
  return '<div class="seedbar"><span class="label">Seed</span><span class="big">' + esc(log.seed) +
    '</span><span class="label">Log hash</span><span class="big hash">' + shortHash(log) +
    '</span><span class="label">Seat A wins ties</span></div>';
}
function botOptions(selected) {
  return REFERENCE_BOTS.map((bot) =>
    '<option value="' + bot.id + '"' + (bot.id === selected ? ' selected' : '') + '>' + bot.name + '</option>').join('');
}
function duelControls() {
  return '<div class="controls"><label>Bot A <select id="botA">' + botOptions(state.botA) + '</select></label>' +
    '<label>Bot B <select id="botB">' + botOptions(state.botB) + '</select></label>' +
    '<label>Seed <input type="text" id="seed" value="' + esc(state.seed) + '" size="8"></label>' +
    '<button class="btn primary" id="run">Run duel</button>' +
    '<button class="btn" id="back">◀ Step back</button>' +
    '<button class="btn" id="play">' + (state.playing ? 'Pause' : 'Play') + '</button>' +
    '<button class="btn" id="fwd">Step forward ▶</button>' +
    '<span>Step ' + (state.step + 1) + ' / 60</span></div>';
}
function bindDuelControls() {
  const rerun = () => {
    state.botA = document.getElementById('botA').value;
    state.botB = document.getElementById('botB').value;
    state.seed = document.getElementById('seed').value || '2026';
    state.imported = null;
    render();
  };
  document.getElementById('run').onclick = () => { state.step = 0; rerun(); };
  document.getElementById('botA').onchange = rerun;
  document.getElementById('botB').onchange = rerun;
  document.getElementById('back').onclick = () => { stopPlay(); state.step = Math.max(0, state.step - 1); render(); };
  document.getElementById('fwd').onclick = () => { stopPlay(); state.step = Math.min(59, state.step + 1); render(); };
  document.getElementById('play').onclick = () => {
    if (state.playing) { stopPlay(); render(); return; }
    state.playing = true;
    state.timer = setInterval(() => {
      if (state.step >= 59) { stopPlay(); render(); return; }
      state.step++; render();
    }, 650);
    render();
  };
}
function stopPlay() {
  state.playing = false;
  if (state.timer) clearInterval(state.timer);
  state.timer = null;
}

function renderDuel(replayMode) {
  const log = currentLog();
  const steps = allSteps(log);
  state.step = Math.max(0, Math.min(59, state.step));
  const step = steps[state.step];
  const playing = log.playings[step.playing - 1];
  const seatA = botById(playing.seatABot);
  const seatB = botById(playing.seatBBot);
  const nameA = seatA.id === log.botA ? log.botAName : log.botBName;
  const nameB = seatB.id === log.botA ? log.botAName : log.botBName;
  const track = steps.map((s, i) =>
    '<i class="' + (s.winnerSeat === 'A' ? 'a' : s.winnerSeat === 'B' ? 'b' : 'none') +
    (i === state.step ? ' now' : '') + '"></i>').join('');
  const from = Math.max(0, Math.min(state.step - 5, 54));
  const rows = steps.slice(from, from + 6).map((s, k) => {
    const i = from + k;
    const winner = s.winnerSeat === null ? 'nobody'
      : '<span class="win-' + s.winnerSeat.toLowerCase() + '">Seat ' + s.winnerSeat + ' +' + s.profit + '</span>';
    return '<tr class="' + (i === state.step ? 'now' : '') + '"><td>P' + s.playing + ' #' + (s.orderIndex + 1) +
      '</td><td>size ' + s.size + '</td><td>ceiling ' + s.ceiling + '</td><td>cost ' + s.cost +
      '</td><td>A: ' + bidText(s.bidA, s.validA, s.reasonA) + '</td><td>B: ' + bidText(s.bidB, s.validB, s.reasonB) +
      '</td><td>' + winner + '</td><td>cap ' + s.capacityAfterA + '/' + s.capacityAfterB +
      '</td><td>score ' + s.scoreAfterA + ':' + s.scoreAfterB + '</td></tr>';
  }).join('');
  const title = replayMode
    ? '<h2>Replay — why every order was won or lost</h2><div class="sub">Open any finished duel from its seed (or import its JSON log on the Developer page) and step through all 60 orders.</div>'
    : '';
  view.innerHTML = title + duelControls() + seedBar(log) +
    '<div class="versus">' +
    '<div class="botcard"><div class="seat">Seat A · tie priority</div><div class="name">' + esc(nameA) + '</div>' +
    '<div class="tag">' + esc(seatA.tagline || '') + '</div><div class="nums">' +
    '<div class="num"><b>' + bidText(step.bidA, step.validA, step.reasonA) + '</b><span>sealed bid</span></div>' +
    '<div class="num"><b>' + step.scoreAfterA + '</b><span>score</span></div>' +
    '<div class="num"><b>' + step.capacityAfterA + '</b><span>capacity left</span></div></div>' +
    '<div class="capbar"><i style="width:' + (step.capacityAfterA / 24 * 100) + '%"></i></div></div>' +
    '<div class="ordercard"><div class="where">Playing ' + step.playing + ' of 2 · Order ' + (step.orderIndex + 1) + ' / 30</div>' +
    '<div class="size">' + step.size + ' units</div>' +
    '<div class="meta">ceiling ' + step.ceiling + ' pts · cost ' + step.cost + ' pts</div>' +
    '<div class="meta">winner earns bid − cost</div></div>' +
    '<div class="botcard b"><div class="seat">Seat B</div><div class="name">' + esc(nameB) + '</div>' +
    '<div class="tag">' + esc(seatB.tagline || '') + '</div><div class="nums">' +
    '<div class="num"><b>' + bidText(step.bidB, step.validB, step.reasonB) + '</b><span>sealed bid</span></div>' +
    '<div class="num"><b>' + step.scoreAfterB + '</b><span>score</span></div>' +
    '<div class="num"><b>' + step.capacityAfterB + '</b><span>capacity left</span></div></div>' +
    '<div class="capbar"><i style="width:' + (step.capacityAfterB / 24 * 100) + '%"></i></div></div></div>' +
    '<div class="explain">' + esc(step.explanation) +
    (state.step === 59 ? ' <b>Final: ' + esc(log.botAName) + ' ' + log.totalA + ' : ' + log.totalB + ' ' +
      esc(log.botBName) + (log.winner === 'draw' ? ' — draw.' : ' — winner ' + esc(log.winner === log.botA ? log.botAName : log.botBName) + '.') + '</b>' : '') +
    '</div><div class="track">' + track + '</div>' +
    '<table><tr><th>Order</th><th>Size</th><th>Ceiling</th><th>Cost</th><th>Seat A bid</th><th>Seat B bid</th><th>Winner</th><th>Capacity A/B</th><th>Score A:B</th></tr>' + rows + '</table>';
  bindDuelControls();
}

function renderLeaderboard() {
  const result = runLeaderboard(REFERENCE_BOTS);
  const rows = result.rows.map((row, i) =>
    '<tr><td>' + (i + 1) + '</td><td><b>' + esc(row.name) + '</b></td><td>' + row.played +
    '</td><td>' + row.wins + '</td><td>' + row.draws + '</td><td>' + row.losses +
    '</td><td><b>' + row.leaguePoints + '</b></td><td>' + row.averageScore.toFixed(1) + '</td></tr>').join('');
  view.innerHTML = '<h2>Leaderboard — round-robin of all built-in bots</h2>' +
    '<div class="sub">Every ordered pair (both seat orders) × seeds ' + result.seeds.join(', ') +
    ' = ' + result.duels + ' duels, each two playings with seats swapped. League points: win 3, draw 1.</div>' +
    '<table class="bigtable"><tr><th>#</th><th>Bot</th><th>Played</th><th>Wins</th><th>Draws</th><th>Losses</th><th>League pts</th><th>Avg score</th></tr>' +
    rows + '</table>' +
    '<div class="cards" style="grid-template-columns:repeat(5,1fr);margin-top:14px">' +
    result.rows.map((row) => {
      const bot = botById(row.id);
      const winPct = Math.round(row.wins / Math.max(1, row.played) * 100);
      return '<div class="card"><div class="opp">' + esc(bot.tagline) + '</div>' +
        '<div class="score" style="font-size:30px">' + esc(row.name) + '</div>' +
        '<div class="diff">' + row.leaguePoints + ' pts · ' + winPct + '% wins</div>' +
        '<div class="capbar"><i style="width:' + winPct + '%"></i></div>' +
        '<div class="sub" style="margin-top:8px">' + row.wins + 'W ' + row.draws + 'D ' + row.losses +
        'L · avg ' + row.averageScore.toFixed(1) + '</div></div>';
    }).join('') + '</div>' +
    '<div class="sub">Deterministic: rerun this page and every number is identical — same seeds, same bots, same logs.</div>';
}

function developerStrip(log) {
  return '<div class="devstrip"><div><h3>Developer: bot interface</h3>' +
    '<pre>function myBot(state) {\n  // state: orderSize, ceiling, cost,\n  // capacityLeft, ordersLeft, seat, seed\n  return state.cost + 2; // bid, or null = pass\n}</pre></div>' +
    '<div><h3>Duel log JSON export / import</h3>' +
    '<div class="controls"><button class="btn primary" id="exportBtn">Export log JSON</button>' +
    '<button class="btn" id="importBtn">Import log JSON</button></div>' +
    '<div class="sub" id="devMsg">Seed ' + esc(log.seed) + ' · hash ' + shortHash(log) + ' — export, edit nothing, import: identical replay.</div></div></div>';
}
function bindDeveloper(log) {
  const area = document.getElementById('logJson');
  document.getElementById('exportBtn').onclick = () => {
    const text = exportDuelLogJson(log);
    if (area) area.value = text;
    const blob = new Blob([text], { type: 'application/json' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = 'botarena-duel-' + log.seed + '.json';
    link.click();
    URL.revokeObjectURL(link.href);
    document.getElementById('devMsg').textContent = 'Exported full duel log (seed ' + log.seed + ', hash ' + shortHash(log) + ').';
  };
  document.getElementById('importBtn').onclick = () => {
    try {
      const imported = importDuelLogJson(area ? area.value : '');
      state.imported = imported.log;
      state.seed = imported.log.seed;
      state.botA = imported.log.botA;
      state.botB = imported.log.botB;
      state.step = 0;
      state.screen = 'replay';
      render();
    } catch (error) {
      document.getElementById('devMsg').textContent = 'Import failed: ' + error.message;
    }
  };
}

function renderCompare() {
  const versionX = botById(state.compareX);
  const versionY = botById(state.compareY);
  const opponents = REFERENCE_BOTS.filter((b) => b.id !== versionX.id && b.id !== versionY.id).slice(0, 3);
  const result = compareVersions(versionX, versionY, opponents);
  const cards = result.matchups.map((m) =>
    '<div class="card"><div class="opp">vs ' + esc(m.opponent) + ' · seeds ' + m.seeds.join(', ') + '</div>' +
    '<div class="score">' + m.scoreX + ' → ' + m.scoreY + '</div>' +
    '<div class="diff">' + (m.difference >= 0 ? '+' : '') + m.difference + ' for ' + esc(result.versionY) + '</div></div>').join('');
  const changed = result.changedOrders.slice(0, 7).map((c) =>
    '<tr><td>' + esc(c.opponent) + '</td><td>seed ' + c.seed + '</td><td>P' + c.playing + ' #' + (c.orderIndex + 1) +
    '</td><td>size ' + c.size + ' / ceiling ' + c.ceiling + '</td><td>' + (c.xBid ?? 'pass') + ' → ' + (c.yBid ?? 'pass') +
    '</td><td>+' + c.xProfit + ' → +' + c.yProfit + '</td><td>' + (c.delta >= 0 ? '+' : '') + c.delta + '</td></tr>').join('');
  const log = runDuel(versionX, opponents[0], '2026');
  view.innerHTML = '<h2>Version comparison: ' + esc(result.versionX) + ' vs ' + esc(result.versionY) + '</h2>' +
    '<div class="sub">Same three opponents, same seeds. Total ' + result.totalX + ' → ' + result.totalY +
    ' (<b>' + (result.difference >= 0 ? '+' : '') + result.difference + '</b>). ' +
    result.changedOrders.length + ' orders changed outcome.</div>' +
    '<div class="controls"><label>Version X <select id="cmpX">' + botOptions(state.compareX) + '</select></label>' +
    '<label>Version Y <select id="cmpY">' + botOptions(state.compareY) + '</select></label></div>' +
    '<div class="cards">' + cards + '</div>' +
    '<table><tr><th>Opponent</th><th>Seed</th><th>Order</th><th>Size / ceiling</th><th>Bid X → Y</th><th>Profit X → Y</th><th>Δ</th></tr>' + changed + '</table>' +
    developerStrip(log);
  document.getElementById('cmpX').onchange = (e) => { state.compareX = e.target.value; render(); };
  document.getElementById('cmpY').onchange = (e) => { state.compareY = e.target.value; render(); };
  bindDeveloper(log);
}

function renderDeveloper() {
  const log = currentLog();
  view.innerHTML = '<h2>Developer — write a bot, export a duel</h2>' +
    '<div class="sub">A bot is a JavaScript function that receives the visible state and returns an integer bid or null to pass. ' +
    'It never sees the opponent bid. Add it to REFERENCE_BOTS in game/src/reference-bots.js and it appears everywhere.</div>' +
    '<pre>export function myBot(state) {\n' +
    '  // state = { botId, seat, playing, seed, orderIndex, ordersLeft,\n' +
    '  //           orderSize, ceiling, cost, capacityLeft, score }\n' +
    '  if (state.capacityLeft &lt; state.orderSize) return null; // pass\n' +
    '  const bid = state.cost + 2;\n' +
    '  return bid &lt;= state.ceiling ? bid : null;\n' +
    '}\n// Valid iff cost &lt; bid &lt;= ceiling and capacity suffices.\n' +
    '// Lowest valid bid wins; equal bids go to Seat A.</pre>' +
    developerStrip(log) +
    '<h3 style="margin:14px 0 6px">Full duel log JSON</h3><textarea id="logJson" placeholder="Export fills this box; paste a log here and press Import."></textarea>';
  bindDeveloper(log);
}

function render() {
  tabs.innerHTML = SCREENS.map(([id, label]) =>
    '<button data-screen="' + id + '" class="' + (state.screen === id ? 'active' : '') + '">' + label + '</button>').join('');
  tabs.querySelectorAll('button').forEach((button) => {
    button.onclick = () => { stopPlay(); state.screen = button.dataset.screen; render(); };
  });
  if (state.screen === 'arena') renderDuel(false);
  else if (state.screen === 'replay') renderDuel(true);
  else if (state.screen === 'leaderboard') renderLeaderboard();
  else if (state.screen === 'compare') renderCompare();
  else renderDeveloper();
}
render();
