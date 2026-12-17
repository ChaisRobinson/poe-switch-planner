'use strict';
const { devices, empty, sample, validate, resize, analyze } = window.PortPlan;
const el = (id) => document.getElementById(id);
let plan = sample(),
  chosen = 0,
  dirty = false,
  editing = false;
for (const [key, [title]] of Object.entries(devices)) el('device').add(new Option(title, key));
const tag = (n) => String(n).padStart(2, '0');

function notify(message = '') {
  el('notice').textContent = message;
  el('notice').hidden = !message;
  if (message) el('notice').scrollIntoView({ block: 'nearest' });
}
function askDiscard() {
  return !editing || confirm('Discard the uncommitted changes to this port?');
}
function selectPort(index, focus = false) {
  if (!askDiscard()) return;
  chosen = index;
  editing = false;
  const p = plan.ports[index];
  el('number').textContent = 'Port ' + tag(index + 1);
  el('device').value = p.type;
  el('room').value = p.label;
  el('watts').value = p.watts;
  el('room').disabled = el('watts').disabled = p.type === 'empty';
  el('clear').disabled = p.type === 'empty';
  [...el('ports').children].forEach((b, i) => b.setAttribute('aria-pressed', String(i === chosen)));
  if (
    focus ||
    (matchMedia('(max-width:820px)').matches && document.activeElement?.classList.contains('port'))
  ) {
    el('device').focus({ preventScroll: true });
    el('editor').scrollIntoView({ block: 'nearest' });
  }
}
function refresh() {
  notify();
  for (const key of ['budget', 'limit', 'reserve']) el(key).value = plan[key];
  const count = plan.ports.length;
  el('size').value = count;
  el('model').textContent = count + ' PORTS  /  ' + plan.limit + ' W MAX EACH';
  const x = analyze(plan);
  el('state').className = el('fill').className = x.state;
  el('state').textContent = {
    ok: 'Within budget',
    reserve: 'Reserve in use',
    over: 'Limit exceeded',
  }[x.state];
  const total = document.createElement('b');
  total.textContent = x.load + ' W';
  el('summary').replaceChildren(total, ' of ' + plan.budget + ' W');
  el('fill').style.width = Math.min(100, (x.load * 100) / plan.budget) + '%';
  el('hold').style.width = plan.reserve + '%';
  el('hold').hidden = plan.reserve === 0;
  el('target').textContent = 'Target ' + x.target + ' W at ' + plan.reserve + '% reserve';
  el('spare').textContent = Math.abs(x.spare) + ' W ' + (x.spare >= 0 ? 'unused' : 'over budget');
  const warnings = [];
  el('roomLeft').hidden = x.state !== 'ok';
  el('roomLeft').textContent = x.available + ' W available before reaching the target.';
  if (x.faults.length)
    warnings.push(
      'Above the ' +
        plan.limit +
        ' W port limit on ' +
        x.faults.map((i) => 'port ' + tag(i)).join(', ') +
        '.',
    );
  if (x.available < 0) warnings.push('Reduce demand by ' + -x.available + ' W to meet the target.');
  el('warnings').textContent = warnings.join(' ');
  el('ports').replaceChildren();
  el('rows').replaceChildren();
  el('usage').textContent = count - x.free + ' assigned / ' + x.free + ' free';
  plan.ports.forEach((port, i) => {
    const fault = x.faults.includes(i + 1),
      unused = port.type === 'empty';
    const category = unused ? '' : fault ? 'over' : port.watts ? 'power' : 'data';
    const button = document.createElement('button');
    button.textContent = tag(i + 1) + (fault ? ' !' : '');
    button.className = 'port ' + category;
    button.title = [
      'Port ' + (i + 1),
      devices[port.type][0],
      port.label,
      port.watts + ' W',
      fault ? 'Over limit' : '',
    ]
      .filter(Boolean)
      .join(', ');
    button.setAttribute('aria-label', button.title);
    button.setAttribute('aria-pressed', String(i === chosen));
    button.onclick = () => selectPort(i);
    el('ports').append(button);
    if (unused) return;
    const row = el('rows').insertRow();
    if (fault) row.className = 'fault';
    const jump = document.createElement('button');
    jump.textContent = tag(i + 1);
    jump.setAttribute('aria-label', 'Edit port ' + (i + 1));
    jump.onclick = () => selectPort(i, true);
    row.insertCell().append(jump);
    row.insertCell().textContent = devices[port.type][0];
    row.insertCell().textContent = port.label || '—';
    row.insertCell().textContent = port.watts + ' W' + (fault ? ' !' : '');
  });
  if (x.free === count) {
    const cell = el('rows').insertRow().insertCell();
    cell.colSpan = 4;
    cell.textContent = 'Select a port to add a device.';
  }
}
function apply(p) {
  plan = validate(p);
  dirty = true;
  editing = false;
  chosen = Math.min(chosen, plan.ports.length - 1);
  refresh();
  selectPort(chosen);
}
el('device').onchange = () => {
  const key = el('device').value;
  el('watts').value = devices[key][1];
  if (key === 'empty') el('room').value = '';
  el('room').disabled = el('watts').disabled = key === 'empty';
  editing = true;
};
el('editor').oninput = () => {
  editing = true;
};
el('editor').onsubmit = (event) => {
  event.preventDefault();
  try {
    const ports = plan.ports.slice();
    ports[chosen] = {
      type: el('device').value,
      label: el('room').value,
      watts: el('watts').valueAsNumber,
    };
    apply({ ...plan, ports });
    el('ports').children[chosen].focus();
  } catch (e) {
    notify(e.message);
  }
};
el('clear').onclick = () => {
  if (!confirm('Clear the assignment on port ' + (chosen + 1) + '?')) return;
  plan.ports[chosen] = empty();
  apply(plan);
};
for (const key of ['budget', 'limit', 'reserve', 'size'])
  el(key).onchange = () => {
    try {
      if (key === 'size') {
        const resized = resize(plan, Number(el(key).value));
        if (!askDiscard()) {
          el(key).value = plan.ports.length;
          return;
        }
        apply(resized);
      } else {
        plan = validate({ ...plan, [key]: el(key).valueAsNumber });
        dirty = true;
        refresh();
      }
    } catch (e) {
      refresh();
      notify(e.message);
    }
  };
