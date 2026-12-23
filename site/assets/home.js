// Plays the phone mockup once: request a spot, pending, "You're in!", going.
// With reduced motion it jumps straight to the approved state. The
// "Play again" button appears after the first run and then stays, so
// keyboard focus is never pulled out from under it.
(function () {
  const phone = document.querySelector('.phone');
  const replay = document.querySelector('.replay');
  if (!phone || !replay) return;
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  let timers = [];

  function set(state) { phone.setAttribute('data-state', state); }
  function later(ms, fn) { timers.push(setTimeout(fn, ms)); }

  function play() {
    timers.forEach(clearTimeout);
    timers = [];
    if (reduce.matches) { set('approved'); return; }
    set('idle');
    later(1400, function () { set('pending'); });
    later(3400, function () { set('approved'); });
    later(7400, function () { set('done'); replay.hidden = false; });
  }

  replay.addEventListener('click', play);

  // Start when the phone is on screen, once.
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver(function (entries) {
      if (entries[0].isIntersecting) { io.disconnect(); play(); }
    }, { threshold: 0.25 });
    io.observe(phone);
  } else {
    play();
  }
})();
