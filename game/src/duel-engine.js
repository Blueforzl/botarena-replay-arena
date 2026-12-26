// BotArena duel engine: sealed-bid delivery orders, fully deterministic.
// Rules: 30 orders (size 1-5, ceiling 8-28), each bot starts each playing
// with 24 capacity, cost is 3 points per unit, a bid is valid only when
// cost < bid <= ceiling and capacity suffices, lowest valid bid wins,
// equal bids go to Seat A (fixed seat priority), winner earns bid - cost.
// The same order sequence is played twice with seats swapped.
export const ORDER_COUNT = 30;
export const START_CAPACITY = 24;
export const COST_PER_UNIT = 3;
export const SEAT_PRIORITY = 'A';

export function hashSeed(seed) {
  const text = String(seed);
  let h = 2166136261 >>> 0;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function createSeededRandom(seed) {
  let state = hashSeed(seed) || 1;
  return function nextRandom() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createOrderSequence(seed) {
  const random = createSeededRandom('orders:' + String(seed));
  const orders = [];
  for (let i = 0; i < ORDER_COUNT; i++) {
    orders.push({
      index: i,
      size: 1 + Math.floor(random() * 5),
      ceiling: 8 + Math.floor(random() * 21),
    });
  }
  return orders;
}

export function orderCost(order) {
  return order.size * COST_PER_UNIT;
}

export function validateBid(bid, order, capacityLeft) {
  const cost = orderCost(order);
  if (bid === null || bid === undefined || bid === 'pass') {
    return { valid: false, passed: true, reason: 'pass' };
  }
  if (!Number.isInteger(bid)) {
    return { valid: false, passed: false, reason: 'not an integer bid' };
  }
  if (capacityLeft < order.size) {
    return { valid: false, passed: false, reason: 'not enough capacity' };
  }
  if (bid <= cost) {
    return { valid: false, passed: false, reason: 'bid not above cost ' + cost };
  }
  if (bid > order.ceiling) {
    return { valid: false, passed: false, reason: 'bid above ceiling ' + order.ceiling };
  }
  return { valid: true, passed: false, reason: 'valid bid' };
}

export function resolveOrder(order, bidA, bidB, capacityA, capacityB) {
  const checkA = validateBid(bidA, order, capacityA);
  const checkB = validateBid(bidB, order, capacityB);
  let winnerSeat = null;
  let explanation;
  if (checkA.valid && checkB.valid) {
    if (bidA < bidB) {
      winnerSeat = 'A';
      explanation = 'Seat A wins: lowest valid bid (' + bidA + ' < ' + bidB + ').';
    } else if (bidB < bidA) {
      winnerSeat = 'B';
      explanation = 'Seat B wins: lowest valid bid (' + bidB + ' < ' + bidA + ').';
    } else {
      winnerSeat = SEAT_PRIORITY;
      explanation = 'Equal bids ' + bidA + ': fixed seat priority gives the order to Seat A.';
    }
  } else if (checkA.valid) {
    winnerSeat = 'A';
    explanation = 'Seat A wins: only valid bid (Seat B: ' + checkB.reason + ').';
  } else if (checkB.valid) {
    winnerSeat = 'B';
    explanation = 'Seat B wins: only valid bid (Seat A: ' + checkA.reason + ').';
  } else {
    explanation = 'No valid bid (A: ' + checkA.reason + '; B: ' + checkB.reason + ') — order goes to nobody.';
  }
  const winningBid = winnerSeat === 'A' ? bidA : winnerSeat === 'B' ? bidB : null;
  return {
    checkA, checkB, winnerSeat, explanation,
    profit: winningBid === null ? 0 : winningBid - orderCost(order),
  };
}

function visibleState(bot, seat, playing, order, capacityLeft, score, seed) {
  return {
    botId: bot.id, seat, playing, seed: String(seed),
    orderIndex: order.index, ordersLeft: ORDER_COUNT - order.index,
    orderSize: order.size, ceiling: order.ceiling, cost: orderCost(order),
    capacityLeft, score,
  };
}

export function runPlaying(botSeatA, botSeatB, orders, playing, seed) {
  let capacityA = START_CAPACITY;
  let capacityB = START_CAPACITY;
  let scoreA = 0;
  let scoreB = 0;
  const steps = [];
  for (const order of orders) {
    const bidA = botSeatA.bid(visibleState(botSeatA, 'A', playing, order, capacityA, scoreA, seed));
    const bidB = botSeatB.bid(visibleState(botSeatB, 'B', playing, order, capacityB, scoreB, seed));
    const result = resolveOrder(order, bidA, bidB, capacityA, capacityB);
    if (result.winnerSeat === 'A') { capacityA -= order.size; scoreA += result.profit; }
    if (result.winnerSeat === 'B') { capacityB -= order.size; scoreB += result.profit; }
    steps.push({
      playing, orderIndex: order.index, size: order.size, ceiling: order.ceiling,
      cost: orderCost(order),
      bidA: bidA === undefined ? null : bidA, bidB: bidB === undefined ? null : bidB,
      validA: result.checkA.valid, validB: result.checkB.valid,
      reasonA: result.checkA.reason, reasonB: result.checkB.reason,
      winnerSeat: result.winnerSeat,
      winnerBot: result.winnerSeat === 'A' ? botSeatA.id : result.winnerSeat === 'B' ? botSeatB.id : null,
      profit: result.profit, explanation: result.explanation,
      capacityAfterA: capacityA, capacityAfterB: capacityB,
      scoreAfterA: scoreA, scoreAfterB: scoreB,
    });
  }
  return {
    playing, seatABot: botSeatA.id, seatBBot: botSeatB.id,
    startCapacity: START_CAPACITY, steps, scoreA, scoreB,
    capacityLeftA: capacityA, capacityLeftB: capacityB,
  };
}

export function runDuel(botA, botB, seed) {
  const orders = createOrderSequence(seed);
  const first = runPlaying(botA, botB, orders, 1, seed);
  const second = runPlaying(botB, botA, orders, 2, seed);
  const totalA = first.scoreA + second.scoreB;
  const totalB = first.scoreB + second.scoreA;
  return {
    format: 'botarena-duel-log/v1',
    seed: String(seed),
    botA: botA.id, botB: botB.id,
    botAName: botA.name, botBName: botB.name,
    seatPriority: SEAT_PRIORITY,
    rules: { orders: ORDER_COUNT, startCapacity: START_CAPACITY, costPerUnit: COST_PER_UNIT },
    orders, playings: [first, second],
    totals: { [botA.id]: totalA, [botB.id]: totalB },
    totalA, totalB,
    winner: totalA > totalB ? botA.id : totalB > totalA ? botB.id : 'draw',
  };
}

export function allSteps(log) {
  return log.playings.flatMap((playing) => playing.steps);
}
