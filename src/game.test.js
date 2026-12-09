import test from "node:test";
import assert from "node:assert/strict";
import { emptyBoard, move, newGame, spawnTile } from "./game.js";
const fixed = () => 0;
test("new game starts with exactly two tiles", () => {
  assert.equal(newGame(fixed).board.flat().filter(Boolean).length, 2);
});
test("left move merges equal adjacent tiles once and scores", () => {
  const game = { board: [[2,2,2,2],[0,0,0,0],[0,0,0,0],[0,0,0,0]], score: 0, over: false, won: false };
  const result = move(game, "left", fixed);
  assert.deepEqual(result.board[0], [4,4,2,0]);
  assert.equal(result.score, 8);
});
test("right and down moves compress toward the requested edge", () => {
  const base = { board: [[2,0,0,0],[0,0,0,0],[0,0,0,0],[0,0,0,0]], score: 0, over: false, won: false };
  assert.equal(move(base, "right", fixed).board[0][3], 2);
  assert.equal(move(base, "down", fixed).board[3][0], 2);
});
test("a no-op move does not spawn a tile", () => {
  const board = [[2,4,8,16],[4,8,16,32],[8,16,32,64],[16,32,64,128]];
  const result = move({ board, score: 0, over: false, won: false }, "left", fixed);
  assert.equal(result.moved, false);
  assert.equal(result.board.flat().filter(Boolean).length, 16);
});
test("a full board with no adjacent matches is game over", () => {
  const board = [[2,4,2,4],[4,2,4,2],[2,4,2,4],[4,2,4,2]];
  const result = move({ board, score: 0, over: false, won: false }, "left", fixed);
  assert.equal(result.over, true);
});
test("spawn never overwrites occupied cells", () => {
  const board = emptyBoard(); board[0][0] = 8; spawnTile(board, fixed);
  assert.equal(board[0][0], 8);
  assert.equal(board.flat().filter(Boolean).length, 2);
});
test("invalid directions are rejected", () => {
  assert.throws(() => move(newGame(fixed), "diagonal"), /Unknown move direction/);
});
