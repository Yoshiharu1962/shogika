"use strict";

// ==============================
// 基本設定・ゲーム状態
// ==============================

const N = 9;
const PUZZLE_DIRECTORY = "puzzles";
const PUZZLE_LIST_FILE = `${PUZZLE_DIRECTORY}/puzzles.json`;

let nextId = 1;
let selectedId = null;
let legalMoves = [];
let lastMovedId = null;
let moveCount = 0;
let pendingMove = null;
let currentPuzzleFile = null;
let gameEnabled = false;

let pieces = [];
let goals = [];
let promotable = new Set();
let blocked = new Set();
let rules = { kingRule: false };

// ==============================
// HTML要素
// ==============================

const $ = (id) => document.getElementById(id);

const board = $("board");
const msg = $("message");
const sel = $("selectedPiece");
const guide = $("moveGuide");
const count = $("moveCount");
const puzzleSelect = $("puzzleSelect");
const loadPuzzleButton = $("loadPuzzleButton");
const puzzleTitle = $("puzzleTitle");
const resignButton = $("resignButton");
const resetButton = $("resetButton");
const promotionDialog = $("promotionDialog");
const clearDialog = $("clearDialog");

// ==============================
// 問題JSONの読み込み
// ==============================

async function loadPuzzleList() {
  try {
    const response = await fetch(PUZZLE_LIST_FILE, { cache: "no-store" });

    if (!response.ok) {
      throw new Error(`問題一覧を取得できませんでした。HTTP ${response.status}`);
    }

    const data = await response.json();

    if (!Array.isArray(data.puzzles) || data.puzzles.length === 0) {
      throw new Error("問題一覧に登録された問題がありません。");
    }

    puzzleSelect.replaceChildren();

    for (const puzzle of data.puzzles) {
      const option = document.createElement("option");
      option.value = puzzle.file;
      option.textContent = puzzle.title;
      puzzleSelect.appendChild(option);
    }

    puzzleSelect.disabled = false;
    loadPuzzleButton.disabled = false;

    await loadPuzzle(data.puzzles[0].file);
  } catch (error) {
    showLoadError(error);
  }
}

async function loadPuzzle(fileName) {
  gameEnabled = false;
  resignButton.disabled = true;
  msg.textContent = "問題を読み込んでいます。";
  guide.textContent = "問題を読み込んでいます";

  try {
    const response = await fetch(`${PUZZLE_DIRECTORY}/${fileName}`, {
      cache: "no-store",
    });

    if (!response.ok) {
      throw new Error(`問題ファイルを取得できませんでした。HTTP ${response.status}`);
    }

    const puzzle = await response.json();
    validatePuzzle(puzzle);
    initializePuzzle(puzzle, fileName);
  } catch (error) {
    showLoadError(error);
  }
}

function validatePuzzle(puzzle) {
  const requiredArrays = ["pieces", "goals", "promotable", "blocked"];

  for (const name of requiredArrays) {
    if (!Array.isArray(puzzle[name])) {
      throw new Error(`${name} が配列ではありません。`);
    }
  }

  if (typeof puzzle.title !== "string" || puzzle.title.length === 0) {
    throw new Error("問題タイトルがありません。");
  }

  for (const piece of puzzle.pieces) {
    validateCell(piece, "初期駒");

    if (typeof piece.type !== "string" || piece.type.length === 0) {
      throw new Error("初期駒の種類が不正です。");
    }
  }

  for (const goal of puzzle.goals) {
    validateCell(goal, "ゴール");

    if (typeof goal.type !== "string" || typeof goal.promoted !== "boolean") {
      throw new Error("ゴール条件が不正です。");
    }
  }

  for (const cell of puzzle.promotable) {
    validateCell(cell, "成り可能マス");
  }

  for (const cell of puzzle.blocked) {
    validateCell(cell, "禁止マス");
  }
}

function validateCell(cell, name) {
  if (!Number.isInteger(cell.row) || !Number.isInteger(cell.col)) {
    throw new Error(`${name}の座標が整数ではありません。`);
  }

  if (!inside(cell.row, cell.col)) {
    throw new Error(`${name}の座標が盤外です。`);
  }
}

