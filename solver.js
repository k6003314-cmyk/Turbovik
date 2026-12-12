// В маске расклада бит 6*y + x обозначает кейс. Всего C(30, 4) = 27 405 масок.
const Radar = (() => {
  "use strict";
  const W = 6, H = 5, N = W * H;
  const bits = Array.from({length: N}, (_, i) => 1 << i);
  const ids = bits.map((_, i) => "ABCDEF"[i % W] + (1 + Math.floor(i / W)));
  const adjacent = bits.map((_, i) => (bits[i-W] || 0) | (bits[i+W] || 0)
    | (i % W ? bits[i-1] : 0) | (i % W !== W-1 ? bits[i+1] : 0));
  const starts = {
    6: ["E1", "C2", "A3", "F3", "C4", "E5"],
    7: ["B1", "E1", "A3", "C3", "F3", "B5", "E5"],
    8: ["B1", "E1", "E2", "A3", "C3", "F4", "B5", "D5"]
  };
  const all = [];
  for (let a=0; a<N-3; a++)
    for (let b=a+1; b<N-2; b++)
      for (let c=b+1; c<N-1; c++)
        for (let d=c+1; d<N; d++)
          all.push(bits[a] | bits[b] | bits[c] | bits[d]);

  // null — закрыто. Старший бит результата — кейс, младший — золотая рамка.
  const outcome = (mask,i) => (mask & bits[i] ? 2 : 0) | (mask & adjacent[i] ? 1 : 0);
  const blank = () => Array(N).fill(null);
  const compatible = (board, mask) => {
    for (let i=0; i<N; i++)
      if (board[i] !== null && board[i] !== outcome(mask, i)) return false;
    return true;
  };
  const valid = board => Array.isArray(board) && board.length === N
    && board.every(value => [null,0,1,2,3].includes(value)) && all.some(m => compatible(board,m));

  function solve(board, mode = "auto") {
    const remaining = all.filter(m => compatible(board,m));
    const total = remaining.length;
    const cells = bits.map((_, i) => {
      const counts = [0,0,0,0];
      for (const mask of remaining) counts[outcome(mask,i)]++;
      // Минимизируем среднее число оставшихся вариантов при равной вероятности.
      const score = counts.reduce((sum,n) => sum + n*n, 0);
      return {i, counts, hits: counts[2]+counts[3], score};
    });
    const open = board.filter(v => v !== null).length;
    const found = board.filter(v => v >= 2).length;
    const moves = cells.filter(c => board[c.i] === null && c.hits > 0);
    moves.sort((a,b) => b.hits - a.hits || a.score - b.score || a.i - b.i);
    const plan = (starts[mode] || []).map(id => ids.indexOf(id))
      .filter(i => board[i] === null && cells[i].hits > 0);
    const next = moves.length === 0 ? null
      : moves[0].hits === total ? moves[0].i
      : plan.length ? plan[0]
      : !open ? ids.indexOf("A2") : moves[0].i;
    return {total, cells, open, found, next, plan};
  }

  // При ошибке ищем небольшую группу несовместимых с вводом отметок.
  function conflict(board, index, value) {
    const test = board.slice();
    test[index] = value;
    for (let i=0; i<N; i++) {
      if (i===index || test[i]===null) continue;
      const prev = test[i];
      test[i] = null;
      if (all.some(m => compatible(test,m))) test[i] = prev;
    }
    return ids.filter((_,i) => i !== index && test[i]!==null);
  }

  function percent(hits,total) {
    if (!total) return "—";
    if (!hits) return "0%";
    if (hits===total) return "100%";
    const p = 100*hits/total;
    if (p < 0.05) return "<0,1%";
    if (p >= 99.95) return ">99,9%";
    return String(Math.round(p*10)/10).replace(".",",") + "%";
  }
  return {W, H, N, ids, starts, blank, solve, valid, percent, conflict};
})();
if (typeof module !== "undefined" && module.exports) module.exports = Radar;
