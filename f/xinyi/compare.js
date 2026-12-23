(() => {
  'use strict';
  const dialog = document.querySelector('#comparison');
  const trigger = document.querySelector('#compare');
  const terms = Array.from(document.querySelectorAll('#calculator [data-term]'));
  const amount = document.querySelector('#amount');
  const money = value => Math.round(value).toLocaleString('zh-TW');

  dialog.innerHTML = `
    <div class="cmp-top">
      <div>
        <h2 id="compare-title">月付比較</h2>
        <p>試算金額 <strong></strong></p>
      </div>
      <button type="button" class="close" aria-label="關閉月付比較">
        <svg aria-hidden="true" viewBox="0 0 24 24"><path d="M6 6L18 18M18 6L6 18"/></svg>
      </button>
    </div>
    <div class="cmp-columns" aria-hidden="true">
      <span>期數</span><span>年利率</span><span>每月應還</span><span>總利息</span>
    </div>
    <div class="cmp-list" role="group" aria-label="選擇還款期數"></div>
    <p class="cmp-tip">點選一列即可套用期數。金額以新臺幣計，僅供試算參考。</p>`;

  const list = dialog.querySelector('.cmp-list');
  const close = dialog.querySelector('.close');
  trigger.setAttribute('aria-controls', dialog.id);
  trigger.addEventListener('click', () => {
    const principal = amount.valueAsNumber;
    dialog.querySelector('.cmp-top strong').textContent = 'NT$ ' + money(principal);
    const quotes = terms.map(term => {
      const months = Number(term.dataset.term);
      return { term, months, ...window.estimatePayment(principal, months) };
    });
    const largest = Math.max(...quotes.map(quote => quote.payment));
    const buttons = quotes.map(({term, months, annualRate, payment}) => {
      const button = document.createElement('button');
      const rate = (annualRate * 100).toFixed(1) + '%';
      const monthly = money(payment);
      // The main calculator rounds only after computing the full term's interest.
      const interest = money(payment * months - principal);
      button.type = 'button';
      button.dataset.months = months;
      button.setAttribute('aria-pressed', term.getAttribute('aria-pressed'));
      button.setAttribute('aria-label', `${months} 期，年利率 ${rate}，每月應還 ${monthly} 元，總利息 ${interest} 元`);
      button.style.setProperty('--cmp-width', payment / largest * 100 + '%');
      button.innerHTML = `
        <span class="cmp-term">${months} 期</span>
        <span class="cmp-rate">${rate}</span>
        <strong class="cmp-monthly">${monthly}</strong>
        <span class="cmp-interest">${interest}</span>`;
      button.addEventListener('click', () => {
        dialog.close();
        term.click();
      });
      return button;
    });
    list.replaceChildren(...buttons);
    dialog.showModal();
    const selected = list.querySelector('[aria-pressed="true"]');
    selected.focus({ preventScroll: true });
    list.scrollTop = selected.offsetTop - (list.clientHeight - selected.offsetHeight) / 2;
  });

  close.addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', event => {
    if (event.target !== dialog) return;
    const {left, right, top, bottom} = dialog.getBoundingClientRect();
    if (event.clientX < left || event.clientX > right || event.clientY < top || event.clientY > bottom) {
      dialog.close();
    }
  });
  list.addEventListener('keydown', event => {
    const index = Array.from(list.children).indexOf(event.target);
    if (index < 0) return;
    const last = list.children.length - 1;
    const next = { Home: 0, End: last, ArrowDown: Math.min(index + 1, last), ArrowUp: Math.max(0, index - 1) };
    if (!Object.prototype.hasOwnProperty.call(next, event.key)) return;
    event.preventDefault();
    list.children[next[event.key]].focus();
  });
})();