function initializePuzzle(puzzle, fileName) {
  nextId = 1;
  selectedId = null;
  legalMoves = [];
  lastMovedId = null;
  moveCount = 0;
  pendingMove = null;

  pieces = puzzle.pieces.map((piece) =>
    mk(piece.type, piece.row, piece.col, piece.promoted === true),
  );

  goals = puzzle.goals.map((goal) => ({
    row: goal.row,
    col: goal.col,
    type: goal.type,
    promoted: goal.promoted,
    done: false,
  }));

  promotable = new Set(
    puzzle.promotable.map((cell) => key(cell.row, cell.col)),
  );

  blocked = new Set(
    puzzle.blocked.map((cell) => key(cell.row, cell.col)),
  );

  rules = {
    kingRule: puzzle.rules?.kingRule === true,
  };

  currentPuzzleFile = fileName;
  puzzleSelect.value = fileName;
  puzzleTitle.textContent = puzzle.title;
  count.textContent = "0";
  sel.textContent = "なし";
  guide.textContent = "駒を選択してください";
  msg.textContent = "駒を選択してください。";

  resignButton.classList.remove("hidden");
  resetButton.classList.add("hidden");
  resignButton.disabled = false;
  promotionDialog.classList.add("hidden");
  clearDialog.classList.add("hidden");

  gameEnabled = true;
  draw();
}

function showLoadError(error) {
  console.error(error);
  gameEnabled = false;
  resignButton.disabled = true;
  puzzleTitle.textContent = "問題を読み込めませんでした";
  guide.textContent = "JSONファイルを確認してください";
  msg.textContent = `読込エラー：${error.message}`;
  draw();
}

// ==============================
// 座標・盤面検索
// ==============================

function mk(type, row, col, promoted = false) {
  return {
    id: nextId++,
    type,
    row,
    col,
    promoted,
    fixed: false,
  };
}

function key(row, col) {
  return `${row},${col}`;
}

function inside(row, col) {
  return row >= 0 && row < N && col >= 0 && col < N;
}

function isBlocked(row, col) {
  return blocked.has(key(row, col));
}

function usable(row, col) {
  return inside(row, col) && !isBlocked(row, col);
}

function at(row, col) {
  return pieces.find((piece) => piece.row === row && piece.col === col) || null;
}

function goalAt(row, col) {
  return goals.find((goal) => goal.row === row && goal.col === col) || null;
}

// ==============================
// 駒の移動ルール
// ==============================

const gold = [
  [-1, -1],
  [-1, 0],
  [-1, 1],
  [0, -1],
  [0, 1],
  [1, 0],
];

const king = [
  [-1, -1],
  [-1, 0],
  [-1, 1],
  [0, -1],
  [0, 1],
  [1, -1],
  [1, 0],
  [1, 1],
];

const silver = [
  [-1, -1],
  [-1, 0],
  [-1, 1],
  [1, -1],
  [1, 1],
];

function stepDirs(piece) {
  if (piece.promoted && ["歩", "香", "桂", "銀"].includes(piece.type)) {
    return gold;
  }

  if (piece.type === "歩") return [[-1, 0]];
  if (piece.type === "銀") return silver;
  if (piece.type === "金") return gold;
  if (piece.type === "王" || piece.type === "玉") return king;
  if (piece.type === "桂") return [[-2, -1], [-2, 1]];

  return null;
}

function slidingDirs(piece) {
  if (piece.type === "香") {
    return [[-1, 0]];
  }

  if (piece.type === "角") {
    return [
      [-1, -1],
      [-1, 1],
      [1, -1],
      [1, 1],
    ];
  }

  if (piece.type === "飛") {
    return [
      [-1, 0],
      [1, 0],
      [0, -1],
      [0, 1],
    ];
  }

  return [];
}

