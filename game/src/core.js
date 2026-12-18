// GLASSHOUSE — core rules (pure logic, no DOM). Imported by the browser UI and by headless tests.
//
// Hook: every card you play cracks a card in their hand — play your cracked cards to save them,
// or let them leak life and shatter into their neighbours.
//
// Content, honestly counted: 624 distinct cards in the deck = 4 houses x 13 ranks x 3 tempers x 4 panes.
// Every one of the 624 combinations is a real card in the deck, printed with its house, rank, temper
// and pane, and each of those four traits has a rule. 48 families (house x temper x pane, 13 ranks each).
// Hands of 7, life 24 each, rotating table pane, 4-rule AI opponent ("The Glazier").

export const HOUSES = [
  { id: 'EMBER', sym: '◆', color: '#e4572e', beats: 'THORN' },
  { id: 'THORN', sym: '♣', color: '#2e9e5b', beats: 'STAR' },
  { id: 'STAR', sym: '★', color: '#7b5ea7', beats: 'TIDE' },
  { id: 'TIDE', sym: '●', color: '#2470c9', beats: 'EMBER' },
];
export const TEMPERS = [
  { id: 'BRITTLE', crackBonus: 1, armor: 0, note: 'cracks +1 extra' },
  { id: 'KEEN', crackBonus: 0, armor: 0, note: 'power +2' },
  { id: 'STURDY', crackBonus: 0, armor: 2, note: 'leaks 2 less while held' },
];
export const PANES = ['NORTH', 'EAST', 'SOUTH', 'WEST'];
export const RANKS = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14];
export const RANK_LABEL = { 11: 'J', 12: 'Q', 13: 'K', 14: 'A' };
export const HAND_SIZE = 7;
export const MAX_HAND = 9;
export const START_LIFE = 24;
export const MAX_TURNS = 40;
export const SHATTER_AT = 3;
export const SHATTER_WOUND = 3;

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function buildDeck() {
  const deck = [];
  let n = 0;
  for (const house of HOUSES)
    for (const rank of RANKS)
      for (const temper of TEMPERS)
        for (const pane of PANES)
          deck.push({ uid: n++, house: house.id, rank, temper: temper.id, pane, cracks: 0 });
  return deck; // 4*13*3*4 = 624 distinct cards
}

export function houseOf(card) { return HOUSES.find((h) => h.id === card.house); }
export function temperOf(card) { return TEMPERS.find((t) => t.id === card.temper); }
export function rankLabel(card) { return RANK_LABEL[card.rank] || String(card.rank); }
export function cardName(card) { return `${rankLabel(card)} of ${card.house} · ${card.temper} · ${card.pane}`; }

export function powerOf(state, card, foeLast) {
  let p = card.rank;
  if (card.temper === 'KEEN') p += 2;
  if (card.pane === state.pane) p += 4;
  if (foeLast && houseOf(card).beats === foeLast.house) p += 3;
  return p;
}
export function crackPowerOf(state, card, foeLast) {
  let c = 1 + temperOf(card).crackBonus;
  if (powerOf(state, card, foeLast) >= 14) c += 1;
  return c;
}

export function newGame(seed = 42) {
  const rng = mulberry32(seed);
  const deck = buildDeck();
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  const state = {
    seed, rngState: seed, deck,
    turn: 1, pane: PANES[0], phase: 'play', // play -> target -> ai -> over
    player: { life: START_LIFE, hand: [], shattered: 0, last: null, name: 'You' },
    ai: { life: START_LIFE, hand: [], shattered: 0, last: null, name: 'The Glazier' },
    log: [], winner: null, pending: null, stats: { cracksDealt: 0, mends: 0, paneMatches: 0 },
  };
  for (let i = 0; i < HAND_SIZE; i++) { state.player.hand.push(state.deck.pop()); state.ai.hand.push(state.deck.pop()); }
  state.log.push(`Seed ${seed} · 624-card deck shuffled · hands of 7 dealt · life 24 each.`);
  return state;
}

