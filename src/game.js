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
  spawnTile(board, random); spawnTile(board, random);
  return { board, score: 0, over: false, won: false };
}
function collapse(line) {
  const values = line.filter(Boolean), out = []; let gained = 0;
  for (let i = 0; i < values.length; i++) {
    if (values[i] === values[i + 1]) { const merged = values[i] * 2; out.push(merged); gained += merged; i++; }
    else out.push(values[i]);
  }
  while (out.length < SIZE) out.push(0);
  return { line: out, gained };
}
function hasMoves(board) {
  return board.some(row => row.includes(0)) || board.some((row, r) => row.some((v, c) =>
    (c < SIZE - 1 && v === row[c + 1]) || (r < SIZE - 1 && v === board[r + 1][c])));
}
export function move(state, direction, random = Math.random) {
  if (!["left", "right", "up", "down"].includes(direction)) throw new Error("Unknown move direction");
  const before = JSON.stringify(state.board), board = state.board.map(row => [...row]);
  let gained = 0;
  for (let i = 0; i < SIZE; i++) {
    let line = direction === "left" || direction === "right" ? [...board[i]] : board.map(row => row[i]);
    if (direction === "right" || direction === "down") line.reverse();
    const result = collapse(line); gained += result.gained; line = result.line;
    if (direction === "right" || direction === "down") line.reverse();
    if (direction === "left" || direction === "right") board[i] = line;
    else line.forEach((v, r) => { board[r][i] = v; });
  }
  if (JSON.stringify(board) === before) return { ...state, over: state.over || !hasMoves(board), moved: false };
  spawnTile(board, random);
  const won = state.won || board.some(row => row.includes(2048));
  return { board, score: state.score + gained, won, over: !hasMoves(board), moved: true, gained };
}
