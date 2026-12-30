'use strict';
const $ = id => document.getElementById(id);
const icons = {
  back:'M20 12H4m7-7-7 7 7 7',left:'m15 6-6 6 6 6',right:'m9 6 6 6-6 6',
  wallet:'M19 8V5a1 1 0 0 0-1.3-1L5 6a2 2 0 0 0 0 4h14a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8m18 6h-4a1.5 1.5 0 0 0 0 3h4',
  comparison:'M3 3v18h18M7 6h10M7 11h14M7 16h6',
  refresh:'M21 4v6h-6 M3 20v-6h6 M20.3 10A8.5 8.5 0 0 0 5 7.2 M3.7 14A8.5 8.5 0 0 0 19 16.8',
  sun:'M16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0 M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5',
  moon:'M20.6 13.7A9 9 0 0 1 10.3 3.4 9 9 0 1 0 20.6 13.7Z',
  download:'M12 3v12m-5-5 5 5 5-5M4 15v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4',
  calendar:'M6 5h12q2 0 2 2v12q0 2-2 2H6q-2 0-2-2V7q0-2 2-2ZM8 3v4m8-4v4M4 10h16',
  layers:'m12 2 10 5.5L12 13 2 7.5 12 2Zm-10 10L12 17.5 22 12M2 16.5 12 22l10-5.5',
  info:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 11v5m0-9v.3',
  messages:'M19 12c0 3.5-3.7 6.4-8 6.4-1 0-2-.1-3-.4l-5.5 2 1.6-4.7A6.3 6.3 0 0 1 3 12V9c0-4 3.5-6.5 8-6.5s8 2.6 8 6.5v3ZM21.8 9.5v3a8 8 0 0 1-1.4 4.4L22 21l-5-1.5',
  bolt:'M14 2 3.5 14H11l-1 8 10.5-12H13l1-8Z',
  pause:'M9 6v12m6-12v12',play:'M8 5v14l11-7L8 5Z',
  input:'M19 5 5 19M5 7v12h12',output:'M5 19 19 5M7 5h12v12',
  cached:'M20 6c0 2-3.6 3.5-8 3.5S4 8 4 6s3.6-3.5 8-3.5S20 4 20 6ZM4 6v12c0 2 3.6 3.5 8 3.5s8-1.5 8-3.5V6M4 12c0 2 3.6 3.5 8 3.5s8-1.5 8-3.5',
  reasoning:'M10 4C9 10 8 11 2 12c6 1 7 2 8 8 1-6 2-7 8-8-6-1-7-2-8-8ZM19 2v6m-3-3h6M18 17v4m-2-2h4',
  activity:'M2 12h5l3-9 4 18 3-9h5',donut:'M9.8 3A9.2 9.2 0 1 0 21 14h-9a2 2 0 0 1-2-2V3ZM14 2.5v7.6h7.6A9.5 9.5 0 0 0 14 2.5Z',
  chevron:'m6 9 6 6 6-6',line:'M3 4v16h18M6 14l4-5 4 3 6-7',
  bar:'M5 20v-7m7 7V4m7 16V9',up:'m2 17 7-7 4 4 9-9m-6 0h6v6',down:'m2 7 7 7 4-4 9 9m-6 0h6v-6',
  list:'M4 5h.5M9 5h12M4 12h.5M9 12h12M4 19h.5M9 19h12',
  close:'M6 6l12 12M6 18 18 6',
  shield:'M12 2 3.5 5.5V11q0 7 8.5 11 8.5-4 8.5-11V5.5L12 2ZM8 12l2.6 2.6 5.5-5.5'
};
const ico = name => `<svg viewBox="0 0 24 24" class="ico" aria-hidden="true"><path d="${icons[name]}"/></svg>`;
document.querySelectorAll('[data-icon]').forEach(el => el.insertAdjacentHTML('afterbegin',ico(el.dataset.icon)));
const nf = new Intl.NumberFormat('en-US');
const fmt = n => nf.format(n);
const millions = new Intl.NumberFormat('en-US',{minimumFractionDigits:2, maximumFractionDigits:2});
// Keep small amounts readable, even for a single token. Large totals always stay in M.
const fmtM = n => (n>0 && n<10000 ? (n/1e6).toFixed(6).replace(/0+$/,'') : millions.format(n/1e6)) + 'M';
const pad = n => String(n).padStart(2,'0');
const pct = n => n === 0 ? '0%' : n > 0 && n < .01 ? '<0.01%' : `${+n.toFixed(2)}%`;
const compact = (n, digits=2) => {
  const i = [1e12,1e9,1e6,1e3,1].findIndex(size => n>=size);
  return i < 0 ? '0' : Number((n/[1e12,1e9,1e6,1e3,1][i]).toFixed(digits)) + ['T','B','M','K',''][i];
};
const colors = { total:'green', input:'green', output:'output', cached:'cached', reasoning:'reasoning', uncached:'green' };
const color = key => `var(--${colors[key]})`;
const labels = {total:'总用量',input:'输入 Token',output:'输出 Token',cached:'缓存读取',reasoning:'推理 Token',uncached:'非缓存用量'};
const metrics = ['input','output','cached','reasoning'];
const root = document.documentElement;
let data, period, range = 1, metric = 'total', mode = 'line', detail = 'time', expanded = false;
let graphData, focusIndex = -1, request, toastTimer;
let selectedDate = '', minutes = 60, returnView = null;
const motion = window.pulseWave;
function preference(key, value) {
  try {
    if (value === undefined) return localStorage.getItem(key);
    localStorage.setItem(key,value);
  } catch { /* Storage may be disabled in private mode. */ }
}
const defaultRate = 6.7002;
const storedRate = Number(preference('usd-cny'));
let exchange = storedRate>=0.0001 && storedRate<=1000 ? storedRate : defaultRate;
const dollars = amount => amount == null ? '—' : '$'+millions.format(amount);
const yuan = amount => amount == null ? '—' : '¥'+millions.format(amount*exchange);
const costLabel = row => row.usd == null ? '未计价' : row.usd>0 && row.usd<.005 ? '<$0.01' : dollars(row.usd);
function drawPrice() {
  const s = period.summary;
  $('costButton').disabled = false;
  $('costUSD').textContent = dollars(s.usd);
  $('converted').hidden = s.usd==null;
  $('costCNY').textContent = yuan(s.usd);
  $('costCoverage').textContent = s.usd==null ? '暂无可用单价' :
    s.unpriced ? '已计价 '+pct(100*(s.total-s.unpriced)/s.total)+' 的 Token' : '标准单价 · 查看明细';
  if ($('costDialog').open) drawPriceDetails();
}
function drawPriceDetails() {
  const {summary:s, models} = period;
  $('dialogUSD').textContent = costLabel(s);
  $('dialogCNY').textContent = s.usd==null ? '' : '≈ '+yuan(s.usd);
  $('pricePeriod').textContent = $('date').textContent;
  const keys = [['input','普通输入'],['cached','缓存读取'],['output','全部输出']];
  if (s.written) keys.splice(2,0,['write','缓存写入']);
  $('priceBreakdown').innerHTML = keys.map(([key,label])=>
    `<div><span>${label}</span><b>${s.usd==null?'—':costLabel({usd:s.charges[key]})}</b></div>`).join('');
  const list = $('modelCosts');
  list.replaceChildren();
  const priceText = ([input,cached,write,output],written) =>
    `输入 $${input} · 缓存读取 $${cached}${written?' · 写入 $'+write:''} · 输出 $${output}`;
  for (const m of models) {
    const row = document.createElement('div');
    row.innerHTML = '<div><b></b><small></small><strong></strong></div>';
    row.querySelector('b').textContent = m.model;
    row.querySelector('small').textContent = fmtM(m.total);
    row.querySelector('strong').textContent = costLabel(m);
    if (m.rates) {
      const rates = document.createElement('p');
      rates.textContent = priceText(m.rates,m.written);
      row.append(rates);
      if (m.longCalls && m.longRates.some((price,i)=>price!==m.rates[i])) {
        const long = document.createElement('p');
        long.textContent = `长上下文（${m.longCalls} 次） · ` + priceText(m.longRates,m.written);
        row.append(long);
      }
    }
    list.append(row);
  }
  $('excluded').hidden = !!s.total && !s.unpriced;
  $('excluded').textContent = s.unpriced ? fmtM(s.unpriced)+' 缺少单价或完整计量信息，仅计入用量，不计入费用。' : '本周期暂无用量记录。';
}
$('costButton').onclick = () => {
  $('exchangeRate').value = exchange;
  drawPriceDetails();
  $('costDialog').showModal();
};
$('closeCost').onclick = () => $('costDialog').close();
$('resetRate').onclick = () => { $('exchangeRate').value=defaultRate; };
$('fxForm').onsubmit = e => {
  e.preventDefault();
  exchange = $('exchangeRate').valueAsNumber;
  preference('usd-cny',String(exchange));
  $('costDialog').close();
  drawPrice();
  toast('人民币折算已更新');
};
function switchButton(id, name, description) {
  $(id).innerHTML = ico(name);
  $(id).title = description;
  $(id).setAttribute('aria-label',description);
}
function applyTheme(light) {
  root.classList.toggle('light',light);
  switchButton('theme',light ? 'moon' : 'sun',light ? '切换深色模式' : '切换浅色模式');
}
function applyMotion(paused) {
  motion.paused = paused;
  root.classList.toggle('paused',paused);
  switchButton('motion',paused ? 'play' : 'pause',paused ? '开启动效' : '暂停动效');
}
applyTheme(preference('theme') === 'light');
applyMotion(motion.paused || preference('paused') === 'yes');
$('theme').onclick = () => {
  applyTheme(!root.classList.contains('light'));
  preference('theme',root.classList.contains('light')?'light':'dark');
};
$('motion').onclick = () => {
  applyMotion(!motion.paused);
  preference('paused',motion.paused?'yes':'no');
};
document.querySelectorAll('[data-info]').forEach(el => el.onclick = () => $('info').showModal());
$('close').onclick = () => $('info').close();
for (const dialog of [$('info'),$('costDialog')]) {
  dialog.onclick = e => {
    const box = dialog.getBoundingClientRect();
    if (e.target === dialog && (e.clientX<box.left || e.clientX>box.right || e.clientY<box.top || e.clientY>box.bottom)) dialog.close();
  };
}
function toast(text) {
  $('toast').textContent = text;
  $('toast').hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => $('toast').hidden = true,2000);
}
function counter(el, value, abbreviated) {
  const from = Number(el.dataset.value) || 0;
  if (el.dataset.value !== undefined && from === value) return;
  el.dataset.value = value;
  cancelAnimationFrame(+el.dataset.frame);
  const start = performance.now();
  const tick = t => {
    const ratio = motion.paused ? 1 : Math.max(0,Math.min(1,(t-start)/650));
    const current = Math.round(from+(value-from)*(1-(1-ratio)**4));
    el.textContent = fmt(current);
    if (abbreviated) abbreviated.textContent = fmtM(current);
    if (ratio < 1) el.dataset.frame = requestAnimationFrame(tick);
  };
  tick(start);
}
function drawSummary() {
  const {summary:s, previous, start, end, activeDays} = period;
  document.querySelectorAll('[data-days]').forEach(el => {
    const total = data.periods[el.dataset.days].summary.total;
    el.title = fmt(total) + ' Tokens · ' + fmtM(total);
  });
  const date = d => d.replaceAll('-','.');
  $('date').textContent = range === 1 ? date(end) :
    date(start) + ' — ' + date(end).slice(start.slice(0,4)===end.slice(0,4)?5:0);
  counter($('total'),s.total,$('totalM'));
  ['calls','sessions'].forEach(key => counter($(key),s[key]));
  document.querySelector('.headline').classList.toggle('wide',s.total>=1e9);
  const change = previous ? 100*(s.total-previous)/previous : 0;
  $('growth').classList.toggle('down',change<0);
  $('growth').innerHTML = previous ?
    (change ? ico(change>0?'up':'down') : '') + fmt(+Math.abs(change).toFixed(1))+'%' :
    activeDays + ' / ' + range + ' 天';
  $('compareText').textContent = previous ? (range===1?(selectedDate?'较前一天':'较昨日'):`较前 ${range} 天`) : '有用量记录';
  $('growth').title = previous ? `上一周期共 ${fmt(previous)} Tokens` : '上一周期没有用量记录';
  $('coverage').textContent = range===1 ? (selectedDate?'当日':'今日')+(activeDays?'有用量记录':'暂无记录') : `${range} 天内有 ${activeDays} 天记录`;
}
function pressGroup(id,key,value) {
  $(id).querySelectorAll('button').forEach(el=>el.setAttribute('aria-pressed',String(el.dataset[key]===String(value))));
}
function syncControls() {
  const day = !!selectedDate;
  const today = data.periods[1].end;
  root.classList.toggle('single-day',range===1);
  root.classList.toggle('day-view',day);
  $('backRange').hidden = !day;
  $('overviewTitle').hidden = day;
  if (day) $('backRange').querySelector('span').textContent = returnView.range===1?'返回今天':`返回近 ${returnView.range} 天`;
  $('dateInput').disabled = false;
  $('dateInput').max = today;
  $('dateInput').value = range===1 ? period.end : '';
  $('prevDay').disabled = period.end <= $('dateInput').min;
  $('nextDay').disabled = period.end >= today;
  $('intervals').hidden = range!==1;
  $('trendTitle').textContent = range===1 ? '时间分布' : '用量趋势';
  $('dayInsights').hidden = range!==1;
  $('dayStamp').textContent = $('date').textContent;
  $('plot').setAttribute('aria-label',range===1?'当日时间分布，使用左右方向键查看各时段':'用量趋势图，点击时段查看当天明细，可使用左右方向键和回车键');
  pressGroup('periods','days',day ? '' : range);
  pressGroup('modes','mode',mode);
  pressGroup('intervals','minutes',minutes);
  pressGroup('detailMode','detail',detail);
  $('metric').value = metric;
}
let dailyExpanded = false;
function drawDailyComparison(animate = false) {
  $('dailyCompare').hidden = range === 1;
  const container = $('dailyRows');
  container.replaceChildren();
  if (range === 1 || !period) return;
  const days = period.days.filter(d => $('allDays').checked || d.total>0).reverse();
  const high = Math.max(0,...days.map(d=>d.total));
  const sum = period.summary.total;
  const week = '日一二三四五六';
  $('dailyEmpty').hidden = days.length !== 0;
  document.querySelector('.daily-columns').hidden = days.length === 0;
  for (const [i,day] of days.entries()) {
    const {date,total} = day;
    const peak = total>0 && total===high;
    const label = date===period.end ? '今天' : date===period.days.at(-2)?.date ? '昨天'
      : '周'+week[new Date(date+'T00:00:00Z').getUTCDay()];
    const ratio = sum && total ? pct(100*total/sum) : '—';
    const item = document.createElement('button');
    item.type = 'button';
    item.className = 'daily-row'+(peak?' peak':'')+(total?'':' missing');
    item.dataset.date = date;
    item.dataset.total = total;
    item.hidden = !dailyExpanded && i>=7;
    const note = total ? fmt(total)+' Tokens · 占所选周期 '+ratio : '无用量记录';
    item.title = '查看分时明细 · '+date+' · '+note+(total?' · API 费用估算 '+costLabel(day):'');
    item.setAttribute('aria-label','查看分时明细，'+date+'，'+note+(peak?'，用量最高':''));
    item.onclick = () => openDay(date);
    item.innerHTML = `<time datetime="${date}">${date.slice(5).replace('-','/')}<small>${label}</small>${ico('right')}</time>
      <div class="daily-track"><div style="width:${high ? 100*total/high : 0}%"></div></div>
      <strong>${total ? fmtM(total) : '无记录'}</strong>
      <span class="daily-cost">${total ? costLabel(day) : '—'}</span><span>${ratio}</span>`;
    container.append(item);
    if (animate && !motion.paused && !item.hidden && total) {
      item.querySelector('.daily-track div').animate([{transform:'scaleX(0)'},{transform:'scaleX(1)'}],
        {duration:530,delay:Math.min(i,6)*48,fill:'backwards',easing:'cubic-bezier(.2,.65,.25,1)'});
    }
  }
  const more = $('dailyMore');
  more.hidden = days.length<=7;
  more.setAttribute('aria-expanded',String(dailyExpanded));
  more.innerHTML = (dailyExpanded?'收起':`展开全部 ${days.length} 天`) + ico('chevron');
}
$('dailyMore').onclick = () => {
  dailyExpanded = !dailyExpanded;
  drawDailyComparison();
  if (!dailyExpanded) $('dailyCompare').scrollIntoView({block:'nearest'});
};
$('allDays').onchange = () => {
  dailyExpanded = false;
  drawDailyComparison(true);
};
function isFuture(row) {
  if (row.date!==data.periods[1].end || row.hour===undefined) return false;
  return row.hour*60+(row.minute||0)>Number(data.updated.slice(11,13))*60+Number(data.updated.slice(14,16));
}
function plotRows() {
  if (range === 1) return minutes===15 ? period.quarters : period.hours;
  if (range === 30) return period.days;
  const step = range === 3 ? 3 : 6;
  const rows = [];
  for (let i=0;i<period.hours.length;i+=step) {
    const chunk = period.hours.slice(i,i+step);
    const row = {date:chunk[0].date,hour:chunk[0].hour,step};
    for (const key of ['total',...metrics]) row[key] = chunk.reduce((a,b)=>a+b[key],0);
    rows.push(row);
  }
  return rows;
}
function amount(row, key) {
  return key === 'uncached' ? row.total - row.cached : row[key];
}
// A monotone cubic curve keeps local peaks on the observations and zero periods flat.
function curve(points) {
  if (!points.length) return '';
  const segments = points.slice(1).map(([x,y],i)=>(y-points[i][1])/(x-points[i][0]));
  const slopes = points.map((_,i) => {
    if (!i) return segments[0] || 0;
    if (i === segments.length) return segments[i-1];
    const a=segments[i-1], b=segments[i];
    return a*b<=0 ? 0 : 2*a*b/(a+b);
  });
  let path = 'M'+points[0].join(' ');
  for (let i=1;i<points.length;i++) {
    const [x0,y0]=points[i-1], [x,y]=points[i], dx=(x-x0)/3;
    path += ` C${x0+dx} ${y0+dx*slopes[i-1]} ${x-dx} ${y-dx*slopes[i]} ${x} ${y}`;
  }
  return path;
}
$('metrics').innerHTML = metrics.map(key => `<button type="button" class="stat panel" style="--accent:${color(key)}" data-key="${key}" aria-pressed="false">
    <span class="stat-label"><span class="tile">${ico(key)}</span>${labels[key]}<b class="stat-m">—</b></span>
    <strong class="stat-value" id="v-${key}">—</strong>
    <svg class="spark" viewBox="0 0 105 46" preserveAspectRatio="none" aria-hidden="true"></svg>
  </button>`).join('');
