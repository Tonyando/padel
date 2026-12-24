'use strict';

const game = globalThis.PadelGame;
const app = document.querySelector('#app');
const storageKey = 'padel-club-v1';
const native = window.webkit?.messageHandlers;
let data = { players: [], roundCount: '', gameDate: '', points: game.defaultPoints, activeGames: [], archive: [] };
let saved = !window.PadelNativeStorageUnavailable;
let tab = 'score';
let screen = 'home';
let archiveIndex = 0;
const help = document.querySelector('#help');
const backupFile = document.querySelector('#backup-file');
const backupStatus = document.querySelector('#backup-status');
const displayDate = new Intl.DateTimeFormat('ru', { dateStyle: 'long', timeZone: 'UTC' });
const displayFinish = new Intl.DateTimeFormat('ru', { dateStyle: 'short', timeStyle: 'short' });

try {
  const payload = window.PadelNativeInitialState;
  const previous = native?.padelSave
    ? (payload ? JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(payload), ch => ch.charCodeAt(0)))) : null)
    : JSON.parse(localStorage.getItem(storageKey));
  if (previous) {
    data = {
      players: previous.players,
      roundCount: previous.roundCount ?? '',
      gameDate: previous.gameDate ?? '',
      points: game.pointOptions.includes(previous.points) ? previous.points : game.defaultPoints,
      activeGames: previous.activeGames ?? (previous.session
        ? [{ date: null, session: previous.session, scoreDraft: previous.scoreDraft ?? '' }] : []),
      archive: previous.archive ?? []
    };
  }
} catch {
  saved = false;
}

function save() {
  try {
    if (native?.padelSave) {
      native.padelSave.postMessage(JSON.stringify(data));
      return;
    }
    localStorage.setItem(storageKey, JSON.stringify(data));
    saved = true;
  } catch {
    saved = false;
  }
}

function archiveSession(finishedAt) {
  const { date, session } = data.activeGames.shift();
  data.archive.unshift({ date, finishedAt, session });
  save();
}