function replace(p, hasChanges) {
  if ((dirty || editing) && !confirm('Replace the current plan and discard unsaved changes?'))
    return;
  chosen = 0;
  apply(p);
  dirty = hasChanges;
}
el('reset').onclick = () => replace(sample(), false);
el('newPlan').onclick = () => {
  const ports = Array.from({ length: plan.ports.length }, empty);
  replace({ ...plan, ports }, true);
};
el('load').onclick = () => el('file').click();
el('file').onchange = async (e) => {
  const file = e.target.files[0];
  if (!file) return;
  try {
    if (file.size > 65536) throw new Error('Plans must be 64 KiB or smaller.');
    const loaded = validate(JSON.parse(await file.text()));
    replace(loaded, false);
  } catch (error) {
    notify('Plan unchanged. ' + error.message);
  } finally {
    e.target.value = '';
  }
};
function ready() {
  if (!editing) return true;
  notify('Use Update port before saving or printing your changes.');
  return false;
}
el('save').onclick = () => {
  if (!ready()) return;
  const a = document.createElement('a');
  a.download = 'switch-plan.json';
  a.href = URL.createObjectURL(
    new Blob([JSON.stringify(plan, null, 2) + '\n'], { type: 'application/json' }),
  );
  a.click();
  dirty = false;
  setTimeout(() => URL.revokeObjectURL(a.href), 3000);
};
el('print').onclick = () => {
  if (ready()) window.print();
};
window.addEventListener('beforeunload', (e) => {
  if (dirty || editing) {
    e.preventDefault();
    e.returnValue = true;
  }
});
refresh();
selectPort(0);