function draw(state, who, count, why) {
  const side = state[who];
  for (let i = 0; i < count; i++) {
    if (!state.deck.length) break;
    if (side.hand.length >= MAX_HAND) { state.deck.pop(); continue; }
    side.hand.push(state.deck.pop());
  }
  if (why) state.log.push(why);
}

// Start-of-turn leaks: a card with 2+ cracks leaks (cracks - 1 - armor); the first crack is a warning
// you can still answer by playing the card. STURDY armor reduces leaks by 2 more.
export function applyLeaks(state, who) {
  const side = state[who];
  let leak = 0;
  for (const c of side.hand) leak += Math.max(0, c.cracks - 1 - temperOf(c).armor);
  if (leak > 0) {
    side.life -= leak;
    state.log.push(`${side.name}: cracked cards leak ${leak} life → ${side.life} life left.`);
  }
  checkEnd(state);
  return leak;
}

function shatterCheck(state, ownerKey, attackerKey) {
  const owner = state[ownerKey];
  const attacker = state[attackerKey];
  let changed = true;
  while (changed) {
    changed = false;
    const idx = owner.hand.findIndex((c) => c.cracks >= SHATTER_AT);
    if (idx >= 0) {
      const [gone] = owner.hand.splice(idx, 1);
      owner.life -= SHATTER_WOUND;
      owner.shattered++;
      state.log.push(`💥 ${cardName(gone)} SHATTERS in ${owner.name}'s hand — ${owner.name} takes ${SHATTER_WOUND} wounds (${owner.life} life). Shards crack its neighbours.`);
      for (const nIdx of [idx - 1, idx]) {
        if (owner.hand[nIdx]) owner.hand[nIdx].cracks += 1;
      }
      draw(state, attackerKey, 1, `${attacker.name} draws 1 for the shatter.`);
      changed = true;
    }
  }
  checkEnd(state);
}

export function checkEnd(state) {
  if (state.winner) return state.winner;
  if (state.ai.life <= 0 && state.player.life <= 0) state.winner = state.player.life >= state.ai.life ? 'player' : 'ai';
  else if (state.ai.life <= 0) state.winner = 'player';
  else if (state.player.life <= 0) state.winner = 'ai';
  else if (state.turn > MAX_TURNS) state.winner = state.player.life >= state.ai.life ? 'player' : 'ai';
  if (state.winner) state.phase = 'over';
  return state.winner;
}

// Play a card from hand: it leaves the hand (playing a cracked card saves it — its cracks leave with it).
// Returns the pending crack amount; caller then calls crackTarget().
export function playCard(state, who, handIndex) {
  const side = state[who];
  const foeKey = who === 'player' ? 'ai' : 'player';
  const foe = state[foeKey];
  const card = side.hand[handIndex];
  if (!card) return null;
  side.hand.splice(handIndex, 1);
  const saved = card.cracks;
  const power = powerOf(state, card, foe.last);
  const cracks = crackPowerOf(state, card, foe.last);
  if (card.pane === state.pane) {
    if (who === 'player') state.stats.paneMatches++;
    const worst = side.hand.slice().sort((a, b) => b.cracks - a.cracks)[0];
    if (worst && worst.cracks > 0) { worst.cracks -= 1; if (who === 'player') state.stats.mends++; state.log.push(`☀ ${cardName(card)} catches the ${state.pane} light — mends 1 crack on ${cardName(worst)}.`); }
  }
  side.last = card;
  state.log.push(`${side.name} plays ${cardName(card)} — power ${power}, cracks ${cracks}.${saved ? ` (played it cracked: saved from ${saved} leak)` : ''}`);
  state.pending = { who, card, cracks, power };
  state.phase = 'target';
  return state.pending;
}

