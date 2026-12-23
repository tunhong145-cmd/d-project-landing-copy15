(function () {
  'use strict';

  var SUPABASE_URL = 'https://sfiflidnsrdotoidvcmh.supabase.co';
  var SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_F9QbR2X9iJp62lf3aJnh8w_NXlYl3aD';
  var VALID_AMOUNTS = ['10萬-20萬', '20萬-30萬', '30萬-50萬', '50萬-100萬'];
  var LANDING_VARIANT = 'F';
  var IS_LOCAL_PREVIEW = location.protocol === 'file:' || /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
  var STORAGE_KEY = 'd_project_f_selected_amount';
  var ENTERPRISE_LINE_ID = '';
  var ENTERPRISE_LINE_URL = 'https://lin.ee/591VM3X';
  var repositoryPixelsReady = !IS_LOCAL_PREVIEW && window.RepoPixels ? window.RepoPixels.load(LANDING_VARIANT) : Promise.resolve([]);
  var initializedPixelIds = {};

  function safeSessionGet(key) {
    try { return sessionStorage.getItem(key) || ''; } catch (error) { return ''; }
  }

  function safeSessionSet(key, value) {
    try { sessionStorage.setItem(key, value); } catch (error) { /* session storage is optional */ }
  }


  function getTrackingParams() {
    var source = new URLSearchParams(window.location.search);
    var allowed = [
      'utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term',
      'source', 'fbclid', 'ttclid',
      'campaign_id', 'adset_id', 'ad_id', 'ad_name', 'placement', 'site_source_name'
    ];
    var target = new URLSearchParams();
    allowed.forEach(function (key) {
      var value = source.get(key);
      if (value) target.set(key, value);
    });
    return target;
  }

  function getTrafficSource() {
    var params = new URLSearchParams(window.location.search);
    var explicit = (params.get('utm_source') || params.get('source') || '').trim();
    if (explicit) return explicit.slice(0, 80);
    if (params.get('fbclid')) return 'FB';
    if (params.get('ttclid')) return 'TikTok';
    return '';
  }

  function createLeadId() {
    if (window.crypto && typeof window.crypto.randomUUID === 'function') return window.crypto.randomUUID();
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function (char) {
      var random = Math.random() * 16 | 0;
      var value = char === 'x' ? random : (random & 3 | 8);
      return value.toString(16);
    });
  }

  function installFbPixelBase() {
    if (window.fbq) return;
    var fbq = function () {
      fbq.callMethod ? fbq.callMethod.apply(fbq, arguments) : fbq.queue.push(arguments);
    };
    window.fbq = fbq;
    if (!window._fbq) window._fbq = fbq;
    fbq.push = fbq;
    fbq.loaded = true;
    fbq.version = '2.0';
    fbq.queue = [];
    var script = document.createElement('script');
    script.async = true;
    script.src = 'https://connect.facebook.net/en_US/fbevents.js';
    var firstScript = document.getElementsByTagName('script')[0];
    firstScript.parentNode.insertBefore(script, firstScript);
  }

  function initializeFbPixels(pixelIds) {
    installFbPixelBase();
    var newlyInitializedIds = [];
    pixelIds.forEach(function (pixelId) {
      var normalized = String(pixelId || '').trim();
      if (!/^\d{8,20}$/.test(normalized) || initializedPixelIds[normalized]) return;
      window.fbq('init', normalized);
      initializedPixelIds[normalized] = true;
      newlyInitializedIds.push(normalized);
    });
    newlyInitializedIds.forEach(function (pixelId) {
      window.fbq('trackSingle', pixelId, 'PageView');
    });
  }

  function trackFbEvent(eventName, parameters) {
    if (typeof window.fbq !== 'function') return;
    Object.keys(initializedPixelIds).forEach(function (pixelId) {
      window.fbq('trackSingle', pixelId, eventName, parameters || {});
    });
  }

  function applyLineConfig() {
    var lineButton = document.getElementById('line-add-button');
    var lineIdText = document.getElementById('line-id-text');
    var lineIdLabel = lineIdText ? lineIdText.closest('.line-id-label') : null;
    if (lineButton) lineButton.href = ENTERPRISE_LINE_URL;
    if (lineIdText) lineIdText.textContent = ENTERPRISE_LINE_ID;
    if (lineIdLabel) lineIdLabel.hidden = !ENTERPRISE_LINE_ID;
  }

  async function loadSiteConfig() {
    if (IS_LOCAL_PREVIEW) return;
    try {
      var response = await fetch(SUPABASE_URL + '/rest/v1/site_settings?id=eq.1&select=line_url,fg_line_url,line_id', {
        headers: {
          apikey: SUPABASE_PUBLISHABLE_KEY,
          Authorization: 'Bearer ' + SUPABASE_PUBLISHABLE_KEY
        }
      });
      if (!response.ok) throw new Error('Settings unavailable');
      var rows = await response.json();
      var settings = rows && rows[0] ? rows[0] : {};
      var configuredLineUrl = settings.fg_line_url || settings.line_url;
      if (configuredLineUrl) {
        ENTERPRISE_LINE_URL = String(configuredLineUrl).trim();
        ENTERPRISE_LINE_ID = /^https:\/\/lin\.ee\//i.test(ENTERPRISE_LINE_URL)
          ? ''
          : String(settings.line_id || '').trim();
      }
    } catch (error) { /* Keep the original F fallback when settings are unavailable. */ }
    applyLineConfig();
  }

  loadSiteConfig();
  // Keep pixel readiness independent of the LINE lookup.
  var pixelsReady = repositoryPixelsReady.then(function (ids) {
    if (!IS_LOCAL_PREVIEW && ids.length) initializeFbPixels(ids);
  }).catch(function () { /* An unavailable pixel must not stop an application. */ });

  const $ = q => document.querySelector(q);
  const all = q => Array.from(document.querySelectorAll(q));
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const move = (el, frames, ms, delay = 0) => {
    if (reduced.matches || !el.animate) return;
    el.getAnimations().filter(a=>!a.animationName).forEach(a=>a.cancel());
    el.animate(frames, { duration: ms, delay, easing:'cubic-bezier(.18,.73,.28,1)',fill:'backwards' });
  };
  const range = $('#amount');
  const format = n => Math.round(n).toLocaleString('zh-TW');
  const money = n => 'NT$ ' + format(n);
  const bandButtons = all('[data-band]');
  const form = $('#lead-form');
  let months = 60;
  const press = (buttons, selected) => {
    for(const button of buttons) button.setAttribute('aria-pressed',String(button === selected));
  };
  const pulse = kind => window.dispatchEvent(new CustomEvent('city-pulse',{
    detail:{kind,level:(range.valueAsNumber - 100000)/900000}
  }));

  function roll(el, number) {
    const value = format(number);
    const before = el.textContent;
    if(value === before) return;
    if(reduced.matches){ el.textContent = value; return; }
    const direction = number > +before.replaceAll(',','') ? 1 : -1;
    // Only the changing digits move. The readout itself always matches the slider.
    el.replaceChildren(...Array.from(value, (char, i) => {
      const digit = document.createElement('span');
      digit.textContent = char;
      if(before[before.length+i-value.length] !== char) {
        move(digit,[{opacity:.52,transform:'translateY('+direction*22+'%)'},{opacity:1,transform:'none'}],
          230, (value.length-1-i)*12);
      }
      return digit;
    }));
  }

  // The F form and its old deep links share four intake ranges.
  const submitButton=$('#next'), formStatus=$('#form-status'), warningHelp=$('#warning-help');
  const lineButton=$('#line-add-button'), lineNameToSend=$('#line-name-to-send');
  const copyLineNameStatus=$('#copy-line-name-status');
  let submittedApplicantName='', selectedAmount='', isSubmitting=false, metadataPromise;
  const bands = [
    {end:200000, value:VALID_AMOUNTS[0], mid:150000},
    {end:300000, value:VALID_AMOUNTS[1], mid:250000},
    {end:500000, value:VALID_AMOUNTS[2], mid:400000},
    {end:1000000,value:VALID_AMOUNTS[3], mid:750000}
  ];
  const storedPrincipal='d_project_f_copper_calc_amount';
  const incoming=new URLSearchParams(location.search);
  const fromLink=bands.find(item=>item.value===incoming.get('amount'));
  const fromStorage=bands.find(item=>item.value===safeSessionGet(STORAGE_KEY));
  const fromApply=/\/apply\.html$/i.test(location.pathname);
  const bandFor=principal=>bands.find(item=>principal<=item.end);
  const lastValue=Number(safeSessionGet(storedPrincipal));
  if(fromLink) range.value=fromLink.mid;
  else if(lastValue>=100000 && lastValue<=1000000 && lastValue%50000===0 &&
          (!fromStorage || bandFor(lastValue)===fromStorage)) range.value=lastValue;
  else if(fromStorage) range.value=fromStorage.mid;
  if(IS_LOCAL_PREVIEW){
    document.title+=' · 本機預覽';
    $('#form-caption').textContent='本機預覽，請使用測試資料。';
    $('#received').textContent='本機預覽・尚未實際送出';
    $('#privacy').textContent='本機預覽，資料不會送出。';
    lineButton.removeAttribute('href');
    lineButton.setAttribute('role','button');
    lineButton.tabIndex=0;
    lineButton.onkeydown=ev=>{if(ev.key==='Enter'||ev.key===' '){ev.preventDefault();lineButton.click()}};
  }
  function selectBand(button){
    if(isSubmitting)return;
    selectedAmount=button.dataset.band;
    press(bandButtons,button);
    $('#summary').textContent = button.dataset.band;
  }
  // Both the comparison table and main quote use the original F rate schedule.
  window.estimatePayment = function(principal, term) {
    const annualRate = ({24:.035,36:.03,60:.025,84:.02})[term] || .015;
    const r = annualRate / 12;
    return {annualRate, payment:principal*r/(1-(1+r)**(-term))};
  };
  function recalculate(){
    const p = range.valueAsNumber;
    const {annualRate, payment:monthly} = window.estimatePayment(p, months);
    const annual = annualRate * 100;
    $('.track').style.setProperty('--fraction',(p-100000)/900000);
    range.setAttribute('aria-valuetext',money(p));
    roll($('#amount-value'),p);
    roll($('#payment'),monthly);
    $('#rate').textContent = annual.toFixed(1)+'%';
    $('#interest').textContent = money(monthly*months-p);
    $('#total').textContent = money(monthly*months);
    $('#principal').textContent = money(p);
    $('#months').textContent = months + ' 期';
    selectBand(bandButtons[bands.indexOf(bandFor(p))]);
  }
  range.oninput = () => {recalculate();pulse('amount')};
  range.onchange = () => move($('.bead'),[{transform:'scale(1.28)'},{transform:'scale(.9)'},{transform:'none'}],330);
  const terms = all('[data-term]');
  for(const button of terms) button.onclick = () => {
    months = Number(button.dataset.term);
    press(terms,button);
    recalculate();
    pulse('term');
    move(button,[{transform:'translateY(2px) scale(.92)'},{transform:'scale(1.06)'},{transform:'none'}],330);
    move($('#rate'),[{opacity:.4,transform:'translateY(5px)'},{opacity:1,transform:'none'}],350);
    move($('.plaque'),[{filter:'brightness(1.17)'},{filter:'none'}],600);
  };
  for(const button of bandButtons) button.onclick = () => {
    if(isSubmitting)return;
    selectBand(button);
    if(bandFor(range.valueAsNumber).value!==selectedAmount){
      range.value=bands[bandButtons.indexOf(button)].mid;
      recalculate();
    }
    rememberSelection();
    move(button, [{transform:'scale(.96)'},{transform:'none'}],240);
  };
  $('#purpose').onclick = () => $('#uses').showModal();
  $('#detail').onclick = () => $('#costs').showModal();
  const uses = all('.purposes button');
  for(const option of uses) option.onclick = () => {
    press(uses, option);
    $('#purpose-value').textContent=option.textContent;
    $('#uses').close();
    move($('#purpose-value'),[{opacity:.3,transform:'translateY(8px)'},{opacity:1,transform:'none'}],280);
  };
  for(const dialog of all('#costs, #uses')){
    dialog.querySelector('.close').onclick=()=>dialog.close();
    dialog.onclick=e=>{
      if(e.target!==dialog)return;
      const b=dialog.getBoundingClientRect();
      if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)dialog.close();
    };
  }

  // Historical records shared by the reference page; never present them as live alerts.
  const records = [
    ['臺北市','陳*華',50],['高雄市','林*豪',200],['臺中市','黃*婷',80],
    ['新北市','張*偉',150],['桃園市','李*傑',30],['臺南市','吳*玲',120],
    ['新竹市','劉*宇',45],['彰化縣','王*志',60],['屏東縣','楊*雅',90],['苗栗縣','蔡*明',100]
  ].filter(([, , amount]) => amount * 10000 >= Number(range.min) && amount * 10000 <= Number(range.max));
  const notice=$('.notice');
  let cursor=0, timer, hovered=false;
  function ticker(){
    const [city,name,sum]=records[cursor];
    $('#who').textContent=city+'　'+name;
    $('#sum').textContent=sum+' 萬';

    move($('.ticker'),[{opacity:0,transform:'translateY(15px)'},{opacity:1,transform:'none'}],540);
  }
  function updateTicker(){
    clearInterval(timer);
    if (!document.hidden && !$('#calculator').hidden && !reduced.matches && !hovered && !notice.contains(document.activeElement)){
      timer=setInterval(()=>{
        cursor=(cursor+1)%records.length;
        ticker();
      },5200);
    }
  }
  notice.onpointerenter=ev=>{ if(ev.pointerType==='mouse'){hovered=true;updateTicker()} };
  notice.onpointerleave=()=>{hovered=false;updateTicker()};
  notice.onfocus=updateTicker;
  notice.onblur=()=>queueMicrotask(updateTicker);
  document.addEventListener('visibilitychange',updateTicker);
  reduced.addEventListener('change',updateTicker);

  function view(id){
    for(const s of all('.view')) s.hidden=s.id!==id;
    $('#disclosure').hidden=id==='calculator';
    window.scrollTo(0,0);
    const active = $('#'+id);
    active.tabIndex=-1;
    active.focus({preventScroll:true});
    updateTicker();
  }
  const art=$('.hero-art');
  art.onclick=()=>{
    pulse('tap');
    move(art,[{scale:'1'},{scale:'1.028',offset:.33},{scale:'1'}],830);
  };
  art.onpointermove=ev=>{
    if(reduced.matches||ev.pointerType!=='mouse')return;
    const {left,top,width,height}=$('.hero').getBoundingClientRect();
    art.style.setProperty('--dx',((ev.clientX-left)/width-.5)*3.4+'px');
    art.style.setProperty('--dy',((ev.clientY-top)/height-.5)*3+'px');
  };
  art.onpointerleave=()=>{art.style.removeProperty('--dx');art.style.removeProperty('--dy')};


  const pieces=(n,cb)=>Array.from({length:n},(_,i)=>cb(i)).join('');
  function engraving(){
   const waves=pieces(23,i=>'<path d="M-10 '+(124+i)+' C180 '+(47+i*3)+' 191 '+(170+i/2)+' 367 '+(70+i*1.5)+'" stroke="url(#metalLine)" stroke-width="'+(i?'.42':'1.1')+'" opacity="'+(i?.42:1)+'"/>');
   const etch='<defs><linearGradient id="metalLine" x1="0" y1="1" x2=".83" y2="0"><stop stop-color="#a56b2c"/><stop offset=".56" stop-color="#ffeda9"/><stop offset="1" stop-color="#d8a65a"/></linearGradient></defs>';
   const threads='<g transform="translate(0 7)"><defs><linearGradient id="threads"><stop stop-color="white" stop-opacity="0"/><stop offset=".2" stop-color="white" stop-opacity=".18"/><stop offset=".68" stop-color="white"/></linearGradient><mask id="t"><rect x="0" y="0" width="340" height="120" fill="url(#threads)"/></mask></defs><g mask="url(#t)">'+waves+'</g></g>';
   return etch+threads;
  }
  $('#ridges').innerHTML=engraving();

  function rememberSelection(){
    safeSessionSet(STORAGE_KEY,selectedAmount);
    safeSessionSet(storedPrincipal,range.value);
  }
  function trackPage(){
    if(!IS_LOCAL_PREVIEW) pixelsReady.then(()=>trackFbEvent('PageView'));
  }
  function openApplication(direct){
    if($('#calculator').hidden||isSubmitting)return;
    rememberSelection();
    $('#amount-editor').open=true;
    if(!metadataPromise)metadataPromise=IS_LOCAL_PREVIEW ? Promise.resolve({}) : collectClientMetadata();
    view('application');
    all('#lead-form > *').forEach((el,i)=>move(el,[{opacity:.5,transform:'translateY(12px)'},{opacity:1,transform:'none'}],340,i*32));
    // A direct visit to apply.html has already counted the initial PageView.
    if(!direct)trackPage();
  }
  $('#apply').onclick=()=>openApplication(false);
  $('#back').onclick=()=>{
    if(isSubmitting||$('#application').hidden)return;
    view('calculator');trackPage();
  };
  var ageInput = $('#age');
  ageInput.addEventListener('input', function () {
    ageInput.value = ageInput.value.replace(/\D/g, '').slice(0, 3);
  });
  ['name', 'age', 'phone'].forEach(function (key) {
    form.elements[key].addEventListener('input', function () {
      form.elements[key].classList.remove('invalid');
      form.querySelector('[data-error-for="' + key + '"]').textContent = '';
    });
  });
  all('input[name="warning_account"]').forEach(function (input) {
    input.addEventListener('change', function () {
      var blocked = input.checked && input.value === '警示戶';
      submitButton.disabled = isSubmitting || blocked;
      warningHelp.classList.toggle('rejected', blocked);
      warningHelp.textContent = blocked ? '警示戶或告誡戶目前無法送出申請。' : '本服務目前不受理警示戶或告誡戶申請。';
      form.querySelector('[data-error-for="warning_account"]').textContent = '';
    });
  });

  function clearErrors() {
    Array.prototype.forEach.call(form.querySelectorAll('.field-error'), function (element) { element.textContent = ''; });
    Array.prototype.forEach.call(form.querySelectorAll('input.invalid'), function (element) { element.classList.remove('invalid'); });
    formStatus.textContent = '';
  }

  function showFieldError(name, text) {
    var errorElement = form.querySelector('[data-error-for="' + name + '"]');
    var inputElement = form.elements[name];
    if (errorElement) errorElement.textContent = text;
    if (inputElement && inputElement.classList) inputElement.classList.add('invalid');
  }

  function readAndValidate() {
    clearErrors();
    var data = new FormData(form);
    var values = {
      name: String(data.get('name') || '').trim(),
      age: String(data.get('age') || '').trim(),
      phone: String(data.get('phone') || '').trim(),
      warningAccount: String(data.get('warning_account') || '')
    };
    var valid = true;
    var ageNumber = Number(values.age);

    if (!values.name) { showFieldError('name', '請填寫姓名。'); valid = false; }
    if (!/^\d{1,3}$/.test(values.age) || ageNumber < 1 || ageNumber > 120) {
      showFieldError('age', '請填寫正確年齡。');
      valid = false;
    }
    if (form.elements.phone && !values.phone) { showFieldError('phone', '請填寫手機號碼。'); valid = false; }
    if (!values.warningAccount) { showFieldError('warning_account', '請選擇是否為警示戶/告誡戶。'); valid = false; }
    if (values.warningAccount === '警示戶') {
      showFieldError('warning_account', '警示戶或告誡戶目前無法辦理。');
      formStatus.textContent = '本服務目前不受理警示戶或告誡戶，資料不會送出。';
      valid = false;
    }
    if (!VALID_AMOUNTS.includes(selectedAmount)) { formStatus.textContent = '請先選擇需求金額。'; valid = false; }

    return valid ? values : null;
  }

  function detectClientDevice(userAgent) {
    var ua = String(userAgent || '');
    if (/iPad|Tablet/i.test(ua)) return '平板';
    if (/iPhone|iPod/i.test(ua)) return '手機（iPhone）';
    if (/Android/i.test(ua)) return /Mobile/i.test(ua) ? '手機（Android）' : '平板（Android）';
    if (/Windows/i.test(ua)) return '桌機（Windows）';
    if (/Macintosh|Mac OS X/i.test(ua)) return '桌機（macOS）';
    if (/Linux/i.test(ua)) return '桌機（Linux）';
    return '其他設備';
  }

  function detectClientBrowser(userAgent) {
    var ua = String(userAgent || '');
    if (/FBAN|FBAV|FB_IAB/i.test(ua)) return 'Facebook 內建瀏覽器';
    if (/Instagram/i.test(ua)) return 'Instagram 內建瀏覽器';
    if (/Line\//i.test(ua)) return 'LINE 內建瀏覽器';
    if (/Edg\//i.test(ua)) return 'Microsoft Edge';
    if (/CriOS\//i.test(ua)) return 'Google Chrome（iOS）';
    if (/Chrome\//i.test(ua)) return 'Google Chrome';
    if (/FxiOS\//i.test(ua)) return 'Firefox（iOS）';
    if (/Firefox\//i.test(ua)) return 'Firefox';
    if (/Safari\//i.test(ua)) return 'Safari';
    return '其他瀏覽器';
  }

  async function collectClientMetadata() {
    var userAgent = navigator.userAgent || '';
    var metadata = {
      ip_address: '',
      device_type: detectClientDevice(userAgent),
      browser_name: detectClientBrowser(userAgent)
    };
    var controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    var timer = controller ? setTimeout(function () { controller.abort(); }, 2500) : null;
    try {
      var response = await fetch('https://api64.ipify.org?format=json', {
        cache: 'no-store',
        signal: controller ? controller.signal : undefined
      });
      if (response.ok) {
        var result = await response.json();
        metadata.ip_address = String(result.ip || '').trim();
      }
    } catch (error) {
      console.warn('IP lookup unavailable', error);
    } finally {
      if (timer) clearTimeout(timer);
    }
    return metadata;
  }

  async function submitLeadPayload(payload) {
    var options = {
      method: 'POST',
      headers: {
        apikey: SUPABASE_PUBLISHABLE_KEY,
        Authorization: 'Bearer ' + SUPABASE_PUBLISHABLE_KEY,
        'Content-Type': 'application/json',
        Prefer: 'return=minimal'
      },
      body: JSON.stringify(payload)
    };

    var optionalFields = ['traffic_source', 'ip_address', 'device_type', 'browser_name'];
    var response;
    for (var attempt = 0; attempt <= optionalFields.length; attempt += 1) {
      response = await fetch(SUPABASE_URL + '/rest/v1/leads', options);
      if (response.ok) return response;
      var errorText = await response.clone().text();
      var fallback = JSON.parse(options.body);
      var removedField = false;
      optionalFields.forEach(function (field) {
        if (Object.prototype.hasOwnProperty.call(fallback, field) && errorText.includes(field)) {
          delete fallback[field];
          removedField = true;
        }
      });
      if (!removedField) return response;
      options.body = JSON.stringify(fallback);
    }
    return response;
  }

  async function markLineClicked() {
    if (IS_LOCAL_PREVIEW || !window.__lastLeadId) return;
    try {
      await fetch(SUPABASE_URL + '/rest/v1/rpc/mark_line_clicked', {
        method: 'POST',
        keepalive: true,
        headers: {
          apikey: SUPABASE_PUBLISHABLE_KEY,
          Authorization: 'Bearer ' + SUPABASE_PUBLISHABLE_KEY,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ lead_id: window.__lastLeadId })
      });
    } catch (error) { /* LINE still opens if click tracking is unavailable */ }
  }

  async function copyApplicantName() {
    var name = submittedApplicantName || String(form.elements.name.value || '').trim();
    if (!name) {
      if (copyLineNameStatus) copyLineNameStatus.textContent = '請先確認姓名後再加入 LINE。';
      return false;
    }

    var copied = false;
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(name);
        copied = true;
      }
    } catch (error) { /* use the fallback below */ }

    if (!copied) {
      try {
        var textarea = document.createElement('textarea');
        textarea.value = name;
        textarea.setAttribute('readonly', '');
        textarea.style.position = 'fixed';
        textarea.style.opacity = '0';
        document.body.appendChild(textarea);
        textarea.select();
        copied = document.execCommand('copy');
        textarea.remove();
      } catch (error) { copied = false; }
    }

    if (copyLineNameStatus) {
      copyLineNameStatus.textContent = copied
        ? '姓名已複製，進入 LINE 後貼上並發送。'
        : '請進入 LINE 後手動輸入並發送上方姓名。';
    }
    return copied;
  }

  const copyOnly=$('#copy-line-name-button');
  copyOnly.onclick=()=>{
    if(IS_LOCAL_PREVIEW){copyLineNameStatus.textContent='本機預覽不會複製資料。';return}
    copyApplicantName();
  };
  if (lineButton) {
    lineButton.addEventListener('click', function (event) {
      if(IS_LOCAL_PREVIEW){
        event.preventDefault();
        copyLineNameStatus.textContent='本機預覽不會複製資料或開啟 LINE。';
        return;
      }
      copyApplicantName();
      markLineClicked();
    });
  }

  form.addEventListener('submit', async function (event) {
    event.preventDefault();
    if (submitButton.disabled || isSubmitting || $('#application').hidden) return;
    var values = readAndValidate();
    if (!values) {
      var invalid = form.querySelector('input.invalid') || form.querySelector('input[name="warning_account"]');
      if (invalid) invalid.focus();
      return;
    }
    isSubmitting = true;
    form.inert = true;
    form.setAttribute('aria-busy', 'true');
    $('#back').disabled = true;

    submitButton.disabled = true;
    $('#submit-label').textContent = '資料送出中，請稍候';
    formStatus.textContent = '';

    var source = new URL(window.location.href);
    // Preserve F's tracking allowlist without changing the address in the browser.
    if(!fromApply){
      source.search=getTrackingParams().toString();
      source.hash='';
    }
    var clientMetadata = await metadataPromise;
    var payload = {
      id: createLeadId(),
      name: values.name,
      age: values.age,
      city: '',
      id_number: '',
      phone: values.phone,
      line_id: '',
      q1_existing_loan: '',
      q2_bank_status: values.warningAccount,
      q3_amount_needed: selectedAmount,
      q4_foreign_currency_account: '',
      source_url: source.href,
      traffic_source: getTrafficSource() || null,
      user_agent: navigator.userAgent,
      ip_address: clientMetadata.ip_address,
      device_type: clientMetadata.device_type,
      browser_name: clientMetadata.browser_name,
      business_type: 'loan',
      landing_variant: LANDING_VARIANT
    };

    try {
      var response = IS_LOCAL_PREVIEW ? {ok:true} : await submitLeadPayload(payload);
      if (!response.ok) throw new Error('Submission failed: ' + response.status);
      window.__lastLeadId = payload.id;
      submittedApplicantName = values.name;
      $('#success-amount').textContent=payload.q3_amount_needed;
      if (lineNameToSend) lineNameToSend.textContent = submittedApplicantName;
      copyLineNameStatus.textContent = IS_LOCAL_PREVIEW ? '預覽期間不會開啟 LINE。' : '點擊下方按鈕會先複製姓名，再開啟 LINE。';
      if(!IS_LOCAL_PREVIEW) pixelsReady.then(function () {
        trackFbEvent('CompleteRegistration', {
          content_name: 'D項目' + LANDING_VARIANT + '版本',
          status: 'submitted'
        });
        trackFbEvent('Lead', {
          content_name: 'D項目' + LANDING_VARIANT + '版本',
          content_category: '貸款申請',
          value: 0,
          currency: 'TWD'
        });
      });
      view('success');
    } catch (error) {
      console.warn('Lead submission failed', error);
      formStatus.textContent = '資料暫時無法送出，請稍後再試。你已填寫的內容仍保留在頁面中。';
      isSubmitting = false;
      form.inert = false;
      $('#back').disabled = false;
      form.setAttribute('aria-busy', 'false');
      submitButton.disabled = false;
      $('#submit-label').textContent = '重新送出資料';
    }
  });
  $('#restart').onclick=()=>{
    if($('#success').hidden)return;
    isSubmitting=false;
    form.reset();form.inert=false;
    form.removeAttribute('aria-busy');clearErrors();
    submittedApplicantName=lineNameToSend.textContent=copyLineNameStatus.textContent='';
    window.__lastLeadId=null;
    $('#success-amount').textContent='';
    $('#back').disabled=submitButton.disabled=false;
    $('#submit-label').textContent='立即送出需求';
    view('calculator');trackPage();
  };
  recalculate();
  updateTicker();
  if(fromApply || location.hash==='#quiz-section')openApplication(true);
})();
