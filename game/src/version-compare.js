// Version comparison: version X and version Y face the same three
// opponents on the same seeds. Reports the score difference per matchup
// and every order whose outcome changed between the two versions.
import { allSteps, runDuel } from './duel-engine.js';

export const COMPARE_SEEDS = [2026, 777, 42];

function versionOutcome(log, versionId) {
  return allSteps(log).map((step) => ({
    playing: step.playing,
    orderIndex: step.orderIndex,
    size: step.size,
    ceiling: step.ceiling,
    won: step.winnerBot === versionId,
    profit: step.winnerBot === versionId ? step.profit : 0,
    bid: step.winnerSeat === null
      ? (log.playings[step.playing - 1].seatABot === versionId ? step.bidA : step.bidB)
      : (log.playings[step.playing - 1].seatABot === versionId ? step.bidA : step.bidB),
  }));
}

export function compareVersions(versionX, versionY, opponents, seeds = COMPARE_SEEDS) {
  const matchups = [];
  const changedOrders = [];
  let totalX = 0;
  let totalY = 0;
  for (const opponent of opponents) {
    let scoreX = 0;
    let scoreY = 0;
    for (const seed of seeds) {
      const logX = runDuel(versionX, opponent, seed);
      const logY = runDuel(versionY, opponent, seed);
      scoreX += logX.totals[versionX.id];
      scoreY += logY.totals[versionY.id];
      const outX = versionOutcome(logX, versionX.id);
      const outY = versionOutcome(logY, versionY.id);
      for (let i = 0; i < outX.length; i++) {
        if (outX[i].won !== outY[i].won || outX[i].profit !== outY[i].profit) {
          changedOrders.push({
            opponent: opponent.name, seed,
            playing: outX[i].playing, orderIndex: outX[i].orderIndex,
            size: outX[i].size, ceiling: outX[i].ceiling,
            xBid: outX[i].bid, yBid: outY[i].bid,
            xProfit: outX[i].profit, yProfit: outY[i].profit,
            delta: outY[i].profit - outX[i].profit,
          });
        }
      }
    }
    totalX += scoreX;
    totalY += scoreY;
    matchups.push({
      opponent: opponent.name, seeds,
      scoreX, scoreY, difference: scoreY - scoreX,
    });
  }
  return {
    versionX: versionX.name, versionY: versionY.name,
    matchups, changedOrders, totalX, totalY, difference: totalY - totalX,
  };
}
