import { connect } from './services.js?v=1';

const element = (id) => document.getElementById(id);
const service = connect();
const amount = element('amount');
const form = element('lead-form');
const send = element('submit-lead');
const message = element('form-message');
const lineLink = element('line-link');
const lineMessage = element('line-message');
const lineRetry = element('retry-line');
const applications = { estimate: 'home-title', application: 'application-title', success: 'success-title' };
const format = new Intl.NumberFormat('zh-TW', { maximumFractionDigits: 0 });
const money = (value) => `NT$ ${format.format(value)}`;
const interestRate = new Map([[24, 3.5], [36, 3], [60, 2.5], [84, 2], [120, 1.5], [144, 1.5], [180, 1.5], [240, 1.5], [300, 1.5], [360, 1.5]]);
const shortBanks = { accepted: '非警示戶', blocked: '警示戶' };
const bankNote = element('warning-note');
const standardBankNote = bankNote.textContent;

let appliedAmount = null;
let qualifiedLead = null;
let attemptId = null;
let saving = false;
let lineLoading = false;
let line = '';
let lineMarked = false;

function view(name) {
  for (const key of Object.keys(applications)) element(key).hidden = key !== name;
  element(applications[name]).focus({ preventScroll: true });
  window.scrollTo(0, 0);
}

function chosenBand(value) {
  if (value <= 100000) return '5萬-10萬';
  if (value <= 300000) return '10萬-30萬';
  if (value <= 500000) return '30萬-50萬';
  return '50萬以上';
}

function updateEstimate() {
  const principal = amount.valueAsNumber;
  const months = Number(document.querySelector('input[name="months"]:checked').value);
  const annual = interestRate.get(months);
  const rate = annual / 1200;
  const total = months * (principal * rate / -Math.expm1(-months * Math.log1p(rate)));
  const amountLabel = money(principal);
  amount.setAttribute('aria-valuetext', amountLabel);
  const percent = (principal - Number(amount.min)) / (Number(amount.max) - Number(amount.min));
  amount.style.setProperty('--fill', `${percent * 100}%`);
  element('amount-label').textContent = amountLabel;
  element('payment').textContent = money(total / months);
  element('annual-rate').textContent = `${annual.toFixed(1)}%`;
  element('total-interest').textContent = money(total - principal);
  element('total-payment').textContent = money(total);
}