function escapeHtml(value) {
  const characters = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  return String(value).replace(/[&<>"']/g, character => characters[character]);
}

const h = escapeHtml;
const action = (name, label, style = 'quiet', extra = '') =>
  '<button type="button" class="' + style + '" data-action="' + name + '" ' + extra + '>' + label + '</button>';
const readRoundCount = value => /^\d{1,3}$/.test(value) && game.validRoundCount(Number(value))
  ? Number(value) : null;
const validDate = value => /^\d{4}-\d{2}-\d{2}$/.test(value) &&
  Number.isFinite(Date.parse(value)) && new Date(value).toISOString().slice(0, 10) === value;
const dateLabel = value => validDate(value) ? displayDate.format(new Date(value)) : 'Дата неизвестна';
const canStart = () => data.players.length >= 4 && readRoundCount(data.roundCount) !== null && validDate(data.gameDate);
const teamNames = (state, team) => team.map(id => h(state.players[id])).join(' и ');
const splitScore = (value, total) => /^\d{1,2}$/.test(value) && Number(value) <= total
  ? Number(value) : null;
const resting = (state, round) => {
  const active = new Set(round.teams.flat());
  return state.players.filter((_, id) => !active.has(id)).map(h).join(', ');
};

function home() {
  return `
    <section class="hero">
      <div class="hero-copy"><h1>Падел <span>Американо</span></h1>
        <p>Жеребьёвка и счёт для одного корта.</p></div>
      <img class="court-photo" src="./court.webp" alt="" width="960" height="640" fetchpriority="high">
    </section>
    <div class="home-actions">
      ${action('home-start', 'Начать игру', 'primary')}
      ${action('resume', 'Продолжить игру', 'quiet', data.activeGames.length ? '' : 'disabled')}
      ${action('archive', 'Архив событий')}
    </div>
    <p class="home-rules"><a href="./rules.html">Правила падела</a></p>
  `;
}

function setup() {
  const count = data.players.length;
  const roster = data.players.map((name, index) => '<li><span class="player-avatar" aria-hidden="true">' +
    h(Array.from(name)[0].toLocaleUpperCase('ru')) + '</span><span class="player-name">' + h(name) + '</span>' +
    action('remove-' + index, '×', 'remove', 'aria-label="Удалить ' + h(name) + '"') + '</li>').join('');

  return `
    <h1>Подготовка игры</h1>
    <div class="panel setup-date">
      <label for="game-date">Дата игры</label>
      <input id="game-date" type="date" max="9999-12-31" required value="${h(data.gameDate)}">
    </div>
    <div class="setup-grid">
      <section class="panel roster-panel">
        <div class="heading"><h2>Игроки</h2><span class="badge">${count} · минимум 4</span></div>
        <form class="entry" id="entry">
          <label for="player">Имя игрока</label>
          <div class="entry-row">
            <input id="player" placeholder="Например, Анна" maxlength="40" required autocomplete="off">
            <button class="quiet" type="submit">Добавить</button>
          </div>
        </form>
        <p class="error" id="error" role="status"></p>
        <ul class="roster">${roster}</ul>
      </section>
      <section class="panel settings-panel">
        <h2>Настройки игры</h2>
        <div class="settings">
          <label for="initial-round-count">Количество раундов</label>
          <input id="initial-round-count" inputmode="numeric" autocomplete="off" placeholder="Например, 7"
            aria-describedby="round-note" value="${h(data.roundCount)}">
          <p class="note" id="round-note">От 1 до ${game.maxRounds} раундов.</p>
        </div>
        <div class="settings">
          <label for="round-points">Очков на обе пары</label>
          <select id="round-points">
            ${game.pointOptions.map(points => '<option' + (data.points === points ? ' selected' : '') + '>' + points + '</option>').join('')}
          </select>
        </div>
        ${action('start', 'Провести жеребьёвку', 'primary wide', canStart() ? '' : 'disabled')}
      </section>
    </div>
  `;
}

function score(state, scoreDraft) {
  const round = game.current(state);
  if (!round) {
    const title = state.ended ? 'Игра окончена' : 'Все раунды сыграны';
    const detail = state.ended ? 'Сыграно раундов — ' + state.index + '.' :
      'Добавьте раунды или закончите игру, чтобы увидеть итоги.';
    return '<section class="panel completion"><h1>' + title + '</h1><p class="note">' + detail + '</p></section>';
  }

  const bench = resting(state, round);
  const total = game.pointsFor(state);
  const draft = splitScore(scoreDraft, total);
  return `
    <h1>Счёт</h1>
    <div class="meta"><span class="badge">Раунд ${state.index + 1} из ${state.rounds.length}</span><span>Очков на обе пары — ${total}</span></div>
    <form id="round-score">
      <div class="teams">
        <article class="side">
          <label class="muted" for="first-score">Очки пары 1</label>
          <p class="team-name">${teamNames(state, round.teams[0])}</p>
          <input class="score-input" id="first-score" inputmode="numeric" pattern="[0-9]{1,2}"
            maxlength="2" placeholder="—" autocomplete="off" value="${h(scoreDraft)}" required>
        </article>
        <article class="side">
          <span class="muted" id="second-label">Очки пары 2</span>
          <p class="team-name">${teamNames(state, round.teams[1])}</p>
          <output class="score-input" for="first-score" aria-labelledby="second-label" id="second-score">${draft === null ? '—' : total - draft}</output>
        </article>
      </div>
      <p class="note">Введите итог пары 1. Очки пары 2 появятся автоматически.</p>
      <p class="error" id="score-error" role="status"></p>
      <button class="primary wide" type="submit">Сохранить результат раунда</button>
    </form>
    <section class="panel rest"><strong>Отдыхают</strong><span class="muted">${bench || 'Все игроки на корте'}</span></section>
  `;
}

function table(state) {
  const rows = game.standings(state).map(row =>
    `<tr><td>${row.place}</td><td>${h(row.name)}</td><td>${row.played}</td><td>${row.wins}</td><td>${row.points}</td></tr>`).join('');
  return `<h1>${state.ended ? 'Итоги игры' : 'Таблица'}</h1><p class="note">Сыграно раундов — ${state.index}. При равных очках игроки делят место.</p>
    <div class="panel scroll"><table aria-label="Личный зачёт">
      <thead><tr><th scope="col">№</th><th scope="col">Игрок</th><th scope="col">Игры</th><th scope="col">Победы</th><th scope="col">Очки</th></tr></thead>
      <tbody>${rows}</tbody></table></div>`;
}

function schedule(state) {
  return '<h1>' + (state.ended ? 'Раунды' : 'Сейчас играют') + '</h1><div class="schedule">' + state.rounds.map((round, index) => {
    const status = index < state.index ? round.score.join(' : ') : state.ended ? 'Не сыгран' :
      index === state.index ? 'Текущий' : 'Ожидает';
    const bench = resting(state, round);
    return `<article ${!state.ended && index === state.index ? 'class="active"' : ''}>
      <div class="heading"><strong>Раунд ${index + 1}</strong><span class="muted">${status}</span></div>
      <small>${teamNames(state, round.teams[0])} · ${teamNames(state, round.teams[1])}</small>
      ${bench ? '<small>Отдыхают — ' + bench + '</small>' : ''}
    </article>`;
  }).join('') + '</div>';
}

function archive() {
  const events = data.archive.map(({ date, finishedAt, session }, index) => {
    const finished = finishedAt ? '<span>Завершена ' + displayFinish.format(finishedAt) + '</span>' : '';
    const summary = 'Игроков: ' + session.players.length + ' · Сыграно раундов: ' + session.index;
    return '<li>' + action('event-' + index,
      '<strong>' + dateLabel(date) + '</strong><span>' + summary + '</span>' + finished, 'archive-entry') + '</li>';
  }).join('');
  return '<h1>Архив событий</h1>' + (events ? '<ul class="archive-list">' + events + '</ul>' :
    '<p class="panel archive-empty">Завершённых игр пока нет.</p>');
}

function match({ session, date, scoreDraft }, archived) {
  const tabs = [['table', 'Таблица'], ['schedule', archived ? 'Раунды' : 'Сейчас играют']];
  if (!archived) tabs.unshift(['score', 'Счёт']);
  return '<nav class="tab-strip" aria-label="Разделы игры">' +
    tabs.map(([id, label]) => action(id, label, '', id === tab ? 'aria-current="page"' : '')).join('') +
    '</nav><p class="match-date muted">' + dateLabel(date) + '</p>' +
    ({ score, table, schedule })[tab](session, scoreDraft) +
    '<footer class="footer">' + (archived ? action('archive', 'К архиву') :
      action('add-rounds', 'Добавить раунды') + action('end', 'Закончить игру')) +
    action('home', 'На главную') + '</footer>';
}

function render(focusAction) {
  help.hidden = screen === 'home';
  app.classList.toggle('match', ['match', 'archive', 'event'].includes(screen));
  const views = {
    home,
    setup: () => setup() + '<footer class="footer">' + action('home', 'На главную') + '</footer>',
    archive: () => archive() + '<footer class="footer">' + action('home', 'На главную') +
      action('import', 'Перенести сохранённые игры') + action('export', 'Скачать сохранённые игры') + '</footer>',
    match: () => match(data.activeGames[0], false),
    event: () => match(data.archive[archiveIndex], true)
  };
  app.innerHTML = views[screen]();
  if (!saved && !native?.padelSave) app.insertAdjacentHTML('beforeend', '<p class="error" role="status">Устройство не сохраняет игру. Держите приложение открытым до конца встречи.</p>');
  if (focusAction) app.querySelector('[data-action="' + focusAction + '"]:not(:disabled)')?.focus({ preventScroll: true });
}

function openScreen(next) {
  backupStatus.textContent = '';
  screen = next;
  render();
  window.scrollTo(0, 0);
  const heading = app.querySelector('h1');
  heading.tabIndex = -1;
  heading.focus({ preventScroll: true });
}

backupFile.addEventListener('change', async () => {
  const file = backupFile.files[0];
  if (!file) return;
  try {
    if (file.size > 5 * 1024 * 1024) throw new Error('Файл слишком большой.');
    const backup = PadelBackup.parse(await file.text());
    for (const active of backup.activeGames) game.upgrade(active.session);
    data.activeGames = PadelBackup.merge(data.activeGames, backup.activeGames);
    data.archive = PadelBackup.merge(data.archive, backup.archive)
      .sort((a, b) => (b.finishedAt ?? 0) - (a.finishedAt ?? 0));
    if (!data.players.length) data.players = backup.players;
    save();
    if (screen === 'archive') render('import');
    backupStatus.textContent = saved ? 'Игры перенесены на это устройство.' : 'Устройство не сохранило импортированные игры.';
  } catch {
    backupStatus.textContent = 'Не удалось прочитать файл. Выберите JSON-файл, выгруженный из «Падел Клуба».';
  } finally {
    backupFile.value = '';
  }
});

app.addEventListener('submit', event => {
  if (event.target.id === 'round-score') {
    event.preventDefault();
    const active = data.activeGames[0];
    const total = game.pointsFor(active.session);
    const value = splitScore(app.querySelector('#first-score').value, total);
    if (value === null || !game.record(active.session, value)) {
      app.querySelector('#score-error').textContent = 'Введите целое число от 0 до ' + total + '.';
      return;
    }
    active.scoreDraft = '';
    save();
    render('score');
    return;
  }
  if (event.target.id !== 'entry') return;
  event.preventDefault();
  const input = app.querySelector('#player');
  const name = input.value.trim().replace(/\s+/g, ' ');
  const duplicate = data.players.some(player => player.toLocaleLowerCase('ru') === name.toLocaleLowerCase('ru'));
  if (!name || duplicate) {
    app.querySelector('#error').textContent = duplicate ? 'Это имя уже есть. Добавьте, например, первую букву фамилии.' : 'Введите имя игрока.';
    input.focus();
    return;
  }
  data.players.push(name);
  save();
  render();
  app.querySelector('#player').focus({ preventScroll: true });
});

function updateGameDate(event) {
  if (event.target.id !== 'game-date' || event.target.value === data.gameDate) return;
  data.gameDate = event.target.value;
  app.querySelector('[data-action="start"]').disabled = !canStart();
  save();
}

app.addEventListener('change', event => {
  updateGameDate(event);
  if (event.target.id === 'round-points') {
    data.points = Number(event.target.value);
    save();
  }
});
app.addEventListener('input', event => {
  if (event.target.id === 'game-date') return updateGameDate(event);
  if (event.target.id === 'initial-round-count') {
    data.roundCount = event.target.value;
    const invalid = readRoundCount(data.roundCount) === null;
    event.target.setAttribute('aria-invalid', String(invalid && data.roundCount !== ''));
    app.querySelector('[data-action="start"]').disabled = !canStart();
    save();
    return;
  }
  if (event.target.id !== 'first-score') return;
  const active = data.activeGames[0];
  active.scoreDraft = event.target.value;
  const total = game.pointsFor(active.session);
  const value = splitScore(active.scoreDraft, total);
  app.querySelector('#second-score').value = value === null ? '—' : total - value;
  app.querySelector('#score-error').textContent = '';
  save();
});

const addDialog = document.querySelector('#extra-rounds');
addDialog.querySelector('#extra-form').addEventListener('submit', event => {
  event.preventDefault();
  const count = addDialog.querySelector('#round-count').valueAsNumber;
  if (!game.addRounds(data.activeGames[0].session, count)) return;
  addDialog.close();
  save();
  render(tab);
});

app.addEventListener('click', event => {
  const button = event.target.closest('[data-action]');
  if (!button || button.disabled) return;
  const name = button.dataset.action;
  const state = data.activeGames[0]?.session;
  if (name === 'export') {
    if (native?.padelExport) {
      native.padelExport.postMessage(JSON.stringify(data));
      return;
    }
    const url = URL.createObjectURL(new Blob([JSON.stringify(data)], { type: 'application/json' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'padel-club-backup.json';
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
    return;
  }
  if (name === 'import') {
    backupFile.click();
    return;
  }
  if (name === 'home' || name === 'archive') {
    openScreen(name);
    return;
  }
  if (name === 'home-start') {
    openScreen('setup');
    return;
  }
  if (name === 'resume' && state) {
    tab = 'score';
    openScreen('match');
    return;
  }
  if (name.startsWith('event-')) {
    archiveIndex = Number(name.slice(6));
    tab = 'table';
    openScreen('event');
    return;
  }
  if (name.startsWith('remove-')) data.players.splice(Number(name.slice(7)), 1);
  else if (name === 'start') {
    const count = readRoundCount(data.roundCount);
    if (!canStart()) return;
    data.activeGames.unshift({ date: data.gameDate, session: game.create(data.players, count, data.points), scoreDraft: '' });
    data.gameDate = '';
    data.roundCount = '';
    tab = 'score';
    save();
    openScreen('match');
    return;
  } else if (['score', 'table', 'schedule'].includes(name)) {
    tab = name;
    render(name);
    return;
  } else if (name === 'add-rounds') {
    addDialog.querySelector('#extra-form').reset();
    addDialog.showModal();
    return;
  } else if (name === 'end') {
    if (game.current(state) && !window.confirm('Закончить игру? В итоги войдут только сохранённые результаты.')) return;
    game.end(state);
    archiveSession(Date.now());
    archiveIndex = 0;
    tab = 'table';
    openScreen('event');
    return;
  } else return;
  save();
  render(name);
});

help.addEventListener('click', () => document.querySelector('#guide').showModal());
for (const active of data.activeGames) game.upgrade(active.session);
if (data.activeGames[0]?.session.ended) {
  data.roundCount = '';
  archiveSession(null);
}
render();
window.padelStorageResult = success => {
  saved = success;
  document.querySelector('#native-storage-warning').textContent = success ? '' :
    'Не удалось сохранить игру на телефоне. Держите приложение открытым и скачайте резервную копию через архив.';
};
window.padelExportFailed = () => {
  backupStatus.textContent = 'Не удалось создать файл резервной копии.';
};
if (!saved) window.padelStorageResult(false);