function movesFor(piece) {
  if (piece.fixed || piece.id === lastMovedId) {
    return [];
  }

  const moves = [];
  const steps = stepDirs(piece);

  if (steps) {
    for (const [rowDiff, colDiff] of steps) {
      const row = piece.row + rowDiff;
      const col = piece.col + colDiff;

      if (usable(row, col) && !at(row, col)) {
        moves.push([row, col]);
      }
    }

    return moves;
  }

  for (const [rowDiff, colDiff] of slidingDirs(piece)) {
    let row = piece.row + rowDiff;
    let col = piece.col + colDiff;

    while (inside(row, col)) {
      if (isBlocked(row, col) || at(row, col)) {
        break;
      }

      moves.push([row, col]);
      row += rowDiff;
      col += colDiff;
    }
  }

  return moves;
}

// ==============================
// 成り・ゴール判定
// ==============================

function canPromote(piece, fromRow, fromCol, toRow, toCol) {
  return (
    !piece.promoted &&
    !["金", "王", "玉"].includes(piece.type) &&
    (promotable.has(key(fromRow, fromCol)) ||
      promotable.has(key(toRow, toCol)))
  );
}

function legalTarget(row, col) {
  return legalMoves.some(
    ([legalRow, legalCol]) => legalRow === row && legalCol === col,
  );
}

function requestMove(row, col) {
  const piece = pieces.find((item) => item.id === selectedId);

  if (!piece || !legalTarget(row, col)) {
    return;
  }

  pendingMove = {
    piece,
    fromRow: piece.row,
    fromCol: piece.col,
    toRow: row,
    toCol: col,
  };

  if (canPromote(piece, piece.row, piece.col, row, col)) {
    promotionDialog.classList.remove("hidden");
    return;
  }

  completeMove(false);
}

function completeMove(promote) {
  if (!pendingMove) {
    return;
  }

  const { piece, toRow, toCol } = pendingMove;

  if (promote) {
    piece.promoted = true;
  }

  piece.row = toRow;
  piece.col = toCol;
  moveCount++;
  count.textContent = moveCount;

  lastMovedId = piece.id;
  selectedId = null;
  legalMoves = [];
  pendingMove = null;
  promotionDialog.classList.add("hidden");

  const goal = goalAt(piece.row, piece.col);

  if (
    goal &&
    !goal.done &&
    goal.type === piece.type &&
    goal.promoted === piece.promoted
  ) {
    goal.done = true;
    piece.fixed = true;
    msg.textContent = `${piece.promoted ? "成" : ""}${piece.type}がゴールしました。固定されます。`;
  } else {
    msg.textContent = `${piece.promoted ? "成" : ""}${piece.type}を移動しました。`;
  }

  sel.textContent = "なし";
  guide.textContent = "別の駒を選択してください";
  draw();

  if (goals.every((item) => item.done)) {
    gameEnabled = false;
    resignButton.disabled = true;
    msg.textContent = `上がり！ ${moveCount}手`;
    $("clearMoves").textContent = `手数：${moveCount}手`;
    clearDialog.classList.remove("hidden");
  }
}

// ==============================
// 駒選択・案内表示
// ==============================

function selectPiece(piece) {
  if (!gameEnabled) {
    return;
  }

  if (piece.fixed) {
    msg.textContent = "この駒はゴール済みで固定されています。";
    return;
  }

  if (piece.id === lastMovedId) {
    msg.textContent = "同じ駒を連続して動かすことはできません。";
    return;
  }

  selectedId = piece.id;
  legalMoves = movesFor(piece);
  sel.textContent = `${piece.promoted ? "成" : ""}${piece.type}`;
  guide.textContent = guideText(piece);
  msg.textContent = legalMoves.length
    ? `移動可能マス：${legalMoves.length}か所`
    : "この駒は現在動かせません。";

  draw();
}

