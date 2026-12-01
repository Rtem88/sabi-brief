'use strict';

const form = document.querySelector('#brief');
const cover = document.querySelector('#cover');
const editor = document.querySelector('#editor');
const done = document.querySelector('#done');
const steps = [...document.querySelectorAll('.step')];
const fields = [...form.elements].filter(field => field.name && field.type !== 'hidden' && field.name !== '_gotcha');
const begin = document.querySelector('#begin');
const back = document.querySelector('#back');
const next = document.querySelector('#next');
const error = document.querySelector('#error');
const draftNote = document.querySelector('#draft');
const draftKey = 'head-spa-sabi-brief-v1';
let step = 0;
let sending = false;

function syncPrice() {
  const selected = form.elements.namedItem('Формат прайса').value;
  for (const label of form.querySelectorAll('[data-price]')) {
    label.hidden = label.dataset.price !== selected;
    label.querySelector('input,textarea').disabled = label.hidden;
  }
}

function saveDraft() {
  const answers = {};
  for (const field of fields) {
    if (field.type === 'radio' && !field.checked) continue;
    answers[field.name] = field.type === 'checkbox' ? field.checked : field.value;
  }
  try {
    localStorage.setItem(draftKey, JSON.stringify({ version: 2, step, answers }));
    draftNote.textContent = 'Черновик сохранён в этом браузере.';
  } catch {
    draftNote.textContent = 'Браузер не сохраняет черновик. Оставьте страницу открытой до отправки.';
  }
}

function restoreDraft() {
  try {
    const saved = JSON.parse(localStorage.getItem(draftKey));
    if (!saved?.answers) return;
    for (const field of fields) {
      const value = saved.answers[field.name];
      if (value === undefined) continue;
      if (field.type === 'checkbox') field.checked = value === true;
      else if (field.type === 'radio') field.checked = field.value === value;
      else field.value = value;
    }
    // Older drafts keep their answers and start at the new introductory questions.
    if (saved.version === 2 && Number.isInteger(saved.step)) step = Math.max(0, Math.min(steps.length - 1, saved.step));
    begin.firstChild.textContent = 'Продолжить бриф ';
  } catch {
    // A fresh form also works when storage is unavailable.
  }
}

function showStep(index) {
  step = index;
  cover.hidden = true;
  editor.hidden = false;
  steps.forEach((section, i) => { section.hidden = i !== step; });
  document.querySelector('#progress').textContent = (step + 1) + ' из ' + steps.length;
  document.querySelector('#meter').value = step + 1;
  next.textContent = step === steps.length - 1 ? 'Отправить бриф ↗' : 'Далее →';
  error.textContent = '';
  window.scrollTo(0, 0);
  steps[step].querySelector('h2').focus({ preventScroll: true });
  saveDraft();
}

restoreDraft();
syncPrice();
begin.addEventListener('click', () => showStep(step));
back.addEventListener('click', () => {
  if (step > 0) return showStep(step - 1);
  editor.hidden = true;
  cover.hidden = false;
  begin.firstChild.textContent = 'Продолжить бриф ';
  begin.focus();
});
form.addEventListener('input', () => {
  syncPrice();
  saveDraft();
});
form.addEventListener('submit', async event => {
  event.preventDefault();
  if (sending) return;
  const missing = [...steps[step].querySelectorAll('[required]:enabled')].find(field => !field.value.trim());
  if (missing) {
    error.textContent = 'Добавьте ссылку на прайс или выберите «Ввести вручную».';
    missing.focus();
    return;
  }
  if (step < steps.length - 1) return showStep(step + 1);
  sending = true;
  next.disabled = back.disabled = true;
  next.textContent = 'Отправляем…';
  error.textContent = '';
  const data = new FormData(form);
  try {
    const response = await fetch(form.action, { method: 'POST', headers: { Accept: 'application/json' }, body: data });
    const result = await response.json();
    if (!response.ok || result.ok !== true) throw new Error('Submission failed');
    try { localStorage.removeItem(draftKey); } catch {}
    editor.hidden = true;
    done.hidden = false;
    window.scrollTo(0, 0);
    done.querySelector('h2').focus();
  } catch {
    error.textContent = 'Отправка не подтверждена. Проверьте подключение и попробуйте ещё раз. Ваши ответы остаются на странице.';
  } finally {
    sending = false;
    next.disabled = back.disabled = false;
    next.textContent = 'Отправить бриф ↗';
  }
});
