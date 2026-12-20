(function(root) {
  'use strict';
  const SIZE = 18;
  const directions = {up:{x:0,y:-1}, down:{x:0,y:1}, left:{x:-1,y:0}, right:{x:1,y:0}};
  // All four corners stay open. Each rail has space on both sides for a turn.
  const rail = (x, y, n, vertical = false) => Array.from({length:n}, (_, i) =>
    ({ x: x + (vertical ? 0 : i), y: y + (vertical ? i : 0) }));
  const stages = [
    {name:'Quintal da Lua', goal:5, walls:[]},
    {name:'Salão dos Retratos', goal:8, walls:[...rail(5,5,4),...rail(11,14,4)]},
    {name:'Torre do Relógio', goal:12, walls:[
      ...rail(5,4,5,true), ...rail(14,11,5,true), ...rail(10,5,4), ...rail(6,14,4)
    ]},
    {name:'Escada de Névoa', goal:14, walls:[
      ...rail(4,7,3), {x:6,y:6}, ...rail(6,5,4), {x:9,y:4},
      ...rail(9,3,5),
      ...rail(13,12,3), {x:13,y:13}, ...rail(10,14,4), {x:10,y:15}, ...rail(6,16,5)
    ]},
    {name:'Jardim do Amanhecer', goal:15, walls:[
      ...rail(4,4,4), ...rail(4,5,3,true), ...rail(12,4,4), ...rail(15,5,3,true),
      ...rail(4,15,4), ...rail(4,12,3,true), ...rail(12,15,4), ...rail(15,12,3,true),
      ...rail(8,7,4), ...rail(8,12,4)
    ]}
  ];
  const same = (a,b) => a.x === b.x && a.y === b.y;

  function foodFor(snake, random = Math.random, walls = []) {
    const used = new Set([...snake,...walls].map(p => (p.y - 1) * SIZE + p.x));
    const free = [];
    for (let y = 1; y <= SIZE; y++)
      for (let x = 1; x <= SIZE; x++)
        if (!used.has((y - 1) * SIZE + x)) free.push({x,y});
    return free.length ? free[Math.floor(random() * free.length)] : null;
  }

  function create(stage = -1) {
    if (!Number.isInteger(stage) || !stages[stage]) stage = -1;
    const snake = [{x:9,y:10},{x:8,y:10},{x:7,y:10}];
    const walls = stages[stage]?.walls || [];
    return {snake, stage, walls, direction:directions.right, pending:null, follow:null,
      food:foodFor(snake, Math.random, walls), score:0, status:'ready'};
  }

  function turn(state, name) {
    const next = directions[name];
    if (state.status !== 'playing' || !Object.hasOwn(directions, name) || state.follow) return;
    const previous = state.pending || state.direction;
    if (next.x * previous.x + next.y * previous.y !== 0) return;
    // A corner takes one cell. Hold one more corner for the next tick.
    if (state.pending) state.follow = next;
    else state.pending = next;
  }

  function step(state, random = Math.random) {
    if (state.status !== 'playing') return;
    const dir = state.pending || state.direction;
    state.pending = state.follow || null;
    state.follow = null;
    state.direction = dir;
    const head = {x:state.snake[0].x + dir.x, y:state.snake[0].y + dir.y};
    const eating = same(head, state.food);
    const collides = (p, index) => (eating || index < state.snake.length - 1) && same(head, p);
    if (head.x < 1 || head.x > SIZE || head.y < 1 || head.y > SIZE ||
        state.snake.some(collides) || state.walls.some(p => same(head,p))) {
      state.status = 'over';
      return;
    }
    state.snake.unshift(head);
    if (!eating) { state.snake.pop(); return; }
    state.score++;
    if (state.score === stages[state.stage]?.goal) {
      state.status = state.stage === stages.length - 1 ? 'won' : 'cleared';
      state.food = null;
      return;
    }
    state.food = foodFor(state.snake, random, state.walls);
    if (!state.food) state.status = 'won';
  }

  // Persist only the moving pieces. Direction comes from the neck, walls from the room.
  function checkpoint(state, speed) {
    if (state.stage < 0 || state.status === 'won') return null;
    const room = state.stage + (state.status === 'cleared' ? 1 : 0);
    const save = {version:1, room, speed};
    if (state.status === 'playing' || state.status === 'paused') {
      save.snake = state.snake.map(({x,y}) => ({x,y}));
      save.food = {...state.food};
    }
    return save;
  }

  function restore(save) {
    if (save?.version !== 1 || !Number.isInteger(save.room) || !stages[save.room]) return null;
    const state = create(save.room);
    const speed = [6,10,15].includes(save.speed) ? save.speed : 10;
    const fallback = {state, speed, resumed:false};
    const body = save.snake;
    if (!Array.isArray(body) || body.length < 3 || body.length >= stages[save.room].goal + 3) return fallback;
    const occupied = new Set(state.walls.map(p => p.x + ',' + p.y));
    for (const p of [...body,save.food]) {
      if (!Number.isInteger(p?.x) || !Number.isInteger(p?.y) ||
          p.x < 1 || p.x > SIZE || p.y < 1 || p.y > SIZE) return fallback;
      const key = p.x + ',' + p.y;
      if (occupied.has(key)) return fallback;
      occupied.add(key);
    }
    for (let i=1;i<body.length;i++) {
      if (Math.abs(body[i].x-body[i-1].x) + Math.abs(body[i].y-body[i-1].y) !== 1) return fallback;
    }
    state.direction = Object.values(directions).find(d => d.x === body[0].x-body[1].x && d.y === body[0].y-body[1].y);
    state.snake = body.map(({x,y}) => ({x,y}));
    state.food = {x:save.food.x,y:save.food.y};
    state.score = body.length - 3;
    state.status = 'paused';
    return {state, speed, resumed:true};
  }

  const api = {SIZE, directions, stages, foodFor, create, turn, step, checkpoint, restore};
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.BooEngine = api;
})(globalThis);
