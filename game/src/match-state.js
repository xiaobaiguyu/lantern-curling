// match-state.js — ends, hammer, throw order and the scoreboard.
// Simplified but real curling: 6 stones a side per end, 4 ends, the
// team that did not score takes the hammer (last stone) next end, a
// blank end keeps the hammer where it is, a tie plays an extra end.

import { SHEET, makeStone } from './stone-physics.js';

export const ENDS = 4;
export const STONES_PER_END = 6;   // per team
export const TEAMS = {
  red: { id: 'red', name: 'LANTERN RED', short: 'RED', color: '#e23b3b', dark: '#8f1d1d' },
  blue: { id: 'blue', name: 'GLACIER BLUE', short: 'BLUE', color: '#2b6fe2', dark: '#17407f' },
};
export const other = (t) => (t === 'red' ? 'blue' : 'red');

export function newMatch() {
  return {
    phase: 'title',        // title | aim | charge | sliding | aiAim | endScore | matchOver
    end: 1,
    extraEnd: false,
    hammer: 'red',         // the player starts with last stone
    score: { red: 0, blue: 0 },
    endScores: [],         // [{red, blue}] per finished end
    stones: [],            // stones in play this end
    thrown: { red: 0, blue: 0 },
    turn: 'blue',          // who throws next (non-hammer leads)
    active: null,          // stone currently sliding
    lastResult: null,      // scoreEnd() of the finished end
    winner: null,
    message: '',
    banner: '', bannerSub: '', bannerT: 0,
    aimAngle: 0, aimSpin: 1, power: 0,
    sweepEnergy: 1, sweeping: false,
    aiTimer: 0, aiPlan: null,
    time: 0,
  };
}

export function startEnd(m) {
  m.stones = [];
  m.thrown = { red: 0, blue: 0 };
  m.active = null;
  m.lastResult = null;
  m.turn = other(m.hammer);
  m.phase = m.turn === 'red' ? 'aim' : 'aiAim';
  m.aiTimer = 0; m.aiPlan = null;
  m.aimAngle = 0; m.power = 0; m.sweepEnergy = 1;
  m.banner = m.extraEnd ? 'EXTRA END' : `END ${m.end}`;
  m.bannerSub = `${TEAMS[m.hammer].name} has the hammer — last stone`;
  m.bannerT = 2.2;
}

export function stonesLeft(m, team) {
  return STONES_PER_END - m.thrown[team];
}

export function endFinished(m) {
  return m.thrown.red >= STONES_PER_END && m.thrown.blue >= STONES_PER_END;
}

// Put the next stone on the hack for `team` and hand it back.
export function placeStone(m, team) {
  const s = makeStone(team, SHEET.hackX, SHEET.centerY);
  m.stones.push(s);
  m.thrown[team]++;
  m.active = s;
  return s;
}

// After a stone comes to rest: hog-line rule, then whose throw is next.
export function settleStone(m) {
  const s = m.active;
  if (s && !s.out && !s.touched && s.x + 16 < SHEET.hogX) {
    s.out = true;                       // never crossed the hog line
    m.message = 'Hogged — short of the hog line, stone removed';
  } else if (s && s.out) {
    m.message = 'Out of play';
  } else {
    m.message = '';
  }
  m.active = null;
  m.sweeping = false;
  if (endFinished(m)) return 'score';
  m.turn = other(m.turn);
  m.phase = m.turn === 'red' ? 'aim' : 'aiAim';
  m.aiTimer = 0; m.aiPlan = null;
  m.aimAngle = 0; m.power = 0;
  return 'next';
}

// Bank the end's points and decide what happens next.
// Returns 'nextEnd' | 'extraEnd' | 'matchOver'.
export function bankEnd(m, result) {
  m.lastResult = result;
  const row = { red: 0, blue: 0 };
  if (result.team) {
    row[result.team] = result.points;
    m.score[result.team] += result.points;
    m.hammer = other(result.team);     // scored? other side gets hammer
  }
  m.endScores.push(row);
  const played = m.endScores.length;
  if (played >= ENDS) {
    if (m.score.red === m.score.blue) {
      m.extraEnd = true;
      m.end = played + 1;
      return 'extraEnd';
    }
    m.winner = m.score.red > m.score.blue ? 'red' : 'blue';
    return 'matchOver';
  }
  m.end = played + 1;
  return 'nextEnd';
}