function highlightMetric() {
  document.querySelectorAll('.stat').forEach(el => {
    el.classList.toggle('selected',metric===el.dataset.key);
    el.setAttribute('aria-pressed',String(metric===el.dataset.key));
  });
}
function drawMetrics(rows) {
  const s = period.summary;
  document.querySelectorAll('.stat').forEach(el => {
    const key = el.dataset.key;
    counter($('v-'+key),s[key],el.querySelector('.stat-m'));
    el.classList.toggle('long',s[key] >= 1e9);
    const hint = key==='cached' ? `输入中的缓存命中率 ${s.input?pct(s.cached/s.input*100):'—'}。` :
      key==='reasoning' ? '已包含在输出中。' : '';
    el.title = hint+'点击切换趋势指标';
    const max = Math.max(1,...rows.map(r=>r[key]));
    const past = rows.filter(r=>!isFuture(r));
    const path = curve(past.map((r,i)=>[2+i/Math.max(1,past.length-1)*101,40-36*r[key]/max]));
    const xEnd = past.length===1?2:103;
    el.querySelector('.spark').innerHTML = `<defs><linearGradient id="fill-${key}" x2="0" y2="1">
      <stop stop-color="currentColor" stop-opacity=".36"/><stop offset="1" stop-color="currentColor" stop-opacity="0"/>
      </linearGradient></defs><path d="${path} L${xEnd} 46H2Z" fill="url(#fill-${key})"/>
      <path d="${path}" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linejoin="round" stroke-linecap="round" vector-effect="non-scaling-stroke"/>`;
  });
  highlightMetric();
}
function niceStep(max, divisions) {
  const raw = Math.max(1,max/divisions);
  const scale = 10**Math.floor(Math.log10(raw));
  return Math.ceil(([1,1.2,1.5,2,2.5,3,3.5,4,5,6,7.5,8,10].find(n=>n*scale>=raw)||10)*scale);
}
function timeLabel(row) {
  const date = row.date.slice(5).replace('-','/');
  if (row.hour === undefined) return date;
  const start = row.hour*60+(row.minute||0);
  const end = start+(row.minute===undefined?(row.step||1)*60:15);
  const hm = t=>pad(Math.floor(t/60))+':'+pad(t%60);
  return `${range===1?'':date+' '}${hm(start)} – ${hm(end)}`;
}
function axisLabel(row) {
  if (range === 1) return pad(row.hour)+':'+pad(row.minute||0);
  const date = row.date.slice(5).replace('-','/');
  return row.hour ? pad(row.hour)+':00' : date;
}
function drawTrend(animate = false) {
  if (!period) return;
  const plot = $('plot'), graph = $('graph');
  const w = plot.clientWidth, h = plot.clientHeight;
  if (!w || !h) return;
  const small = w<475;
  const left = small?40:50, right = w-(small?13:21), bottom = h-29, top = 23;
  const rows = plotRows(), values = rows.map(row=>amount(row,metric));
  const max = Math.max(0,...values), peak = values.indexOf(max);
  const step = niceStep(max,4);
  const dx = (right-left)/(rows.length-(mode==='line'?1:0));
  const x = i => left+(i+(mode==='bar'?.5:0))*dx;
  const y = val => bottom-val/(4*step)*(bottom-top);
  const points = values.slice(0,rows.filter(row=>!isFuture(row)).length).map((v,i)=>[x(i),y(v)]);
  const path = curve(points);
  const tickEvery = ({1:(small?6:3)*60/minutes,3:small?8:4,7:small?8:4,30:small?7:5})[range];
  const accent = color(metric);
  graph.style.setProperty('--accent',accent);
  document.querySelector('.metric-select').style.setProperty('--accent',accent);
  let axes = '';
  for (let i=0;i<=4;i++) {
    const cy = y(i*step);
    axes += `<line x1="${left}" x2="${right}" y1="${cy}" y2="${cy}" class="gridline"/>
      <text x="0" y="${cy+4}">${compact(i*step)}</text>`;
  }
  rows.forEach((r,i)=>{
    const last = rows.length-1;
    if (i%tickEvery===0 && (last-i)*dx>46 || i===last) {
      const cx = Math.max(21,Math.min(w-17,x(i)));
      axes += `<text x="${cx}" y="${h-2}" text-anchor="middle">${axisLabel(r)}</text>`;
    }
  });
  const fill = `<defs>
      <linearGradient id="area" x2="0" y2="1"><stop stop-color="${accent}" stop-opacity=".32"/><stop offset="1" stop-color="${accent}" stop-opacity=".015"/></linearGradient>
      <linearGradient id="bars" x2="0" y2="1"><stop stop-color="${accent}"/><stop offset="1" stop-color="${accent}" stop-opacity=".32"/></linearGradient>
    </defs>`;
  const chart = mode==='line' ? `<path d="${path} L${points.at(-1)[0]} ${bottom} H${left}Z" fill="url(#area)"/>
      <path d="${path}" fill="none" stroke="${accent}" stroke-linecap="round" stroke-width="2.8"/>` :
    points.map(([cx,cy])=>`<rect x="${cx-dx*.3}" y="${cy}" width="${dx*.6}" height="${Math.max(0,bottom-cy)}" rx="${Math.min(4,dx*.14)}" fill="url(#bars)"/>`).join('');
  graph.setAttribute('viewBox',`0 0 ${w} ${h}`);
  graph.innerHTML = fill + axes + `<g id="series">${chart}</g><g id="cursor"></g>`;
  graphData = {rows,values,points,peak,bottom,left,dx,w,h,max,accent};
  if (range===1) {
    $('dayPeak').innerHTML = max ? `峰值 <b>${timeLabel(rows[peak])}</b> · <strong>${fmtM(max)}</strong>` : '当前指标暂无用量';
    $('dayPeak').style.setProperty('--accent',accent);
  }
  $('noChart').hidden = !!max;
  if (animate && !motion.paused) {
    $('series').animate([{clipPath:'inset(0 100% 0 0)'},{clipPath:'inset(0 -3px -3px -3px)'}],{duration:520,easing:'ease-out'});
  }
  showPoint(focusIndex);
}
function showPoint(i) {
  if (!graphData) return;
  const {rows,values,points,peak,bottom,w,h,max,accent} = graphData;
  const tip = $('tooltip');
  const hover = i>=0 && i<points.length;
  focusIndex = hover ? i : -1;
  tip.hidden = !hover;
  if (!max && !hover) { $('cursor').innerHTML=''; return; }
  const idx = hover ? i : peak, [cx,cy] = points[idx];
  let marker = `<line x1="${cx}" x2="${cx}" y1="${hover?10:cy}" y2="${bottom}" stroke="${accent}" stroke-opacity=".48" stroke-dasharray="4 4"/>
    <circle cx="${cx}" cy="${cy}" r="10" fill="${accent}" fill-opacity=".16"/>
    <circle cx="${cx}" cy="${cy}" r="5.2" fill="${accent}" stroke="var(--panel)" stroke-width="2"/>`;
  if (hover) {
    const row = rows[idx];
    tip.innerHTML = `<strong>${timeLabel(row)}</strong>` + ['total',...metrics,...(metric==='uncached'?['uncached']:[])].map(key=>
      `<div><span class="tooltip-key"><i style="--accent:${color(key)}"></i>${labels[key]} <small>${fmtM(amount(row,key))}</small></span><b>${fmt(amount(row,key))}</b></div>`
    ).join('');
    if (range===1) {
      tip.innerHTML += `<div><span class="tooltip-key">${fmt(row.calls)} 次调用</span><b>${costLabel(row)}</b></div>`;
    } else {
      tip.innerHTML += '<div class="open-hint">点击查看当天时间分布 →</div>';
    }
    const width = tip.offsetWidth;
    tip.style.left = Math.max(0,Math.min(w-width,cx+width+18>w?cx-15-width:cx+15))+'px';
    tip.style.top = Math.max(0,Math.min(h-tip.offsetHeight,cy-tip.offsetHeight*.4))+'px';
  } else {
    const label = compact(values[idx]), size = label.length*7+19;
    const mid = Math.min(w-size/2,Math.max(34+size/2,cx));
    marker += `<rect x="${mid-size/2}" y="${cy-36}" width="${size}" height="23" rx="6" fill="var(--panel)"/>
      <rect x="${mid-size/2}" y="${cy-36}" width="${size}" height="23" rx="6" fill="${accent}" fill-opacity=".11"/>
      <text class="peak-tag" x="${mid}" y="${cy-20.5}" text-anchor="middle">${label}</text>`;
  }
  $('cursor').innerHTML = marker;
}
$('plot').onpointermove = $('plot').onpointerdown = e => {
  if (!graphData) return;
  const x = e.clientX-$('plot').getBoundingClientRect().left;
  const {points,dx} = graphData;
  if (x > points.at(-1)[0]+dx*.55) return showPoint(-1);
  const i = Math.max(0,Math.min(points.length-1,Math.round((x-points[0][0])/dx)));
  if (i !== focusIndex) showPoint(i);
};
$('plot').onpointerleave = $('plot').onblur = () => showPoint(-1);
$('plot').onclick = e => {
  if (!graphData || range===1) return;
  const {points,dx,rows} = graphData;
  const x = e.clientX-$('plot').getBoundingClientRect().left;
  const i = Math.round((x-points[0][0])/dx);
  if (points[i]) openDay(rows[i].date);
};
$('plot').onkeydown = e => {
  if (e.key==='Escape') return showPoint(-1);
  if (e.key==='Enter' && range!==1 && graphData) {
    e.preventDefault();
    return openDay(graphData.rows[focusIndex<0?graphData.peak:focusIndex].date);
  }
  if (!graphData || !['ArrowLeft','ArrowRight'].includes(e.key)) return;
  e.preventDefault();
  const n = graphData.points.length;
  showPoint(focusIndex < 0 ? graphData.peak : (focusIndex+(e.key==='ArrowLeft'?-1:1)+n)%n);
};
new ResizeObserver(() => drawTrend()).observe($('plot'));

