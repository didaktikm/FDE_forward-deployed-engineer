// A classic script also works when the packaged preview is opened via file://.
(() => {
  const form = document.getElementById('brief-form');
  if (!form) return;
  const fields = [...form.querySelectorAll('textarea[data-label]')];
  const draft = document.getElementById('draft');
  const status = document.getElementById('brief-status');
  const copy = document.getElementById('copy-draft');
  const sync = () => {
    const answers = fields.filter(f => f.value.trim()).map(f => `${f.dataset.label}: ${f.value.trim()}`);
    draft.value = answers.length ? ['FDE Craft — бриф на разбор задачи', ...answers].join('\n\n') : '';
    return draft.value;
  };
  function requireAnswer() {
    if (sync()) return true;
    status.textContent = 'Чтобы подготовить сообщение, ответьте хотя бы на один вопрос.';
    fields[0].focus();
    return false;
  }
  form.addEventListener('input', () => { sync(); status.textContent = ''; });
  form.addEventListener('submit', event => {
    event.preventDefault();
    if (!requireAnswer()) return;
    const url = new URL(form.dataset.contact);
    url.searchParams.set('text', draft.value);
    // Avoid truncated drafts or links rejected by browsers and messaging clients.
    if (Array.from(draft.value).length > 4096 || url.href.length > 7500) {
      status.textContent = 'Бриф слишком длинный для ссылки. Скопируйте текст и вставьте его в чат частями. Ответы не обрезаны.';
      copy.focus();
      return;
    }
    window.open(url.href, '_blank', 'noopener,noreferrer');
    status.textContent = 'Завершите отправку в Telegram. Если чат не открылся, скопируйте текст и откройте его по ссылке ниже.';
  });
  copy.addEventListener('click', async () => {
    if (!requireAnswer()) return;
    try {
      await navigator.clipboard.writeText(draft.value);
      status.textContent = 'Текст скопирован. Его можно вставить в чат.';
    } catch {
      draft.focus(); draft.select();
      status.textContent = 'Текст выделен. Выберите «Копировать» в меню или нажмите Ctrl+C / ⌘C.';
    }
  });
  sync();
  document.getElementById('draft-tools').hidden = false;
})();
