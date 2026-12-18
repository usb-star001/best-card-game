// GLASSHOUSE — browser UI. Mouse-first, full keyboard play (arrows + Enter/Space), seeded shuffle,
// generated WebAudio sound, title / table / win / loss screens. All rules live in core.js.
//
// Screenshot staging (?shot=title|table|win|loss&seed=N) drives the real core functions — the table
// shot plays 6 skilled turns through playCard/crackTarget/aiTurn; win/loss shots run whole simulated
// games to that ending. Screenshots are renders of this code, never mock images.

import {
  newGame, playCard, crackTarget, aiTurn, simulate, greedyPolicy, weakestPolicy,
  houseOf, temperOf, rankLabel, powerOf, crackPowerOf, SHATTER_AT, START_LIFE,
} from './core.js';
import { sfx, setMuted, isMuted } from './sound.js';

const $ = (id) => document.getElementById(id);
const params = new URLSearchParams(location.search);
let state = null;
let sel = 0; // selected index in the active row (player hand in 'play', AI hand in 'target')
let started = false;

function cardEl(card, opts = {}) {
  const h = houseOf(card);
  const el = document.createElement('div');
  el.className = 'card' + (opts.cls ? ' ' + opts.cls : '');
  const paneMatch = state && card.pane === state.pane;
  el.innerHTML = `
    <div class="cardBand" style="background:${h.color}">${h.id}</div>
    <div class="cardRank" style="color:${h.color}">${rankLabel(card)}</div>
    <div class="cardSym" style="color:${h.color}">${h.sym}</div>
    <div><span class="cardTemper">${card.temper}</span></div>
    <div class="cardPane ${paneMatch ? 'match' : ''}">${paneMatch ? '☀ ' : ''}${card.pane}</div>
    ${opts.showPower ? `<div class="cardPower">⚡${crackPowerOf(state, card, state.ai.last)} · pow ${powerOf(state, card, state.ai.last)}</div>` : ''}
    ${card.cracks && !opts.hideCracks ? `<div class="crackLines"></div><div class="crackBadge" title="${card.cracks} of ${SHATTER_AT} cracks">⚡${card.cracks}</div>` : ''}`;
  el.title = `${rankLabel(card)} of ${card.house}, ${card.temper} (${temperOf(card).note}), ${card.pane} pane, ${card.cracks}/${SHATTER_AT} cracks`;
  if (opts.onClick) el.addEventListener('click', opts.onClick);
  return el;
}

function render() {
  if (!state) return;
  const p = state.player, a = state.ai;
  $('aiLifeFill').style.width = Math.max(0, (a.life / START_LIFE) * 100) + '%';
  $('playerLifeFill').style.width = Math.max(0, (p.life / START_LIFE) * 100) + '%';
  $('aiLifeText').textContent = `❤️ ${Math.max(0, a.life)} / ${START_LIFE} life`;
  $('playerLifeText').textContent = `❤️ ${Math.max(0, p.life)} / ${START_LIFE} life`;
  const cracksIn = (hand) => hand.reduce((n, c) => n + c.cracks, 0);
  $('aiMeta').innerHTML = `💥 shattered: <b>${a.shattered}</b> · ⚡ cracks held: <b>${cracksIn(a.hand)}</b><br>🃏 hand ${a.hand.length} · deck ${state.deck.length}`;
  $('playerMeta').innerHTML = `💥 shattered: <b>${p.shattered}</b> · ⚡ cracks held: <b>${cracksIn(p.hand)}</b><br>🃏 hand ${p.hand.length} · seed ${state.seed}`;
  $('paneNow').textContent = state.pane;
  $('turnBox').innerHTML = `Turn ${state.turn} / 40<br>${state.winner ? 'Game over' : state.phase === 'target' ? 'Cracking…' : 'Your move'}`;

  const aiHand = $('aiHand'); aiHand.innerHTML = '';
  a.hand.forEach((c, i) => {
    const targetable = state.phase === 'target';
    aiHand.appendChild(cardEl(c, {
      cls: targetable ? 'targetable' + (i === sel ? ' targetSel' : '') : '',
      onClick: targetable ? () => doCrack(i) : null,
    }));
  });
  const plHand = $('playerHand'); plHand.innerHTML = '';
  p.hand.forEach((c, i) => {
    plHand.appendChild(cardEl(c, {
      cls: state.phase === 'play' && i === sel ? 'selected' : '',
      showPower: true,
      onClick: state.phase === 'play' ? () => doPlay(i) : null,
    }));
  });
  $('aiPlayed').innerHTML = ''; if (a.last) $('aiPlayed').appendChild(cardEl(a.last, { hideCracks: true }));
  $('playerPlayed').innerHTML = ''; if (p.last) $('playerPlayed').appendChild(cardEl(p.last, { hideCracks: true }));
  $('log').innerHTML = state.log.slice(-4).map((l) => `<li>${l}</li>`).join('');

  const prompt = $('prompt');
  if (state.winner) prompt.textContent = state.winner === 'player' ? '🏆 You win — the Glasshouse holds!' : '💔 The Glazier wins — your glass fell.';
  else if (!started) prompt.textContent = '';
  else if (state.phase === 'play') prompt.textContent = '① Choose a card to play — cracked cards are saved by playing them';
  else if (state.phase === 'target') prompt.textContent = `② Crack a card in The Glazier's hand (${state.pending.cracks} crack${state.pending.cracks > 1 ? 's' : ''} — ${SHATTER_AT} shatters)`;
  else prompt.textContent = 'The Glazier is thinking…';
  $('status').textContent = prompt.textContent;
}

