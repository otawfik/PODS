// Share links (/plan/ and /pod/): fills in what the link is about. The database
// function share_preview decides what a visitor may see; if it says nothing,
// the page keeps its general text. Links are made in src/utils/share.ts.
(function () {
  const API = 'https://utnezmiwsftmcijwuika.supabase.co/rest/v1/rpc/share_preview';
  // Made to be public, like the one inside the app.
  const KEY = 'sb_publishable_RF4loKj9CQHqW-_Gj2iEDg_gTsmovTm';
  const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

  const kind = location.pathname.startsWith('/plan') ? 'plan' : 'pod';
  const id = new URLSearchParams(location.search).get('i') || '';
  const code = /^#([A-Z0-9]{4,12})$/i.exec(location.hash)?.[1] || null;
  if (!UUID.test(id)) return;

  const invite = document.querySelector('.invite');
  const show = (selector, text) => {
    const el = invite.querySelector(selector);
    el.textContent = text;
    el.hidden = !text;
  };

  const open = invite.querySelector('.open');
  open.href = kind === 'plan' ? `pods://activity/${id}` : `pods://pod/${id}${code ? `?code=${code}` : ''}`;
  open.hidden = !/iPhone/.test(navigator.userAgent);

  const time = (d) => d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
  const day = (d) => d.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
  const count = (n, one, many) => `${n} ${n === 1 ? one : many}`;

  fetch(API, {
    method: 'POST',
    headers: { apikey: KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify({ p_kind: kind, p_id: id, p_code: code }),
  })
    .then((res) => (res.ok ? res.json() : null))
    .then((found) => {
      if (!found) return;
      if (kind === 'plan') {
        const start = new Date(found.startsAt);
        show('h1', found.title);
        show('.when', `${day(start)}, ${time(start)} to ${time(new Date(found.endsAt))}`);
        const spots = found.spotsLeft ? count(found.spotsLeft, 'spot left', 'spots left') : 'Full right now';
        show('.about', found.pod ? `${spots} · ${found.pod}` : spots);
      } else {
        show('h1', found.name);
        show('.when', `${found.category} · ${count(found.members, 'member', 'members')}`);
        show('.about', found.description);
      }
    })
    .catch(() => {});
})();
