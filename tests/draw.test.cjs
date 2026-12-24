const { test } = require('node:test');
const assert = require('node:assert/strict');
const game = require('../game.js');

const players = n => Array.from({ length: n }, (_, id) => String(id));
const key = ids => [...ids].sort().join('');

for (const [size, length, quartets, coverage] of [
  [4, 3, 1, 3], [5, 5, 5, 5], [6, 15, 15, 9], [7, 35, 35, 11], [8, 14, 14, 14]
]) {
  test('Balanced draw for ' + size + ' players, including saved games', () => {
    let state = game.create(players(size), 1, 21);
    game.record(state, 12);
    for (let i = 1; i < 100; i++) {
      state = JSON.parse(JSON.stringify(state));
      game.upgrade(state);
      const before = JSON.stringify(state.rounds);
      game.addRounds(state, 1);
      assert.equal(JSON.stringify(state.rounds.slice(0, i)), before);
    }
    const played = Array(size).fill(0);
    let previous;
    for (const { teams } of state.rounds) {
      const ids = teams.flat();
      assert.equal(new Set(ids).size, 4);
      if (previous && size < 8) assert.equal(new Set([...previous, ...ids]).size, size);
      previous = ids;
      ids.forEach(id => played[id]++);
      assert.ok(Math.max(...played) - Math.min(...played) <= 1);
    }
    for (let start = 0; start + length <= 100; start += length) {
      const rounds = state.rounds.slice(start, start + length);
      assert.equal(new Set(rounds.map(r => key(r.teams.flat()))).size, quartets);
      const early = rounds.slice(0, coverage).flatMap(r => r.teams.map(key));
      assert.equal(new Set(early).size, size * (size - 1) / 2);
      for (let a = 0; a < size; a++) {
        for (let b = a + 1; b < size; b++) {
          const together = team => team.includes(a) && team.includes(b);
          const partners = rounds.filter(r => r.teams.some(together)).length;
          const opponents = rounds.filter(r => together(r.teams.flat())).length - partners;
          const average = 4 * length / (size * (size - 1));
          assert.ok(Math.abs(partners - average) < 1);
          assert.ok(Math.abs(opponents - 2 * average) < 1);
        }
      }
    }
  });
}

test('Six players get every quartet six or seven times in 100 rounds', () => {
  const counts = new Map();
  for (const round of game.create(players(6), 100).rounds) {
    const group = key(round.teams.flat());
    counts.set(group, (counts.get(group) || 0) + 1);
  }
  assert.equal(counts.size, 15);
  for (const n of counts.values()) assert.ok(n === 6 || n === 7);
});