function drawRing(animate = false) {
  if (!period) return;
  const s = period.summary;
  const include = $('includeCache').checked;
  const items = [
    ['input','未缓存输入',s.input-s.cached],
    ['output','普通输出',s.output-s.reasoning],
    ['reasoning','推理输出',s.reasoning]
  ];
  if (include) items.unshift(['cached','缓存读取',s.cached]);
  const sum = s.total-(include?0:s.cached);
  const ring = $('donut');
  const number = $('ringNumber');
  const text = $('ringLabel');
  document.querySelector('.breakdown').classList.toggle('included',include);
  const point = angle => [88+74*Math.sin(angle),88-74*Math.cos(angle)].join(' ');
  let angle=0;
  let arcs = '<circle cx="88" cy="88" r="74" fill="none" stroke="var(--raised)" stroke-width="16"/>';
  items.forEach(([key,,n],i) => {
    if (n<=0 || !sum) return;
    const arc = Math.PI*2*n/sum;
    const gap = arc >= Math.PI*2 ? .00001 : Math.min(.043,arc*.22);
    const start = angle+gap/2, end = angle+arc-gap/2;
    arcs += `<path d="M${point(start)} A74 74 0 ${end-start>Math.PI?1:0} 1 ${point(end)}" data-sector="${i}" stroke="${color(key)}" stroke-width="16" fill="none"/>`;
    angle += arc;
  });
  ring.innerHTML = arcs;
  const legend = $('legend');
  legend.innerHTML = items.map(([key,name,n],i) => `<div class="legend-row" data-sector="${i}" style="--accent:${color(key)}" tabindex="0">
    <span class="legend-key"><i></i>${name}<small>${fmtM(n)}</small></span><span>${fmt(n)}</span><span>${sum?pct(100*n/sum):'—'}</span>
    </div>`).join('');
  function showSlice(i) {
    const item = items[i];
    number.textContent = item ? (sum?pct(100*item[2]/sum):'—') : compact(sum);
    number.classList.toggle('dense',number.textContent.length>=7);
    text.textContent = item ? item[1] : include ? '全部 Token' : '非缓存 Token';
    $('ring').title = `${text.textContent} · ${fmt(item?item[2]:sum)}`;
    ring.querySelectorAll('path').forEach(el => {
      el.style.opacity = item && +el.dataset.sector!==i ? .4 : 1;
      el.style.strokeWidth = +el.dataset.sector===i ? 20 : 16;
    });
    legend.querySelectorAll('.legend-row').forEach(el=>el.classList.toggle('highlight',+el.dataset.sector===i));
  }
  showSlice(-1);
  document.querySelectorAll('[data-sector]').forEach(el => {
    el.onpointerenter = el.onfocus = () => showSlice(+el.dataset.sector);
    el.onpointerleave = el.onblur = () => showSlice(-1);
  });
  if (animate && !motion.paused) ring.animate([{opacity:.3,transform:'rotate(-42deg) scale(.86)'},{opacity:1,transform:'none'}],{duration:550,easing:'ease-out'});
}
$('includeCache').onchange = () => drawRing(true);
function tableData() {
  const model = detail==='model';
  const daily = range !== 1;
  const rows = model ? period.models : daily ? period.days.slice().reverse() : plotRows().filter(r=>!isFuture(r));
  if (!model && !daily && !selectedDate) rows.reverse();
  const head = [model?'模型':daily?'日期':'时间','会话数','调用次数','输入 Token','缓存读取','缓存命中率','输出 Token','推理 Token','预估费用','总用量'];
  const cells = rows.map(r=>[
    model?r.model:daily?r.date:timeLabel(r),r.sessions,r.calls,r.input,r.cached,r.input?pct(100*r.cached/r.input):'—',r.output,r.reasoning,costLabel(r),r.total
  ]);
  return [head,cells,rows];
}
function drawTable() {
  if (!period) return;
  const [head,cells] = tableData();
  const byDate = detail==='time' && range!==1;
  const bySlot = detail==='time' && range===1;
  $('detailsTitle').textContent = bySlot ? '分时明细' : '用量明细';
  $('detailContext').hidden = !bySlot;
  $('detailContext').textContent = $('date').textContent+' · '+(minutes===60?'每小时':'每 15 分钟')+' · '+cells.length+' 个时段';
  const showAll = !!selectedDate && bySlot;
  function dayButton(date) {
    const button = document.createElement('button');
    button.dataset.day = date;
    button.className = 'date-link';
    button.innerHTML = date+ico('right');
    button.title = '查看 '+date+' 的分时明细';
    button.setAttribute('aria-label',button.title);
    button.onclick = e => {
      e.preventDefault();
      e.stopPropagation();
      openDay(date);
    };
    return button;
  }
  $('thead').innerHTML = head.map(s=>`<th scope="col">${s}</th>`).join('');
  const body = $('tbody');
  const mobile = $('mobileRows');
  const opened = new Set(Array.from(mobile.querySelectorAll('details[open]'),el=>el.dataset.row));
  mobile.innerHTML = `<div class="mobile-head"><span>${head[0]}</span><span>总用量</span></div>`;
  body.replaceChildren();
  for (const row of cells.slice(0,expanded || showAll ? cells.length:6)) {
    const tr = body.insertRow();
    const values = row.map(value=>typeof value==='number'?fmt(value):value);
    values.forEach(value=>tr.insertCell().textContent=value);
    if (byDate) {
      tr.className = 'date-row';
      tr.cells[0].replaceChildren(dayButton(row[0]));
      tr.onclick = () => openDay(row[0]);
    }
    const suffix = document.createElement('small');
    suffix.className = 'detail-m';
    suffix.textContent = fmtM(row.at(-1));
    tr.lastElementChild.append(suffix);
    const details = document.createElement('details');
    details.dataset.row = row[0];
    details.open = opened.has(row[0]);
    const summary = document.createElement('summary');
    summary.innerHTML = `<span></span><b>${values.at(-1)}</b>${ico('chevron')}`;
    if (byDate) summary.firstElementChild.append(dayButton(row[0]));
    else summary.firstElementChild.textContent = row[0];
    summary.querySelector('b').append(suffix.cloneNode(true));
    const list = document.createElement('dl');
    list.innerHTML = head.slice(1,-1).map((name,i)=>`<dt>${name}</dt><dd>${values[i+1]}</dd>`).join('');
    details.append(summary,list);
    mobile.append(details);
  }
  if (!cells.length) {
    const td = body.insertRow().insertCell();
    td.colSpan = head.length;
    td.textContent = '此时段暂无记录';
    mobile.textContent = td.textContent;
  }
  $('more').hidden = showAll || cells.length<=6;
  $('more').innerHTML = (expanded?'收起':`展开全部 ${cells.length} 条`)+ico('chevron');
  if (expanded) $('more').firstElementChild.style.transform = 'rotate(180deg)';
}
$('more').onclick = () => {
  expanded = !expanded;
  drawTable();
  if (!expanded) document.querySelector('.details').scrollIntoView({block:'nearest'});
};
$('export').onclick = () => {
  const [columns,cells,rows] = tableData();
  columns.splice(-2,1,'预估费用 USD','预估费用 CNY','USD/CNY 汇率','未计价 Token');
  cells.forEach((cells,i)=>{
    const {usd,unpriced}=rows[i];
    cells.splice(-2,1,usd??'',usd==null?'':Number((usd*exchange).toFixed(9)),exchange,unpriced);
  });
  const quote = v => '"' + String(v).replaceAll('"','""') + '"';
  const csv = [columns,...cells].map(row=>row.map(quote).join(',')).join('\r\n');
  const url = URL.createObjectURL(new Blob(['\ufeff',csv],{type:'text/csv;charset=utf-8;'}));
  const a = document.createElement('a');
  a.href=url;
  const slice = range===1 && detail==='time' ? minutes+'min' : detail;
  a.download=`Codex-Pulse-${period.start}${range===1?'':'-'+period.end}-${slice}.csv`;
  a.click();
  setTimeout(()=>URL.revokeObjectURL(url),10000);
  toast(`已导出 ${cells.length} 条明细`);
};
function render(animate) {
  if (!data) return;
  period = selectedDate ? data.selectedDay : data.periods[range];
  drawSummary();
  syncControls();
  drawPrice();
  drawMetrics(plotRows());
  drawDailyComparison(animate);
  drawTrend(animate);
  drawRing(animate);
  drawTable();
}
function group(id, attr, change) {
  $(id).querySelectorAll('button').forEach(button=>button.onclick=()=>{
    if (button.getAttribute('aria-pressed')==='true') return;
    $(id).querySelectorAll('button').forEach(el=>el.setAttribute('aria-pressed',String(el===button)));
    change(button.dataset[attr]);
  });
}
group('periods','days',v=>showRange(+v));
group('modes','mode',v=>{mode=v;drawTrend(true)});
group('detailMode','detail',v=>{detail=v;expanded=false;drawTable()});
group('intervals','minutes',v=>{
  minutes=+v;
  focusIndex=-1;
  detail='time';
  expanded=true;
  rememberView();
  render(true);
});
$('metric').onchange = () => {
  metric=$('metric').value;
  highlightMetric();
  drawTrend(true);
};
document.querySelectorAll('.stat').forEach(el=>el.onclick=()=>{
  $('metric').value = metric === el.dataset.key ? 'total' : el.dataset.key;
  $('metric').onchange();
});
// Pin the selected calendar day across automatic refreshes and page reloads.
function rememberView() {
  const hash = selectedDate ? `day=${selectedDate}&from=${returnView.range}&minutes=${minutes}` : 'range='+range;
  history.replaceState(null,'','#'+hash);
}
function showRange(n,restore=false) {
  request?.abort();
  request = null;
  $('refresh').classList.remove('refreshing');
  const before = restore ? returnView : null;
  if (returnView) {
    metric = returnView.metric;
    mode = returnView.mode;
    detail = before?.detail || 'time';
  }
  range = n;
  expanded = before?.expanded || false;
  dailyExpanded = before?.dailyExpanded || false;
  minutes = before?.minutes || 60;
  focusIndex = -1;
  selectedDate = '';
  returnView = null;
  rememberView();
  if (data) render(true);
  else refresh();
  if (before) window.scrollTo(0,before.y);
}
function openDay(date,precision) {
  if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return;
  if (data && date>data.periods[1].end) {
    toast('只能查看今天或更早的日期');
    $('dateInput').value=range===1 ? period.end : '';
    return;
  }
  return refresh(false,{date,precision});
}
function shiftDay(offset) {
  const day = new Date(period.end+'T00:00:00Z');
  day.setUTCDate(day.getUTCDate()+offset);
  openDay(day.toISOString().slice(0,10));
}
$('prevDay').onclick=()=>shiftDay(-1);
$('nextDay').onclick=()=>shiftDay(1);
$('dateInput').onchange=e=>openDay(e.target.value);
$('backRange').onclick=()=>showRange(returnView.range,true);
async function refresh(manual = false, navigation = null) {
  if (request && !navigation) return;
  request?.abort();
  const controller = new AbortController();
  request = controller;
  const date = navigation?.date || selectedDate;
  if (manual || !data || navigation) $('refresh').classList.add('refreshing');
  try {
    const response = await fetch('/api/usage'+(date?'?date='+date:''),{cache:'no-store',signal:controller.signal});
    if (!response.ok) throw Error('API unavailable');
    const next = await response.json();
    if (controller.signal.aborted) return;
    if (date && next.selectedDay?.end!==date) throw Error('Missing day');
    const initial = !data;
    const changed = initial || navigation || next.updated.slice(0,16)!==data.updated.slice(0,16) ||
        JSON.stringify(date?next.selectedDay:next.periods[range])!==JSON.stringify(period);
    data = next;
    if (navigation) {
      if (!returnView) {
        returnView = {range,mode,metric,detail,minutes,expanded,dailyExpanded,y:window.scrollY};
        mode='bar';
        metric='total';
      }
      minutes = navigation.precision || minutes;
      range=1;
      selectedDate=date;
      detail='time';
      expanded=false;
      focusIndex=-1;
      rememberView();
    }
    if (changed) render(initial || !!navigation);
    if (navigation) {
      window.scrollTo(0,0);
      $('backRange').focus({preventScroll:true});
    }
    $('status').classList.remove('failed');
    $('sync').textContent = '实时同步';
    $('status').title = '本机数据，每 15 秒更新一次';
    $('updated').textContent = data.updated.slice(11);
    $('export').disabled=false;
    $('error').hidden = !data.issues;
    $('error').textContent = data.issues ? `有 ${data.issues} 条记录或文件暂时无法读取，已汇总其余用量。` : '';
    if (manual) toast('已更新本机用量');
  } catch (error) {
    if (controller.signal.aborted) return;
    if (navigation) {
      toast('暂时无法读取该日期，请重新选择');
      if (data) syncControls();
      else {
        rememberView();
        request=null;
        return refresh();
      }
      return;
    }
    console.error(error);
    $('status').classList.add('failed');
    $('sync').textContent = '同步中断';
    $('error').textContent = '无法刷新本机数据。'+(data?'当前保留上次的统计。':'')+'请重新打开 Codex Pulse 程序后刷新页面。';
    $('error').hidden = false;
  } finally {
    if (request===controller) {
      request=null;
      setTimeout(()=>{if(!request) $('refresh').classList.remove('refreshing')},manual?480:0);
    }
  }
}
$('refresh').onclick = ()=>refresh(true);
function loadView() {
  const opts = new URLSearchParams(location.hash.slice(1));
  const day = opts.get('day');
  const from = Number(opts.get(day?'from':'range'));
  const n = [1,3,7,30].includes(from) ? from : 1;
  if (day && /^\d{4}-\d{2}-\d{2}$/.test(day)) {
    if (!selectedDate) range = n;
    openDay(day,opts.get('minutes')==='15'?15:60);
  } else if (data) showRange(n);
  else {
    range=n;
    refresh();
  }
}
window.addEventListener('hashchange',loadView);
loadView();
setInterval(()=>refresh(),15000);
document.addEventListener('visibilitychange',()=>{if (!document.hidden) refresh()});
