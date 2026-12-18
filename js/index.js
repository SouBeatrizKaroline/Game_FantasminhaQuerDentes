'use strict';
const $=id=>document.getElementById(id), engine=window.BooEngine;
let state=engine.create(),last=0,enabled=false,best=0,touchStart=null;
try{best=Math.max(0,Number(localStorage.getItem('boo-best')||localStorage.getItem('hiscore'))||0);}catch{}
const music=new Audio('music/music.mp3'),foodAudio=new Audio('music/food.mp3'),overAudio=new Audio('music/gameover.mp3');music.loop=true;music.volume=.25;foodAudio.volume=.5;overAudio.volume=.4;
function play(audio){if(enabled){audio.currentTime=0;audio.play().catch(()=>{});}}
function updateMusic(){if(enabled&&state.status==='playing')music.play().catch(()=>{});else music.pause();}
function render(){const fragment=document.createDocumentFragment();state.snake.forEach((part,i)=>cell(part,i?'snake':'head',fragment));if(state.food)cell(state.food,'food',fragment);$('board').replaceChildren(fragment);$('score').textContent=String(state.score).padStart(2,'0');$('best').textContent=String(best).padStart(2,'0');$('board').setAttribute('aria-label',`Tabuleiro: ${state.score} dentes coletados.`);}
function cell(point,kind,parent){const el=document.createElement('div');el.className=kind;el.style.gridColumnStart=point.x;el.style.gridRowStart=point.y;parent.append(el);}
function sync(){const active=state.status==='playing',paused=state.status==='paused';$('overlay').hidden=active;$('pause').disabled=!active&&!paused;$('pause').textContent=paused?'Continuar':'Pausar';$('difficulty').disabled=active||paused;$('badge').textContent=active?'EM BUSCA DE DENTES':paused?'PAUSA PARA RESPIRAR':'VAMOS JOGAR?';updateMusic();}
function start(){document.documentElement.classList.add("in-game");touchStart=null;state=engine.create();state.status='playing';last=performance.now();sync();render();$('announcement').textContent='Partida iniciada. Use as setas ou WASD.';}
function pause(){touchStart=null;state.pending=null;if(state.status==='playing'){state.status='paused';$('title').textContent='Boo está descansando';$('message').textContent='Seu sorriso pode esperar um pouquinho.';$('start').textContent='Continuar';}else if(state.status==='paused'){state.status='playing';last=performance.now();}sync();}
function finish(){play(overAudio);$('title').textContent=state.status==='won'?'Um sorriso completo!':'Ops! Um pequeno susto.';$('message').textContent=`Você juntou ${state.score} dentinho${state.score===1?'':'s'}. Que tal tentar mais uma vez?`;$('start').textContent='Jogar de novo';$('announcement').textContent=$('message').textContent;sync();$('start').focus({preventScroll:true});}
function frame(now){
 const stepMs=1000/Math.min(22,Number($('difficulty').value)+Math.floor(state.score/5));
 if(state.status==='playing' && now-last>=stepMs){
 // Preserve sub-frame time without teleporting across the board after a stall.
 last=now-(now-last)%stepMs;
 const previous=state.score;engine.step(state);if(state.score>previous){play(foodAudio);if(state.score>best){best=state.score;try{localStorage.setItem('boo-best',String(best));}catch{}}$('announcement').textContent=`${state.score} dentes coletados.`;}render();if(state.status==='over'||state.status==='won')finish();}requestAnimationFrame(frame);}
$('start').addEventListener('click',()=>state.status==='paused'?pause():start());$('restart').addEventListener('click',start);$('pause').addEventListener('click',pause);
$('sound').addEventListener('click',()=>{enabled=!enabled;$('sound').textContent=enabled?'Som: ligado':'Som: desligado';$('sound').setAttribute('aria-pressed',String(enabled));updateMusic();});
const keys={ArrowUp:'up',ArrowDown:'down',ArrowLeft:'left',ArrowRight:'right',w:'up',s:'down',a:'left',d:'right'};
window.addEventListener('keydown',event=>{if(event.repeat||event.target.matches('select,input,textarea'))return;const direction=keys[event.key]||keys[event.key.toLowerCase()];if(direction){event.preventDefault();engine.turn(state,direction);}else if(event.code==='Space'&&!event.target.matches('button,a')){event.preventDefault();if(!event.repeat)pause();}else if(event.key==='Escape'&&state.status==='playing')pause();});
document.querySelectorAll('[data-dir]').forEach(button=>button.addEventListener('click',()=>engine.turn(state,button.dataset.dir)));
$('board').addEventListener('pointerdown',event=>{if(touchStart||state.status!=='playing')return;touchStart={x:event.clientX,y:event.clientY,id:event.pointerId};$('board').setPointerCapture(event.pointerId);});
$('board').addEventListener('pointerup',event=>{if(touchStart?.id!==event.pointerId)return;const dx=event.clientX-touchStart.x,dy=event.clientY-touchStart.y;touchStart=null;if(Math.max(Math.abs(dx),Math.abs(dy))<15)return;engine.turn(state,Math.abs(dx)>Math.abs(dy)?dx>0?'right':'left':dy>0?'down':'up');});
for(const name of ['pointercancel','lostpointercapture'])$('board').addEventListener(name,e=>{if(touchStart?.id===e.pointerId)touchStart=null;});
window.addEventListener('blur',()=>{if(state.status==='playing')pause();});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&state.status==='playing')pause();});
render();sync();requestAnimationFrame(frame);

// Use a play gesture once. After Escape the player decides whether to return.
;(() => {
  const root = document.documentElement;
  const buttons = document.querySelectorAll('[data-fullscreen]');
  const supported = document.fullscreenEnabled && root.requestFullscreen;
  function enterOnPlay(event) {
    if (!event.target.closest('#start, #restart')) return;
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
