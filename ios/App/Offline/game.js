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

  // Each row is a balanced draw on numbered seats. 0415 means 0+4 vs 1+5.
  // Shuffle the people occupying the seats, keeping the order of games intact.
  const draws = {
    4: '0123 0213 0312',
    5: '1234 0324 0413 0214 0123',
    6: '2345 0415 0213 1435 0325 0124 1235 0524 0134 1425 0423 0513 1234 0345 0215',
    7: '3645 0216 2435 0615 1234 0456 0123 2546 0314 0526 1346 0125 2634 0315 ' +
       '0624 1345 0236 1456 0523 0416 1235 0346 1526 0234 1635 0425 0613 1245 ' +
       '0536 0124 2356 0514 1236 0345 1426',
    8: '0123 4567 0415 2637 0617 2435 0246 1357 0527 1436 0734 1625 0356 1247'
  };

  function drawSeats(ids, rounds, pattern, random) {
    if (!rounds.length) return shuffle(ids, random);
    const previous = rounds[rounds.length - 1].teams.flat();
    const rested = ids.filter(id => !previous.includes(id));
    const key = team => [...team].sort().join('');
    const lastTeams = rounds[rounds.length - 1].teams.map(key);
    const history = new Map();
    for (const { teams } of rounds) {
      for (const group of [...teams, teams.flat()]) {
        history.set(key(group), (history.get(key(group)) || 0) + 1);
      }
    }

    // Keep breaks apart across draws. With eight, a new quartet must
    // share players with the preceding one to change opponents.
    let best;
    let lowest = Infinity;
    for (let attempt = 0; attempt < 32; attempt++) {
      let seats = shuffle(ids, random);
      if (ids.length < 8) {
        const returning = shuffle(previous, random);
        const bench = returning.splice(0, rested.length);
        const starters = shuffle([...rested, ...returning], random);
        seats = ids.map(seat => pattern[0].includes(seat) ? starters.pop() : bench.pop());
      }
      let cost = 0;
      for (const match of pattern) {
        const group = Array.from(match, seat => seats[seat]);
        cost += history.get(key(group)) || 0;
        for (const pair of [group.slice(0, 2), group.slice(2)]) {
          cost += history.get(key(pair)) || 0;
          if (match === pattern[0] && lastTeams.includes(key(pair))) cost += 100;
        }
      }
      if (cost < lowest) {
        best = seats;
        lowest = cost;
      }
    }
    return best;
  }

  const roster = (state, round) => round?.roster ?? state.roster ?? state.players.map((_, i) => i);

  // Stable player indices survive every substitution. Only the unfinished suffix is redrawn.
  function changeRoster(state, ids, random = Math.random) {
    if (state.ended || ids.length < 4 || new Set(ids).size !== ids.length ||
        ids.some(i => !Number.isInteger(i) || !state.players[i])) return false;
    const remaining = state.rounds.length - state.index;
    state.rounds.length = state.index;
    for (const round of state.rounds) round.roster ??= roster(state);
    state.roster = [...ids];
    state.segment = state.index;
    delete state.queue;
    delete state.drawStart;
    if (remaining) addRounds(state, remaining, random);
    return true;
  }

  function extendRoster(state, count, random) {
    const ids = state.roster;
    const start = state.segment;
    const local = { players: ids.map(i => state.players[i]), rounds: state.rounds.slice(start).map(r =>
      ({ teams: r.teams.map(team => team.map(i => ids.indexOf(i))) })), queue: state.queue, drawStart: state.drawStart };
    // Compare balanced templates using prior partners, opponents and rest.
    if (!local.rounds.length && start && draws[ids.length]) {
      const pairs = new Map(), debt = new Map(ids.map(i => [i, 0]));
      const key = (a,b) => [Math.min(a,b), Math.max(a,b)].join(':');
      for (const r of state.rounds) {
        const playing = r.teams.flat();
        for (const i of ids) if (r.roster.includes(i))
          debt.set(i, debt.get(i) + 4 / r.roster.length - Number(playing.includes(i)));
        for (const [a,b] of r.teams) pairs.set(key(a,b), (pairs.get(key(a,b)) || 0) + 1);
      }
      const last = state.rounds.at(-1).teams.flat();
      const pattern = draws[ids.length].split(' ');
      let best = Infinity;
      for (let k = 0; k < 48; k++) {
        const seats = shuffle(ids.map((_,i) => i), random);
        let cost = 0;
        for (const [n, match] of pattern.slice(0,count).entries()) {
          const group = Array.from(match, seat => ids[seats[seat]]);
          if (!n) for (const i of group) cost += (last.includes(i) ? 10 : 0) - 6 * debt.get(i);
          for (const [a,b] of [group.slice(0,2),group.slice(2)])
            cost += (pairs.get(key(a,b)) || 0) / (n+1);
        }
        if (cost < best) { best = cost; local.queue = seats; local.drawStart = 0; }
      }
    }
    const before = local.rounds.length;
    while (count > 0) {
      addRounds(local, Math.min(count,maxRounds),random);
      count -= maxRounds;
    }
    state.queue = local.queue;
    state.drawStart = local.drawStart;
    for (const round of local.rounds.slice(before))
      state.rounds.push({ teams: round.teams.map(t => t.map(i => ids[i])), score: null });
    return true;
  }

  function addRounds(state, count, random = Math.random) {
    if (state.ended || !validRoundCount(count)) return false;
    if (state.roster) return extendRoster(state,count,random);
    const { players, rounds } = state;
    const playerIds = players.map((_, index) => index);
    const roundsPerCycle = rotation(players.length);
    const pattern = draws[players.length]?.split(' ');
    if (pattern) {
      // Old saves can end partway through an equal-play group. Finish it
      // by giving priority to the least active players.
      if (!Number.isInteger(state.drawStart) || state.drawStart < 0 || state.drawStart > rounds.length) {
        state.drawStart = null;
      }
      while (count && state.drawStart == null && rounds.length % roundsPerCycle) {
        const played = playerIds.map(() => 0);
        for (const round of rounds) round.teams.flat().forEach(id => played[id]++);
        const last = rounds[rounds.length - 1].teams.flat();
        const [a, b, c, d] = shuffle(playerIds, random).sort((a, b) =>
          played[a] - played[b] || Number(last.includes(a)) - Number(last.includes(b)));
        rounds.push({ teams: [[a, b], [c, d]], score: null });
        count--;
      }
      while (count-- > 0) {
        if (state.drawStart == null || rounds.length - state.drawStart >= pattern.length || !state.queue) {
          state.queue = drawSeats(playerIds, rounds, pattern, random);
          state.drawStart = rounds.length;
        }
        const match = pattern[rounds.length - state.drawStart];
        const [a, b, c, d] = Array.from(match, seat => state.queue[seat]);
        rounds.push({ teams: shuffle([[a, b], [c, d]], random), score: null });
      }
      return true;
    }
    const pairCounts = new Map();
    const key = ([a, b]) => a < b ? a + ':' + b : b + ':' + a;
    const countPair = pair => pairCounts.set(key(pair), (pairCounts.get(key(pair)) ?? 0) + 1);
    rounds.forEach(round => round.teams.forEach(countPair));

    for (let added = 0; added < count; added++) {
      const position = rounds.length % roundsPerCycle;
      if (!state.queue || position === 0) {
        state.queue = shuffle(playerIds, random);
      }
      const queue = state.queue;
      const [a, b, c, d] = Array.from({ length: 4 }, (_, offset) =>
        queue[(position * 4 + offset) % queue.length]);
      const options = [[[a, c], [b, d]], [[a, d], [b, c]], [[a, b], [c, d]]];
      const pairCost = pair => pairCounts.get(key(pair)) ?? 0;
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
    const eligible = rows.filter(r => r.played || roster(state).includes(r.id));
    eligible.sort((a, b) => b.points - a.points || a.name.localeCompare(b.name, 'ru'));
    return eligible.map((row, index) => ({
      ...row,
      place: index && row.points === eligible[index - 1].points
        ? eligible.findIndex(other => other.points === row.points) + 1 : index + 1
    }));
  }

  const game = { roster, changeRoster, defaultPoints, pointOptions, pointsFor, maxRounds, validRoundCount, create, addRounds, current, record, end, upgrade, standings };
  if (typeof module === 'object' && module.exports) module.exports = game;
  else globalThis.PadelGame = game;
})();
