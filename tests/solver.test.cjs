// Запуск из корня проекта командой node tests/solver.test.cjs
const assert = require('node:assert/strict');
const test = require('node:test');
const {ids, starts, solve, blank, valid, percent, conflict} = require('../solver.js');
const id = s => ids.indexOf(s);
const make = marks => ids.map(name=>marks[name]??null);
const chance = (s,cell) => s.cells[id(cell)].hits / s.total;

test('Начальное поле и равные шансы',()=>{
  const s = solve(blank());
  assert.equal(s.total,27405);
  assert.ok(s.cells.every(c=>c.hits===3654));
  assert.equal(ids[s.next],'A2');
  assert.equal(percent(3654,s.total),'13,3%');
  assert.equal(percent(1,27405),'<0,1%');
  assert.equal(percent(27404,27405),'>99,9%');
});
test('У A2 нет рамки, диагонали свободны',()=>{
  const s=solve(make({A2:0}));
  assert.equal(s.total,14950);
  for (const p of ['A1','B2','A3','A2']) assert.equal(chance(s,p),0);
  assert.equal(chance(s,'B1'),4/26);
  assert.equal(chance(s,'F1'),4/26);
});
test('Край поля не переходит на соседнюю строку',()=>{
  const s=solve(make({F1:0}));
  assert.equal(chance(s,'F2'),0);
  assert.equal(chance(s,'E1'),0);
  assert.equal(chance(s,'A2'),4/27);
});
test('Два соседних кейса требуют золотых рамок',()=>{
  assert.equal(valid(make({A4:3,B4:3})),true);
  assert.equal(valid(make({A4:2,B4:3})),false);
  const s=solve(make({A4:3,B4:3}));
  assert.equal(s.total,378);
});
test('Золотая рамка в углу и единственный оставшийся вариант',()=>{
  const s=solve(make({A1:1,B1:0}),'6');
  assert.equal(chance(s,'A2'),1);
  assert.equal(s.next,id('A2'));
  assert.equal(valid(make({A1:1,B1:0,A2:0})),false);
});
test('Невозможный ввод и указание конфликтующей клетки',()=>{
  const board=make({A2:0,D4:2});
  assert.deepEqual(conflict(board,id('B2'),2),['A2']);
  assert.equal(valid(make({A1:2,C1:2,E1:2,C3:2,C5:2})),false);
});
test('Три стартовые схемы и их охват',()=>{
  for (const n of [6,7,8]){
    const coverage=ids.filter(a=>starts[n].some(b=>Math.abs(a.charCodeAt(0)-b.charCodeAt(0))+Math.abs(+a[1]-b[1])<=1));
    assert.equal(coverage.length,({6:25,7:28,8:30})[n]);
    assert.deepEqual(solve(blank(),n).plan,starts[n].map(id));
  }
  assert.equal(ids[solve(make({A1:0}),'7').next],'E1');
});
test('Две рамки около B3 из разбора на 7 ходов',()=>{
  const board=make({B1:0,E1:1,A3:1,C3:1,F3:0,B5:0,E5:1});
  const s=solve(board);
  assert.equal(chance(s,'B2'),0);
  assert.equal(s.next,id('B3'));
  board[id('B3')]=0;
  board[id('A4')]=0;
  assert.equal(chance(solve(board),'A2'),1);
});
test('Позиция после девяти открытий из видео и успешный финал',()=>{
  const board=make({D1:0,F1:0,A2:0,C3:0,E3:2,F3:1,A4:3,B4:3,C5:0});
  const s=solve(board);
  assert.equal(s.found,3);
  assert.equal(s.total,6);
  assert.equal(ids[s.next],'F5');
  assert.equal(chance(s,'F5'),1/6);
  for(const a of ['F5','D4']) board[id(a)]=0;
  board[id('B1')]=2;
  const end=solve(board);
  assert.equal(end.open,12);
  assert.equal(end.found,4);
  assert.equal(end.total,1);
  assert.equal(end.next,null);
});
test('На разных картах все четыре стратегии приводят к четырём кейсам',()=>{
  // Независимая модель считает соседей по расстоянию между координатами.
  for(const gold of [[0,1,6,7],[0,5,24,29],[3,12,16,19],[1,2,3,4],[12,17,20,29],[3,11,23,26]]){
    const truth=ids.map((_,x)=>2*Number(gold.includes(x))+Number(gold.some(y=>
      Math.abs(x%6-y%6)+Math.abs(Math.floor(x/6)-Math.floor(y/6))===1)));
    for (const mode of ['auto','6','7','8']) {
      const board=blank();
      for (let k=0;k<=30;k++){
        const s=solve(board,mode);
        assert.ok(s.total>=1);
        assert.equal(s.cells.reduce((a,c)=>a+c.hits,0),4*s.total);
        if(s.next===null){assert.equal(s.found,4);break}
        assert.ok(k<30);
        assert.equal(board[s.next],null);
        assert.ok(s.cells[s.next].hits>0);
        board[s.next]=truth[s.next];
      }
    }
  }
});
