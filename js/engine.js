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
    return {snake, stage, walls, direction:directions.right, pending:null,
      food:foodFor(snake, Math.random, walls), score:0, status:'ready'};
  }

  function turn(state, name) {
    const next = directions[name];
    if (state.status !== 'playing' || !Object.hasOwn(directions, name) || state.pending) return;
    if (next === state.direction || (next.x === -state.direction.x && next.y === -state.direction.y)) return;
    state.pending = next;
  }

  function step(state, random = Math.random) {
    if (state.status !== 'playing') return;
    const dir = state.pending || state.direction;
    state.pending = null;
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

  const api = {SIZE, directions, stages, foodFor, create, turn, step};
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.BooEngine = api;
})(globalThis);
