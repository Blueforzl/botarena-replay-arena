// Reference bots. Bot interface: bid(visibleState) returns an integer bid
// or null to pass. visibleState = { botId, seat, playing, seed, orderIndex,
// ordersLeft, orderSize, ceiling, cost, capacityLeft, score }.
// Every bot is deterministic: same state in, same bid out.
import { createSeededRandom } from './duel-engine.js';

export function sprintBot(state) {
  if (state.capacityLeft < state.orderSize) return null;
  const bid = state.cost + 1;
  return bid <= state.ceiling ? bid : null;
}

export function margeBot(state) {
  if (state.capacityLeft < state.orderSize) return null;
  const wantedProfit = Math.max(5, Math.round(state.orderSize * 2.4));
  const bid = state.cost + wantedProfit;
  if (bid <= state.ceiling) return bid;
  return state.ceiling - state.cost >= 4 ? state.ceiling : null;
}

function taktikBid(state, patience, latePush) {
  if (state.capacityLeft < state.orderSize) return null;
  const headroom = state.ceiling - state.cost;
  if (headroom < 1) return null;
  const capacityPerOrder = state.capacityLeft / Math.max(1, state.ordersLeft);
  const late = state.ordersLeft <= 8;
  let margin;
  if (capacityPerOrder > 1.6) margin = 2;
  else if (capacityPerOrder > 1.0) margin = 3;
  else if (capacityPerOrder > 0.6) margin = patience;
  else margin = patience + 3;
  if (late && state.capacityLeft >= state.orderSize * 2) margin = Math.max(1, margin - latePush);
  if (state.orderSize >= 4 && headroom < margin + 2) return null;
  const bid = state.cost + margin;
  return bid <= state.ceiling ? bid : null;
}

export function taktikBot(state) {
  return taktikBid(state, 5, 2);
}

export function taktikV2Bot(state) {
  // v2 fix: v1 cut its margin late and bought cheap volume; v2 holds
  // margin to the end, which the version comparison shows as a gain.
  return taktikBid(state, 5, 0);
}

export function zufallFixBot(state) {
  if (state.capacityLeft < state.orderSize) return null;
  const random = createSeededRandom(
    'zufall-fix:' + state.seed + ':' + state.playing + ':' + state.orderIndex,
  );
  const roll = random();
  if (roll < 0.12) return null;
  const headroom = state.ceiling - state.cost;
  if (headroom < 1) return null;
  const margin = 1 + Math.floor(random() * Math.min(headroom, 9));
  return state.cost + margin;
}

export const REFERENCE_BOTS = [
  { id: 'sprint', name: 'Sprint', tagline: 'Bids cost+1, wins volume', bid: sprintBot },
  { id: 'marge', name: 'Marge', tagline: 'Margin first, passes thin orders', bid: margeBot },
  { id: 'taktik', name: 'Taktik', tagline: 'Adapts to capacity and orders left', bid: taktikBot },
  { id: 'taktik-v2', name: 'Taktik v2', tagline: 'Taktik v2: holds margin late', bid: taktikV2Bot },
  { id: 'zufall-fix', name: 'Zufall-fix', tagline: 'Seeded pseudo-random margins', bid: zufallFixBot },
];

export function botById(id) {
  return REFERENCE_BOTS.find((bot) => bot.id === id) || REFERENCE_BOTS[0];
}
