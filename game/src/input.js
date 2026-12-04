// Farlight Survey — keyboard and mouse input.
// One job: turn keys and clicks into one plain input state.
export function makeInput() {
  return {
    up: false, down: false, left: false, right: false,
    scanPressed: false,
    surveyPressed: false,
    anyKey: false,
    click: null,
    clickWorld: null,
  };
}

const KEYMAP = {
  ArrowUp: 'up', KeyW: 'up',
  ArrowDown: 'down', KeyS: 'down',
  ArrowLeft: 'left', KeyA: 'left',
  ArrowRight: 'right', KeyD: 'right',
};

export function attachInput(input, canvas, toWorld) {
  window.addEventListener('keydown', (event) => {
    const mapped = KEYMAP[event.code];
    if (mapped) {
      input[mapped] = true;
      event.preventDefault();
    }
    if (event.code === 'Space') {
      input.scanPressed = true;
      event.preventDefault();
    }
    if (event.code === 'KeyE') input.surveyPressed = true;
    input.anyKey = true;
  });
  window.addEventListener('keyup', (event) => {
    const mapped = KEYMAP[event.code];
    if (mapped) input[mapped] = false;
  });
  canvas.addEventListener('mousedown', (event) => {
    const rect = canvas.getBoundingClientRect();
    // Map displayed pixels back to the canvas's internal 1280x720 space.
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    const px = (event.clientX - rect.left) * scaleX;
    const py = (event.clientY - rect.top) * scaleY;
    input.click = { x: px, y: py, button: event.button };
    input.clickWorld = toWorld(px, py);
    input.anyKey = true;
  });
  window.addEventListener('blur', () => {
    input.up = input.down = input.left = input.right = false;
  });
}

/** Clear the one-shot presses after the game loop has read them. */
export function clearPresses(input) {
  input.scanPressed = false;
  input.surveyPressed = false;
  input.click = null;
  input.clickWorld = null;
}
