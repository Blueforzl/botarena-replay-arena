// Round-robin leaderboard: every ordered pair of built-in bots (so both
// seat orders are covered), over several seeds. League points: win 3,
// draw 1, loss 0. Average score is the bot's mean duel total.
import { runDuel } from './duel-engine.js';

export const LEADERBOARD_SEEDS = [101, 202, 303, 404, 505, 606];

export function runLeaderboard(bots, seeds = LEADERBOARD_SEEDS) {
  const table = new Map(bots.map((bot) => [bot.id, {
    id: bot.id, name: bot.name, played: 0, wins: 0, draws: 0, losses: 0,
    leaguePoints: 0, scoreSum: 0, averageScore: 0,
  }]));
  let duels = 0;
  for (const botA of bots) {
    for (const botB of bots) {
      if (botA.id === botB.id) continue;
      for (const seed of seeds) {
        const log = runDuel(botA, botB, seed);
        duels++;
        const rowA = table.get(botA.id);
        const rowB = table.get(botB.id);
        rowA.played++; rowB.played++;
        rowA.scoreSum += log.totalA;
        rowB.scoreSum += log.totalB;
        if (log.winner === 'draw') {
          rowA.draws++; rowB.draws++;
          rowA.leaguePoints += 1; rowB.leaguePoints += 1;
        } else if (log.winner === botA.id) {
          rowA.wins++; rowB.losses++; rowA.leaguePoints += 3;
        } else {
          rowB.wins++; rowA.losses++; rowB.leaguePoints += 3;
        }
      }
    }
  }
  const rows = [...table.values()];
  for (const row of rows) row.averageScore = row.scoreSum / Math.max(1, row.played);
  rows.sort((a, b) => b.leaguePoints - a.leaguePoints || b.averageScore - a.averageScore);
  return { rows, duels, seeds };
}
