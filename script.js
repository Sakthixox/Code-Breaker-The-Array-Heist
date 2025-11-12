
  // Game constants
  const ARRAY_SIZE = 10;
  const MAX_LEVEL = 3;
  const TIMER_DURATION = 60; // seconds

  // Elements
  const arrayContainer = document.getElementById('arrayContainer');
  const feedbackEl = document.getElementById('feedback');
  const levelNumEl = document.getElementById('levelNum');
  const timerEl = document.getElementById('timer');

  const btnInsert = document.getElementById('btnInsert');
  const btnDelete = document.getElementById('btnDelete');
  const btnSearch = document.getElementById('btnSearch');
  const btnReset = document.getElementById('btnReset');

  const insertIndexInput = document.getElementById('insertIndex');
  const insertValueInput = document.getElementById('insertValue');
  const deleteIndexInput = document.getElementById('deleteIndex');
  const patternInput = document.getElementById('patternInput');

  // Sounds
  const soundBeep = new Audio('data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAESsAACJWAAACABAAZGF0YVQAAA=='); // beep placeholder
  const soundError = new Audio('data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAESsAACJWAAACABAAZGF0YVQAAA=='); // error placeholder
  const soundSuccess = new Audio('data:audio/wav;base64,UklGRjQAAABXQVZFZm10IBAAAAABAAEAESsAACJWAAACABAAZGF0YVgAAA=='); // success placeholder

  // Array state: holds numbers or null for empty
  let codeArray = new Array(ARRAY_SIZE).fill(null);
  // Secret pattern for current level
  let secretPattern = [];
  // Current level
  let level = 1;
  // Timer
  let timer = TIMER_DURATION;
  let timerInterval = null;
  // Flag to prevent multiple operations during animation/search
  let busy = false;

  // Utility functions
  function playSound(sound) {
    if (!sound) return;
    sound.pause();
    sound.currentTime = 0;
    sound.play().catch(() => {});
  }

  function setFeedback(message, type='') {
    feedbackEl.textContent = message;
    feedbackEl.className = 'feedback ' + (type || '');
  }

  // Initialize the visual array cells
  function createArrayCells() {
    arrayContainer.innerHTML = '';
    for(let i = 0; i < ARRAY_SIZE; i++) {
      const cell = document.createElement('div');
      cell.classList.add('cell','empty');
      cell.dataset.index = i;
      cell.textContent = '';
      arrayContainer.appendChild(cell);
    }
  }

  // Render the array state visually
  function renderArray() {
    for(let i=0; i<ARRAY_SIZE; i++) {
      const cell = arrayContainer.children[i];
      const val = codeArray[i];
      if(val === null) {
        cell.textContent = '';
        cell.classList.add('empty');
        cell.classList.remove('found','highlight');
      } else {
        cell.textContent = val;
        cell.classList.remove('empty','found','highlight');
      }
    }
  }

  // Insert a value at index, shifting elements right
  async function insertAtIndex(index, value) {
    if(busy) return;
    if(index <0 || index >= ARRAY_SIZE) {
      setFeedback('Index out of bounds!', 'error');
      playSound(soundError);
      return;
    }
    if(value <0 || value >9) {
      setFeedback('Value must be 0-9!', 'error');
      playSound(soundError);
      return;
    }
    if(codeArray[ARRAY_SIZE-1] !== null) {
      setFeedback('Array is full! Cannot insert.', 'error');
      playSound(soundError);
      return;
    }
    busy = true;
    setFeedback(`Inserting ${value} at index ${index}...`);
    // Slide elements right from end to index
    for(let i=ARRAY_SIZE-1; i>index; i--) {
      codeArray[i] = codeArray[i-1];
      animateCellShift(i-1, i, 'right');
      await delay(300);
    }
    codeArray[index] = value;
    // Animate new value fade in
    animateFadeIn(index);
    await delay(400);
    renderArray();
    setFeedback(`Inserted ${value} at index ${index}!`, 'success');
    playSound(soundBeep);
    busy = false;
    checkLevelComplete();
  }

  // Delete element at index, shifting left
  async function deleteAtIndex(index) {
    if(busy) return;
    if(index < 0 || index >= ARRAY_SIZE) {
      setFeedback('Index out of bounds!', 'error');
      playSound(soundError);
      return;
    }
    if(codeArray[index] === null) {
      setFeedback(`No element at index ${index} to delete.`, 'error');
      playSound(soundError);
      return;
    }
    busy = true;
    setFeedback(`Deleting element at index ${index}...`);
    // Animate shrink fade for deleted cell
    animateShrinkFade(index);
    await delay(400);
    // Shift elements left to fill gap
    for(let i=index; i < ARRAY_SIZE-1; i++) {
      codeArray[i] = codeArray[i+1];
      animateCellShift(i+1,i,'left');
      await delay(300);
    }
    codeArray[ARRAY_SIZE-1] = null;
    renderArray();
    setFeedback(`Deleted element at index ${index}.`, 'success');
    playSound(soundBeep);
    busy = false;
  }

  // Search pattern in array with step-by-step highlight animation
  async function searchPattern(pattern) {
    if(busy) return;
    // Validate pattern numeric array
    if(pattern.length === 0) {
      setFeedback('Enter a valid pattern (e.g., 1,2,3)', 'error');
      playSound(soundError);
      return;
    }
    busy = true;
    setFeedback(`Searching for pattern [${pattern.join(', ')}]...`);
    const lenP = pattern.length;
    let foundIndex = -1;
    // Highlight search process:
    for(let i=0; i <= ARRAY_SIZE - lenP; i++) {
      // Highlight segment
      highlightSegment(i, lenP);
      await delay(600);
      // Check match on pattern with level rules
      let matches = true;
      for(let j=0; j<lenP; j++) {
        if(codeArray[i+j] !== pattern[j]) {
          matches = false;
          break;
        }
      }
      if(level === 3 && matches) {
         // For level 3: search pattern in reverse order
         // So we check if pattern reversed exists anywhere; already handled by level logic below
         // But in this normal search we must check reverse:
         // So highlight check is linear search from left to right, do nothing here
      }
      unhighlightSegment(i,lenP);
      if(matches) {
        foundIndex = i;
        break;
      }
    }
    if(foundIndex >= 0) {
      setFeedback(`Pattern found at index ${foundIndex}!`, 'success');
      highlightFoundSegment(foundIndex, lenP);
      playSound(soundSuccess);
      checkLevelComplete(true);
    } else {
      setFeedback('Pattern not found.', 'error');
      playSound(soundError);
    }
    busy = false;
  }

  // Highlight segment during search
  function highlightSegment(start, length) {
    for(let i = start; i < start + length; i++) {
      if(i >= 0 && i < ARRAY_SIZE) {
        arrayContainer.children[i].classList.add('highlight');
      }
    }
  }
  function unhighlightSegment(start, length) {
    for(let i = start; i < start + length; i++) {
      if(i >= 0 && i < ARRAY_SIZE) {
        arrayContainer.children[i].classList.remove('highlight');
      }
    }
  }
  // Highlight found segment in green
  function highlightFoundSegment(start, length) {
    for(let i = start; i < start + length; i++) {
      if(i >= 0 && i < ARRAY_SIZE) {
        arrayContainer.children[i].classList.add('found');
        arrayContainer.children[i].classList.remove('highlight');
      }
    }
  }
  // Remove all highlights
  function clearHighlights() {
    for(let i=0; i<ARRAY_SIZE; i++) {
      arrayContainer.children[i].classList.remove('highlight','found');
    }
  }

  // Animate helper functions
  function animateCellShift(fromIdx, toIdx, direction) {
    const cellFrom = arrayContainer.children[fromIdx];
    const cellTo = arrayContainer.children[toIdx];
    // slide current cell visually
    // We animate the text content temporary by cloning and moving it
    let clone = cellFrom.cloneNode(true);
    clone.style.position = 'absolute';
    let rectFrom = cellFrom.getBoundingClientRect();
    let rectTo = cellTo.getBoundingClientRect();
    clone.style.top = rectFrom.top + 'px';
    clone.style.left = rectFrom.left + 'px';
    clone.style.width = rectFrom.width + 'px';
    clone.style.height = rectFrom.height + 'px';
    clone.style.margin = '0';
    clone.style.zIndex = 1000;
    document.body.appendChild(clone);
    let translateX = rectTo.left - rectFrom.left;
    clone.style.transition = 'transform 0.3s ease';
    clone.style.transform = `translateX(${translateX}px)`;
    setTimeout(() => {
      document.body.removeChild(clone);
      renderArray();
    }, 310);
  }
  function animateFadeIn(index) {
    const cell = arrayContainer.children[index];
    cell.style.opacity = 0;
    setTimeout(() => {
      cell.style.transition = 'opacity 0.4s ease';
      cell.style.opacity = 1;
    }, 20);
    setTimeout(() => {
      cell.style.transition = '';
    }, 450);
  }
  function animateShrinkFade(index) {
    const cell = arrayContainer.children[index];
    cell.style.transition = 'transform 0.35s ease, opacity 0.35s ease';
    cell.style.transformOrigin = 'center';
    cell.style.transform = 'scale(0)';
    cell.style.opacity = '0';
    setTimeout(() => {
      cell.style.transform = '';
      cell.style.opacity = '';
      cell.style.transition = '';
    }, 400);
  }

  // Delay helper (async)
  function delay(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  // Reset game state
  function resetGame() {
    busy = false;
    clearHighlights();
    codeArray = new Array(ARRAY_SIZE).fill(null);
    renderArray();
    setFeedback('Array cleared. Ready to hack!');
    resetTimer();
    startTimer();
    generateSecretPattern(level);
  }

  // Generate secret pattern based on level
  function generateSecretPattern(levelNum) {
    let length = 2;
    if(levelNum === 1) {
      length = 2;
    } else if(levelNum === 2) {
      length = 3;
    } else if(levelNum === 3) {
      length = 3;
    }
    secretPattern = [];
    for(let i=0; i<length; i++) {
      secretPattern.push(Math.floor(Math.random() * 10));
    }
    // If level 3, secret pattern is random & must be matched in reverse order
    if(levelNum === 3) {
      secretPattern.reverse(); // store reversed to test normal search easier
    }
    console.log(`Level ${levelNum} secret pattern (displayed reversed for level 3):`, secretPattern);
    // Provide a hint
    if(levelNum === 3) {
      setFeedback(`Level ${levelNum} started! Find the pattern in reverse order.`);
    } else {
      setFeedback(`Level ${levelNum} started! Find the pattern.`);
    }
  }

  // Check if player found the secret pattern
  // quick check on current codeArray
  // If manual search called, pass found=true to trigger level check
  function checkLevelComplete(found=false) {
    if(busy) return;
    let patternToCheck = secretPattern;
    if(level === 3) {
      // Level 3 requires reverse order pattern matching on codeArray
      // So pattern is stored reversed, so check for reversed pattern in codeArray normally
      // Let's check for pattern in reverse order in codeArray:
      let reversedPattern = [...patternToCheck].reverse();
      if(subArrayIndexOf(codeArray, reversedPattern) !== -1) {
        levelUp();
      }
    } else {
      // Normal pattern check
      if(subArrayIndexOf(codeArray, patternToCheck) !== -1) {
        levelUp();
      }
    }
  }

  // Level up to next or complete game
  function levelUp() {
    busy = true;
    stopTimer();
    playSound(soundSuccess);
    clearHighlights();
    setFeedback("Level Complete! You cracked the code!", 'success');
    // Highlight secret pattern in array visually
    let idx;
    if(level === 3) {
      // lvl 3 highlight reversed sequence
      let reversedPattern = [...secretPattern].reverse();
      idx = subArrayIndexOf(codeArray, reversedPattern);
    } else {
      idx = subArrayIndexOf(codeArray, secretPattern);
    }
    if(idx !== -1) {
      highlightFoundSegment(idx, secretPattern.length);
    }
    setTimeout(() => {
      if(level < MAX_LEVEL) {
        level++;
        levelNumEl.textContent = level;
        setFeedback(`Starting level ${level}...`);
        busy = false;
        resetGame();
      } else {
        setFeedback(`🎉 All levels complete! You cracked all codes! 🎉`, 'success');
        busy = true;
      }
    }, 2500);
  }

  // Utility to find subarray index
  // Returns the first index of subarray or -1
  function subArrayIndexOf(arr, subarr) {
    let len = subarr.length;
    let limit = arr.length - len;
    for(let i=0; i<=limit; i++) {
      let match = true;
      for(let j=0; j<len; j++) {
        if(arr[i+j] !== subarr[j]) {
          match = false;
          break;
        }
      }
      if(match) return i;
    }
    return -1;
  }

  // Timer functions
  function startTimer() {
    timer = TIMER_DURATION;
    timerEl.textContent = timer;
    if(timerInterval) clearInterval(timerInterval);
    timerInterval = setInterval(() => {
      timer--;
      timerEl.textContent = timer;
      if(timer <= 0) {
        clearInterval(timerInterval);
        setFeedback("Time's up! You failed to crack the code.", 'error');
        busy = true;
      }
    }, 1000);
  }

  function stopTimer() {
    if(timerInterval) clearInterval(timerInterval);
  }

  function resetTimer() {
    stopTimer();
    timer = TIMER_DURATION;
    timerEl.textContent = timer;
  }

  // Button event handlers
  btnInsert.addEventListener('click', () => {
    if(busy) return;
    const index = Number(insertIndexInput.value);
    const value = Number(insertValueInput.value);
    if(Number.isNaN(index) || Number.isNaN(value)) {
      setFeedback('Please enter valid index and value.', 'error');
      playSound(soundError);
      return;
    }
    insertAtIndex(index, value);
  });

  btnDelete.addEventListener('click', () => {
    if(busy) return;
    const index = Number(deleteIndexInput.value);
    if(Number.isNaN(index)) {
      setFeedback('Please enter valid delete index.', 'error');
      playSound(soundError);
      return;
    }
    deleteAtIndex(index);
  });

  btnSearch.addEventListener('click', async () => {
    if(busy) return;
    const patternStr = patternInput.value.trim();
    if(!patternStr) {
      setFeedback('Enter a valid pattern (e.g. 1,2,3)', 'error');
      playSound(soundError);
      return;
    }
    // Parse the pattern
    const pattern = patternStr.split(',').map(s => Number(s.trim())).filter(n => !Number.isNaN(n) && n >=0 && n <=9);
    if(pattern.length === 0) {
      setFeedback('Enter a valid pattern with digits 0-9 (e.g. 1,2,3)', 'error');
      playSound(soundError);
      return;
    }
    clearHighlights();
    await searchPattern(pattern);
  });

  btnReset.addEventListener('click', () => {
    busy = false;
    clearHighlights();
    resetGame();
  });

  // Initialize game on load
  function init() {
    createArrayCells();
    renderArray();
    level = 1;
    levelNumEl.textContent = level;
    resetGame();
  }

  init();