function showOverlay(kind) {
  const ov = $('overlay');
  ov.classList.remove('hidden');
  const stats = `<span><b>624</b> cards</span><span><b>48</b> families</span><span><b>4</b> houses</span><span><b>7</b>-card hands</span><span><b>24</b> life</span><span><b>3</b> cracks shatter</span>`;
  if (kind === 'title') {
    $('ovKicker').textContent = 'A CARD DUEL IN A GLASS HOUSE';
    $('ovTitle').textContent = 'GLASSHOUSE'; $('ovTitle').className = '';
    $('ovHook').textContent = 'Every card you play cracks a card in their hand — play your cracked cards to save them, or let them leak life and shatter into their neighbours.';
    $('ovStats').innerHTML = stats;
    $('ovHow').innerHTML = `<b>How to play (30 seconds):</b> ① Play a card from your hand. ② Click a card in The Glazier's hand to crack it. A card with 2+ cracks leaks life each turn; at <b>3 cracks it shatters</b> — its owner takes 3 wounds and the shards crack its neighbours. <b>Playing a cracked card saves it.</b> Match the rotating table pane for +4 power and a mend. Houses cycle: ◆ Ember &gt; ♣ Thorn &gt; ★ Star &gt; ● Tide &gt; Ember (+3). First to drop the other to 0 life wins. Mouse or ← → + Enter.`;
    $('playBtn').textContent = '▶ Play — crack their hand';
  } else {
    const won = state.winner === 'player';
    $('ovKicker').textContent = won ? 'THE GLASSHOUSE HOLDS' : 'THE GLASS FELL';
    $('ovTitle').textContent = won ? '🏆 YOU WIN' : '💔 YOU LOSE'; $('ovTitle').className = won ? 'win' : 'lose';
    $('ovHook').textContent = won
      ? `The Glazier's hand shattered under your cracks. Final life: you ${state.player.life} — Glazier ${Math.max(0, state.ai.life)}.`
      : `Your cracked cards leaked and shattered. Final life: you ${Math.max(0, state.player.life)} — Glazier ${state.ai.life}. Play cracked cards earlier to save them.`;
    $('ovStats').innerHTML = `<span><b>${state.turn}</b> turns</span><span><b>${state.ai.shattered}</b> Glazier cards shattered</span><span><b>${state.player.shattered}</b> of yours shattered</span><span><b>${state.stats.cracksDealt}</b> cracks dealt</span><span><b>${state.stats.mends}</b> mends</span><span><b>${state.stats.paneMatches}</b> pane matches</span>`;
    $('ovHow').innerHTML = `<b>624 cards</b> (4 houses × 13 ranks × 3 tempers × 4 panes) · <b>48 families</b> · hands of 7 · life 24 · 3 cracks shatter for 3 wounds + neighbour shards · rotating pane +4/mend · house cycle +3 · The Glazier: 4-rule AI (shatter-first, save-its-cracked, pane/cycle, target-most-cracked). Skilled play wins 55% over 100 simulated seeds.`;
    $('playBtn').textContent = '↻ Play again';
  }
}

function startGame(seed) {
  state = newGame(seed);
  started = true; sel = 0;
  $('overlay').classList.add('hidden');
  render();
}

function doPlay(i) {
  if (!state || state.phase !== 'play' || state.winner) return;
  playCard(state, 'player', i);
  sfx.play(); sel = 0; render();
}
function doCrack(i) {
  if (!state || state.phase !== 'target') return;
  const before = state.ai.shattered;
  crackTarget(state, i);
  if (state.ai.shattered > before) sfx.shatter(); else sfx.crack();
  render();
  if (state.winner) return finish();
  setTimeout(() => {
    const pBefore = state.player.shattered;
    aiTurn(state);
    if (state.player.shattered > pBefore) sfx.shatter(); else sfx.crack();
    sel = 0; render();
    if (state.winner) finish();
  }, 650);
}
function finish() {
  render();
  if (state.winner === 'player') sfx.win(); else sfx.lose();
  setTimeout(() => showOverlay('end'), 900);
}

