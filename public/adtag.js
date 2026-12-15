(function () {
  'use strict';
  var tag = document.currentScript;
  if (!tag || !tag.dataset.placement) return;
  try {
    var base = new URL(tag.src).origin;
    var id = tag.dataset.placement;
    if (!/^pl_[a-f0-9]{32}$/.test(id)) return;
    var frame = document.createElement('iframe');
    frame.title = 'Advertisement';
    var query = new URLSearchParams();
    if (tag.dataset.audienceToken) query.set('audience', tag.dataset.audienceToken);
    if (['food', 'travel', 'hotels'].indexOf(tag.dataset.context) !== -1) query.set('context', tag.dataset.context);
    frame.src = base + '/serve/' + encodeURIComponent(id) + (query.size ? '?' + query.toString() : '');
    frame.width = String(Math.max(1, Math.min(4096, Number(tag.dataset.width) || 300)));
    frame.height = String(Math.max(1, Math.min(4096, Number(tag.dataset.height) || 250)));
    frame.loading = 'lazy';
    frame.referrerPolicy = 'origin';
    frame.setAttribute('sandbox', 'allow-scripts allow-popups allow-popups-to-escape-sandbox');
    frame.setAttribute('scrolling', 'no');
    frame.style.cssText = 'display:block;border:0;max-width:100%;background:transparent;';
    tag.parentNode.insertBefore(frame, tag.nextSibling);
  } catch (_) { /* A failed ad never blocks the publisher page. */ }
}());
