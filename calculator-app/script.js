/**
 * Responsive Calculator Web Application
 * Handles arithmetic logic, chained left-to-right evaluation, floating-point
 * precision cleanup, validation, error states, and click/keyboard events.
 */
(function () {
  'use strict';

  // Maximum numeric digits allowed per entry
  const MAX_DIGITS = 12;

  // Map internal operator tokens to display symbols
  const OPERATOR_SYMBOLS = {
    '+': '+',
    '-': '−',
    '*': '×',
    '/': '÷'
  };

  // Calculator state object
  const state = {
    currentInput: '0',
    firstOperand: null,
    operator: null,
    waitingForSecondOperand: false,
    hasError: false,
    justEvaluated: false,
    historyText: ''
  };

  // DOM references
  const calculatorForm = document.getElementById('calculatorForm');
  const displayEl = document.getElementById('display');
  const historyEl = document.getElementById('history');
  const keypadEl = document.getElementById('keypad');

  /**
   * Formats a number cleanly to eliminate IEEE-754 floating-point artifacts
   * (e.g. 0.1 + 0.2 -> "0.3") and caps excessive decimals.
   * @param {number} num
   * @returns {string}
   */
  function formatResult(num) {
    if (!Number.isFinite(num)) {
      return 'Error';
    }
    // Round to 12 significant digits to eliminate binary float drift
    const cleaned = parseFloat(num.toPrecision(12));
    return String(cleaned);
  }

  /**
   * Counts numeric digits in the current input string (ignoring '-' and '.').
   * @param {string} value
   * @returns {number}
   */
  function countDigits(value) {
    return value.replace(/[^0-9]/g, '').length;
  }

  /**
   * Updates the display input, history line, error styling, and active operator key.
   */
  function updateDisplay() {
    displayEl.value = state.currentInput;
    historyEl.textContent = state.historyText;

    if (state.hasError) {
      displayEl.classList.add('is-error');
    } else {
      displayEl.classList.remove('is-error');
    }

    // Highlight the currently active operator button, if any
    const previousActive = keypadEl.querySelector('.key-operator.is-active');
    if (previousActive) {
      previousActive.classList.remove('is-active');
    }
    if (state.operator && state.waitingForSecondOperand && !state.hasError) {
      const activeBtn = keypadEl.querySelector(
        `.key-operator[data-value="${state.operator}"]`
      );
      if (activeBtn) {
        activeBtn.classList.add('is-active');
      }
    }
  }

  /**
   * Resets the entire calculator state back to initial defaults (AC).
   */
  function resetAll() {
    state.currentInput = '0';
    state.firstOperand = null;
    state.operator = null;
    state.waitingForSecondOperand = false;
    state.hasError = false;
    state.justEvaluated = false;
    state.historyText = '';
    updateDisplay();
  }

  /**
   * Clears only the current entry (C), or resets completely if an error is active.
   */
  function clearEntry() {
    if (state.hasError || state.justEvaluated) {
      resetAll();
      return;
    }
    state.currentInput = '0';
    updateDisplay();
  }

  /**
   * Displays an error message in red and locks arithmetic until next key press.
   * @param {string} message
   */
  function showError(message) {
    state.currentInput = message;
    state.firstOperand = null;
    state.operator = null;
    state.waitingForSecondOperand = false;
    state.hasError = true;
    state.justEvaluated = false;
    updateDisplay();
  }

  /**
   * Performs a single binary arithmetic operation and returns the result or null on divide-by-zero.
   * @param {number} left
   * @param {string} op
   * @param {number} right
   * @returns {number|null}
   */
  function compute(left, op, right) {
    switch (op) {
      case '+':
        return left + right;
      case '-':
        return left - right;
      case '*':
        return left * right;
      case '/':
        if (right === 0) {
          return null;
        }
        return left / right;
      default:
        return right;
    }
  }

  /**
   * Appends a digit (0-9) while enforcing the 12-digit limit and clean error recovery.
   * @param {string} digit
   */
  function inputDigit(digit) {
    if (state.hasError) {
      resetAll();
    }

    if (state.justEvaluated && !state.operator) {
      state.currentInput = digit;
      state.historyText = '';
      state.justEvaluated = false;
      updateDisplay();
      return;
    }

    if (state.waitingForSecondOperand) {
      state.currentInput = digit;
      state.waitingForSecondOperand = false;
      updateDisplay();
      return;
    }

    if (countDigits(state.currentInput) >= MAX_DIGITS) {
      return;
    }

    state.currentInput =
      state.currentInput === '0' ? digit : state.currentInput + digit;
    updateDisplay();
  }

  /**
   * Appends a decimal point, ensuring at most one decimal point per number.
   */
  function inputDecimal() {
    if (state.hasError) {
      resetAll();
    }

    if (state.justEvaluated && !state.operator) {
      state.currentInput = '0.';
      state.historyText = '';
      state.justEvaluated = false;
      updateDisplay();
      return;
    }

    if (state.waitingForSecondOperand) {
      state.currentInput = '0.';
      state.waitingForSecondOperand = false;
      updateDisplay();
      return;
    }

    if (!state.currentInput.includes('.')) {
      state.currentInput += '.';
      updateDisplay();
    }
  }

  /**
   * Deletes the last character of the current entry (triggered by Backspace).
   */
  function handleBackspace() {
    if (state.hasError) {
      resetAll();
      return;
    }
    if (state.waitingForSecondOperand || state.justEvaluated) {
      return;
    }
    if (state.currentInput.length <= 1 || state.currentInput === '-0') {
      state.currentInput = '0';
    } else {
      state.currentInput = state.currentInput.slice(0, -1);
      if (state.currentInput === '-') {
        state.currentInput = '0';
      }
    }
    updateDisplay();
  }

  /**
   * Handles operator selection (+, -, *, /) and evaluates chained operations left-to-right.
   * @param {string} nextOperator
   */
  function handleOperator(nextOperator) {
    if (state.hasError) {
      resetAll();
    }

    const inputValue = parseFloat(state.currentInput);
    const symbol = OPERATOR_SYMBOLS[nextOperator] || nextOperator;

    // Allow changing operator before typing the second operand
    if (state.operator && state.waitingForSecondOperand) {
      state.operator = nextOperator;
      state.historyText = `${formatResult(state.firstOperand)} ${symbol}`;
      updateDisplay();
      return;
    }

    if (state.firstOperand === null) {
      state.firstOperand = inputValue;
    } else if (state.operator) {
      const result = compute(state.firstOperand, state.operator, inputValue);
      if (result === null) {
        state.historyText = `${formatResult(state.firstOperand)} ${OPERATOR_SYMBOLS[state.operator]} ${state.currentInput}`;
        showError('Cannot divide by zero');
        return;
      }
      state.firstOperand = parseFloat(formatResult(result));
      state.currentInput = formatResult(result);
    }

    state.operator = nextOperator;
    state.waitingForSecondOperand = true;
    state.justEvaluated = false;
    state.historyText = `${formatResult(state.firstOperand)} ${symbol}`;
    updateDisplay();
  }

  /**
   * Handles percentage (%):
   * - Standalone (e.g. 50% -> 0.5)
   * - With + or - (e.g. 200 + 10% -> 200 + 20, so = gives 220)
   * - With * or / (e.g. 200 * 10% -> 200 * 0.1)
   */
  function handlePercent() {
    if (state.hasError) {
      resetAll();
      return;
    }

    const currentVal = parseFloat(state.currentInput);
    if (Number.isNaN(currentVal)) return;

    let percentResult;
    if (
      state.firstOperand !== null &&
      (state.operator === '+' || state.operator === '-')
    ) {
      percentResult = (state.firstOperand * currentVal) / 100;
      state.historyText = `${formatResult(state.firstOperand)} ${OPERATOR_SYMBOLS[state.operator]} ${formatResult(percentResult)}`;
    } else {
      percentResult = currentVal / 100;
      if (state.firstOperand !== null && state.operator) {
        state.historyText = `${formatResult(state.firstOperand)} ${OPERATOR_SYMBOLS[state.operator]} ${formatResult(percentResult)}`;
      } else {
        state.historyText = `${state.currentInput}%`;
        state.justEvaluated = true;
      }
    }

    state.currentInput = formatResult(percentResult);
    state.waitingForSecondOperand = false;
    updateDisplay();
  }

  /**
   * Evaluates the pending operation when Equals (=) or Enter is pressed.
   */
  function handleEquals() {
    if (state.hasError) {
      resetAll();
      return;
    }

    if (state.operator === null || state.firstOperand === null) {
      return;
    }

    const secondOperand = parseFloat(state.currentInput);
    const opSymbol = OPERATOR_SYMBOLS[state.operator] || state.operator;
    const expressionLabel = `${formatResult(state.firstOperand)} ${opSymbol} ${formatResult(secondOperand)} =`;

    const result = compute(state.firstOperand, state.operator, secondOperand);
    if (result === null) {
      state.historyText = `${formatResult(state.firstOperand)} ${opSymbol} ${formatResult(secondOperand)}`;
      showError('Cannot divide by zero');
      return;
    }

    const formatted = formatResult(result);
    state.currentInput = formatted;
    state.historyText = expressionLabel;
    state.firstOperand = null;
    state.operator = null;
    state.waitingForSecondOperand = false;
    state.justEvaluated = true;
    updateDisplay();
  }

  /**
   * Briefly applies a pressed visual state to a button when triggered from keyboard.
   * @param {HTMLElement|null} buttonEl
   */
  function flashPressedKey(buttonEl) {
    if (!buttonEl) return;
    buttonEl.classList.add('is-pressed');
    setTimeout(() => {
      buttonEl.classList.remove('is-pressed');
    }, 110);
  }

  /**
   * Click event delegation on the keypad container.
   */
  keypadEl.addEventListener('click', (event) => {
    const button = event.target.closest('button[data-action]');
    if (!button) return;

    const action = button.dataset.action;
    const value = button.dataset.value;

    switch (action) {
      case 'digit':
        inputDigit(value);
        break;
      case 'decimal':
        inputDecimal();
        break;
      case 'operator':
        handleOperator(value);
        break;
      case 'percent':
        handlePercent();
        break;
      case 'clear-entry':
        clearEntry();
        break;
      case 'all-clear':
        resetAll();
        break;
      case 'equals':
        handleEquals();
        break;
      default:
        break;
    }
  });

  // Prevent accidental form submission
  calculatorForm.addEventListener('submit', (event) => {
    event.preventDefault();
  });

  /**
   * Keyboard support: digits 0-9, +, -, *, /, %, ., Enter/=, Backspace, Escape.
   */
  document.addEventListener('keydown', (event) => {
    const key = event.key;

    if (/^[0-9]$/.test(key)) {
      inputDigit(key);
      flashPressedKey(keypadEl.querySelector(`[data-action="digit"][data-value="${key}"]`));
      return;
    }

    if (key === '.') {
      inputDecimal();
      flashPressedKey(keypadEl.querySelector('[data-action="decimal"]'));
      return;
    }

    if (key === '+' || key === '-' || key === '*' || key === '/') {
      event.preventDefault();
      handleOperator(key);
      flashPressedKey(keypadEl.querySelector(`[data-action="operator"][data-value="${key}"]`));
      return;
    }

    if (key === '%') {
      handlePercent();
      flashPressedKey(keypadEl.querySelector('[data-action="percent"]'));
      return;
    }

    if (key === 'Enter' || key === '=') {
      event.preventDefault();
      handleEquals();
      flashPressedKey(keypadEl.querySelector('[data-action="equals"]'));
      return;
    }

    if (key === 'Backspace') {
      event.preventDefault();
      handleBackspace();
      return;
    }

    if (key === 'Escape') {
      event.preventDefault();
      resetAll();
      flashPressedKey(keypadEl.querySelector('[data-action="all-clear"]'));
    }
  });

  // Initialize display on load
  updateDisplay();
})();