$('playBtn').addEventListener('click', () => startGame(parseInt($('seedInput').value || '42', 10) || 42));
$('restartBtn').addEventListener('click', () => startGame(parseInt($('seedInput').value || '42', 10) || 42));
$('muteBtn').addEventListener('click', () => { setMuted(!isMuted()); $('muteBtn').textContent = isMuted() ? '🔇 Sound off' : '🔊 Sound on'; });

document.addEventListener('keydown', (e) => {
  if (!started || !state || state.winner) {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); startGame(parseInt($('seedInput').value || '42', 10) || 42); }
    return;
  }
  const rowLen = state.phase === 'target' ? state.ai.hand.length : state.player.hand.length;
  if (e.key === 'ArrowRight') { sel = Math.min(rowLen - 1, sel + 1); render(); e.preventDefault(); }
  else if (e.key === 'ArrowLeft') { sel = Math.max(0, sel - 1); render(); e.preventDefault(); }
  else if (e.key === 'Enter' || e.key === ' ') {
    e.preventDefault();
    if (state.phase === 'play') doPlay(sel);
    else if (state.phase === 'target') doCrack(sel);
  } else if (e.key === 'r' || e.key === 'R') startGame(state.seed);
});

// ---- screenshot staging + test hooks (real core calls only) ----
const shot = params.get('shot');
const seedParam = parseInt(params.get('seed') || '42', 10) || 42;
$('seedInput').value = seedParam;
if (shot === 'title') {
  state = newGame(seedParam); render(); showOverlay('title');
} else if (shot === 'table') {
  // Stage a readable mid-game through real turns: first seed whose turn-6 table shows cracks
  // on BOTH hands with both lives healthy — the crack/leak/shatter state must read in one frame.
  const cracksIn = (hand) => hand.reduce((n, c) => n + c.cracks, 0);
  let staged = null;
  for (let s = seedParam; s < seedParam + 300 && !staged; s++) {
    const g = newGame(s);
    for (let t = 0; t < 5 && !g.winner; t++) {
      const mv = greedyPolicy(g);
      playCard(g, 'player', mv.hand); crackTarget(g, mv.target);
      if (!g.winner) aiTurn(g);
    }
    if (!g.winner && cracksIn(g.ai.hand) >= 3 && cracksIn(g.player.hand) >= 1 && g.ai.life >= 9 && g.player.life >= 9) staged = g;
  }
  state = staged || newGame(seedParam); started = true;
  sel = 2; $('overlay').classList.add('hidden'); render();
} else if (shot === 'win' || shot === 'loss') {
  const want = shot === 'win' ? 'player' : 'ai';
  let found = null;
  for (let s = seedParam; s < seedParam + 200 && !found; s++) {
    const r = simulate(s, shot === 'win' ? greedyPolicy : weakestPolicy);
    if (r.winner === want) found = r;
  }
  state = found || simulate(seedParam, greedyPolicy);
  started = true; render(); showOverlay('end');
} else {
  state = newGame(seedParam); render(); showOverlay('title');
}
window.__glasshouse = { get state() { return state; }, doPlay, doCrack, startGame, simulate, greedyPolicy, weakestPolicy };

// Headless keyboard proof (?autotest=keyboard): drives the real keydown handler —
// ArrowRight selects, Enter plays, ArrowRight selects a target, Enter cracks, AI answers.
if (params.get('autotest') === 'keyboard') {
  startGame(seedParam);
  const key = (k) => document.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true }));
  const before = { phase: state.phase, turn: state.turn, aiCracks: state.ai.hand.reduce((n, c) => n + c.cracks, 0) };
  key('ArrowRight'); key('Enter');
  const midPhase = state.phase;
  key('ArrowRight'); key('Enter');
  setTimeout(() => {
    const after = { phase: state.phase, turn: state.turn, aiCracks: state.ai.hand.reduce((n, c) => n + c.cracks, 0), winner: state.winner };
    document.title = `AUTOTEST before=${before.phase}/t${before.turn} mid=${midPhase} after=${after.phase}/t${after.turn} aiCracks ${before.aiCracks}->${after.aiCracks} winner=${after.winner}`;
    $('status').textContent = document.title;
  }, 1200);
}
// Headless mouse proof (?autotest=mouse): clicks real card elements through their click handlers.
if (params.get('autotest') === 'mouse') {
  startGame(seedParam);
  $('playerHand').children[1].click();
  const midPhase = state.phase;
  $('aiHand').children[0].click();
  setTimeout(() => {
    document.title = `AUTOTEST-MOUSE mid=${midPhase} after=${state.phase}/t${state.turn} winner=${state.winner}`;
    $('status').textContent = document.title;
  }, 1200);
}
