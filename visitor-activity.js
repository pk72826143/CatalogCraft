(() => {
  const endpoint = document.querySelector('meta[name="catalogcraft-visits"]')?.content.trim();
  const ownerForm = document.querySelector('#visitor-unlock');
  if (ownerForm) {
    const status = document.querySelector('#visitor-status');
    const log = document.querySelector('#visitor-log');
    const tbody = log.querySelector('tbody');
    const reveal = document.querySelector('#visitor-reveal');
    const lock = document.querySelector('#visitor-lock');
    let rows = [];
    const mask = ip => !ip ? 'Unavailable' : ip.includes(':') ? ip.split(':').slice(0, 2).join(':') + ':…' : ip.replace(/\.[^.]+$/, '.×');
    function display() {
      tbody.replaceChildren();
      for (const row of rows) {
        const tr = tbody.insertRow();
        const ip = row.ip?.split('/')[0];
        for (const value of [new Date(row.visited_at).toLocaleString(), row.page, reveal.checked ? ip || 'Unavailable' : mask(ip), row.device]) {
          tr.insertCell().textContent = value;
        }
      }
    }
    reveal.addEventListener('change', display);
    lock.addEventListener('click', () => {
      rows = []; reveal.checked = false; tbody.replaceChildren();
      log.hidden = true; ownerForm.hidden = false; status.textContent = 'Log locked.';
    });
    ownerForm.addEventListener('submit', async event => {
      event.preventDefault();
      if (!endpoint) { status.textContent = 'Visitor Activity is awaiting backend setup.'; return; }
      const field = ownerForm.elements.ownerKey;
      const submit = ownerForm.querySelector('button');
      submit.disabled = true;
      try {
        const pending = fetch(endpoint, { headers: { Authorization: 'Bearer ' + field.value }, cache: 'no-store' });
        field.value = '';
        const result = await pending;
        if (!result.ok) throw new Error(result.status === 401 ? 'Incorrect owner key.' : 'The visitor log is unavailable.');
        rows = await result.json();
        display();
        ownerForm.hidden = true;
        log.hidden = false;
        status.textContent = rows.length ? rows.length + ' recent visits displayed.' : 'No visits recorded yet.';
      } catch (error) {
        status.textContent = error.message || 'The visitor log is unavailable.';
      } finally {
        submit.disabled = false;
      }
    });
    return;
  }
  if (!endpoint) return;
  let lastPage = '';
  async function track() {
    const page = location.hash.slice(1);
    if (!/^store(?:\/[a-z0-9-]{1,80})?$/i.test(page)) { lastPage = ''; return; }
    if (page === lastPage) return;
    lastPage = page;
    let model = '';
    try { model = (await navigator.userAgentData?.getHighEntropyValues(['model']))?.model || ''; } catch {}
    fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain' },
      body: JSON.stringify({ page, model }),
      keepalive: true,
      credentials: 'omit',
    }).catch(() => {});
  }
  const disclosure = document.createElement('p');
  const link = document.createElement('a');
  link.href = './visitor-activity.html#privacy';
  link.textContent = 'Visitor privacy';
  disclosure.append(link);
  disclosure.style.cssText = 'text-align:center;padding:12px;font-size:14px';
  document.body.append(disclosure);
  addEventListener('hashchange', track);
  track();
})();
