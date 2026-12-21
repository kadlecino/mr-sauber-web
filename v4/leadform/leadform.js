/* Leadform: poptávkový formulář.
   <form class="lf" data-leadform data-endpoint="..."> ... </form> + <div class="lf-done" hidden data-lf-done> ... </div>
   data-endpoint prázdný = ukázka (nic se neodešle, ukáže se potvrzení s poznámkou).
   Web3Forms: data-endpoint="https://api.web3forms.com/submit" + <input type="hidden" name="access_key" value="...">.
   Povinné pole: .lf-field[data-required] (u voleb stačí jedna zaškrtnutá). Chybová hláška: .lf-error uvnitř pole. */
(() => {
  const MAX_FILES = 6, MAX_MB = 8;

  document.querySelectorAll('form[data-leadform]').forEach(form => {
    const endpoint = form.dataset.endpoint || '';
    const done = document.querySelector(form.dataset.done || '[data-lf-done]');
    const status = form.querySelector('.lf-status');
    let files = [];

    form.noValidate = true;

    // Fotky: výběr, přetažení, náhledy, odebrání
    const drop = form.querySelector('.lf-drop');
    const thumbs = form.querySelector('.lf-thumbs');
    if (drop && thumbs) {
      const input = drop.querySelector('input[type=file]');
      const add = list => {
        for (const f of list) {
          if (!f.type.startsWith('image/') || f.size > MAX_MB * 1e6 || files.length >= MAX_FILES) continue;
          files.push(f);
        }
        draw();
      };
      const draw = () => {
        thumbs.replaceChildren(...files.map((f, i) => {
          const li = document.createElement('li');
          const img = document.createElement('img');
          img.src = URL.createObjectURL(f); img.alt = f.name;
          const rm = document.createElement('button');
          rm.type = 'button'; rm.textContent = '×'; rm.setAttribute('aria-label', 'Odebrat fotku ' + f.name);
          rm.onclick = () => { files.splice(i, 1); draw(); };
          li.append(img, rm); return li;
        }));
      };
      input.addEventListener('change', () => { add(input.files); input.value = ''; });
      ['dragenter', 'dragover'].forEach(t => drop.addEventListener(t, e => { e.preventDefault(); drop.classList.add('is-over'); }));
      ['dragleave', 'drop'].forEach(t => drop.addEventListener(t, e => { e.preventDefault(); drop.classList.remove('is-over'); }));
      drop.addEventListener('drop', e => add(e.dataTransfer.files));
    }

    const check = field => {
      let ok = true;
      const inputs = [...field.querySelectorAll('input, textarea, select')];
      if (field.hasAttribute('data-required')) {
        const choice = inputs.filter(i => i.type === 'checkbox' || i.type === 'radio');
        ok = choice.length ? choice.some(i => i.checked) : inputs.every(i => i.value.trim() !== '');
      }
      for (const i of inputs) {
        const v = i.value.trim();
        if (!v) continue;
        if (i.type === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v)) ok = false;
        if (i.type === 'tel' && v.replace(/\D/g, '').length < 9) ok = false;
      }
      field.classList.toggle('is-invalid', !ok);
      inputs.forEach(i => i.setAttribute('aria-invalid', String(!ok)));
      return ok;
    };

    form.addEventListener('input', e => { const f = e.target.closest('.lf-field.is-invalid'); if (f) check(f); });
    form.addEventListener('change', e => { const f = e.target.closest('.lf-field.is-invalid'); if (f) check(f); });

    form.addEventListener('submit', async e => {
      e.preventDefault();
      status && (status.textContent = '');
      const bad = [...form.querySelectorAll('.lf-field')].filter(f => !check(f));
      if (bad.length) { bad[0].querySelector('input, textarea, select')?.focus(); return; }

      const btn = form.querySelector('[type=submit]');
      const label = btn.textContent;
      btn.disabled = true; btn.textContent = form.dataset.sending || 'Odesílám…';

      const data = new FormData(form);
      data.delete('fotky');
      files.forEach(f => data.append('fotky', f, f.name));

      try {
        if (endpoint) {
          const r = await fetch(endpoint, { method: 'POST', body: data, headers: { Accept: 'application/json' } });
          if (!r.ok) throw new Error('HTTP ' + r.status);
        } else {
          await new Promise(r => setTimeout(r, 600));
        }
        summary(data, !endpoint);
      } catch {
        status && (status.textContent = form.dataset.failed || 'Poptávka se neodeslala. Zkuste to znovu, nebo zavolejte.');
        btn.disabled = false; btn.textContent = label;
      }
    });

    function summary(data, demo) {
      if (!done) return;
      const dl = done.querySelector('dl');
      if (dl) {
        dl.replaceChildren();
        form.querySelectorAll('[data-summary]').forEach(field => {
          const name = field.querySelector('input, textarea, select')?.name;
          const vals = data.getAll(name).filter(v => typeof v === 'string' && v.trim());
          if (!vals.length) return;
          const dt = document.createElement('dt'); dt.textContent = field.dataset.summary;
          const dd = document.createElement('dd'); dd.textContent = vals.join(', ');
          dl.append(dt, dd);
        });
        if (files.length) {
          const dt = document.createElement('dt'); dt.textContent = 'Fotky';
          const dd = document.createElement('dd'); dd.textContent = files.length;
          dl.append(dt, dd);
        }
      }
      done.querySelector('.lf-demo')?.toggleAttribute('hidden', !demo);
      form.hidden = true;
      done.hidden = false;
      done.setAttribute('tabindex', '-1');
      done.focus();
    }
  });
})();
