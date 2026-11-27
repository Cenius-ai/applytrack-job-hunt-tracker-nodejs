/* Applytrack client behaviour: progressive enhancement only.
   Everything here is optional — every form and stage move also works as a plain
   server-side POST. No HTML string is ever built from data (no innerHTML). */
(function () {
  'use strict';

  var meta = document.querySelector('meta[name="csrf-token"]');
  var csrfToken = meta ? meta.getAttribute('content') : '';

  /* --- submit handling: confirm first, then a single-flight busy state --- */
  document.querySelectorAll('form[data-busy], form[data-confirm]').forEach(function (form) {
    form.addEventListener('submit', function (event) {
      var confirmMessage = form.getAttribute('data-confirm');
      if (confirmMessage && !window.confirm(confirmMessage)) {
        event.preventDefault();
        return;
      }
      if (form.dataset.submitting === 'true') {
        event.preventDefault();
        return;
      }
      form.dataset.submitting = 'true';
      var button = form.querySelector('[data-busy-button]') || form.querySelector('button[type="submit"]');
      if (button) {
        var busyLabel = button.getAttribute('data-busy-label');
        if (busyLabel) button.textContent = busyLabel;
        button.disabled = true;
      }
    });
  });

  /* --- login: show/hide password --- */
  document.querySelectorAll('[data-password-toggle]').forEach(function (button) {
    button.addEventListener('click', function () {
      var input = document.getElementById(button.getAttribute('aria-controls'));
      if (!input) return;
      var reveal = input.type === 'password';
      input.type = reveal ? 'text' : 'password';
      button.textContent = reveal ? 'Hide' : 'Show';
      button.setAttribute('aria-pressed', reveal ? 'true' : 'false');
      input.focus();
    });
  });

  /* --- login: fill the demo credentials in one click --- */
  document.querySelectorAll('[data-demo-fill]').forEach(function (button) {
    button.addEventListener('click', function () {
      var email = document.getElementById('email');
      var password = document.getElementById('password');
      if (email) email.value = button.getAttribute('data-demo-email') || '';
      if (password) password.value = button.getAttribute('data-demo-password') || '';
      if (email) email.focus();
    });
  });

  /* --- application detail: interview kind needs a date --- */
  var interviewDate = document.querySelector('[data-interview-date]');
  var interviewKind = document.querySelector('[data-interview-kind]');
  if (interviewDate && interviewKind) {
    var hint = document.querySelector('[data-interview-hint]');
    var syncInterview = function () {
      var hasDate = interviewDate.value !== '';
      if (!hasDate) interviewKind.value = '';
      interviewKind.disabled = !hasDate;
      if (hint) hint.hidden = hasDate;
    };
    interviewDate.addEventListener('change', syncInterview);
    interviewDate.addEventListener('input', syncInterview);
    syncInterview();
  }

  /* --- board: move a card between columns without a page reload --- */
  var board = document.querySelector('[data-board]');
  if (!board) return;

  var errorBanner = document.querySelector('[data-board-error]');

  function showBoardError(message) {
    if (!errorBanner) return;
    errorBanner.textContent = message;
    errorBanner.hidden = false;
  }

  function clearBoardError() {
    if (!errorBanner) return;
    errorBanner.hidden = true;
    errorBanner.textContent = '';
  }

  function compareCards(a, b) {
    var dateA = a.getAttribute('data-applied') || '';
    var dateB = b.getAttribute('data-applied') || '';
    if (dateA === dateB) {
      return Number(b.getAttribute('data-application-id')) - Number(a.getAttribute('data-application-id'));
    }
    return dateA < dateB ? 1 : -1;
  }

  function refreshColumn(column) {
    var list = column.querySelector('[data-card-list]');
    if (!list) return;
    var count = list.querySelectorAll('[data-application-id]').length;
    var badge = column.querySelector('[data-count]');
    if (badge) badge.textContent = String(count);
    var empty = column.querySelector('[data-empty]');
    if (empty) empty.hidden = count > 0;
  }

  function moveCardToColumn(card, stage) {
    var column = board.querySelector('[data-column="' + stage + '"]');
    if (!column) return;
    var list = column.querySelector('[data-card-list]');
    if (!list) return;
    list.appendChild(card);
    Array.prototype.slice
      .call(list.querySelectorAll('[data-application-id]'))
      .sort(compareCards)
      .forEach(function (item) {
        list.appendChild(item);
      });
    refreshColumn(column);
  }

  document.querySelectorAll('[data-stage-select]').forEach(function (select) {
    select.addEventListener('change', function () {
      var card = select.closest('[data-application-id]');
      if (!card) return;
      var id = card.getAttribute('data-application-id');
      var previous = select.getAttribute('data-current');
      var next = select.value;

      clearBoardError();
      select.disabled = true;
      card.classList.add('is-busy');

      fetch('/api/applications/' + encodeURIComponent(id) + '/stage', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-csrf-token': csrfToken,
        },
        body: JSON.stringify({ stage: next }),
      })
        .then(function (response) {
          if (!response.ok) throw new Error('stage move failed: ' + response.status);
          return response.json();
        })
        .then(function (payload) {
          if (!payload || payload.stage !== next) throw new Error('unexpected stage');
          select.setAttribute('data-current', next);
          moveCardToColumn(card, next);
        })
        .catch(function () {
          select.value = previous;
          showBoardError('Could not move that application. Check your connection and try again.');
        })
        .then(function () {
          select.disabled = false;
          card.classList.remove('is-busy');
        });
    });
  });
})();
