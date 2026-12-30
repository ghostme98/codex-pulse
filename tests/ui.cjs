// Optional browser checks. Start app.py first. Set NODE_PATH to a Playwright installation.
const {chromium} = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
(async () => {
  const browser = await chromium.launch({channel:'chrome', headless:true, args:['--disable-background-networking']});
  const out = path.resolve(require('node:os').tmpdir(), 'codex-pulse-checks');
  fs.mkdirSync(out,{recursive:true});
  const page = await browser.newPage({viewport:{width:1440,height:900},acceptDownloads:true});
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console',message => {if(message.type()==='error')console.error(message.text())});
  const url = 'http://127.0.0.1:'+(process.argv[2]||57321)+'/';
  page.setDefaultTimeout(6500);
  try {
    const response = page.waitForResponse(url+'api/usage');
    await page.goto(url);
    const usage = await (await response).json();
    // Keep the first real sample stable during screenshots and the CSV comparison.
    await page.route(url+'api/usage',route=>route.fulfill({json:usage}));
    await page.waitForSelector('#total[data-value]');
    const millions = total => (total/1e6).toLocaleString('en-US',
      total>0 && total<10000 ? {maximumFractionDigits:6} : {minimumFractionDigits:2,maximumFractionDigits:2})+'M';
    const defaultRate = 6.7002;
    const money = amount => amount.toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});
    const checkPrice = async (summary,rate=defaultRate) => {
      assert.ok(await page.isVisible('#costButton'));
      if(summary.usd===null) {
        assert.ok(summary.total>0 && summary.unpriced===summary.total);
        assert.doesNotMatch(await page.textContent('#costUSD'),/\$0\.00/);
        return;
      }
      assert.ok(Number.isFinite(summary.usd) && summary.usd>=0);
      assert.equal((await page.textContent('#costUSD')).trim(),'$'+money(summary.usd));
      assert.equal((await page.textContent('#costCNY')).trim(),'¥'+money(summary.usd*rate));
    };
    const checkPeriod = async (n, snapshot, all=false) => {
      const {summary,days} = snapshot.periods[n];
      assert.equal(await page.getAttribute('#total','data-value'),String(summary.total));
      assert.equal(await page.textContent('#total'),summary.total.toLocaleString('en-US'));
      assert.equal(await page.textContent('#totalM'),millions(summary.total));
      for(const key of ['input','output','cached','reasoning']){
        const stat = page.locator('.stat[data-key="'+key+'"] .stat-m');
        assert.ok(await stat.isVisible(),key+' M label is hidden');
        assert.equal((await stat.textContent()).trim(),millions(summary[key]));
      }
      await checkPrice(summary);
      assert.equal(await page.isVisible('#dailyCompare'),n>1);
      if(n===1) return;
      const expected = days.filter(d=>all || d.total>0).reverse();
      const rows = await page.locator('#dailyRows .daily-row').evaluateAll(nodes=>nodes.map(el=>({
        date:el.dataset.date, total:Number(el.dataset.total), label:el.querySelector('strong').textContent,
        width:parseFloat(el.querySelector('.daily-track div').style.width), peak:el.classList.contains('peak')
      })));
      assert.deepEqual(rows.map(r=>r.date),expected.map(d=>d.date));
      const peak = Math.max(0,...days.map(d=>d.total));
      rows.forEach((row,i)=>{
        const total = expected[i].total;
        assert.equal(row.total,total);
        assert.equal(row.label,total?millions(total):'无记录');
        assert.equal(row.peak,total>0 && total===peak);
        assert.ok(Math.abs(row.width-(peak?100*total/peak:0))<0.001);
      });
      assert.equal(rows.reduce((sum,row)=>sum+row.total,0),summary.total);
      assert.equal(await page.locator('#dailyRows .daily-row:visible').count(),Math.min(7,expected.length));
    };
    const shot = async (name, width,height,full=false)=>{
      await page.setViewportSize({width,height});
      await page.waitForTimeout(800);
      await page.screenshot({path:path.join(out,name+'.png'),fullPage:full});
      const overflow = await page.evaluate(()=>document.body.scrollWidth - innerWidth);
      assert.ok(overflow<=0,'layout overflowing '+width);
    };
    await shot('desktop',1440,900,true);
    await shot('laptop',1280,760);
    await shot('mobile',390,844,true);
    await shot('small',340,760,true);
    await page.setViewportSize({width:1440,height:900});
    await page.click('#motion');
    for(const n of [3,7,30,1]) {
      await page.click('[data-days="'+n+'"]');
      await checkPeriod(n,usage);
      if(n===1) continue;
      if(n===3) await shot('comparison-mobile',390,844,true);
      if(n===7) await shot('comparison',1280,900);
      await page.check('#allDays');
      await checkPeriod(n,usage,true);
      if(n===30) {
        await page.click('#dailyMore');
        assert.equal(await page.locator('#dailyRows .daily-row:visible').count(),30);
        await page.click('#dailyMore');
      }
      await page.uncheck('#allDays');
      await checkPeriod(n,usage);
    }
    await page.setViewportSize({width:1440,height:900});
    await page.click('[data-days="30"]');
    await page.click('#costButton');
    await page.waitForSelector('#costDialog[open]');
    const exchange = page.locator('#exchangeRate');
    assert.equal(Number(await exchange.inputValue()),defaultRate);
    await shot('prices',1440,900);
    await exchange.fill('7.25');
    await page.click('#applyRate');
    await page.waitForSelector('#costDialog',{state:'hidden'});
    await checkPrice(usage.periods[30].summary,7.25);
    await page.click('#costButton');
    assert.equal(Number(await exchange.inputValue()),7.25);
    await page.click('#resetRate');
    if(await page.isVisible('#costDialog')){
      assert.equal(Number(await exchange.inputValue()),defaultRate);
      await page.click('#applyRate');
    }
    await page.waitForSelector('#costDialog',{state:'hidden'});
    await checkPrice(usage.periods[30].summary);
    await page.click('[data-mode="bar"]');
    await page.click('[data-key="output"]');
    assert.equal(await page.locator('#series rect').count(),30);
    await page.locator('#plot').hover();
    assert.ok(await page.isVisible('#tooltip'));
    await page.click('#theme');
    await page.click('#includeCache');
    assert.equal(await page.locator('.legend-row').count(),4);
    await shot('light',1366,900);
    await page.click('#more');
    assert.equal(await page.locator('#tbody tr').count(),30);
    await page.click('[data-detail="model"]');
    assert.ok(await page.locator('#tbody tr').count()>0);
    await page.click('[data-detail="time"]');
    const download = page.waitForEvent('download');
    await page.click('#export');
    const csv = fs.readFileSync(await (await download).path(),'utf8').split('\r\n');
    assert.equal(csv.length,31);
    assert.equal(csv.slice(1).reduce((sum,s)=>sum+Number(s.split(',').at(-1).replaceAll('"','')),0), usage.periods[30].summary.total);
    await page.click('footer button');
    assert.ok(await page.isVisible('#info'));
    await page.keyboard.press('Escape');
    await page.unroute(url+'api/usage');
    const [refreshed] = await Promise.all([page.waitForResponse(url+'api/usage'),page.click('#refresh')]);
    const live = await refreshed.json();
    await page.waitForFunction(stamp=>document.getElementById('updated').textContent===stamp,live.updated.slice(11));
    await checkPeriod(30,live);
    assert.deepEqual(errors,[]);
    console.log('Browser checks passed.',out);
  } finally {
    console.log('JS errors:',errors);
    await browser.close();
  }
})().catch(e=>{console.error(e);process.exitCode=1});
