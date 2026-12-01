(function () {
  'use strict';

  function rotation(count) {
    return count / (count % 4 === 0 ? 4 : count % 2 === 0 ? 2 : 1);
  }

  function shuffle(list, random) {
    const result = [...list];
    for (let index = result.length - 1; index > 0; index--) {
      const other = Math.floor(random() * (index + 1));
      [result[index], result[other]] = [result[other], result[index]];
    }
    return result;
  }

  const defaultPoints = 21;
  const pointOptions = [11, 15, 16, 21, 24, 32];
  const pointsFor = state => pointOptions.includes(state.totalPoints) ? state.totalPoints : defaultPoints;
  const maxRounds = 100;
  const validRoundCount = count => Number.isInteger(count) && count >= 1 && count <= maxRounds;

  function create(players, count, totalPoints = defaultPoints, random = Math.random) {
    const names = players.map(name => name.trim());
    if (names.length < 4 || names.some(name => !name) ||
        new Set(names.map(name => name.toLocaleLowerCase('ru'))).size !== names.length ||
        !validRoundCount(count) || !pointOptions.includes(totalPoints)) {
      throw new RangeError('Проверьте имена игроков и настройки счёта.');
    }

    const state = { players: names, rounds: [], index: 0, ended: false, format: 2, totalPoints };
    addRounds(state, count, random);
    return state;
  }

  function addRounds(state, count, random = Math.random) {
    if (state.ended || !validRoundCount(count)) return false;
    const { players, rounds } = state;
    const playerIds = players.map((_, index) => index);
    const roundsPerCycle = rotation(players.length);
    const pairCounts = new Map();
    const key = ([a, b]) => a < b ? a + ':' + b : b + ':' + a;
    const countPair = pair => pairCounts.set(key(pair), (pairCounts.get(key(pair)) ?? 0) + 1);
    rounds.forEach(round => round.teams.forEach(countPair));

    for (let added = 0; added < count; added++) {
      const position = rounds.length % roundsPerCycle;
      if (!state.queue || (position === 0 && players.length !== 6)) {
        state.queue = shuffle(playerIds, random);
      }
      const queue = state.queue;
      const [a, b, c, d] = Array.from({ length: 4 }, (_, offset) =>
        queue[(position * 4 + offset) % queue.length]);
      const options = [[[a, c], [b, d]], [[a, d], [b, c]], [[a, b], [c, d]]];
      const pairCost = pair => (pairCounts.get(key(pair)) ?? 0) +
        Number(players.length === 6 && Math.floor(queue.indexOf(pair[0]) / 2) ===
          Math.floor(queue.indexOf(pair[1]) / 2)) * 0.25;
      const cost = teams => pairCost(teams[0]) + pairCost(teams[1]);
      const best = shuffle(options, random).sort((left, right) => cost(left) - cost(right))[0];
      const teams = shuffle(best, random);
      teams.forEach(countPair);
      rounds.push({ teams, score: null });
    }
    return true;
  }

  const current = state => state.ended ? undefined : state.rounds[state.index];

  function record(state, firstScore) {
    const round = current(state);
    const totalPoints = pointsFor(state);
    if (!round || !Number.isInteger(firstScore) || firstScore < 0 || firstScore > totalPoints) return false;
    round.score = [firstScore, totalPoints - firstScore];
    state.index++;
    return true;
  }

  function end(state) {
    if (state.ended) return false;
    state.ended = true;
    return true;
  }

  function upgrade(state) {
    if (state.format === 2) return;
    for (const round of state.rounds.slice(state.index)) round.score = null;
    if (state.players.length === 6 && state.rounds.length >= 3) {
      state.queue = [2, 1, 0].flatMap(index => {
        const active = state.rounds[index].teams.flat();
        return state.players.flatMap((_, id) => active.includes(id) ? [] : [id]);
      });
    }
    state.format = 2;
    state.ended = false;
  }

  function standings(state) {
    const rows = state.players.map((name, id) => ({ id, name, played: 0, wins: 0, points: 0 }));
    for (const round of state.rounds.slice(0, state.index)) {
      round.teams.forEach((team, side) => {
        for (const id of team) {
          rows[id].played++;
          rows[id].wins += Number(round.score[side] > round.score[1 - side]);
          rows[id].points += round.score[side];
        }
      });
    }
    rows.sort((a, b) => b.points - a.points || a.name.localeCompare(b.name, 'ru'));
    return rows.map((row, index) => ({
      ...row,
      place: index && row.points === rows[index - 1].points
        ? rows.findIndex(other => other.points === row.points) + 1 : index + 1
    }));
  }

  const game = { defaultPoints, pointOptions, pointsFor, maxRounds, validRoundCount, create, addRounds, current, record, end, upgrade, standings };
  if (typeof module === 'object' && module.exports) module.exports = game;
  else globalThis.PadelGame = game;
})();
