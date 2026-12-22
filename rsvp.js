(function () {
  var form = document.getElementById('rsvp-form');
  var button = form.querySelector('button[type="submit"]');
  var status = document.getElementById('form-status');
  var done = document.getElementById('rsvp-done');
  var fields = ['name', 'headcount', 'contact'];
  var MSG = {
    name: 'Please enter your name.',
    nameLong: 'Please shorten your name to 100 characters or fewer.',
    headcount: 'Head count must be a whole number from 1 to 20.',
    contact: 'Please shorten the email or phone to 200 characters or fewer.',
    network: "We couldn't send your RSVP. Check your connection and tap Send RSVP again."
  };
  // Same answers keep the same id, so a retry after a lost reply is not counted twice.
  // Any edit gets a new id, so a corrected RSVP is saved, not dropped as a repeat.
  function newId() {
    return (window.crypto && crypto.randomUUID) ? crypto.randomUUID()
      : Date.now().toString(36) + Math.random().toString(36).slice(2);
  }
  var rid = newId();
  form.addEventListener('input', function () { rid = newId(); });
  form.addEventListener('change', function () { rid = newId(); });
  var sending = false;
  var count = form.elements.headcount;
  var steps = form.querySelectorAll('.stepper button');
  var spoken = form.querySelector('.stepper [aria-live]');
  function syncSteps() {
    if (steps.length !== 2) return;
    steps[0].setAttribute('aria-disabled', String(count.valueAsNumber <= Number(count.min)));
    steps[1].setAttribute('aria-disabled', String(count.valueAsNumber >= Number(count.max)));
  }
  steps.forEach(function (control, i) {
    control.hidden = false;
    control.addEventListener('click', function () {
      if (sending || control.getAttribute('aria-disabled') === 'true') return;
      var previous = count.value;
      if (!count.value) count.value = count.min;
      else if (i) count.stepUp();
      else count.stepDown();
      if (count.value !== previous) {
        count.dispatchEvent(new Event('input', {bubbles:true}));
        spoken.textContent = count.value + (count.value === '1' ? ' guest' : ' guests');
      }
    });
  });
  count.addEventListener('input', syncSteps);
  window.addEventListener('pageshow', syncSteps);
  syncSteps();

  function value(name) { return form.elements[name].value.trim(); }

  function showError(name, message) {
    var input = form.elements[name];
    var el = document.getElementById(name + '-error');
    input.setAttribute('aria-invalid', 'true');
    el.textContent = message;
    el.hidden = false;
    input.focus();
  }

  function clearErrors() {
    fields.forEach(function (name) {
      form.elements[name].removeAttribute('aria-invalid');
      var el = document.getElementById(name + '-error');
      el.textContent = '';
      el.hidden = true;
    });
    status.textContent = '';
    status.className = 'status';
  }

  function check() {
    var name = value('name');
    if (!name) return ['name', MSG.name];
    if (name.length > 100) return ['name', MSG.nameLong];
    var count = value('headcount');
    if (!/^\d{1,2}$/.test(count) || +count < 1 || +count > 20) return ['headcount', MSG.headcount];
    if (value('contact').length > 200) return ['contact', MSG.contact];
    return null;
  }

  function ready() {
    sending = false;
    button.disabled = false;
  }

  function fail(message) {
    status.className = 'status';
    status.textContent = message;
    ready();
  }

  form.addEventListener('submit', function (event) {
    event.preventDefault();
    if (sending) return;
    clearErrors();
    var bad = check();
    if (bad) { showError(bad[0], bad[1]); return; }

    sending = true;
    button.disabled = true;
    status.className = 'status sending';
    status.textContent = 'Sending…';

    var body = new URLSearchParams();
    body.set('name', value('name'));
    body.set('headcount', value('headcount'));
    body.set('contact', value('contact'));
    body.set('contest', form.elements.contest.checked ? 'yes' : '');
    body.set('website', form.elements.hp_check.value); // server reads the trap as "website"
    body.set('rid', rid);

    var controller = window.AbortController ? new AbortController() : null;
    var timer = setTimeout(function () { if (controller) controller.abort(); }, 20000);

    fetch(form.action, { method: 'POST', body: body, signal: controller && controller.signal })
      .then(function (response) { return response.json(); })
      .then(function (result) {
        clearTimeout(timer);
        if (result.ok) {
          form.hidden = true;
          done.parentNode.hidden = false;
          done.focus();
          return;
        }
        status.textContent = '';
        if (result.field && fields.indexOf(result.field) !== -1) {
          showError(result.field, result.error);
          ready();
        } else {
          fail(result.error || MSG.network);
        }
      })
      .catch(function () {
        clearTimeout(timer);
        fail(MSG.network);
      });
  });
})();
