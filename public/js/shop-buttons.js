/**
 * Buttons: card heart and +, filter pills, back / clear, grid toggle, floating bar
 */
(function () {
  const ur = document.documentElement.lang === 'ur';
  const $ = id => document.getElementById(id);

  let toastTimer;
  function toast(message) {
    const box = $('sb_toast');
    if (!box) return;
    box.textContent = message;
    box.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { box.hidden = true; }, 2500);
  }

  // Sends the card's form in the background so the page does not reload or scroll
  async function send(form) {
    const res = await fetch(form.getAttribute('action'), {
      method: 'POST',
      headers: { 'X-Requested-With': 'XMLHttpRequest' },
      body: new URLSearchParams(new FormData(form))
    });
    if (res.status === 401) {
      location.href = '/auth/login?redirect=' + encodeURIComponent(location.pathname + location.search);
      return null;
    }
    const data = await res.json();
    if (!data.success) throw new Error(data.error);
    return data;
  }

  document.addEventListener('submit', async e => {
    const form = e.target;
    const isAdd = form.classList.contains('sb-add-form');
    if (!isAdd && !form.classList.contains('sb-heart-form')) return;
    e.preventDefault();
    const btn = form.querySelector('button');
    btn.disabled = true;
    try {
      const data = await send(form);
      if (!data) return;
      if (isAdd) {
        const badge = $('sb_cart_count');
        if (badge) { badge.textContent = data.cartCount > 99 ? '99+' : data.cartCount; badge.hidden = !data.cartCount; }
        btn.classList.add('done');
        setTimeout(() => btn.classList.remove('done'), 900);
        toast(ur ? 'کارٹ میں شامل ہو گیا' : 'Added to cart');
      } else {
        btn.setAttribute('aria-pressed', String(data.added));
        toast(data.added ? (ur ? 'پسندیدہ میں محفوظ' : 'Saved to wishlist') : (ur ? 'پسندیدہ سے ہٹا دیا' : 'Removed from wishlist'));
      }
    } catch (err) {
      toast(err.message || (ur ? 'دوبارہ کوشش کریں' : 'Something went wrong. Please try again.'));
    } finally {
      btn.disabled = false;
    }
  });

  // Filter pills: one menu open at a time, close on outside click or Escape
  const pills = document.querySelectorAll('.sb-pill');
  pills.forEach(p => p.addEventListener('toggle', () => { if (p.open) pills.forEach(o => { if (o !== p) o.open = false; }); }));
  document.addEventListener('click', e => pills.forEach(p => { if (!p.contains(e.target)) p.open = false; }));
  document.addEventListener('keydown', e => { if (e.key === 'Escape') pills.forEach(p => { p.open = false; }); });

  // Back
  const back = $('sb_back');
  if (back) back.addEventListener('click', () => {
    if (document.referrer.startsWith(location.origin) && history.length > 1) history.back();
    else location.href = '/catalog';
  });

  // Clear search
  const input = $('global_search_input');
  const clear = $('sb_clear');
  if (input && clear) {
    const sync = () => { clear.hidden = !input.value; };
    input.addEventListener('input', sync);
    clear.addEventListener('click', e => {
      e.stopPropagation();
      input.value = '';
      input.dispatchEvent(new Event('input'));
      input.focus();
    });
    sync();
  }

  // Grid size, remembered on this browser
  const grid = $('sb_products');
  const gridBtn = $('sb_grid');
  if (grid && gridBtn) {
    const apply = large => { grid.classList.toggle('large', large); gridBtn.setAttribute('aria-pressed', String(large)); };
    try { apply(localStorage.getItem('sb_grid') === 'large'); } catch (e) {}
    gridBtn.addEventListener('click', () => {
      const large = !grid.classList.contains('large');
      apply(large);
      try { localStorage.setItem('sb_grid', large ? 'large' : 'small'); } catch (e) {}
    });
  }
})();