function guideText(piece) {
  if (piece.promoted && ["歩", "香", "桂", "銀"].includes(piece.type)) {
    return "↖ ↑ ↗\n← 金 →\n  ↓";
  }

  const guides = {
    歩: "  ↑\n  歩",
    香: "  ↑ 長距離\n  香",
    桂: "↖   ↗  （2前1横へ跳ぶ）\n  桂",
    銀: "↖ ↑ ↗\n  銀\n↙   ↘",
    金: "↖ ↑ ↗\n← 金 →\n  ↓",
    角: "↖   ↗\n  角\n↙   ↘  長距離",
    飛: "  ↑\n← 飛 →  長距離\n  ↓",
    王: "↖ ↑ ↗\n← 王 →\n↙ ↓ ↘",
    玉: "↖ ↑ ↗\n← 玉 →\n↙ ↓ ↘",
  };

  return guides[piece.type] || "";
}

function clickCell(row, col) {
  if (!gameEnabled || isBlocked(row, col)) {
    return;
  }

  if (selectedId !== null && legalTarget(row, col)) {
    requestMove(row, col);
    return;
  }

  const piece = at(row, col);

  if (piece) {
    selectPiece(piece);
    return;
  }

  selectedId = null;
  legalMoves = [];
  sel.textContent = "なし";
  guide.textContent = "駒を選択してください";
  msg.textContent = "駒を選択してください。";
  draw();
}

// ==============================
// 盤面描画
// ==============================

function draw() {
  board.replaceChildren();
  const selected = pieces.find((piece) => piece.id === selectedId);

  for (let row = 0; row < N; row++) {
    for (let col = 0; col < N; col++) {
      const cell = document.createElement("div");
      cell.className = "cell";

      if (isBlocked(row, col)) {
        cell.classList.add("blocked");
        cell.setAttribute("aria-hidden", "true");
        board.appendChild(cell);
        continue;
      }

      if (promotable.has(key(row, col))) {
        cell.classList.add("promotable");
      }

      if (legalTarget(row, col)) {
        cell.classList.add("legal");
      }

      if (selected && selected.row === row && selected.col === col) {
        cell.classList.add("selected");
      }

      drawGoal(cell, row, col);
      drawPiece(cell, row, col);

      cell.addEventListener("click", () => clickCell(row, col));
      board.appendChild(cell);
    }
  }
}

function drawGoal(cell, row, col) {
  const goal = goalAt(row, col);

  if (!goal) {
    return;
  }

  if (goal.done) {
    cell.classList.add("goal-done");
    return;
  }

  const goalMark = document.createElement("span");
  goalMark.className = "goal-mark";
  goalMark.textContent = goal.type;

  if (goal.promoted) {
    const badge = document.createElement("span");
    badge.className = "promote-badge";
    badge.textContent = "成";
    goalMark.appendChild(badge);
  }

  cell.appendChild(goalMark);
}

function drawPiece(cell, row, col) {
  const piece = at(row, col);

  if (!piece) {
    return;
  }

  if (piece.id === lastMovedId && !piece.fixed) {
    cell.classList.add("last-moved");
  }

  const pieceMark = document.createElement("span");
  pieceMark.className = `piece${piece.promoted ? " promoted" : ""}`;
  pieceMark.textContent = piece.type;
  cell.appendChild(pieceMark);
}

// ==============================
// ボタン操作
// ==============================

loadPuzzleButton.addEventListener("click", () => {
  loadPuzzle(puzzleSelect.value);
});

puzzleSelect.addEventListener("change", () => {
  loadPuzzle(puzzleSelect.value);
});

$("promoteYes").addEventListener("click", () => completeMove(true));
$("promoteNo").addEventListener("click", () => completeMove(false));

resignButton.addEventListener("click", () => {
  gameEnabled = false;
  selectedId = null;
  legalMoves = [];
  sel.textContent = "なし";
  guide.textContent = "投了しました";
  msg.textContent = `投了しました。手数：${moveCount}手。`;
  resignButton.classList.add("hidden");
  resetButton.classList.remove("hidden");
  draw();
});

resetButton.addEventListener("click", () => {
  if (currentPuzzleFile) {
    loadPuzzle(currentPuzzleFile);
  }
});

$("restartButton").addEventListener("click", () => {
  if (currentPuzzleFile) {
    loadPuzzle(currentPuzzleFile);
  }
});

// ==============================
// 起動
// ==============================

draw();
loadPuzzleList();
