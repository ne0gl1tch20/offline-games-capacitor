export const SIZE = 4;
export const emptyBoard = () => Array.from({ length: SIZE }, () => Array(SIZE).fill(0));
export function spawnTile(board, random = Math.random) {
  const empty = [];
  board.forEach((row, r) => row.forEach((v, c) => { if (!v) empty.push([r, c]); }));
  if (!empty.length) return board;
  const [r, c] = empty[Math.floor(random() * empty.length)];
  board[r][c] = random() < 0.9 ? 2 : 4;
  return board;
}
export function newGame(random = Math.random) {
  const board = emptyBoard();
  spawnTile(board, random);
  spawnTile(board, random);
  return { board, score: 0, over: false, won: false };
}
function collapse(line) {
  const values = line.filter(Boolean);
  const out = []; let gained = 0;
  for (let i = 0; i < values.length; i++) {
    if (values[i] === values[i + 1]) { const merged = values[i] * 2; out.push(merged); gained += merged; i++; }
    else out.push(values[i]);
  }
  while (out.length < SIZE) out.push(0);
  return { line: out, gained };
}
export function move(state, direction, random = Math.random) {
  const before = JSON.stringify(state.board);
  const board = state.board.map(row => [...row]);
  let gained = 0;
  for (let i = 0; i < SIZE; i++) {
    let line = direction === "left" || direction === "right" ? [...board[i]] : board.map(row => row[i]);
    if (direction === "right" || direction === "down") line.reverse();
    const result = collapse(line); gained += result.gained; line = result.line;
    if (direction === "right" || direction === "down") line.reverse();
    if (direction === "left" || direction === "right") board[i] = line;
    else line.forEach((v, r) => { board[r][i] = v; });
  }
  if (JSON.stringify(board) === before) return { ...state, moved: false };
  spawnTile(board, random);
  const won = state.won || board.some(row => row.includes(2048));
  const canMove = board.some(row => row.includes(0)) || board.some((row, r) => row.some((v, c) => (c < 3 && v === row[c + 1]) || (r < 3 && v === board[r + 1][c])));
  return { board, score: state.score + gained, won, over: !canMove, moved: true, gained };
}
export function canUndo(a, b) { return Boolean(a && b && JSON.stringify(a.board) !== JSON.stringify(b.board) || a && b && a.score !== b.score); }
