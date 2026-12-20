const {test}=require('node:test');
const assert=require('node:assert/strict');
const e=require('../js/engine.js');
const running=()=>({...e.create(),status:'playing',food:{x:1,y:1}});
test('food is always outside the body and full board returns null',()=>{let s=e.create();for(let i=0;i<100;i++)assert(!s.snake.some(p=>JSON.stringify(p)===JSON.stringify(e.foodFor(s.snake))));const full=[];for(let x=1;x<=18;x++)for(let y=1;y<=18;y++)full.push({x,y});assert.equal(e.foodFor(full),null);});
test('reverse and multiple turns in a tick are rejected',()=>{let s=running();e.turn(s,'left');assert.equal(s.pending,null);e.turn(s,'up');e.turn(s,'left');e.step(s);assert.deepEqual(s.snake[0],{x:9,y:9});});
test('all 18 cells are playable, leaving board ends game',()=>{let s=running();s.snake=[{x:17,y:5}];e.step(s);assert.equal(s.status,'playing');e.step(s);assert.equal(s.status,'over');});
test('eating grows exactly one segment and increments score',()=>{let s=running();s.food={x:10,y:10};e.step(s);assert.equal(s.score,1);assert.equal(s.snake.length,4);assert(!s.snake.some(p=>p.x===s.food.x&&p.y===s.food.y));});
test('moving into vacated tail is allowed',()=>{let s=running();s.snake=[{x:2,y:2},{x:2,y:3},{x:3,y:3},{x:3,y:2}];e.step(s);assert.equal(s.status,'playing');});
test('moving into body ends game',()=>{let s=running();s.snake=[{x:2,y:2},{x:3,y:2},{x:3,y:3},{x:2,y:3}];e.step(s);assert.equal(s.status,'over');});
test('paused game does not move',()=>{let s=running();s.status='paused';const before=JSON.stringify(s);e.step(s);assert.equal(JSON.stringify(s),before);});
test('last tooth wins instead of trying to spawn on full board',()=>{let s=running();s.snake=[];for(let y=1;y<=18;y++)for(let x=1;x<=18;x++)if(x!==18||y!==18)s.snake.push({x,y});s.snake.reverse();s.food={x:18,y:18};e.step(s);assert.equal(s.status,'won');assert.equal(s.food,null);});

test('a held direction leaves room for the next corner',()=>{
 const s=running();e.turn(s,'right');e.turn(s,'up');e.step(s);
 assert.deepEqual(s.snake[0],{x:9,y:9});
});

test('five rooms can be finished by moving and collecting without hitting a wall',()=>{
  assert.deepEqual(e.stages.map(s=>s.goal), [5, 8, 12, 14, 15]);
  e.stages.forEach(({goal}, stage)=>{
    const s={...e.create(stage),status:'playing'};
    for(let i=0;i<goal;i++) {
      if(i===7) e.turn(s,'down');
      const direction=s.pending||s.direction;
      s.food={x:s.snake[0].x+direction.x,y:s.snake[0].y+direction.y};
      e.step(s);
      assert.equal(s.score,i+1);
    }
    assert.equal(s.status,stage===e.stages.length-1?'won':'cleared');
    assert.equal(s.food,null);
    const head=s.snake[0];
    e.step(s);
    assert.equal(s.snake[0],head);
  });
});
test('every potential tooth in every room is reachable from the starting square',()=>{
  for(const [id, room] of e.stages.entries()){
    const s=e.create(id), key=p=>p.x+','+p.y;
    const occupied=new Set([...s.snake, ...room.walls].map(key));
    const allowed=p=>p.x>0&&p.y>0&&p.x<=e.SIZE&&p.y<=e.SIZE&&!occupied.has(key(p));
    const queue=[s.snake[0]], seen=new Set();
    for(const p of queue) for(const d of Object.values(e.directions)){
      const q={x:p.x+d.x,y:p.y+d.y};
      if(allowed(q)&&!seen.has(key(q))){seen.add(key(q));queue.push(q);}
    }
    assert.equal(seen.size,e.SIZE**2-occupied.size);
    for(let i=0;i<seen.size;i++){
      const tooth=e.foodFor(s.snake,()=>(i+.5)/seen.size,s.walls);
      assert(seen.has(key(tooth)));
    }
  }
});
test('a brick ends the run and retry restores a short trail in the same room',()=>{
  const s={...e.create(1),status:'playing'};
  s.snake=[{x:4,y:5},{x:3,y:5},{x:2,y:5}];
  e.step(s);
  assert.equal(s.status,'over');
  const retry=e.create(s.stage);
  assert.deepEqual([retry.stage,retry.score,retry.snake.length],[1,0,3]);
  assert.deepEqual(e.create().walls,[]);
});

