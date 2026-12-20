// Run from the project root with a local server on port 8181.
const assert = require('node:assert/strict');
const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ hasTouch: true, viewport: { width: 390, height: 844 } });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.setDefaultTimeout(10000);
    await page.route('https://**/*', route => route.abort());
    await page.addInitScript(() => {
      localStorage.setItem('boo-best', '1e309');
      localStorage.setItem('hiscore', '17');
    });
    await page.goto('http://127.0.0.1:8181/');
    assert.equal(await page.evaluate(() => best), 17);
    assert.equal(await page.locator('#best').textContent(), '17');
    await page.locator('#start').tap();
    await page.waitForFunction(() => !!document.fullscreenElement);
    const board = await page.locator('#board').boundingBox();
    await page.mouse.move(board.x+board.width/2,board.y+board.height/2);
    await page.mouse.down();
    assert.ok(await page.evaluate(() => touchStart !== null));
    await page.evaluate(() => window.dispatchEvent(new Event('resize')));
    await page.mouse.move(board.x+board.width/2,board.y+board.height/2-48);
    await page.mouse.up();
    assert.ok(await page.evaluate(() => !touchStart && !state.pending && !state.follow && state.direction.y===0));
    await page.keyboard.press('ArrowUp');
    await page.evaluate(() => window.dispatchEvent(new Event('blur')));
    assert.deepEqual(await page.evaluate(() => [state.status, state.pending]), ['paused', null]);
    await page.locator('#start').tap();
    assert.equal(await page.evaluate(() => state.status), 'playing');
    await page.keyboard.press('Escape');
    assert.equal(await page.evaluate(() => state.status), 'paused');
    // Chromium can only change its window bounds after leaving native fullscreen.
    await page.waitForFunction(() => !!document.fullscreenElement);
    await page.evaluate(() => document.exitFullscreen());
    await page.waitForFunction(() => !document.fullscreenElement);
    for (const [width, height] of [[390, 844], [740, 360], [820, 1180], [1440, 900]]) {
      await page.setViewportSize({ width, height });
      await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
      const boxes = await page.locator('#board, .touch button').evaluateAll(elements =>
        elements.filter(el => el.getClientRects().length).map(el => {
          const { left, right, top, bottom } = el.getBoundingClientRect();
          return { name: el.id || el.className, left, right, top, bottom };
        }));
      assert.ok(boxes.length > 0);
      for (const box of boxes) {
        assert.ok(box.left >= -1 && box.right <= width + 1, JSON.stringify({ width, box }));
        assert.ok(box.bottom > box.top, JSON.stringify(box));
        assert.ok(box.top >= -1 && box.bottom <= height+1, JSON.stringify({width,height,box}));
      }
    }
    await page.locator('[data-fullscreen]').click();
    await page.waitForFunction(() => !!document.fullscreenElement);
    await page.locator('[data-fullscreen]').click();
    await page.waitForFunction(() => !document.fullscreenElement);
    await page.reload();
    await page.locator('#tour').tap();
    await page.evaluate(() => {
      state.food = {x:state.snake[0].x+1, y:state.snake[0].y};
      last = 0;
      window.requestAnimationFrame(()=>window.dispatchEvent(new Event('pagehide')));
    });
    await page.waitForFunction(()=>state.status==='paused');
    const snapshot = await page.evaluate(()=>JSON.stringify(state));
    assert.equal(await page.evaluate(()=>state.score),1);
    await page.reload();
    assert.match(await page.locator('#tour').innerText(),/Retomar ronda/i);
    await page.locator('#tour').tap();
    assert.equal(await page.evaluate(()=>JSON.stringify(state)),snapshot);
    await page.locator('#start').tap();
    const previous = await page.evaluate(() => best);
    const rooms = await page.evaluate(() => engine.stages.length);
    assert.equal(rooms,5);
    for (let i = 0; i < rooms; i++) {
      assert.equal(await page.evaluate(() => state.stage), i);
      await page.evaluate(() => {
        // Control the next pickup and timing while exercising the actual renderer.
        state.score = engine.stages[state.stage].goal - 1;
        state.food = { x: state.snake[0].x + 1, y: state.snake[0].y };
        last = 0;
      });
      await page.locator('#start').waitFor({state:'visible'});
      assert.equal(await page.evaluate(() => state.status), i === rooms-1 ? 'won' : 'cleared');
      if (i===0) {
        await page.reload();
        assert.match(await page.locator('#tour').innerText(),/sala 2/i);
        await page.locator('#tour').tap();
      } else if (i<rooms-1) await page.locator('#start').tap();
      else assert.equal(await page.evaluate(()=>localStorage.getItem('boo-ronda-v1')),null);
    }
    assert.equal(await page.evaluate(() => best), previous);
    await page.locator('#tour').tap();
    assert.equal(await page.evaluate(() => state.stage), -1);
    await page.keyboard.press('Space');
    assert.equal(await page.evaluate(() => state.status), 'paused');
    const embedded = await browser.newPage({hasTouch:true, viewport:{width:320,height:568}});
    embedded.on('pageerror', error => errors.push(error.message));
    await embedded.addInitScript(() => Object.defineProperty(document,'fullscreenEnabled',{value:false}));
    await embedded.goto('http://127.0.0.1:8181/');
    await embedded.locator('#start').tap();
    assert.equal(await embedded.locator('[data-fullscreen]').isVisible(),false);
    assert.equal(await embedded.evaluate(() => state.status),'playing');
    await embedded.keyboard.press('Escape');
    for(const [width,height] of [[320,568],[568,320]]){
      await embedded.setViewportSize({width,height});
      await embedded.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
      const boxes=await embedded.locator('#board,.touch button,#start').evaluateAll(els=>els.filter(el=>el.getClientRects().length).map(el=>el.getBoundingClientRect().toJSON()));
      for(const r of boxes)assert.ok(r.top>=-1&&r.left>=-1&&r.bottom<=height+1&&r.right<=width+1,JSON.stringify({width,height,r}));
    }
    await embedded.close();
    // The first read alone fails. Both writes and deletes still work.
    const denied = await browser.newPage();
    denied.on('pageerror', error => errors.push(error.message));
    const slot = 'boo-ronda-v1';
    const originalSave = JSON.stringify({version:1,room:3,speed:6});
    await denied.addInitScript(({slot, originalSave}) => {
      if (sessionStorage.getItem('seeded')) return;
      sessionStorage.setItem('seeded','1');
      localStorage.setItem(slot, originalSave);
      const read = Storage.prototype.getItem;
      Storage.prototype.getItem = function (name) {
        if (name === slot) {
          Storage.prototype.getItem = read;
          throw new DOMException('Read denied', 'SecurityError');
        }
        return read.call(this, name);
      };
    }, {slot, originalSave});
    await denied.goto('http://127.0.0.1:8181/');
    await denied.evaluate(() => {
      localStorage.setItem('boo-best', '321');
      state.snake.push({x:6, y:10});
      recordScore(1);
    });
    assert.deepEqual(await denied.evaluate(() => [best, localStorage.getItem('boo-best')]), [321, '321']);
    await denied.locator('#tour').click();
    await denied.evaluate(() => { pause(); state.status = 'won'; rememberTour(); });
    assert.equal(await denied.evaluate(k => localStorage.getItem(k), slot), originalSave, 'protect the unread save');
    assert.match(await denied.locator('#announcement').textContent(), /nesta aba/);
    await denied.reload();
    assert.ok(await denied.evaluate(() => bookmark?.room === 3 && bookmark.speed === 6), 'the original journey returns after reload');
    await denied.close();
    console.log('PASS transient read failure and recovery');
    assert.deepEqual(errors, []);
    console.log('Partida, controles e quatro formatos de tela verificados.');
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
