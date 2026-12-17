/*
 * Feedback button for every app on gilbertanderson.com (one script, added to each app's index.html).
 * A small "Feedback" button opens a panel with a 1-5 rating and a comment. "Send" opens an email draft
 * to Gilbert with the app, page and rating filled in; "Open an issue" files the same thing publicly on
 * GitHub. Nothing is sent from the page itself and nothing is stored, so it needs no backend and
 * works under each app's strict Content Security Policy (script-src 'self': styles are set through the
 * CSSOM, which that policy allows).
 */
(function () {
  'use strict';
  if (window.__gaFeedback) return;
  window.__gaFeedback = true;

  var script = document.currentScript;
  var app = (script && script.getAttribute('data-app')) || document.title.split(/[|\u2013\u2014-]/)[0].trim() || 'gilbertanderson.com';
  var EMAIL = 'gilbertandersonwork@gmail.com';
  var REPO = 'https://github.com/gilbertanderson/gilbertanderson.github.io';

  var dark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
  var C = dark
    ? { bg: '#14161b', fg: '#f4f4f1', mute: '#a9aaa4', line: '#3a3d45', acc: '#6cb2ff', on: '#06121f' }
    : { bg: '#ffffff', fg: '#16181d', mute: '#555963', line: '#c9ccd3', acc: '#0b63ce', on: '#ffffff' };

  function el(tag, css, props) {
    var node = document.createElement(tag);
    if (css) Object.keys(css).forEach(function (k) { node.style[k] = css[k]; });
    if (props) Object.keys(props).forEach(function (k) { node[k] = props[k]; });
    return node;
  }

  var base = { fontFamily: 'system-ui, -apple-system, "Segoe UI", sans-serif', boxSizing: 'border-box' };
  function css(extra) { return Object.assign({}, base, extra); }

  // A slim tab on the right edge, so it never covers a tab bar, a Post button or other controls.
  var opener = el('button', css({
    position: 'fixed', right: '0', top: '50%', transform: 'translateY(-50%)', zIndex: '2147483000',
    width: '32px', padding: '14px 0', border: '1px solid ' + C.line, borderRight: '0', borderRadius: '10px 0 0 10px',
    background: C.bg, color: C.fg, fontSize: '13px', fontWeight: '600', cursor: 'pointer',
    writingMode: 'vertical-rl', letterSpacing: '0.04em', boxShadow: '0 2px 10px rgba(0,0,0,0.25)',
  }), { type: 'button', textContent: 'Feedback' });
  opener.setAttribute('aria-haspopup', 'dialog');
  opener.setAttribute('data-feedback-open', '');

  var panel = el('div', css({
    position: 'fixed', right: '44px', top: '50%', transform: 'translateY(-50%)', maxHeight: '90vh', overflow: 'auto', zIndex: '2147483001',
    width: 'min(340px, calc(100vw - 56px))', padding: '16px', border: '1px solid ' + C.line, borderRadius: '12px',
    background: C.bg, color: C.fg, boxShadow: '0 8px 30px rgba(0,0,0,0.35)', display: 'none',
  }));
  panel.setAttribute('role', 'dialog');
  panel.setAttribute('aria-modal', 'false');
  panel.setAttribute('aria-labelledby', 'ga-fb-title');

  var title = el('h2', css({ margin: '0 0 4px', fontSize: '16px', fontWeight: '700', color: C.fg }), { id: 'ga-fb-title', textContent: 'Feedback on ' + app });
  var hint = el('p', css({ margin: '0 0 12px', fontSize: '13px', color: C.mute, lineHeight: '1.4' }), { textContent: 'What worked, what did not? A rating and a line is plenty.' });

  var rating = 0;
  var stars = el('div', css({ display: 'flex', gap: '4px', margin: '0 0 12px' }));
  stars.setAttribute('role', 'radiogroup');
  stars.setAttribute('aria-label', 'Rating, 1 to 5');
  var starButtons = [1, 2, 3, 4, 5].map(function (n) {
    var b = el('button', css({ width: '44px', height: '44px', border: '1px solid ' + C.line, borderRadius: '8px', background: 'transparent', color: C.fg, fontSize: '20px', cursor: 'pointer' }), { type: 'button', textContent: '\u2606' });
    b.setAttribute('role', 'radio');
    b.setAttribute('aria-checked', 'false');
    b.setAttribute('aria-label', n + (n === 1 ? ' star' : ' stars'));
    b.addEventListener('click', function () { rating = n; paint(); });
    stars.appendChild(b);
    return b;
  });
  function paint() {
    starButtons.forEach(function (b, i) {
      var on = i < rating;
      b.textContent = on ? '\u2605' : '\u2606';
      b.setAttribute('aria-checked', String(i === rating - 1));
      b.style.color = on ? C.acc : C.fg;
      b.style.borderColor = on ? C.acc : C.line;
    });
  }

  var label = el('label', css({ display: 'block', fontSize: '13px', fontWeight: '600', margin: '0 0 4px', color: C.fg }), { textContent: 'Your comment', htmlFor: 'ga-fb-text' });
  var text = el('textarea', css({ width: '100%', minHeight: '90px', padding: '8px', border: '1px solid ' + C.line, borderRadius: '8px', background: 'transparent', color: C.fg, fontSize: '14px', resize: 'vertical' }), { id: 'ga-fb-text', rows: 4 });

  function message() {
    var lines = [
      'App: ' + app,
      'Page: ' + location.href,
      'Rating: ' + (rating ? rating + ' of 5' : 'not given'),
      '',
      text.value.trim() || '(no comment)',
    ];
    return lines.join('\n');
  }

  var row = el('div', css({ display: 'flex', gap: '8px', flexWrap: 'wrap', marginTop: '12px', alignItems: 'center' }));
  var send = el('a', css({ display: 'inline-flex', alignItems: 'center', minHeight: '44px', padding: '0 16px', borderRadius: '8px', background: C.acc, color: C.on, fontSize: '14px', fontWeight: '600', textDecoration: 'none', cursor: 'pointer' }), { textContent: 'Send by email', href: '#' });
  send.addEventListener('click', function () {
    send.href = 'mailto:' + EMAIL + '?subject=' + encodeURIComponent('Feedback: ' + app) + '&body=' + encodeURIComponent(message());
  });
  var issue = el('a', css({ display: 'inline-flex', alignItems: 'center', minHeight: '44px', padding: '0 8px', color: C.acc, fontSize: '14px', textDecoration: 'underline' }), { textContent: 'Open an issue', target: '_blank', rel: 'noopener noreferrer', href: REPO + '/issues/new' });
  issue.addEventListener('click', function () {
    issue.href = REPO + '/issues/new?labels=feedback&title=' + encodeURIComponent('Feedback: ' + app) + '&body=' + encodeURIComponent(message());
  });
  row.appendChild(send);
  row.appendChild(issue);

  var close = el('button', css({ position: 'absolute', top: '6px', right: '6px', width: '44px', height: '44px', border: '0', background: 'transparent', color: C.mute, fontSize: '20px', cursor: 'pointer' }), { type: 'button', textContent: '\u00d7' });
  close.setAttribute('aria-label', 'Close feedback');

  [close, title, hint, stars, label, text, row].forEach(function (n) { panel.appendChild(n); });

  function open() { panel.style.display = 'block'; opener.setAttribute('aria-expanded', 'true'); text.focus(); }
  function shut() { panel.style.display = 'none'; opener.setAttribute('aria-expanded', 'false'); opener.focus(); }
  opener.setAttribute('aria-expanded', 'false');
  opener.addEventListener('click', function () { if (panel.style.display === 'none') open(); else shut(); });
  close.addEventListener('click', shut);
  panel.addEventListener('keydown', function (e) { if (e.key === 'Escape') shut(); });

  function mount() { document.body.appendChild(opener); document.body.appendChild(panel); }
  if (document.body) mount(); else document.addEventListener('DOMContentLoaded', mount);
})();