function browserContext() {
  const query = new URLSearchParams(location.search);
  const explicit = (query.get('utm_source') || query.get('source') || '').trim().slice(0, 80);
  const agent = navigator.userAgent;
  const findLabel = (choices) => choices.find(([pattern]) => pattern.test(agent))?.[1];
  const device = findLabel([[/iPad|Tablet/i, '平板'], [/iPhone|iPod/i, '手機（iPhone）'], [/Android.*Mobile/i, '手機（Android）'], [/Android/i, '平板（Android）'], [/Windows/i, '桌機（Windows）'], [/Macintosh/i, '桌機（macOS）'], [/Linux/i, '桌機（Linux）']]);
  const browser = findLabel([[/FBAN|FBAV|FB_IAB/i, 'Facebook 內建瀏覽器'], [/Instagram/i, 'Instagram 內建瀏覽器'], [/Line\//i, 'LINE 內建瀏覽器'], [/Edg\//i, 'Microsoft Edge'], [/CriOS\//i, 'Google Chrome（iOS）'], [/Chrome\//i, 'Google Chrome'], [/FxiOS\//i, 'Firefox（iOS）'], [/Firefox\//i, 'Firefox'], [/Safari\//i, 'Safari']]);
  return {
    source_url: location.href,
    traffic_source: explicit || (query.get('fbclid') ? 'FB' : query.get('ttclid') ? 'TikTok' : null),
    user_agent: agent,
    device_type: device || '其他設備',
    browser_name: browser || '其他瀏覽器',
  };
}

function newAttemptId() {
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 15) | 64;
  bytes[8] = (bytes[8] & 63) | 128;
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

function readApplicant() {
  const data = new FormData(form);
  const trim = (name) => String(data.get(name) ?? '').trim();
  const name = trim('name');
  const age = trim('age');
  const phone = trim('phone');
  const bank = trim('warning_account');
  const errors = new Map();
  if (!name) errors.set('name', '請填寫本人真實姓名。');
  if (!/^\d{1,3}$/.test(age) || Number(age) < 18 || Number(age) > 100) errors.set('age', '請輸入 18 至 100 的整數年齡。');
  if (!phone) errors.set('phone', '請填寫手機號碼。');
  for (const id of ['name', 'age', 'phone']) {
    element(`${id}-error`).textContent = errors.get(id) || '';
    element(id).setAttribute('aria-invalid', String(errors.has(id)));
  }
  if (errors.size) {
    message.textContent = '請確認上方標示的欄位。';
    element(errors.keys().next().value).focus();
    return null;
  }
  if (bank !== shortBanks.accepted) {
    message.textContent = bank === shortBanks.blocked ? standardBankNote : '請選擇是否為警示戶/告誡戶。';
    form.querySelector('input[name="warning_account"]:checked, input[name="warning_account"]').focus();
    return null;
  }
  return { name, age, phone, q2_bank_status: bank, q3_amount_needed: trim('amount_band') };
}

function displayLine() {
  lineLink.hidden = !line;
  lineRetry.hidden = Boolean(line) || lineLoading;
  if (line) lineLink.href = line;
  else lineLink.removeAttribute('href');
  lineMessage.textContent = lineLoading ? '正在載入 LINE 連結，資料已送出。'
    : !line ? '資料已送出。LINE 連結暫時無法取得，請重新載入連結，不必再次送件。'
    : service.preview ? '本地預覽：此按鈕不會開啟真實 LINE。' : '點擊時會嘗試複製姓名。';
}

async function refreshLine() {
  if (lineLoading) return;
  lineLoading = true;
  displayLine();
  try { line = await service.line(); } catch { line = ''; }
  finally { lineLoading = false; displayLine(); }
}

async function submitApplication(event) {
  event.preventDefault();
  if (saving || qualifiedLead) return;
  message.textContent = '';
  const details = readApplicant();
  if (!details) return;
  saving = true;
  send.disabled = true;
  element('return-estimate').disabled = true;
  send.firstChild.textContent = '正在送出資料…';
  try {
    attemptId ??= newAttemptId();
    await service.submit({ ...details, ...browserContext(), id: attemptId, landing_variant: 'L' });
  } catch (error) {
    message.textContent = error.status >= 400 && error.status < 500 && error.status !== 409
      ? '目前無法送出。請確認資料後再試。'
      : error.status === 409 ? '暫時無法確認送件狀態。請勿重複填寫。'
      : '未能確認送件，資料已保留。請稍後重試。';
    return;
  } finally {
    saving = false;
    send.disabled = false;
    element('return-estimate').disabled = false;
    send.firstChild.textContent = '立即送件・確認可辦額度';
  }
  qualifiedLead = { id: attemptId, name: details.name };
  element('handover-name').textContent = details.name;
  view('success');
  displayLine();
  service.converted();
}

element('home-title').tabIndex = -1;
element('preview-note').hidden = !service.preview;
amount.addEventListener('input', updateEstimate);
document.querySelector('.terms').addEventListener('change', updateEstimate);
element('open-application').addEventListener('click', () => {
  const principal = amount.valueAsNumber;
  if (appliedAmount !== principal) form.elements.amount_band.value = chosenBand(principal);
  appliedAmount = principal;
  view('application');
});
element('return-estimate').addEventListener('click', () => view('estimate'));
form.addEventListener('submit', submitApplication);
form.querySelector('.bank-choices').addEventListener('change', () => {
  message.textContent = form.elements.warning_account.value === shortBanks.blocked ? standardBankNote : '';
});
lineRetry.addEventListener('click', refreshLine);
lineLink.addEventListener('click', (event) => {
  if (service.preview || !qualifiedLead || !line) { event.preventDefault(); return; }
  if (!lineMarked) { lineMarked = true; service.clicked(qualifiedLead.id); }
  navigator.clipboard?.writeText(qualifiedLead.name).then(() => {
    lineMessage.textContent = '姓名已複製，可貼到 LINE 對話。';
  }, () => { lineMessage.textContent = '無法自動複製，請在 LINE 手動輸入姓名。'; });
});

// Fixed examples; never imply real-time traffic, funding or approval.
const examples = [['臺北市', '50萬'], ['高雄市', '200萬'], ['臺中市', '80萬']];
if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
  let active = 0;
  setInterval(() => {
    if (document.hidden || element('estimate').hidden) return;
    active = (active + 1) % examples.length;
    const [city, value] = examples[active];
    element('activity-example').textContent = `${city} · 已完成申請`;
    element('activity-amount').textContent = value;
  }, 7000);
}
updateEstimate();
void refreshLine();
