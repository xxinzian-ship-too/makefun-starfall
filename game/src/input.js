// Keyboard and mouse input, in world terms.
// WASD / arrows thrust, E or Space scans, F docks at Helios Depot, T toggles autopilot
// to the clicked target, Enter launches from the title screen, R restarts after the end.
// Clicking a planet or site sets it as the nav target; clicking empty space clears it.

export function createInput(canvas) {
  const keys = new Set();
  const input = {
    thrust: 0,
    angle: -Math.PI / 2,
    scan: false,
    dock: false,
    autopilotToggle: false,
    launch: false,
    restart: false,
    // Set by main.js each frame: screen position of a click, in canvas pixels.
    click: null,
    mouse: { x: 0, y: 0 },
  };

  function updateFromKeys() {
    let x = 0;
    let y = 0;
    if (keys.has('KeyA') || keys.has('ArrowLeft')) x -= 1;
    if (keys.has('KeyD') || keys.has('ArrowRight')) x += 1;
    if (keys.has('KeyW') || keys.has('ArrowUp')) y -= 1;
    if (keys.has('KeyS') || keys.has('ArrowDown')) y += 1;
    if (x !== 0 || y !== 0) {
      input.thrust = 1;
      input.angle = Math.atan2(y, x);
    } else {
      input.thrust = 0;
    }
    input.scan = keys.has('KeyE') || keys.has('Space');
    input.dock = keys.has('KeyF');
  }

  window.addEventListener('keydown', (event) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) {
      event.preventDefault();
    }
    if (event.repeat) return;
    keys.add(event.code);
    if (event.code === 'KeyT') input.autopilotToggle = true;
    if (event.code === 'Enter') input.launch = true;
    if (event.code === 'KeyR') input.restart = true;
    updateFromKeys();
  });
  window.addEventListener('keyup', (event) => {
    keys.delete(event.code);
    updateFromKeys();
  });
  window.addEventListener('blur', () => {
    keys.clear();
    updateFromKeys();
  });
  canvas.addEventListener('mousemove', (event) => {
    const rect = canvas.getBoundingClientRect();
    input.mouse.x = event.clientX - rect.left;
    input.mouse.y = event.clientY - rect.top;
  });
  canvas.addEventListener('click', (event) => {
    const rect = canvas.getBoundingClientRect();
    input.click = { x: event.clientX - rect.left, y: event.clientY - rect.top };
  });
  return input;
}
