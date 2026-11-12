"use strict";
const N = 9;
let nextId = 1,
  selectedId = null,
  legalMoves = [],
  lastMovedId = null,
  moveCount = 0,
  pendingMove = null;
// ===== 問題盤面 =====
// 内部座標は9x9のまま、左2列・上から8段だけを使用する。
const blocked = new Set();

for (let row = 0; row < N; row++) {
  for (let col = 0; col < N; col++) {
    const isPlayable = row <= 7 && col <= 1;

    if (!isPlayable) {
      blocked.add(key(row, col));
    }
  }
}

// 左下に香車、右下に金。
const initialPieces = [
  mk("香", 7, 0),
  mk("金", 7, 1),
];

let pieces = initialPieces;

// 一番上が各駒のゴール。今回は成り指定なし。
const goals = [
  { row: 0, col: 0, type: "香", promoted: false, done: false },
  { row: 0, col: 1, type: "金", promoted: false, done: false },
];

const promotable = new Set();

const $ = (id) => document.getElementById(id),
  board = $("board"),
  msg = $("message"),
  sel = $("selectedPiece"),
  guide = $("moveGuide"),
  count = $("moveCount"),
  promotionDialog = $("promotionDialog"),
  clearDialog = $("clearDialog");
function mk(type, row, col, promoted = false) {
  return { id: nextId++, type, row, col, promoted, fixed: false };
}
function key(r, c) {
  return `${r},${c}`;
}
function inside(r, c) {
  return r >= 0 && r < N && c >= 0 && c < N;
}

function isBlocked(r, c) {
  return blocked.has(key(r, c));
}

function usable(r, c) {
  return inside(r, c) && !isBlocked(r, c);
}
function at(r, c) {
  return pieces.find((p) => p.row === r && p.col === c) || null;
}
function goalAt(r, c) {
  return goals.find((g) => g.row === r && g.col === c) || null;
}
const gold = [
    [-1, -1],
    [-1, 0],
    [-1, 1],
    [0, -1],
    [0, 1],
    [1, 0],
  ],
  king = [
    [-1, -1],
    [-1, 0],
    [-1, 1],
    [0, -1],
    [0, 1],
    [1, -1],
    [1, 0],
    [1, 1],
  ],
  silver = [
    [-1, -1],
    [-1, 0],
    [-1, 1],
    [1, -1],
    [1, 1],
  ];
