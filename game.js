"use strict";

const BOARD_SIZE = 9;

// 自陣側だけ、通常の将棋と同じ初期配置。
// 0行目が画面上、8行目が画面下。
const initialPieces = [
  { row: 6, col: 0, text: "歩" },
  { row: 6, col: 1, text: "歩" },
  { row: 6, col: 2, text: "歩" },
  { row: 6, col: 3, text: "歩" },
  { row: 6, col: 4, text: "歩" },
  { row: 6, col: 5, text: "歩" },
  { row: 6, col: 6, text: "歩" },
  { row: 6, col: 7, text: "歩" },
  { row: 6, col: 8, text: "歩" },

  { row: 7, col: 1, text: "角" },
  { row: 7, col: 7, text: "飛" },

  { row: 8, col: 0, text: "香" },
  { row: 8, col: 1, text: "桂" },
  { row: 8, col: 2, text: "銀" },
  { row: 8, col: 3, text: "金" },
  { row: 8, col: 4, text: "王" },
  { row: 8, col: 5, text: "金" },
  { row: 8, col: 6, text: "銀" },
  { row: 8, col: 7, text: "桂" },
  { row: 8, col: 8, text: "香" }
];

const boardElement = document.getElementById("board");
const messageElement = document.getElementById("message");
const resignButton = document.getElementById("resignButton");

function pieceAt(row, col) {
  return initialPieces.find(piece => piece.row === row && piece.col === col);
}

function drawBoard() {
  boardElement.replaceChildren();

  for (let row = 0; row < BOARD_SIZE; row += 1) {
    for (let col = 0; col < BOARD_SIZE; col += 1) {
      const cell = document.createElement("div");
      cell.className = "cell";
      cell.dataset.row = row;
      cell.dataset.col = col;

      const piece = pieceAt(row, col);
      if (piece) {
        const pieceElement = document.createElement("span");
        pieceElement.className = "piece";
        pieceElement.textContent = piece.text;
        cell.appendChild(pieceElement);
      }

      boardElement.appendChild(cell);
    }
  }
}

resignButton.addEventListener("click", () => {
  messageElement.textContent = "投了しました。Ver.0.001では盤面はそのままです。";
});

drawBoard();
