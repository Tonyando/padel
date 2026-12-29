'use strict';

(() => {
  const isDate = value => value == null || typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value);
  const names = value => Array.isArray(value) &&
    value.every(name => typeof name === 'string' && name.trim() && name.length <= 40);
  const validSession = session => {
    const validIds = ids => Array.isArray(ids) && ids.length>=4 && new Set(ids).size===ids.length &&
      ids.every(i=>Number.isInteger(i) && i>=0 && i<session.players.length);
    if (!session || !names(session.players) || session.players.length < 4 || !Array.isArray(session.rounds) ||
        !Number.isInteger(session.index) || session.index < 0 || session.index > session.rounds.length ||
        session.roster != null && (!validIds(session.roster) || !Number.isInteger(session.segment) ||
          session.segment<0 || session.segment>session.index) ||
        session.queue != null && (!Array.isArray(session.queue) || session.queue.length !== (session.roster || session.players).length ||
          new Set(session.queue).size !== (session.roster || session.players).length ||
          !session.queue.every(id => Number.isInteger(id) && id >= 0 && id < session.queue.length))) return false;
    return session.rounds.every((round, index) => {
      if (!round || !Array.isArray(round.teams) || round.teams.length !== 2 ||
          !round.teams.every(pair => Array.isArray(pair) && pair.length === 2)) return false;
      const ids = round.teams.flat();
      const roster=round.roster ?? session.roster;
      if (roster != null && (!validIds(roster) || ids.some(i=>!roster.includes(i)))) return false;
      return new Set(ids).size === 4 && ids.every(id => Number.isInteger(id) && id >= 0 && id < session.players.length) &&
        (index >= session.index || (Array.isArray(round.score) && round.score.length === 2 &&
          round.score.every(score => Number.isInteger(score) && score >= 0 && score <= 32)));
    });
  };
  const validEntry = entry => entry && isDate(entry.date) && validSession(entry.session) &&
    (entry.finishedAt == null || Number.isFinite(entry.finishedAt) && Math.abs(entry.finishedAt) <= 8.64e15);

  function parse(text) {
    const data = JSON.parse(text);
    if (!data || !names(data.players)) throw new Error('В файле нет списка игроков.');
    const active = data.activeGames ?? (data.session ? [{ date: null, session: data.session, scoreDraft: '' }] : []);
    const archive = data.archive ?? [];
    if (!Array.isArray(active) || !Array.isArray(archive) || ![...active, ...archive].every(validEntry)) {
      throw new Error('В файле есть повреждённые игры.');
    }
    return {
      players: data.players,
      activeGames: active.filter(entry => !entry.session.ended).map(entry => ({
        date: entry.date ?? null,
        scoreDraft: /^\d{0,2}$/.test(entry.scoreDraft ?? '') ? String(entry.scoreDraft ?? '') : '',
        session: entry.session
      })),
      archive: [...archive, ...active.filter(entry => entry.session.ended)].map(entry => ({
        date: entry.date ?? null, finishedAt: entry.finishedAt ?? null, session: entry.session
      }))
    };
  }

  function merge(existing, incoming) {
    const seen = new Set(existing.map(entry => JSON.stringify(entry)));
    return existing.concat(incoming.filter(entry => {
      const key = JSON.stringify(entry);
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    }));
  }
  globalThis.PadelBackup = { parse, merge };
})();
