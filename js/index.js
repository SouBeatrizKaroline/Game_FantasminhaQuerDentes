'use strict';
const $=id=>document.getElementById(id), engine=window.BooEngine;
let state=engine.create(),last=0,enabled=false,best=0,touchStart=null;
// Ignore a damaged record instead of permanently blocking new personal bests.
const maximumScore = engine.SIZE ** 2 - state.snake.length;
function readBest() {
  for (const key of ['boo-best', 'hiscore']) {
    const raw = localStorage.getItem(key);
    if (raw === null || !/^\d+$/.test(raw)) continue;
    const value = Number(raw);
    if (value <= maximumScore) return value;
  }
  return 0;
}
try { best = readBest(); } catch {}
function recordScore(score) {
  best = Math.max(best,score);
  try {
    // Another tab or a missed first read may hide a better score.
    const previous = readBest();
    if (previous < best) localStorage.setItem('boo-best', String(best));
    else best = previous;
  } catch {}
}
const tourKey = 'boo-ronda-v1';
let bookmark = null, tourUnread = false, tourTemporary = false;
const temporaryNote = 'A ronda fica disponível apenas nesta aba.';
let rawTour;
try { rawTour = localStorage.getItem(tourKey); }
catch { tourUnread = tourTemporary = true; }
try {
  const saved = JSON.parse(rawTour || 'null');
  if (engine.restore(saved)) bookmark = saved;
} catch {}
function rememberTour() {
  if (state.stage < 0) return;
  const data = engine.checkpoint(state, Number($('difficulty').value));
  bookmark = data;
  try {
    if (tourUnread && localStorage.getItem(tourKey) === null) tourUnread = false;
    if (!tourUnread) {
      if (data) localStorage.setItem(tourKey, JSON.stringify(data));
      else localStorage.removeItem(tourKey);
    }
    tourTemporary = tourUnread;
  } catch { tourTemporary = true; }
  if (tourTemporary) $('announcement').textContent = temporaryNote;
}
function openTour() {
  const saved = engine.restore(bookmark);
  if (!saved) return start(0);
  $('difficulty').value = String(saved.speed);
  if (!saved.resumed) return start(saved.state.stage);
  document.documentElement.classList.add('in-game','tour');
  state = saved.state;
  touchStart = null;
  render(true);
  $('title').textContent = engine.stages[state.stage].name;
  $('message').textContent = 'Boo esperou você. Confira o caminho antes de continuar.';
  $('start').textContent = 'Continuar';
  sync();
  $('start').focus({preventScroll:true});
}
const music=new Audio('music/music.mp3'),foodAudio=new Audio('music/food.mp3'),overAudio=new Audio('music/gameover.mp3');music.loop=true;music.volume=.25;foodAudio.volume=.5;overAudio.volume=.4;
function play(audio){if(enabled){audio.currentTime=0;audio.play().catch(()=>{});}}
function updateMusic(){if(enabled&&state.status==='playing')music.play().catch(()=>{});else music.pause();}
// Keep the sprites alive across ticks. Only the head and the end of the trail move.
const board = $('board');
function cell(kind) {
  const el = document.createElement('div');
  el.className = kind;
  board.append(el);
  return el;
}
const head = cell('head'), tooth = cell('food');
const segments = [], bricks = [];
function place(el, point) {
  el.style.gridColumnStart = point.x;
  el.style.gridRowStart = point.y;
}
function align(pool, points, kind) {
  while (pool.length > points.length) pool.pop().remove();
  points.forEach((p, i) => {
    if (!pool[i]) pool.push(cell(kind));
    place(pool[i], p);
  });
}
// Reuse the head and trail nodes. The visual step always ends before the next cell.
const still = window.matchMedia('(prefers-reduced-motion: reduce)');
function stopStep() {
  head.getAnimations?.().forEach(animation => animation.cancel());
  for (const el of segments) el.getAnimations?.().forEach(animation => animation.cancel());
}
function animateStep(ms, ate) {
  if (still.matches || !head.animate || state.status !== 'playing') return;
  const d = state.direction;
  head.animate([
    { transform:'translate(' + (-d.x*100) + '%, ' + (-d.y*100) + '%)' },
    { transform:'translate(0, 0)' }
  ], { duration:Math.min(90, ms*.78), easing:'ease-out' });
  if (ate) {
    // A mint pulse travels through the first links, even on a long run.
    segments.slice(0, 4).forEach((el, i) => {
      el.animate([{backgroundColor:'#c5f18a'}, {backgroundColor:'var(--purple)'}],
        {duration:ms*1.2, delay:i*ms*.33});
    });
  }
}
function render(initial = false) {
  if (initial) stopStep();
  const stage = engine.stages[state.stage];
  if (initial) {
    board.dataset.stage = state.stage;
    align(bricks, state.walls, 'brick');
    align(segments, state.snake.slice(1), 'snake');
  } else if (state.status !== 'over') {
    const segment = segments.length < state.snake.length - 1 ? cell('snake') : segments.pop();
    segment.getAnimations?.().forEach(animation => animation.cancel());
    place(segment, state.snake[1]);
    segments.unshift(segment);
  }
  place(head, state.snake[0]);
  board.classList.toggle('last-tooth', !!stage && stage.goal - state.score === 1);
  tooth.hidden = !state.food;
  if (state.food) place(tooth, state.food);
  $('scoreLabel').textContent = stage ? 'FASE ' + (state.stage + 1) + ' / ' + engine.stages.length : 'DENTINHOS';
  $('score').textContent = stage ? state.score + ' / ' + stage.goal : String(state.score).padStart(2,'0');
  $('bestLabel').textContent = stage ? 'RONDA' : 'SEU RECORDE';
  $('best').textContent = stage ? stage.name : String(best).padStart(2,'0');
  board.setAttribute('aria-label', (stage ? stage.name + '. ' : '') + state.score + ' dentes coletados.');
}
function sync() {
  const active = state.status === 'playing', paused = state.status === 'paused';
  $('overlay').hidden = active;
  $('pause').disabled = !active && !paused;
  $('pause').textContent = paused ? 'Continuar' : 'Pausar';
  $('difficulty').disabled = active || paused;
  $('badge').textContent = active ? 'EM BUSCA DE DENTES' : paused ? 'PAUSA PARA RESPIRAR' : 'VAMOS JOGAR?';
  $('tour').hidden = paused || active;
  $('tour').textContent = state.stage >= 0 ? 'Jogar no modo clássico' : bookmark
    ? 'Retomar ronda · Sala ' + (bookmark.room + 1) + ' de ' + engine.stages.length
    : 'Ronda da meia-noite · ' + engine.stages.length + ' fases';
  $('overlay').classList.toggle('resting',paused);
  if (active) board.focus({preventScroll:true});
  updateMusic();
}
function start(stage = -1) {
  document.documentElement.classList.add('in-game');
  document.documentElement.classList.toggle('tour', stage >= 0);
  touchStart = null;
  state = engine.create(stage);
  state.status = 'playing';
  last = performance.now();
  render(true);
  rememberTour();
  sync();
  const room = engine.stages[state.stage];
  $('announcement').textContent = room
    ? room.name + '. Encontre ' + room.goal + ' dentes e evite os blocos.' + (tourTemporary ? ' ' + temporaryNote : '')
    : 'Partida iniciada. Use as setas ou WASD.';
}
function pause() {
  touchStart = null;
  stopStep();
  state.pending = state.follow = null;
  if (state.status === 'playing') {
    state.status = 'paused';
    rememberTour();
    $('title').textContent = 'Boo está descansando';
    $('message').textContent = state.stage >= 0 && tourTemporary
      ? temporaryNote : 'Seu sorriso pode esperar um pouquinho.';
    $('start').textContent = 'Continuar';
  } else if (state.status === 'paused') {
    state.status = 'playing';
    last = performance.now();
  }
  sync();
}
function finish() {
  stopStep();
  const lost = state.status === 'over', cleared = state.status === 'cleared';
  const next = engine.stages[state.stage + 1];
  rememberTour();
  if (lost) play(overAudio);
  $('title').textContent = lost ? 'Ops! Um pequeno susto.' : cleared ? 'Sala concluída!' : 'Um sorriso completo!';
  if (cleared) {
    $('message').textContent = next.name + ' · Junte ' + next.goal + ' dentes e desvie dos blocos.';
  } else if (!lost && state.stage >= 0) {
    const total = engine.stages.reduce((sum, stage) => sum + stage.goal, 0);
    $('message').textContent = 'Boo voltou da ronda com ' + total + ' dentinhos. A lua até sorriu de volta!';
  } else {
    $('message').textContent = 'Você juntou ' + state.score + ' dentinho' + (state.score === 1 ? '' : 's') +
      (lost && state.stage >= 0 ? '. Tente a mesma sala outra vez.' : '.');
  }
  $('start').textContent = cleared ? 'Próxima sala →' : lost && state.stage >= 0 ? 'Tentar novamente' : 'Jogar de novo';
  if (state.stage >= 0 && tourTemporary) $('message').textContent += ' ' + temporaryNote;
  $('announcement').textContent = $('message').textContent;
  sync();
  $('start').focus({preventScroll:true});
}
function frame(now) {
  const stepMs = 1000 / Math.min(22, Number($('difficulty').value) + Math.floor(state.score / 5));
  if (state.status === 'playing' && now - last >= stepMs) {
    last = now - (now - last) % stepMs;
    const previous = state.score;
    engine.step(state);
    if (state.score > previous) {
      play(foodAudio);
      if (state.status === 'playing') rememberTour();
      if (state.stage < 0 && state.score > best) {
        recordScore(state.score);
      }
      $('announcement').textContent = state.score + ' dentes coletados.';
    }
    render();
    animateStep(stepMs, state.score > previous);
    if (state.status !== 'playing') finish();
  }
  requestAnimationFrame(frame);
}
$('start').addEventListener('click', () => {
  if (state.status === 'paused') return pause();
  if (state.status === 'cleared') return start(state.stage + 1);
  start(state.status === 'won' && state.stage >= 0 ? 0 : state.stage);
});
$('tour').addEventListener('click', () => state.stage === -1 ? openTour() : start(-1));
$('restart').addEventListener('click', () => start(state.stage));
$('pause').addEventListener('click', pause);
$('sound').addEventListener('click',()=>{enabled=!enabled;$('sound').textContent=enabled?'Som: ligado':'Som: desligado';$('sound').setAttribute('aria-pressed',String(enabled));updateMusic();});
const keys={ArrowUp:'up',ArrowDown:'down',ArrowLeft:'left',ArrowRight:'right',w:'up',s:'down',a:'left',d:'right'};
window.addEventListener('keydown',event=>{if(event.repeat||event.target.matches('select,input,textarea'))return;const direction=keys[event.key]||keys[event.key.toLowerCase()];if(direction){event.preventDefault();engine.turn(state,direction);}else if(event.code==='Space'&&!event.target.matches('button,a')){event.preventDefault();if(!event.repeat)pause();}else if(event.key==='Escape'&&state.status==='playing')pause();});
document.querySelectorAll('[data-dir]').forEach(button=>button.addEventListener('click',()=>engine.turn(state,button.dataset.dir)));
$('board').addEventListener('pointerdown',event=>{if(touchStart||state.status!=='playing'||event.button!==0)return;touchStart={x:event.clientX,y:event.clientY,id:event.pointerId};$('board').setPointerCapture(event.pointerId);});
function swipe(event) {
  if(touchStart?.id!==event.pointerId) return;
  const dx=event.clientX-touchStart.x, dy=event.clientY-touchStart.y;
  if (Math.max(Math.abs(dx),Math.abs(dy))<15) {
    if (event.type==='pointerup') touchStart=null;
    return;
  }
  touchStart=event.type==='pointerup'?null:{x:event.clientX,y:event.clientY,id:event.pointerId};
  engine.turn(state,Math.abs(dx)>Math.abs(dy)?dx>0?'right':'left':dy>0?'down':'up');
}
// A captured contact can survive rotation. Its old coordinates no longer
// refer to the same cells and must not queue a corner on release.
window.addEventListener('resize',()=>{touchStart=null;});
board.addEventListener('pointermove',swipe);
board.addEventListener('pointerup',swipe);
window.addEventListener('pagehide',()=>{if(state.status==='playing')pause();});
for(const name of ['pointercancel','lostpointercapture'])$('board').addEventListener(name,e=>{if(touchStart?.id===e.pointerId)touchStart=null;});
window.addEventListener('blur',()=>{if(state.status==='playing')pause();});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&state.status==='playing')pause();});
render(true);sync();requestAnimationFrame(frame);

