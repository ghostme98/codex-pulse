// Run against a local Codex Pulse server with at least one historical day of usage.
const {chromium} = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

(async () => {
  const browser = await chromium.launch({channel:'chrome', headless:true, args:['--disable-background-networking']});
  try {
    const page = await browser.newPage({viewport:{width:1280,height:900},acceptDownloads:true});
    const errors = [];
    page.on('pageerror', e=>errors.push(e.message));
    page.setDefaultTimeout(10000);
    const url = 'http://127.0.0.1:'+(process.argv[2]||57321)+'/';
    const out = path.resolve(require('node:os').tmpdir(), 'codex-pulse-checks');
    fs.mkdirSync(out,{recursive:true});
    const shot = async (name,fullPage=false)=>{
      await page.waitForTimeout(800);
      assert.ok(await page.evaluate(()=>document.body.scrollWidth<=innerWidth),name+' overflows');
      await page.screenshot({path:path.join(out,name+'.png'),fullPage});
    };
    const initial = page.waitForResponse(url+'api/usage');
    await page.goto(url);
    const {periods} = await (await initial).json();
    const day = periods[30].days.slice(0,-1).reverse().find(d=>d.total>0);
    assert.ok(day,'No historical usage in the last 30 days');
    const date = day.date;
    const range = date>=periods[7].start ? 7 : 30;
    const preset = '[data-days="'+range+'"]';
    const endpoint = url+'api/usage?date='+date;
    const dateLink = '[data-day="'+date+'"]';
    const ready = async (target=date)=>{
      await page.waitForSelector('#backRange:visible');
      await page.waitForFunction(d=>document.querySelector('#dateInput').value===d,target);
      if(target===date) await page.waitForSelector('#total[data-value="'+day.total+'"]');
    };
    const back = async ()=>{
      await page.click('#backRange');
      await page.waitForSelector(preset+'[aria-pressed="true"]');
      assert.ok(await page.isHidden('#backRange'));
    };
    const checkSlots = async rows=>{
      await page.waitForFunction(n=>document.querySelectorAll('#tbody tr').length===n,rows.length);
      assert.equal(await page.locator('#series rect').count(),rows.length);
      const totals = await page.locator('#tbody tr td:last-child').evaluateAll(cells=>cells.map(cell=>{
        const copy=cell.cloneNode(true);
        copy.querySelectorAll('small').forEach(el=>el.remove());
        return Number(copy.textContent.replaceAll(',','').trim());
      }));
      assert.deepEqual(totals,rows.map(r=>r.total));
      assert.equal(totals.reduce((a,b)=>a+b,0),day.total);
    };

    await page.waitForSelector('#total[data-value]');
    await page.click('[data-days="7"]');
    await shot('day-7');
    if(range===30) await page.click(preset);
    const row = '.daily-row[data-date="'+date+'"]';
    if(!await page.isVisible(row)) await page.click('#dailyMore');
    const response = page.waitForResponse(endpoint);
    await page.click(row);
    const {selectedDay} = await (await response).json();
    await ready();
    assert.equal(selectedDay.start,date);
    assert.equal(selectedDay.end,date);
    assert.equal(selectedDay.hours.length,24);
    assert.equal(selectedDay.quarters.length,96);
    assert.equal(selectedDay.summary.usd,day.usd);
    if(day.usd!=null) assert.equal(await page.textContent('#costUSD'),'$'+day.usd.toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2}));
    await checkSlots(selectedDay.hours);
    assert.match(await page.textContent('#tbody tr:first-child td:first-child'),/00:00.*01:00/);
    assert.match(await page.textContent('#tbody tr:last-child td:first-child'),/23:00.*24:00/);
    await shot('day-view');

    await page.click('#prevDay');
    await ready(new Date(Date.parse(date)-86400000).toISOString().slice(0,10));
    await page.click('#nextDay');
    await ready();
    await page.click('[data-minutes="15"]');
    await checkSlots(selectedDay.quarters);
    await Promise.all([page.waitForResponse(endpoint),page.click('#refresh')]);
    await ready();
    await checkSlots(selectedDay.quarters);
    await shot('day-quarter');
    const [download] = await Promise.all([page.waitForEvent('download'),page.click('#export')]);
    const csv = fs.readFileSync(await download.path(),'utf8').trim().split(/\r?\n/);
    assert.equal(csv.length,97);
    assert.equal(csv.slice(1).reduce((sum,s)=>sum+Number(s.split(',').at(-1).replaceAll('"','')),0),day.total);
    await back();

    await page.click('#tbody '+dateLink);
    await ready();
    await back();
    await page.fill('#dateInput',date);
    await ready();
    await back();
    await page.setViewportSize({width:390,height:844});
    await page.click('#mobileRows '+dateLink);
    await ready();
    await shot('day-mobile',true);
    await back();
    assert.deepEqual(errors,[]);
    console.log('History checks passed.',date,day.total,out);
  } finally {
    await browser.close();
  }
})().catch(e=>{console.error(e);process.exitCode=1});
