// Policy pages: the "On this page" list starts closed so phones get straight
// to the text; on wide screens, where it sits in the margin, open it.
(function () {
  const toc = document.querySelector('.toc details');
  if (toc && window.matchMedia('(min-width: 960px)').matches) toc.open = true;
})();
