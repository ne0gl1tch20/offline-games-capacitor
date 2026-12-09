import test from "node:test";
import assert from "node:assert/strict";
import { emptyBoard, move, newGame, spawnTile } from "./game.js";
const fixed = () => 0;
test("new game starts with exactly two tiles", () => {
  const game = newGame(fixed);
  assert.equal(game.board.flat().filter(Boolean).length, 2);
});
test("left move merges equal adjacent tiles once", () => {
  const game = { board: [[2,2,2,2],[0,0,0,0],[0,0,0,0],[0,0,0,0]], score: 0, over: false, won: false };
  const result = move(game, "left", fixed);
  assert.deepEqual(result.board[0], [4,4,0,0]);
  assert.equal(result.score, 8);
});
test("a no-op move does not spawn a tile", () => {
  const board = [[2,4,8,16],[4,8,16,32],[8,16,32,64],[16,32,64,128]];
  const result = move({ board, score: 0, over: false, won: false }, "left", fixed);
  assert.equal(result.moved, false);
});
test("full board with no merges ends the game", () => {
  const board = [[2,4,2,4],[4,2,4,2],[2,4,2,4],[4,2,4,2]];
  const result = move({ board, score: 0, over: false, won: false }, "left", fixed);
  assert.equal(result.over, true);
});
test("spawn does not overwrite occupied cells", () => {
  const board = emptyBoard(); board[0][0] = 8;
  spawnTile(board, fixed);
  assert.equal(board[0][0], 8);
  assert.equal(board.flat().filter(Boolean).length, 2);
});