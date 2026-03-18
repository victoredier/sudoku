export function generateSudoku(difficulty = 'easy') {
  const board = Array(9).fill().map(() => Array(9).fill(0));
  fillBoard(board);
  
  // Clone solution
  const solution = board.map(row => [...row]);
  
  // Remove numbers based on difficulty
  const attempts = difficulty === 'easy' ? 30 : difficulty === 'medium' ? 45 : 60;
  removeNumbers(board, attempts);
  
  return {
    initial: board.map(row => [...row]),
    current: board.map(row => [...row]),
    solution
  };
}

function fillBoard(board) {
  for (let row = 0; row < 9; row++) {
    for (let col = 0; col < 9; col++) {
      if (board[row][col] === 0) {
        // Try random numbers 1-9
        const nums = [1, 2, 3, 4, 5, 6, 7, 8, 9].sort(() => Math.random() - 0.5);
        for (let num of nums) {
          if (isValid(board, row, col, num)) {
            board[row][col] = num;
            if (fillBoard(board)) {
              return true;
            }
            board[row][col] = 0;
          }
        }
        return false;
      }
    }
  }
  return true;
}

function removeNumbers(board, attempts) {
  let count = attempts;
  while (count > 0) {
    let row = Math.floor(Math.random() * 9);
    let col = Math.floor(Math.random() * 9);
    if (board[row][col] !== 0) {
      board[row][col] = 0;
      count--;
    }
  }
}

export function isValid(board, row, col, num) {
  for (let x = 0; x < 9; x++) {
    if (board[row][x] === num || board[x][col] === num) return false;
  }
  const startRow = Math.floor(row / 3) * 3;
  const startCol = Math.floor(col / 3) * 3;
  for (let i = 0; i < 3; i++) {
    for (let j = 0; j < 3; j++) {
      if (board[i + startRow][j + startCol] === num) return false;
    }
  }
  return true;
}

export function checkWin(current, solution) {
  for (let i = 0; i < 9; i++) {
    for (let j = 0; j < 9; j++) {
      if (current[i][j] !== solution[i][j]) return false;
    }
  }
  return true;
}