// Use a play gesture once. After Escape the player decides whether to return.
;(() => {
  const root = document.documentElement;
  const buttons = document.querySelectorAll('[data-fullscreen]');
  const supported = document.fullscreenEnabled && root.requestFullscreen;
  function enterOnPlay(event) {
    if (!event.target.closest('#start, #restart, #tour')) return;
    document.removeEventListener('click', enterOnPlay, true);
    if (supported && !document.fullscreenElement) {
      root.requestFullscreen({navigationUI:'hide'}).catch(() => sync());
    }
  }
  document.addEventListener('click', enterOnPlay, true);
  function sync() {
    const active = Boolean(document.fullscreenElement);
    buttons.forEach(button => {
      button.hidden = !supported;
      button.setAttribute('aria-pressed', String(active));
      button.title = active ? 'Sair da tela cheia' : 'Entrar em tela cheia';
      button.setAttribute('aria-label', button.title);
      button.textContent = button.hasAttribute('data-compact') ? (active ? '↙' : '⛶') : (active ? 'Sair da tela cheia' : 'Tela cheia');
    });
  }
  buttons.forEach(button => button.addEventListener('click', async () => {
    document.removeEventListener('click', enterOnPlay, true);
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await root.requestFullscreen();
    } catch {
      button.title = 'Tela cheia indisponível neste navegador';
    }
  }));
  document.addEventListener('fullscreenchange', sync);
  sync();
})();
