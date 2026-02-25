const elExpr = document.getElementById("calc-expression");
const elValue = document.getElementById("calc-value");
const elPad = document.querySelector(".pad");

/** @type {{ tokens: Array<number | string>, input: string, lastWasEq: boolean }} */
let state = { tokens: [], input: "0", lastWasEq: false };

function isDigit(k) {
  return typeof k === "string" && k.length === 1 && k >= "0" && k <= "9";
}

function isOp(k) {
  return k === "+" || k === "-" || k === "*" || k === "/";
}

function fmt(n) {
  if (!Number.isFinite(n)) return "Error";
  if (Object.is(n, -0)) n = 0;
  if (Number.isInteger(n)) return String(n);
  return String(Number(n.toPrecision(12)));
}

function exprText() {
  const parts = state.tokens.map((t) => (t === "*" ? "×" : t === "/" ? "÷" : String(t)));
  const last = state.tokens[state.tokens.length - 1];
  const showTail = !state.lastWasEq && !(typeof last === "string" && state.input === "0");
  const tail = showTail && state.input ? [state.input] : [];
  return [...parts, ...tail].join(" ");
}

function render() {
  elExpr.textContent = exprText();
  elValue.textContent = state.input || "0";
}

function resetAll() {
  state = { tokens: [], input: "0", lastWasEq: false };
  render();
}

function backspace() {
  if (state.lastWasEq) return resetAll();
  const s = state.input;
  state.input = s.length <= 1 ? "0" : s.slice(0, -1);
  render();
}

function commitNumber() {
  if (state.input === "-") return false;
  const n = Number(state.input);
  if (!Number.isFinite(n)) return false;
  state.tokens.push(n);
  return true;
}

function setInput(next) {
  state.input = next === "" ? "0" : next;
}

function appendDigit(d) {
  if (state.lastWasEq) state = { tokens: [], input: "0", lastWasEq: false };
  if (state.input === "0") state.input = d;
  else if (state.input === "-") state.input = "-" + d;
  else state.input = state.input + d;
  render();
}

function appendDot() {
  if (state.lastWasEq) state = { tokens: [], input: "0", lastWasEq: false };
  if (state.input.includes(".")) return render();
  if (state.input === "0") state.input = "0.";
  else if (state.input === "-") state.input = "-0.";
  else state.input += ".";
  render();
}

function applyPercent() {
  if (state.input === "-") return;
  const n = Number(state.input);
  if (!Number.isFinite(n)) return;
  setInput(fmt(n / 100));
  state.lastWasEq = false;
  render();
}

function toggleSign() {
  if (state.input === "0") return;
  state.lastWasEq = false;
  state.input = state.input.startsWith("-") ? state.input.slice(1) : "-" + state.input;
  render();
}

function pushOp(op) {
  if (state.lastWasEq) state.lastWasEq = false;
  if (op === "-" && state.tokens.length === 0 && state.input === "0" && !state.lastWasEq) {
    state.input = "-";
    return render();
  }
  if (state.input === "-") return;
  const last = state.tokens[state.tokens.length - 1];
  if (typeof last === "string") {
    state.tokens[state.tokens.length - 1] = op;
    render();
    return;
  }
  if (!commitNumber()) return;
  state.tokens.push(op);
  state.input = "0";
  render();
}

function evalTokens(tokens) {
  if (!tokens.length) return 0;
  /** @type {Array<number | string>} */
  const pass1 = [tokens[0]];
  for (let i = 1; i < tokens.length; i += 2) {
    const op = tokens[i];
    const b = tokens[i + 1];
    if (typeof op !== "string" || typeof b !== "number") return NaN;
    if (op === "*" || op === "/") {
      const a = pass1.pop();
      if (typeof a !== "number") return NaN;
      pass1.push(op === "*" ? a * b : a / b);
    } else {
      pass1.push(op, b);
    }
  }
  let acc = typeof pass1[0] === "number" ? pass1[0] : NaN;
  for (let i = 1; i < pass1.length; i += 2) {
    const op = pass1[i];
    const b = pass1[i + 1];
    if (typeof op !== "string" || typeof b !== "number") return NaN;
    acc = op === "+" ? acc + b : acc - b;
  }
  return acc;
}

function equals() {
  if (typeof state.tokens[state.tokens.length - 1] === "string") state.tokens.pop();
  if (state.input === "-") state.input = "0";
  const base = state.tokens.filter((t) => typeof t === "number" || isOp(t));
  if (base.length === 0) return render();
  if (base.length === 1 && typeof base[0] === "number") {
    state = { tokens: [], input: fmt(base[0]), lastWasEq: true };
    return render();
  }
  commitNumber();
  const tokens = state.tokens.filter((t) => typeof t === "number" || isOp(t));
  const result = evalTokens(tokens);
  const out = fmt(result);
  state = { tokens: [], input: out, lastWasEq: true };
  render();
}

function onKey(k) {
  if (k === "C" || k === "c" || k === "Escape") return resetAll();
  if (k === "Backspace") return backspace();
  if (k === "%" ) return applyPercent();
  if (k === "neg") return toggleSign();
  if (k === "." ) return appendDot();
  if (k === "=" ) return equals();
  if (k === "x" || k === "X") return pushOp("*");
  if (isDigit(k)) return appendDigit(k);
  if (isOp(k)) return pushOp(k);
}

elPad?.addEventListener("click", (e) => {
  const btn = e.target?.closest?.("button");
  const k = btn?.getAttribute?.("data-k");
  if (k) onKey(k);
});

window.addEventListener("keydown", (e) => {
  const k = e.key;
  const ok = k.length === 1 || k === "Backspace" || k === "Escape" || k === "Enter";
  if (!ok) return;
  if (k === "Backspace" || k === "Enter" || k === "Escape") e.preventDefault();
  onKey(k === "Enter" ? "=" : k);
});

render();

