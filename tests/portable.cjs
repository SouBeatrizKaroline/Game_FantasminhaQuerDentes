// Browser-engine coverage for an embedded game where native fullscreen is unavailable.
'use strict';
const assert = require('node:assert/strict');
const {firefox, webkit} = require('playwright');

async function check(engine, touch) {
  const browser = await engine.launch();
  try {
    const page = await browser.newPage({hasTouch:touch,viewport:{width:390,height:844}});
    page.setDefaultTimeout(15000);
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.route('https://**/*', route => route.abort());
    await page.addInitScript(() => Object.defineProperty(document,'fullscreenEnabled',{value:false}));
    await page.goto('http://127.0.0.1:8181/');
    const press = selector => touch ? page.locator(selector).tap() : page.locator(selector).click();
    const checkpoint = () => page.evaluate(() => JSON.parse(localStorage.getItem('boo-ronda-v1')));
    await press('#tour');
    await page.keyboard.press('Escape');
    await page.locator('#overlay').waitFor({state:'visible'});
    const saved = await checkpoint();
    assert.equal(saved.room,0);
    assert.ok(saved.snake.length>=3 && saved.food);
    assert.equal(await page.locator('[data-fullscreen]').isVisible(),false);
    for (const [width,height] of [[390,844],[740,360],[820,1180],[1440,900]]) {
      await page.setViewportSize({width,height});
      await page.evaluate(()=>new Promise(resolve => requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
      const boxes=await page.locator('#board, #start, .touch button').evaluateAll(els=>
        els.filter(el=>el.getClientRects().length).map(el=> {
          const {top,left,bottom,right,width,height}=el.getBoundingClientRect();
          return {id:el.id,top,left,bottom,right,width,height};
        }));
      const board=boxes.find(box=>box.id==='board');
      assert.ok(board && board.width>0 && Math.abs(board.width-board.height)<2);
      for (const r of boxes) assert.ok(r.left>=-1&&r.top>=-1&&r.right<=width+1&&r.bottom<=height+1,
        JSON.stringify({width,height,r}));
    }
    await page.reload();
    await press('#tour');
    assert.match(await page.locator('#start').textContent(),/Continuar/);
    assert.deepEqual(await checkpoint(),saved);
    await press('#start');
    await page.keyboard.press('ArrowUp');
    await page.evaluate(()=>window.dispatchEvent(new Event('blur')));
    assert.equal(await page.locator('#overlay').isVisible(),true);
    assert.deepEqual(errors,[]);
    console.log('PASS',engine.name(),'four viewports, fallback, checkpoint, resume, pause');
  } finally { await browser.close(); }
}

(async()=>{
  await check(firefox,false);
  await check(webkit,true);
})().catch(error=>{console.error(error);process.exitCode=1;});
