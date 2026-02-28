(() => {
  const $ = (id) => document.getElementById(id);
  const boardEl = $("board");
  const statusValue = $("statusValue");
  const scoreXEl = $("scoreX");
  const scoreOEl = $("scoreO");
  const scoreDEl = $("scoreD");
  const resetBtn = $("resetBtn");
  const newMatchBtn = $("newMatchBtn");

  /** @type {Array<""|"X"|"O">} */
  let board = Array(9).fill("");
  /** @type {"X"|"O"} */
  let turn = "X";
  let gameOver = false;
  /** @type {number[]|null} */
  let winningLine = null;

  const LS_KEY = "tic_tac_toe_scores_v1";
  const scores = loadScores();

  const WIN_LINES = [
    [0, 1, 2],
    [3, 4, 5],
    [6, 7, 8],
    [0, 3, 6],
    [1, 4, 7],
    [2, 5, 8],
    [0, 4, 8],
    [2, 4, 6],
  ];

  function loadScores() {
    try {
      const raw = localStorage.getItem(LS_KEY);
      if (!raw) return { X: 0, O: 0, D: 0 };
      const obj = JSON.parse(raw);
      return {
        X: Number.isFinite(obj?.X) ? obj.X : 0,
        O: Number.isFinite(obj?.O) ? obj.O : 0,
        D: Number.isFinite(obj?.D) ? obj.D : 0,
      };
    } catch {
      return { X: 0, O: 0, D: 0 };
    }
  }

  function saveScores() {
    try {
      localStorage.setItem(LS_KEY, JSON.stringify(scores));
    } catch {
      // ignore
    }
  }

  function setStatus(html) {
    if (!statusValue) return;
    statusValue.innerHTML = html;
  }

  function renderScores() {
    if (scoreXEl) scoreXEl.textContent = String(scores.X);
    if (scoreOEl) scoreOEl.textContent = String(scores.O);
    if (scoreDEl) scoreDEl.textContent = String(scores.D);
  }

  function computeWinner() {
    for (const line of WIN_LINES) {
      const [a, b, c] = line;
      const v = board[a];
      if (v && v === board[b] && v === board[c]) return { winner: v, line };
    }
    return { winner: "", line: null };
  }

  function isDraw() {
    return board.every((v) => v) && !computeWinner().winner;
  }

  function renderBoard() {
    if (!boardEl) return;
    const cells = boardEl.querySelectorAll(".cell");
    cells.forEach((btn, i) => {
      const v = board[i] || "";
      btn.textContent = v;
      btn.dataset.v = v;
      btn.disabled = gameOver || !!v;
      btn.classList.toggle("win", !!winningLine && winningLine.includes(i));
      btn.setAttribute("aria-disabled", btn.disabled ? "true" : "false");
      btn.setAttribute("aria-label", `Cell ${i + 1}${v ? `: ${v}` : ""}`);
    });
  }

  function renderStatus() {
    if (gameOver) {
      const { winner } = computeWinner();
      if (winner) {
        const dotClass = winner === "X" ? "" : "o";
        setStatus(`<span class="pill"><span class="pillDot ${dotClass}"></span>${winner} wins</span>`);
        return;
      }
      setStatus(`<span class="pill"><span class="pillDot done"></span>Draw</span>`);
      return;
    }
    const dotClass = turn === "X" ? "" : "o";
    setStatus(`<span class="pill"><span class="pillDot ${dotClass}"></span>${turn} to move</span>`);
  }

  function renderAll() {
    renderScores();
    renderBoard();
    renderStatus();
  }

  function resetBoard(opts) {
    board = Array(9).fill("");
    gameOver = false;
    winningLine = null;
    turn = (opts && opts.start) || "X";
    renderAll();
  }

  function endGame(winner) {
    gameOver = true;
    if (winner === "X") scores.X += 1;
    else if (winner === "O") scores.O += 1;
    else scores.D += 1;
    saveScores();
    renderAll();
  }

  function playAt(i) {
    if (gameOver) return;
    if (i < 0 || i > 8) return;
    if (board[i]) return;
    board[i] = turn;

    const { winner, line } = computeWinner();
    if (winner) {
      winningLine = line;
      endGame(winner);
      return;
    }
    if (isDraw()) {
      endGame("");
      return;
    }

    turn = turn === "X" ? "O" : "X";
    renderAll();
  }

  function keyToIndex(key) {
    // Numpad-style mapping:
    // 7 8 9 -> 0 1 2
    // 4 5 6 -> 3 4 5
    // 1 2 3 -> 6 7 8
    const map = {
      "7": 0,
      "8": 1,
      "9": 2,
      "4": 3,
      "5": 4,
      "6": 5,
      "1": 6,
      "2": 7,
      "3": 8,
    };
    if (Object.prototype.hasOwnProperty.call(map, key)) return map[key];
    // Allow 1-9 left-to-right as a fallback
    if (/^[1-9]$/.test(key)) return Number(key) - 1;
    return null;
  }

  function onBoardClick(e) {
    const t = e.target;
    if (!t || !(t instanceof HTMLElement)) return;
    const btn = t.closest(".cell");
    if (!btn) return;
    const iRaw = btn.getAttribute("data-i");
    const i = iRaw ? Number(iRaw) : NaN;
    if (!Number.isFinite(i)) return;
    playAt(i);
  }

  function onKeyDown(e) {
    const key = String(e.key || "");
    if (key === "r" || key === "R") {
      e.preventDefault();
      resetBoard({ start: turn });
      return;
    }
    const idx = keyToIndex(key);
    if (idx === null) return;
    e.preventDefault();
    playAt(idx);
  }

  function newMatch() {
    scores.X = 0;
    scores.O = 0;
    scores.D = 0;
    saveScores();
    resetBoard({ start: "X" });
  }

  boardEl?.addEventListener("click", onBoardClick);
  window.addEventListener("keydown", onKeyDown);
  resetBtn?.addEventListener("click", () => resetBoard({ start: turn }));
  newMatchBtn?.addEventListener("click", () => newMatch());

  // Initial render
  renderAll();
})();

