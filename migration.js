'use strict';

const button = document.querySelector('#backup');
const status = document.querySelector('#status');
let backup;
try {
  const raw = localStorage.getItem('padel-club-v1');
  if (raw) {
    const data = JSON.parse(raw);
    if (data.players?.length || data.session || data.archive?.length || data.activeGames?.length) backup = raw;
  }
} catch {
  status.textContent = 'Не удалось прочитать данные на этом устройстве.';
}
if (!backup) {
  button.disabled = true;
  if (!status.textContent) status.textContent = 'На этом устройстве пока нет сохранённых данных.';
}

button.addEventListener('click', () => {
  const url = URL.createObjectURL(new Blob([backup], { type: 'application/json' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = 'padel-club-backup.json';
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
});

if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(() => {});
