"use strict";

const BOARD_SIZE = 9;
let nextId = 1;

// 向きは全駒とも画面上方向を「前」とする。
const pieces = [
  ...Array.from({ length: 9 }, (_, col) => makePiece("歩", 6, col)),
  makePiece("角",7,1), makePiece("飛",7,7),
  makePiece("香",8,0), makePiece("桂",8,1), makePiece("銀",8,2), makePiece("金",8,3),
  makePiece("王",8,4), makePiece("金",8,5), makePiece("銀",8,6), makePiece("桂",8,7), makePiece("香",8,8)
];

let selectedId = null;
let legalMoves = [];
let lastMovedId = null;

const boardElement = document.getElementById("board");
const messageElement = document.getElementById("message");
const selectedPieceElement = document.getElementById("selectedPiece");
const moveGuideElement = document.getElementById("moveGuide");
const resignButton = document.getElementById("resignButton");

function makePiece(type,row,col){ return { id:nextId++, type,row,col }; }
function inBoard(r,c){ return r>=0 && r<BOARD_SIZE && c>=0 && c<BOARD_SIZE; }
function pieceAt(r,c){ return pieces.find(p => p.row===r && p.col===c) ?? null; }

const stepMoves = {
  "歩":[[-1,0]],
  "銀":[[-1,-1],[-1,0],[-1,1],[1,-1],[1,1]],
  "金":[[-1,-1],[-1,0],[-1,1],[0,-1],[0,1],[1,0]],
  "王":[[-1,-1],[-1,0],[-1,1],[0,-1],[0,1],[1,-1],[1,0],[1,1]]
};

const guideText = {
  "歩":"  ↑\n  歩",
  "香":"  ↑ 長距離\n  香",
  "桂":"↖   ↗  （2前1横へ跳ぶ）\n  桂",
  "銀":"↖ ↑ ↗\n  銀\n↙   ↘",
  "金":"↖ ↑ ↗\n← 金 →\n  ↓",
  "角":"↖   ↗\n  角\n↙   ↘  長距離",
  "飛":"  ↑\n← 飛 →  長距離\n  ↓",
  "王":"↖ ↑ ↗\n← 王 →\n↙ ↓ ↘"
};

function legalMovesFor(piece){
  const moves=[];
  if(stepMoves[piece.type]){
    for(const [dr,dc] of stepMoves[piece.type]){
      const r=piece.row+dr, c=piece.col+dc;
      if(inBoard(r,c) && !pieceAt(r,c)) moves.push([r,c]);
    }
  } else if(piece.type==="桂"){
    for(const [dr,dc] of [[-2,-1],[-2,1]]){
      const r=piece.row+dr, c=piece.col+dc;
      if(inBoard(r,c) && !pieceAt(r,c)) moves.push([r,c]);
    }
  } else {
    const dirs = piece.type==="香" ? [[-1,0]] :
      piece.type==="角" ? [[-1,-1],[-1,1],[1,-1],[1,1]] :
      piece.type==="飛" ? [[-1,0],[1,0],[0,-1],[0,1]] : [];
    for(const [dr,dc] of dirs){
      let r=piece.row+dr, c=piece.col+dc;
      while(inBoard(r,c)){
        if(pieceAt(r,c)) break; // 将棋禍では駒を取らない
        moves.push([r,c]);
        r+=dr; c+=dc;
      }
    }
  }
  return moves;
}

function isLegalTarget(r,c){ return legalMoves.some(([mr,mc]) => mr===r && mc===c); }

function selectPiece(piece){
  if(piece.id===lastMovedId){
    messageElement.textContent="同じ駒を連続して動かすことはできません。別の駒を選んでください。";
    return;
  }
  selectedId=piece.id;
  legalMoves=legalMovesFor(piece);
  selectedPieceElement.textContent=piece.type;
  moveGuideElement.textContent=guideText[piece.type] ?? "";
  messageElement.textContent=legalMoves.length ? `移動可能マス：${legalMoves.length}か所` : "この駒は現在動かせません。";
  drawBoard();
}

function moveSelected(r,c){
  const piece=pieces.find(p => p.id===selectedId);
  if(!piece || !isLegalTarget(r,c)) return;
  piece.row=r; piece.col=c;
  lastMovedId=piece.id;
  selectedId=null;
  legalMoves=[];
  selectedPieceElement.textContent="なし";
  moveGuideElement.textContent="別の駒を選択してください";
  messageElement.textContent=`${piece.type}を移動しました。同じ駒は次の一手では動かせません。`;
  drawBoard();
}

function onCellClick(r,c){
  const clicked=pieceAt(r,c);
  if(selectedId!==null && isLegalTarget(r,c)){
    moveSelected(r,c);
    return;
  }
  if(clicked) selectPiece(clicked);
  else {
    selectedId=null; legalMoves=[];
    selectedPieceElement.textContent="なし";
    moveGuideElement.textContent="駒を選択してください";
    messageElement.textContent="駒を選択してください。";
    drawBoard();
  }
}

function drawBoard(){
  boardElement.replaceChildren();
  const selected=pieces.find(p => p.id===selectedId);
  for(let row=0; row<BOARD_SIZE; row++){
    for(let col=0; col<BOARD_SIZE; col++){
      const cell=document.createElement("div");
      cell.className="cell";
      if(isLegalTarget(row,col)) cell.classList.add("legal");
      if(selected && selected.row===row && selected.col===col) cell.classList.add("selected");
      const piece=pieceAt(row,col);
      if(piece){
        if(piece.id===lastMovedId) cell.classList.add("locked-last");
        const span=document.createElement("span");
        span.className="piece";
        span.textContent=piece.type;
        cell.appendChild(span);
      }
      cell.addEventListener("click",()=>onCellClick(row,col));
      boardElement.appendChild(cell);
    }
  }
}

resignButton.addEventListener("click",()=>{
  selectedId=null; legalMoves=[];
  selectedPieceElement.textContent="なし";
  moveGuideElement.textContent="投了しました";
  messageElement.textContent="投了しました。再読み込みすると初期配置に戻ります。";
  drawBoard();
});

drawBoard();
