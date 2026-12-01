'use strict';

const game = globalThis.PadelGame;
const app = document.querySelector('#app');
const storageKey = 'padel-club-v1';
let data = { players: [], roundCount: '', session: null };
let saved = true;
let tab = 'score';

try {
  const previous = JSON.parse(localStorage.getItem(storageKey));
  if (previous) data = { players: previous.players, roundCount: previous.roundCount ?? '', session: previous.session };
} catch {
  saved = false;
}

function save() {
  try {
    localStorage.setItem(storageKey, JSON.stringify(data));
    saved = true;
  } catch {
    saved = false;
  }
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
const teamNames = (state, team) => team.map(id => h(state.players[id])).join(' и ');
const splitScore = value => /^\d{1,2}$/.test(value) && Number(value) <= game.totalPoints
  ? Number(value) : null;
const resting = (state, round) => {
  const active = new Set(round.teams.flat());
  return state.players.filter((_, id) => !active.has(id)).map(h).join(', ');
};

function setup() {
  const count = data.players.length;
  const valid = count >= 4 && readRoundCount(data.roundCount) !== null;
  const roster = data.players.map((name, index) => '<li><span class="player-avatar" aria-hidden="true">' +
    h(Array.from(name)[0].toLocaleUpperCase('ru')) + '</span><span class="player-name">' + h(name) + '</span>' +
    action('remove-' + index, '×', 'remove', 'aria-label="Удалить ' + h(name) + '"') + '</li>').join('');

  return `
    <section class="hero">
      <div class="hero-copy"><h1>Падел <span>Американо</span></h1>
        <p>Жеребьёвка и счёт для одного корта.</p></div>
      <img class="court-photo" src="./court.webp" alt="" width="960" height="640" fetchpriority="high">
    </section>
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
        <p class="match-rule"><strong>21</strong> очко на обе пары в каждом раунде</p>
        ${action('start', 'Провести жеребьёвку', 'primary wide', valid ? '' : 'disabled')}
      </section>
    </div>
  `;
}

function score(state) {
  const round = game.current(state);
  if (!round) {
    const title = state.ended ? 'Игра окончена' : 'Все раунды сыграны';
    const detail = state.ended ? 'Сыграно раундов — ' + state.index + '.' :
      'Добавьте раунды или закончите игру, чтобы увидеть итоги.';
    return '<section class="panel completion"><h1>' + title + '</h1><p class="note">' + detail + '</p></section>';
  }

  const bench = resting(state, round);
  return `
    <h1>Счёт</h1>
    <div class="meta"><span class="badge">Раунд ${state.index + 1} из ${state.rounds.length}</span><span>21 очко на обе пары</span></div>
    <form id="round-score">
      <div class="teams">
        <article class="side">
          <label class="muted" for="first-score">Очки пары 1</label>
          <p class="team-name">${teamNames(state, round.teams[0])}</p>
          <input class="score-input" id="first-score" inputmode="numeric" pattern="[0-9]{1,2}"
            maxlength="2" placeholder="—" autocomplete="off" required>
        </article>
        <article class="side">
          <span class="muted" id="second-label">Очки пары 2</span>
          <p class="team-name">${teamNames(state, round.teams[1])}</p>
          <output class="score-input" for="first-score" aria-labelledby="second-label" id="second-score">—</output>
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
  return '<h1>Расписание</h1><div class="schedule">' + state.rounds.map((round, index) => {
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

function render(focusAction) {
  const state = data.session;
  app.classList.toggle('match', Boolean(state));
  app.innerHTML = state
    ? '<nav class="tab-strip" aria-label="Разделы игры">' +
      [['score', 'Счёт'], ['table', 'Таблица'], ['schedule', 'Расписание']]
        .map(([id, label]) => action(id, label, '', id === tab ? 'aria-current="page"' : '')).join('') +
      '</nav>' + ({ score, table, schedule })[tab](state) +
      '<footer class="footer">' + (state.ended ? action('reset', 'Новая игра') :
        action('add-rounds', 'Добавить раунды') + action('end', 'Закончить игру')) + '</footer>'
    : setup();
  if (!saved) app.insertAdjacentHTML('beforeend', '<p class="error" role="status">Устройство не сохраняет игру. Держите приложение открытым до конца встречи.</p>');
  if (focusAction) app.querySelector('[data-action="' + focusAction + '"]:not(:disabled)')?.focus({ preventScroll: true });
}

app.addEventListener('submit', event => {
  if (event.target.id === 'round-score') {
    event.preventDefault();
    const value = splitScore(app.querySelector('#first-score').value);
    if (value === null || !game.record(data.session, value)) {
      app.querySelector('#score-error').textContent = 'Введите целое число от 0 до 21.';
      return;
    }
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

app.addEventListener('input', event => {
  if (event.target.id === 'initial-round-count') {
    data.roundCount = event.target.value;
    const invalid = readRoundCount(data.roundCount) === null;
    event.target.setAttribute('aria-invalid', String(invalid && data.roundCount !== ''));
    app.querySelector('[data-action="start"]').disabled = data.players.length < 4 || invalid;
    save();
    return;
  }
  if (event.target.id !== 'first-score') return;
  const value = splitScore(event.target.value);
  app.querySelector('#second-score').value = value === null ? '—' : game.totalPoints - value;
  app.querySelector('#score-error').textContent = '';
});

const addDialog = document.querySelector('#extra-rounds');
addDialog.querySelector('#extra-form').addEventListener('submit', event => {
  event.preventDefault();
  const count = addDialog.querySelector('#round-count').valueAsNumber;
  if (!game.addRounds(data.session, count)) return;
  addDialog.close();
  save();
  render(tab);
});

app.addEventListener('click', event => {
  const button = event.target.closest('[data-action]');
  if (!button || button.disabled) return;
  const name = button.dataset.action;
  const state = data.session;
  let focus = name;
  if (name.startsWith('remove-')) data.players.splice(Number(name.slice(7)), 1);
  else if (name === 'start') {
    const count = readRoundCount(data.roundCount);
    if (count === null || data.players.length < 4) return;
    data.session = game.create(data.players, count);
    focus = tab = 'score';
  } else if (['score', 'table', 'schedule'].includes(name)) {
    tab = name;
    render(focus);
    return;
  } else if (name === 'add-rounds') {
    addDialog.querySelector('#extra-form').reset();
    addDialog.showModal();
    return;
  } else if (name === 'end') {
    if (game.current(state) && !window.confirm('Закончить игру? В итоги войдут только сохранённые результаты.')) return;
    game.end(state);
    focus = tab = 'table';
  } else if (name === 'reset') {
    if (!window.confirm('Начать новую игру? Счёт и результаты текущей игры будут удалены. Список игроков сохранится.')) return;
    data.session = null;
    data.roundCount = '';
  } else return;
  save();
  render(focus);
});

document.querySelector('#help').addEventListener('click', () => document.querySelector('#guide').showModal());
if (data.session) {
  game.upgrade(data.session);
  if (data.session.ended) tab = 'table';
}
render();
if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
  navigator.serviceWorker.register('./sw.js').catch(() => {});
}
