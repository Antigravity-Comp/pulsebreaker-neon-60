// Unified Keyboard (Arrows / WASD / Space / R / M) + Mouse & Touch Arcade Input Controller.

import { VIEWPORT_HEIGHT, VIEWPORT_WIDTH } from './config.js';

export function createArcadeInputController() {
  const heldKeys = new Set();
  const state = {
    moveX: 0,
    moveY: 0,
    pointerX: VIEWPORT_WIDTH * 0.5,
    pointerY: VIEWPORT_HEIGHT * 0.5,
    pointerSteering: false,
    pulsePressed: false,
    startPressed: false,
    restartPressed: false,
    muteToggled: false,
  };

  function recomputeAxes() {
    const left = heldKeys.has('ArrowLeft') || heldKeys.has('KeyA');
    const right = heldKeys.has('ArrowRight') || heldKeys.has('KeyD');
    const up = heldKeys.has('ArrowUp') || heldKeys.has('KeyW');
    const down = heldKeys.has('ArrowDown') || heldKeys.has('KeyS');
    let dx = (right ? 1 : 0) - (left ? 1 : 0);
    let dy = (down ? 1 : 0) - (up ? 1 : 0);
    if (dx !== 0 && dy !== 0) {
      const inv = Math.SQRT1_2;
      dx *= inv;
      dy *= inv;
    }
    state.moveX = dx;
    state.moveY = dy;
    if (dx !== 0 || dy !== 0) {
      state.pointerSteering = false;
    }
  }

  function mapClientToArena(canvas, clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const scale = Math.min(rect.width / VIEWPORT_WIDTH, rect.height / VIEWPORT_HEIGHT);
    const drawW = VIEWPORT_WIDTH * scale;
    const drawH = VIEWPORT_HEIGHT * scale;
    const offsetX = rect.left + (rect.width - drawW) * 0.5;
    const offsetY = rect.top + (rect.height - drawH) * 0.5;
    state.pointerX = Math.max(0, Math.min(VIEWPORT_WIDTH, (clientX - offsetX) / scale));
    state.pointerY = Math.max(0, Math.min(VIEWPORT_HEIGHT, (clientY - offsetY) / scale));
  }

  function bindKeyboardAndPointerControls(canvas, onUserGesture) {
    window.addEventListener('keydown', (e) => {
      if (onUserGesture) onUserGesture();
      const { code } = e;
      if (
        code === 'ArrowLeft' ||
        code === 'ArrowRight' ||
        code === 'ArrowUp' ||
        code === 'ArrowDown' ||
        code === 'Space'
      ) {
        e.preventDefault();
      }
      if (!heldKeys.has(code)) {
        if (code === 'Space' || code === 'Enter' || code === 'KeyZ') {
          state.pulsePressed = true;
          state.startPressed = true;
        }
        if (code === 'KeyR') {
          state.restartPressed = true;
          state.startPressed = true;
        }
        if (code === 'KeyM') {
          state.muteToggled = true;
        }
      }
      heldKeys.add(code);
      recomputeAxes();
    });

    window.addEventListener('keyup', (e) => {
      heldKeys.delete(e.code);
      recomputeAxes();
    });

    window.addEventListener('blur', () => {
      heldKeys.clear();
      state.pointerSteering = false;
      recomputeAxes();
    });

    canvas.addEventListener('pointerdown', (e) => {
      if (onUserGesture) onUserGesture();
      canvas.setPointerCapture?.(e.pointerId);
      mapClientToArena(canvas, e.clientX, e.clientY);
      state.pointerSteering = true;
      state.pulsePressed = true;
      state.startPressed = true;
      state.restartPressed = true;
    });

    canvas.addEventListener('pointermove', (e) => {
      mapClientToArena(canvas, e.clientX, e.clientY);
      if (e.buttons > 0 || e.pointerType === 'touch') {
        state.pointerSteering = true;
      }
    });

    canvas.addEventListener('pointerup', () => {
      // Keep last cursor target smoothly until keyboard overrides
    });
  }

  function consumeFrameTriggers() {
    const triggers = {
      pulsePressed: state.pulsePressed,
      startPressed: state.startPressed,
      restartPressed: state.restartPressed,
      muteToggled: state.muteToggled,
    };
    state.pulsePressed = false;
    state.startPressed = false;
    state.restartPressed = false;
    state.muteToggled = false;
    return triggers;
  }

  return {
    state,
    bindKeyboardAndPointerControls,
    consumeFrameTriggers,
  };
}