test('ronda recupera o tabuleiro em pausa e aceita outra curva',()=>{
  const s={...e.create(1),status:'playing'};
  s.food={x:9,y:9}; e.turn(s,'up'); e.step(s);
  const save=JSON.parse(JSON.stringify(e.checkpoint(s,15)));
  const {state,speed,resumed}=e.restore(save);
  assert.ok(resumed);
  assert.equal(speed,15);
  assert.deepEqual(state,{...s,status:'paused'});
  assert.equal(state.direction,e.directions.up);
  e.step(state);
  assert.deepEqual(state.snake,s.snake);
  state.status='playing'; e.turn(state,'left'); e.step(state);
  assert.deepEqual(state.snake[0],{x:8,y:9});
});

test('ronda salva a próxima sala, repete só a sala perdida e termina no jardim',()=>{
  assert.equal(e.checkpoint(e.create(),10),null);
  assert.equal(e.checkpoint({...e.create(4),status:'won'},10),null);
  for (const status of ['cleared','over']){
    const r=e.restore(e.checkpoint({...e.create(1),status},6));
    assert.equal(r.state.stage,status==='cleared'?2:1);
    assert.equal(r.state.score,0);
    assert.equal(r.resumed,false);
  }
});

test('dados inconsistentes recuperam apenas a sala válida',()=>{
  for (const value of [null,{}, {version:1,room:5},{version:1,room:-1},{version:2,room:1}]) assert.equal(e.restore(value),null);
  const save=e.checkpoint({...e.create(1),status:'playing'},10);
  for (const bad of [{food:save.snake[1]},{food:{x:5,y:5}},{food:{x:0,y:6}},
    {snake:[null,null,null]}, {snake:[...save.snake,{x:1,y:1}]}, {snake:[...save.snake,save.snake[0]]}]) {
    const r=e.restore({...save,...bad});
    assert.equal(r.resumed,false);
    assert.equal(r.state.stage,1);
  }
});


test('two corners survive a fast gesture, without reversal or a third stale turn',()=>{
  const s=running();
  s.food={x:2,y:2};
  for(const input of ['up','up','down','left','down'])e.turn(s,input);
  e.step(s);
  assert.deepEqual(s.snake[0],{x:9,y:9});
  e.step(s);
  assert.deepEqual(s.snake[0],{x:8,y:9});
  e.step(s);
  assert.deepEqual(s.snake[0],{x:7,y:9});
  assert.equal(s.follow,null);
});

test('as salas novas não têm bolsões sem saída nem peças sobrepostas',()=>{
  for(const id of [3,4]){
    const s=e.create(id), walls=new Set(s.walls.map(p=>p.x+','+p.y));
    assert.equal(walls.size,s.walls.length);
    const open=(x,y)=> x>0 && x<=18 && y>0 && y<=18 && !walls.has(x+','+y);
    for(let y=1;y<=18;y++)for(let x=1;x<=18;x++)if(open(x,y))
      assert(Object.values(e.directions).filter(d=>open(x+d.x,y+d.y)).length>=2);
    assert.equal(e.restore(e.checkpoint({...s,status:'paused'},10)).state.stage,id);
  }
});

test('checkpoint survives 1,000 deterministic walks across all rooms and speeds',()=>{
  let seed=93019;
  const rnd=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  const turns=Object.keys(e.directions);
  for(let i=0;i<1000;i++){
    const s={...e.create(i%e.stages.length),status:'playing'};
    s.food=e.foodFor(s.snake,rnd,s.walls);
    const speed=[6,10,15][i%3];
    for(let tick=0;tick<20;tick++){
      if(rnd()<.5)e.turn(s,turns[Math.floor(rnd()*turns.length)]);
      if(rnd()<.2)e.turn(s,turns[Math.floor(rnd()*turns.length)]);
      e.step(s,rnd);
      if(s.status!=='playing')break;
      const saved=JSON.parse(JSON.stringify(e.checkpoint(s,speed)));
      const r=e.restore(saved);
      assert.ok(r.resumed);
      assert.equal(r.speed,speed);
      assert.equal(r.state.status,'paused');
      assert.equal(r.state.score,s.score);
      assert.equal(r.state.direction,s.direction);
      assert.deepEqual(e.checkpoint(r.state,r.speed),saved);
    }
  }
});
