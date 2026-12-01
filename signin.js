'use strict';

const form = document.querySelector('#login');
const phrase = document.querySelector('#phrase');
const submit = form.querySelector('button');
const status = document.querySelector('#status');

function showStatus(message, error = false) {
  status.textContent = message;
  status.toggleAttribute('data-error', error);
}

function askWorker(worker, message, timeout = 15000) {
  return new Promise((resolve, reject) => {
    const channel = new MessageChannel();
    const timer = setTimeout(() => {
      channel.port1.close();
      reject(new Error('No response'));
    }, timeout);
    channel.port1.onmessage = event => {
      clearTimeout(timer);
      channel.port1.close();
      resolve(event.data);
    };
    worker.postMessage(message, [channel.port2]);
  });
}

async function prepare() {
  try {
    const registration = await navigator.serviceWorker.register('./sw.js');
    let active = navigator.serviceWorker.controller || (await navigator.serviceWorker.ready).active;
    try {
      await askWorker(active, { type: 'team-check' }, 1000);
    } catch {
      await registration.update();
      // Registration can briefly retain the older migration worker.
      for (let attempt = 0; attempt < 4; attempt++) {
        active = navigator.serviceWorker.controller || registration.active;
        try {
          await askWorker(active, { type: 'team-check' }, 1000);
          break;
        } catch (error) {
          if (attempt === 3) throw error;
        }
      }
    }
    showStatus('');
    submit.disabled = false;
  } catch {
    showStatus('Не удалось подготовить вход. Откройте страницу в Safari или обновите её при включённом интернете.', true);
  }
}

form.addEventListener('submit', async event => {
  event.preventDefault();
  submit.disabled = true;
  showStatus('Проверяем кодовую фразу…');
  try {
    const worker = navigator.serviceWorker.controller || (await navigator.serviceWorker.ready).active;
    const result = await askWorker(worker, { type: 'team-login', phrase: phrase.value });
    if (result === 200) {
      phrase.value = '';
      location.reload();
      return;
    }
    showStatus(result === 401 ? 'Неверная кодовая фраза.' :
      result === 429 ? 'Слишком много попыток. Попробуйте через 15 минут.' :
      'Не удалось войти. Проверьте подключение к интернету и попробуйте ещё раз.', true);
    phrase.focus();
  } catch {
    showStatus('Не удалось войти. Проверьте подключение к интернету и попробуйте ещё раз.', true);
  }
  submit.disabled = false;
});

prepare();
