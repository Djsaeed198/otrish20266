/* صفحه‌های /feature/... یک H1 استاتیک برای خزنده‌ها دارند و اپ React هم H1
   خودش را رندر می‌کند. وقتی اپ بالا آمد، H1 استاتیک را به H2 تبدیل می‌کنیم تا
   در DOM نهایی فقط یک H1 بماند. */
(function () {
  function demote() {
    var staticH1 = document.getElementById('otr-feature-h1');
    if (!staticH1 || staticH1.tagName !== 'H1') return;
    var root = document.getElementById('root');
    if (!root || !root.querySelector('h1')) return;
    var h2 = document.createElement('h2');
    h2.id = staticH1.id;
    var style = staticH1.getAttribute('style');
    if (style) h2.setAttribute('style', style);
    h2.textContent = staticH1.textContent;
    staticH1.parentNode.replaceChild(h2, staticH1);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', demote);
  else demote();
  window.setTimeout(demote, 600);
  window.setTimeout(demote, 1800);
  if (window.MutationObserver) {
    var root = document.getElementById('root');
    if (root) new MutationObserver(demote).observe(root, { childList: true, subtree: true });
  }
})();
