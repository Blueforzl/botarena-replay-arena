// Engine checks: determinism and rule boundaries. Run: node test-engine.mjs
import { createOrderSequence, resolveOrder, runDuel, validateBid } from './game/src/duel-engine.js';
import { botById, REFERENCE_BOTS } from './game/src/reference-bots.js';
import { exportDuelLogJson, hashDuelLog, importDuelLogJson } from './game/src/duel-log.js';
import { runLeaderboard } from './game/src/leaderboard.js';
import { compareVersions } from './game/src/version-compare.js';

let passed = 0;
function check(name, condition) {
  if (!condition) throw new Error('FAIL: ' + name);
  passed++;
  console.log('ok - ' + name);
}

const orders = createOrderSequence(2026);
check('exactly 30 orders', orders.length === 30);
check('sizes 1-5, ceilings 8-28', orders.every((o) => o.size >= 1 && o.size <= 5 && o.ceiling >= 8 && o.ceiling <= 28));
check('same seed same orders', JSON.stringify(createOrderSequence(2026)) === JSON.stringify(orders));
check('different seed different orders', JSON.stringify(createOrderSequence(7)) !== JSON.stringify(orders));

const order = { index: 0, size: 2, ceiling: 20 }; // cost 6
check('bid at cost is invalid', !validateBid(6, order, 24).valid);
check('bid above ceiling invalid', !validateBid(21, order, 24).valid);
check('bid without capacity invalid', !validateBid(10, order, 1).valid);
check('pass is not a valid bid', !validateBid(null, order, 24).valid);
check('normal bid valid', validateBid(10, order, 24).valid);
check('lowest valid bid wins', resolveOrder(order, 12, 9, 24, 24).winnerSeat === 'B');
check('equal bids go to Seat A', resolveOrder(order, 10, 10, 24, 24).winnerSeat === 'A');
check('no valid bid goes to nobody', resolveOrder(order, 6, null, 24, 24).winnerSeat === null);
check('profit is bid minus cost', resolveOrder(order, 10, 12, 24, 24).profit === 4);

const duel1 = runDuel(botById('taktik'), botById('sprint'), 2026);
const duel2 = runDuel(botById('taktik'), botById('sprint'), 2026);
check('determinism: identical log JSON', JSON.stringify(duel1) === JSON.stringify(duel2));
check('determinism: identical hash', hashDuelLog(duel1) === hashDuelLog(duel2));
check('two playings, seats swapped', duel1.playings[0].seatABot === 'taktik' && duel1.playings[1].seatABot === 'sprint');
check('capacity resets to 24 each playing', duel1.playings.every((p) => p.startCapacity === 24));
check('60 steps total', duel1.playings[0].steps.length + duel1.playings[1].steps.length === 60);
check('totals add up', duel1.totalA === duel1.playings[0].scoreA + duel1.playings[1].scoreB);
console.log('sample duel taktik vs sprint seed 2026:', duel1.totalA, ':', duel1.totalB, 'winner', duel1.winner, 'hash', hashDuelLog(duel1).slice(0, 10));

const roundTrip = importDuelLogJson(exportDuelLogJson(duel1));
check('export/import round trip', roundTrip.hashMatches && JSON.stringify(roundTrip.log) === JSON.stringify(duel1));

const board = runLeaderboard(REFERENCE_BOTS);
check('leaderboard covers all bots', board.rows.length === REFERENCE_BOTS.length && board.duels === 20 * 6);
console.log('leaderboard:', board.rows.map((r) => r.name + ' ' + r.leaguePoints + 'pts avg ' + r.averageScore.toFixed(1)).join(' | '));

const opponents = REFERENCE_BOTS.filter((b) => !['taktik', 'taktik-v2'].includes(b.id)).slice(0, 3);
const cmp = compareVersions(botById('taktik'), botById('taktik-v2'), opponents);
check('compare has 3 matchups', cmp.matchups.length === 3);
console.log('compare taktik -> taktik-v2:', cmp.totalX, '->', cmp.totalY, 'diff', cmp.difference, 'changed orders', cmp.changedOrders.length);

console.log(passed + ' checks passed');
