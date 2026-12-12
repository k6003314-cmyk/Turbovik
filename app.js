(() => {
  "use strict";
  const {ids, starts, solve, blank, valid, percent, conflict} = Radar;
  const $ = id => document.getElementById(id);
  const icon = name => '<svg aria-hidden="true"><use href="#i-'+name+'"/></svg>';
  const names = ['Обычная награда','Золотой кейс'];
  const borders = ['Без золотой рамки','С золотой рамкой'];
  const format = number => number.toLocaleString("ru-RU");
  const modes = ['auto','6','7','8'];
  const storageKey = 'snow-radar-v1:' + location.pathname.replace(/index\.html$/, '');
  let board = blank(), mode = 'auto', sound = false, past = [], audio, editing = null;
  const modal = $('modal');
  const tiles = [], rows = [], cols = [];
  function unavailable() {
    $('storage-note').textContent = 'Браузер не разрешил автосохранение. Текущая карта доступна до закрытия страницы.';
    $('storage-note').hidden = false;
  }
  function restore() {
    try {
      const state = JSON.parse(localStorage.getItem(storageKey));
      if (!state || !valid(state.board)) return;
      board = state.board;
      if (modes.includes(state.mode)) mode = state.mode;
      sound = state.sound === true;
      if (Array.isArray(state.past)) past = state.past.slice(-80).filter(valid);
    } catch { unavailable(); }
  }
  function save() {
    try { localStorage.setItem(storageKey,JSON.stringify({board,mode,past,sound})); }
    catch { unavailable(); }
  }
  restore();
  let result = solve(board,mode);

  function play(kind) {
    if (!sound) return;
    try {
      audio ??= new AudioContext();
      if (audio.state === 'suspended') audio.resume().catch(()=>{});
      const notes = {gold:[659,988,1319],end:[523,659,784,1047,1319],click:[698],clear:[440,330]};
      (notes[kind] || notes.click).forEach((frequency,i)=>{
        const osc = audio.createOscillator(), gain = audio.createGain(), t = audio.currentTime+.085*i;
        osc.frequency.value = frequency;
        gain.gain.setValueAtTime(0,t);
        gain.gain.linearRampToValueAtTime(.052,t+.007);
        gain.gain.exponentialRampToValueAtTime(.0001,t+.24);
        osc.connect(gain); gain.connect(audio.destination);
        osc.start(t); osc.stop(t+.26);
      });
    } catch { /* Звук необязателен. */ }
  }
  function updateSound() {
    $('sound').setAttribute('aria-pressed',String(sound));
    $('sound').title = sound ? 'Выключить звук' : 'Включить звук';
    $('sound').innerHTML = icon(sound ? 'volume' : 'muted');
  }
  function createBoard() {
    function axis(text,row=false) {
      const el = document.createElement('span');
      el.className = 'axis' + (row?' row':'');
      el.ariaHidden = 'true';
      el.textContent = text;
      $('board').append(el);
      return el;
    }
    axis('');
    for (const letter of 'ABCDEF') cols.push(axis(letter));
    ids.forEach((id,i)=>{
      if (i%6===0) rows.push(axis(1+i/6,true));
      const el = document.createElement('button');
      el.type = 'button';
      el.id = id;
      el.addEventListener('click',()=>pick(i));
      el.addEventListener('keydown',e=>{
        const delta = {ArrowUp:-6, ArrowDown:6, ArrowLeft:i%6?-1:0, ArrowRight:i%6!==5?1:0}[e.key];
        if (delta===undefined) return;
        e.preventDefault();
        tiles[i+delta]?.focus();
      });
      $('board').append(el);
      tiles.push(el);
    });
  }
  function render() {
    const {cells,total,found,open,next,plan} = result;
    const complete = found===4;
    cols.forEach((el,i)=>el.classList.toggle('hot',next!==null && next%6===i));
    rows.forEach((el,i)=>el.classList.toggle('hot',next!==null && Math.floor(next/6)===i));
    for (const {i,hits} of cells) {
      const value = board[i], el = tiles[i], id = ids[i];
      let label = id, style = 'cell';
      if (value!==null) {
        style += ' open' + (value>=2?' prize':'') + (value%2?' framed':'');
        el.innerHTML = icon(value>=2?'case':'check');
        label += ' · ' + names[value>>1] + ' · ' + borders[value%2];
      } else {
        const p = percent(hits,total);
        if (hits===0) style += ' excluded';
        else if (hits===total) style += ' sure';
        else if (hits/total>=.3) style += ' likely';
        if (p.length>5) style += ' tiny';
        el.replaceChildren(document.createTextNode(p.slice(0,-1)),document.createElement('small'));
        el.lastChild.textContent = '%';
        label += ' · ' + (hits===total ? 'Кейс во всех раскладах' : 'Шанс на кейс '+p);
        if (next===i) { style += ' recommended'; label += ' · Следующий ход'; }
      }
      el.className = style;
      el.setAttribute('aria-label',label);
      el.title = label;
    }
    $('undo').disabled = past.length===0;
    $('reset').disabled = !open;
    $('found').innerHTML = found+' <b>/ 4</b>';
    $('opened').innerHTML = open+' <b>/ 30</b>';
    $('total').textContent = format(total);
    document.querySelectorAll('.bars i').forEach((bar,i)=>bar.classList.toggle('on',i<found));
    document.querySelector('.next').classList.toggle('finished',complete);
    $('next-title').textContent = complete ? 'Все кейсы найдены!' : 'Следующий ход';
    $('target').textContent = complete ? '4/4' : ids[next];
    if (complete) {
      $('chance').textContent = 'Карта пройдена';
      $('record').innerHTML = icon('restart')+'Новая карта';
    } else {
      $('chance').innerHTML = 'Шанс на кейс <strong>'+percent(cells[next].hits,total)+'</strong>';
      $('record').innerHTML = icon('pen')+'Отметить результат';
    }
    document.querySelectorAll('[data-mode]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.mode===mode)));
    let note = 'Выбирает клетку с наибольшим шансом найти золотой кейс.';
    if (complete) note = 'На новой карте сохранится выбранная стратегия.';
    else if (cells[next].hits===total) note = 'В '+ids[next]+' точно есть кейс. Он встречается во всех оставшихся раскладах.';
    else if (mode!=='auto') {
      note = plan.length
        ? 'Дальше по схеме '+plan.map(i=>ids[i]).join(' → ')+'.'
        : 'Стартовая схема пройдена. Дальше работает автоматический подбор.';
    }
    $('strategy-note').textContent = note;
  }
  function change(updated) {
    past.push(board);
    if (past.length>80) past.shift();
    board = updated;
    refresh();
  }
  function refresh() {
    result = solve(board,mode);
    render();
    save();
  }
  function undo() {
    if (!past.length) return;
    board = past.pop();
    refresh();
    play('clear');
  }
  function show(title,body,focus) {
    $('dialog-title').textContent = title;
    $('content').innerHTML = body;
    modal.showModal();
    modal.scrollTop = 0;
    if (focus) modal.querySelector(focus)?.focus({preventScroll:true});
  }
  function select(value) {
    const i = editing;
    if (i===null) return;
    if (board[i]===value) { modal.close(); return; }
    const updated = board.slice();
    updated[i] = value;
    if (!valid(updated)) {
      const cells = conflict(board,i,value);
      $('problem').textContent = 'Такой результат в '+ids[i]+' противоречит отметкам на карте. Проверьте '+cells.join(', ')+' или измените выбранный результат.';
      return;
    }
    modal.close();
    change(updated);
    play(value===null?'clear':result.found===4?'end':value>=2?'gold':'click');
  }
  function pick(i) {
    editing = i;
    const options = [0,1,2,3].map(v=>
      '<button class="choice" type="button" aria-pressed="'+(v===board[i])+'" data-value="'+v+'" title="Клавиша '+(v+1)+'">'+
      '<span class="example'+(v>=2?' prize':'')+(v%2?' framed':'')+'">'+icon(v>=2?'case':'check')+'</span>'+
      '<b class="'+(v>=2?'gold':'')+'">'+names[v>>1]+'</b><small>'+borders[v%2]+'</small></button>').join('');
    show('Клетка '+ids[i],
      '<p>Что выпало в игре и какая у клетки рамка?</p><div class="choices">'+options+'</div>'+
      '<div role="alert" id="problem"></div>'+
      (board[i]!==null?'<button type="button" id="clear" class="btn">'+icon('erase')+'Снять отметку</button>':''),
      board[i]!==null ? '[aria-pressed=true]' : '.choice');
    modal.querySelectorAll('[data-value]').forEach(el=>el.onclick=()=>select(Number(el.dataset.value)));
    if ($('clear')) $('clear').onclick=()=>select(null);
  }
  function restart() {
    if (!result.open) return;
    show('Начать новую карту?',
      '<p>Поле очистится, а стратегия останется прежней. Предыдущую карту можно вернуть кнопкой «Отменить».</p>'+
      '<div class="dialog-actions"><button type="button" class="btn" id="cancel">Отмена</button>'+
      '<button type="button" class="btn primary" id="new">Новая карта</button></div>','#cancel');
    $('cancel').onclick=()=>modal.close();
    $('new').onclick=()=>{
      modal.close();
      change(blank());
      play('clear');
    };
  }
  function explain(title,html) {
    show(title,html+'<button type="button" class="btn primary go" id="ok">Понятно</button>');
    $('ok').onclick=()=>modal.close();
  }
  $('help').onclick=()=>explain('Как играть',
    '<h3>1. Откройте клетку в STALZONE</h3>'+
    '<p>На карте Снеговика 30 клеток и 4 золотых кейса. Бирюзовым выделен рекомендуемый ход. Можно выбрать и другую клетку.</p>'+
    '<h3>2. Отметьте результат здесь</h3>'+
    '<p>Нажмите ту же клетку на поле. Выберите награду и рамку. Если выпал кейс, цвет рамки тоже важен.</p>'+
    '<p><b class="gold">Золотая рамка</b> означает, что сверху, снизу, слева или справа есть хотя бы один кейс. Без неё в этих клетках кейсов нет. Диагонали не учитываются.</p>'+
    '<h3>3. Проверьте новую подсказку</h3>'+
    '<p>Процент показывает шанс найти кейс в самой клетке. Повторяйте ходы, пока не найдёте все четыре. Чтобы исправить отметку, снова нажмите клетку.</p>'+
    '<p class="tip">Карта сохраняется в этом браузере. Стрелки перемещают фокус, Enter открывает выбор, цифры 1–4 задают результат по порядку, Ctrl+Z отменяет ход.</p>'+
    '<p><a href="https://www.youtube.com/watch?v=kdSeOlIyZq0" target="_blank" rel="noopener noreferrer">Посмотреть разбор на YouTube ↗</a></p>');
  $('math').onclick=()=>{
    const {next,cells,total}=result;
    explain('Как рассчитаны шансы',
      '<p>Радар перебирает все 27 405 способов спрятать 4 кейса в 30 клетках. Каждая отметка исключает расклады, которые ей противоречат.</p>'+
      '<p>Шанс для клетки равен доле оставшихся раскладов, где в ней лежит кейс.</p>'+
      (next===null?'':'<p class="tip">В <strong>'+ids[next]+'</strong> кейс встречается в '+format(cells[next].hits)+' из '+format(total)+' вариантов. Шанс <strong>'+percent(cells[next].hits,total)+'</strong>.</p>')+
      '<p>Предполагается, что все исходные расклады равновероятны. Радар не подключается к игре и не знает её скрытых настроек. 0% и 100% верны при этих правилах и точных отметках.</p>'+
      '<p>Кейс рядом с несколькими открытыми клетками может объяснить сразу несколько золотых рамок.</p>');
  };
  $('plans').onclick=()=>explain('Стратегии подсказок',
    '<h3>Авто</h3><p>Первый ход — A2. Затем радар ищет наибольший шанс на кейс. При равенстве он выбирает ход, который в среднем оставит меньше возможных раскладов.</p>'+
    '<h3>Стартовые схемы</h3><p>Охват включает сами клетки и их соседей по сторонам.</p>'+
    Object.keys(starts).map(n=>'<p class="path"><strong>'+n+' ходов</strong> <span>· охват '+({6:25,7:28,8:30})[n]+' из 30</span><br>'+starts[n].join(' → ')+'</p>').join('')+
    '<p>Радар пропускает клетки с нулевым шансом и всегда ставит гарантированный кейс первым. После схемы он продолжит в режиме «Авто».</p>'+
    '<p class="tip">Стратегию можно менять в любой момент. Она влияет только на подсказку. Сами вероятности зависят от ваших отметок.</p>');

  $('close').onclick=()=>modal.close();
  modal.addEventListener('close',()=>{ editing=null; });
  modal.addEventListener('click',e=>{
    if (e.target!==modal) return;
    const r=modal.getBoundingClientRect();
    if (e.clientX<r.left || e.clientX>r.right || e.clientY<r.top || e.clientY>r.bottom) modal.close();
  });
  $('sound').onclick=()=>{
    sound=!sound;
    updateSound();
    save();
    play('click');
  };
  $('record').onclick=()=>result.next===null ? restart() : pick(result.next);
  $('undo').onclick=undo;
  $('reset').onclick=restart;
  document.querySelectorAll('[data-mode]').forEach(button=>button.onclick=()=>{
    mode=button.dataset.mode;
    refresh();
    play('click');
  });
  document.addEventListener('keydown',e=>{
    if (e.repeat || e.altKey || e.shiftKey) return;
    if (modal.open) {
      if (editing!==null && !e.ctrlKey && !e.metaKey && /^[1-4]$/.test(e.key)) select(+e.key-1);
    } else if ((e.ctrlKey || e.metaKey) && e.code==='KeyZ') {
      e.preventDefault();
      undo();
    }
  });
  createBoard();
  updateSound();
  render();
})();