export function crackTarget(state, targetIndex) {
  const p = state.pending;
  if (!p) return;
  const foeKey = p.who === 'player' ? 'ai' : 'player';
  const foe = state[foeKey];
  const target = foe.hand[targetIndex];
  if (!target) return;
  target.cracks += p.cracks;
  if (p.who === 'player') state.stats.cracksDealt += p.cracks;
  state.log.push(`⚡ ${cardName(target)} in ${foe.name}'s hand takes ${p.cracks} crack(s) → ${target.cracks}/${SHATTER_AT}.`);
  state.pending = null;
  shatterCheck(state, foeKey, p.who);
  if (!state.winner) {
    if (p.who === 'player') state.phase = 'ai';
    else {
      state.turn++;
      state.pane = PANES[(state.turn - 1) % 4];
      draw(state, 'player', 1); draw(state, 'ai', 1);
      state.phase = 'play';
      applyLeaks(state, 'player');
    }
  }
}

// The Glazier (AI) — 4 decision rules, scored together:
// 1) Shatter first: a play that shatters a player card this turn scores +30.
// 2) Save itself: playing its own cracked card scores +6 per crack on it (playing saves it).
// 3) Light & cycle: pane match +4, house beats player's last house +3, power and crack power count.
// 4) Target: the player card closest to shattering (cracks x100 + rank), so shatters spill to neighbours.
export function aiTurn(state) {
  if (state.winner) return;
  if (!state.ai.hand.length) draw(state, 'ai', 3, 'The Glazier draws 3 — empty hand.');
  applyLeaks(state, 'ai');
  if (state.winner) return;
  const ai = state.ai, pl = state.player;
  const scored = ai.hand.map((c, i) => {
    const power = powerOf(state, c, pl.last);
    const cracks = crackPowerOf(state, c, pl.last);
    let score = power + cracks * 4 + c.cracks * 6;
    if (pl.hand.some((t) => t.cracks + cracks >= SHATTER_AT)) score += 30;
    if (c.pane === state.pane) score += 4;
    if (pl.last && houseOf(c).beats === pl.last.house) score += 3;
    return { i, c, power, cracks, score };
  });
  const pick = scored.sort((a, b) => b.score - a.score)[0];
  playCard(state, 'ai', pick.i);
  let tIdx = 0, best = -1;
  pl.hand.forEach((t, i) => { const v = t.cracks * 100 + t.rank; if (v > best) { best = v; tIdx = i; } });
  crackTarget(state, tIdx);
}

// Full AI-vs-AI / scripted simulation used by headless tests to prove win & loss are reachable.
export function simulate(seed, playerPolicy) {
  const s = newGame(seed);
  let guard = 0;
  while (!s.winner && guard++ < 500) {
    if (!s.player.hand.length) draw(s, 'player', 3, 'You draw 3 — empty hand.');
    // player turn: policy picks hand index + target index
    const mv = playerPolicy(s);
    playCard(s, 'player', mv.hand);
    crackTarget(s, mv.target);
    if (s.winner) break;
    aiTurn(s);
  }
  return s;
}
export function greedyPolicy(s) {
  // Skilled-player policy: same scoring shape as the AI (shatter, save cracked, pane, cycle, power).
  let hi = 0, best = -1;
  s.player.hand.forEach((c, i) => {
    const cracks = crackPowerOf(s, c, s.ai.last);
    let v = powerOf(s, c, s.ai.last) + cracks * 4 + c.cracks * 6;
    if (s.ai.hand.some((t) => t.cracks + cracks >= SHATTER_AT)) v += 30;
    if (c.pane === s.pane) v += 4;
    if (s.ai.last && houseOf(c).beats === s.ai.last.house) v += 3;
    if (v > best) { best = v; hi = i; }
  });
  let ti = 0; best = -1;
  s.ai.hand.forEach((t, i) => { const v = t.cracks * 100 + t.rank; if (v > best) { best = v; ti = i; } });
  return { hand: hi, target: ti };
}
export function weakestPolicy(s) {
  let hi = 0, best = 1e9;
  s.player.hand.forEach((c, i) => { const v = powerOf(s, c, s.ai.last) - c.cracks * 5; if (v < best) { best = v; hi = i; } });
  let ti = 0; best = 1e9;
  s.ai.hand.forEach((t, i) => { const v = t.cracks * 100 + t.rank; if (v < best) { best = v; ti = i; } });
  return { hand: hi, target: ti };
}
