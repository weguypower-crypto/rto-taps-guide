/* RTO Services Hub - Adsterra 320x50 banner bar (2026-12-20).
   The banner lives in its own page (adbar.html) because the Adsterra script uses
   document.write and would blank the app if injected into it. This file only
   shows/hides the bar and keeps the app's own bottom controls clear of it:
     - hidden whenever a sheet, modal or full-screen overlay is open (anything
       fixed at z-index 9999 or higher: consent, sign-in, paywall, guide player),
       and while a text field has focus, so the keyboard never lands on the bar;
     - the app's sponsor row, Plans pill and Guide button are lifted by the bar
       height while it is visible, and drop back when it hides. */
(function () {
  var BAR_ID = 'rto-adbar';
  var CLS = 'rto-adbar-on';
  var HIDE_Z = 9999;

  function bar() { return document.getElementById(BAR_ID); }

  function overlayOpen() {
    var nodes = document.querySelectorAll('body *');
    for (var i = 0; i < nodes.length; i++) {
      var el = nodes[i];
      if (el.id === BAR_ID) continue;
      var c;
      try { c = getComputedStyle(el); } catch (e) { continue; }
      if (c.position !== 'fixed') continue;
      var z = parseInt(c.zIndex, 10);
      if (isNaN(z) || z < HIDE_Z) continue;
      /* Only full-screen layers count: a sheet, modal, consent or sign-in panel.
         The app's own bottom pills and buttons are fixed and very high too, and
         they must not switch the bar off. */
      var r = el.getBoundingClientRect();
      if (r.width >= window.innerWidth * 0.7 && r.height >= window.innerHeight * 0.4) return true;
    }
    return false;
  }

  /* The app's consent and sign-in screens are ordinary screens, not fixed
     overlays, so they are matched by their own copy: no ad beside a sign-in form. */
  function gatedScreen() {
    var t = '';
    try { t = document.body.innerText || ''; } catch (e) { return false; }
    if (t.indexOf('Send code') >= 0) return true;
    if (t.indexOf('I understand, continue') >= 0) return true;
    return false;
  }

  function typing() {
    var a = document.activeElement;
    if (!a) return false;
    var tag = (a.tagName || '').toLowerCase();
    if (tag === 'input' || tag === 'textarea' || tag === 'select') return true;
    if (a.isContentEditable) return true;
    return false;
  }

  function sync() {
    var b = bar();
    if (!b) return;
    var hide = overlayOpen() || gatedScreen() || typing();
    if (hide) {
      b.style.display = 'none';
      document.body.classList.remove(CLS);
    } else {
      b.style.display = 'flex';
      document.body.classList.add(CLS);
    }
  }

  function boot() {
    if (!document.body) { setTimeout(boot, 200); return; }
    sync();
    setInterval(sync, 600);
    document.addEventListener('focusin', sync, true);
    document.addEventListener('focusout', function () { setTimeout(sync, 250); }, true);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