function stepDirs(p) {
  if (p.promoted && ["歩", "香", "桂", "銀"].includes(p.type)) return gold;
  if (p.type === "歩") return [[-1, 0]];
  if (p.type === "銀") return silver;
  if (p.type === "金") return gold;
  if (p.type === "王") return king;
  if (p.type === "桂")
    return [
      [-2, -1],
      [-2, 1],
    ];
  return null;
}
function movesFor(p) {
  if (p.fixed || p.id === lastMovedId) return [];
  const out = [],
    steps = stepDirs(p);
  if (steps) {
    for (const [dR, dC] of steps) {
      const r = p.row + dR,
        c = p.col + dC;
      if (usable(r, c) && !at(r, c)) out.push([r, c]);
    }
    return out;
  }
  const dirs =
    p.type === "香"
      ? [[-1, 0]]
      : p.type === "角"
        ? [
            [-1, -1],
            [-1, 1],
            [1, -1],
            [1, 1],
          ]
        : p.type === "飛"
          ? [
              [-1, 0],
              [1, 0],
              [0, -1],
              [0, 1],
            ]
          : [];
  for (const [dr, dc] of dirs) {
    let r = p.row + dr,
      c = p.col + dc;
    while (inside(r, c)) {
      if (isBlocked(r, c) || at(r, c)) break;
      out.push([r, c]);
      r += dr;
      c += dc;
    }
  }
  return out;
}
function canPromote(p, fromR, fromC, toR, toC) {
  return (
    !p.promoted &&
    !["金", "王"].includes(p.type) &&
    (promotable.has(key(fromR, fromC)) || promotable.has(key(toR, toC)))
  );
}
function selectPiece(p) {
  if (p.fixed) {
    msg.textContent = "この駒はゴール済みで固定されています。";
    return;
  }
  if (p.id === lastMovedId) {
    msg.textContent = "同じ駒を連続して動かすことはできません。";
    return;
  }
  selectedId = p.id;
  legalMoves = movesFor(p);
  sel.textContent = (p.promoted ? "成" : "") + p.type;
  guide.textContent = guideText(p);
  msg.textContent = legalMoves.length
    ? `移動可能マス：${legalMoves.length}か所`
    : "この駒は現在動かせません。";
  draw();
}
function guideText(p) {
  if (p.promoted && ["歩", "香", "桂", "銀"].includes(p.type))
    return "↖ ↑ ↗\n← 金 →\n  ↓";
  return (
    {
      歩: "  ↑\n  歩",
      香: "  ↑ 長距離\n  香",
      桂: "↖   ↗  （2前1横へ跳ぶ）\n  桂",
      銀: "↖ ↑ ↗\n  銀\n↙   ↘",
      金: "↖ ↑ ↗\n← 金 →\n  ↓",
      角: "↖   ↗\n  角\n↙   ↘  長距離",
      飛: "  ↑\n← 飛 →  長距離\n  ↓",
      王: "↖ ↑ ↗\n← 王 →\n↙ ↓ ↘",
    }[p.type] || ""
  );
}
function legalTarget(r, c) {
  return legalMoves.some(([a, b]) => a === r && b === c);
}
function requestMove(r, c) {
  const p = pieces.find((x) => x.id === selectedId);
  if (!p || !legalTarget(r, c)) return;
  pendingMove = { piece: p, fromR: p.row, fromC: p.col, toR: r, toC: c };
  if (canPromote(p, p.row, p.col, r, c)) {
    promotionDialog.classList.remove("hidden");
    return;
  }
  completeMove(false);
}
function completeMove(promote) {
  if (!pendingMove) return;
  const { piece, fromR, fromC, toR, toC } = pendingMove;
  if (promote) piece.promoted = true;
  piece.row = toR;
  piece.col = toC;
  moveCount++;
  count.textContent = moveCount;
  lastMovedId = piece.id;
  selectedId = null;
  legalMoves = [];
  pendingMove = null;
  promotionDialog.classList.add("hidden");
  const g = goalAt(piece.row, piece.col);
  if (g && !g.done && g.type === piece.type && g.promoted === piece.promoted) {
    g.done = true;
    piece.fixed = true;
    msg.textContent = `${piece.promoted ? "成" : ""}${piece.type}がゴールしました。固定されます。`;
  } else
    msg.textContent = `${piece.promoted ? "成" : ""}${piece.type}を移動しました。`;
  sel.textContent = "なし";
  guide.textContent = "別の駒を選択してください";
  draw();
  if (goals.every((x) => x.done)) {
    msg.textContent = `上がり！ ${moveCount}手`;
    $("clearMoves").textContent = `手数：${moveCount}手`;
    clearDialog.classList.remove("hidden");
  }
}
function clickCell(r, c) {
  if (isBlocked(r, c)) return;

  if (selectedId !== null && legalTarget(r, c)) {
    requestMove(r, c);
    return;
  }
  const p = at(r, c);
  if (p) selectPiece(p);
  else {
    selectedId = null;
    legalMoves = [];
    sel.textContent = "なし";
    guide.textContent = "駒を選択してください";
    msg.textContent = "駒を選択してください。";
    draw();
  }
}
function draw() {
  board.replaceChildren();
  const selected = pieces.find((p) => p.id === selectedId);
  for (let r = 0; r < N; r++)
    for (let c = 0; c < N; c++) {
      const cell = document.createElement("div");
      cell.className = "cell";

      if (isBlocked(r, c)) {
        cell.classList.add("blocked");
        cell.setAttribute("aria-hidden", "true");
        board.appendChild(cell);
        continue;
      }
      if (promotable.has(key(r, c))) cell.classList.add("promotable");
      if (legalTarget(r, c)) cell.classList.add("legal");
      if (selected && selected.row === r && selected.col === c)
        cell.classList.add("selected");
      const g = goalAt(r, c);
      if (g) {
        if (g.done) cell.classList.add("goal-done");
        else {
          const gm = document.createElement("span");
          gm.className = "goal-mark";
          gm.textContent = g.type;
          if (g.promoted) {
            const b = document.createElement("span");
            b.className = "promote-badge";
            b.textContent = "成";
            gm.appendChild(b);
          }
          cell.appendChild(gm);
        }
      }
      const p = at(r, c);
      if (p) {
        if (p.id === lastMovedId && !p.fixed) cell.classList.add("last-moved");
        const sp = document.createElement("span");
        sp.className = "piece" + (p.promoted ? " promoted" : "");
        sp.textContent = p.type;
        cell.appendChild(sp);
      }
      cell.addEventListener("click", () => clickCell(r, c));
      board.appendChild(cell);
    }
}
$("promoteYes").addEventListener("click", () => completeMove(true));
$("promoteNo").addEventListener("click", () => completeMove(false));
$("resignButton").addEventListener("click", () => {
  selectedId = null;
  legalMoves = [];
  sel.textContent = "なし";
  guide.textContent = "投了しました";
  msg.textContent = `投了しました。手数：${moveCount}手。`;
  $("resignButton").classList.add("hidden");
  $("resetButton").classList.remove("hidden");
  draw();
});

$("resetButton").addEventListener("click", () => location.reload());
$("restartButton").addEventListener("click", () => location.reload());
draw();
