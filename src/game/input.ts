/** Keyboard + mouse input state with edge detection and pointer-lock / drag camera support. */

class InputState {
  private down = new Set<string>();
  private pressed = new Set<string>();
  mouseDX = 0;
  mouseDY = 0;
  wheel = 0;
  attackHeld = false;
  private attackClicked = false;
  private dragging = false;
  private dragMoved = 0;
  private el: HTMLElement | null = null;
  enabled = false;

  attach(el: HTMLElement) {
    this.el = el;
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onBlur);
    el.addEventListener('mousedown', this.onMouseDown);
    window.addEventListener('mouseup', this.onMouseUp);
    window.addEventListener('mousemove', this.onMouseMove);
    el.addEventListener('wheel', this.onWheel, { passive: false });
    el.addEventListener('contextmenu', this.onContext);
  }

  detach() {
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onBlur);
    window.removeEventListener('mouseup', this.onMouseUp);
    window.removeEventListener('mousemove', this.onMouseMove);
    if (this.el) {
      this.el.removeEventListener('mousedown', this.onMouseDown);
      this.el.removeEventListener('wheel', this.onWheel);
      this.el.removeEventListener('contextmenu', this.onContext);
    }
    this.el = null;
    this.clear();
  }

  get locked() {
    return !!this.el && document.pointerLockElement === this.el;
  }

  requestLock() {
    const el = this.el;
    if (!el || this.locked) return;
    try {
      const r = el.requestPointerLock() as unknown;
      if (r && typeof (r as Promise<void>).catch === 'function') (r as Promise<void>).catch(() => {});
    } catch {
      /* pointer lock unavailable (e.g. some extension contexts): drag-to-look still works */
    }
  }

  releaseLock() {
    if (this.locked) document.exitPointerLock();
  }

  isDown(code: string) {
    return this.down.has(code);
  }

  /** True once per key press. */
  wasPressed(code: string) {
    return this.pressed.has(code);
  }

  consumeAttack() {
    const c = this.attackClicked;
    this.attackClicked = false;
    return c;
  }

  endFrame() {
    this.pressed.clear();
    this.mouseDX = 0;
    this.mouseDY = 0;
    this.wheel = 0;
  }

  clear() {
    this.down.clear();
    this.pressed.clear();
    this.attackHeld = false;
    this.attackClicked = false;
    this.dragging = false;
    this.mouseDX = this.mouseDY = this.wheel = 0;
  }

  private onKeyDown = (e: KeyboardEvent) => {
    if (!this.enabled) return;
    const tag = (e.target as HTMLElement)?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;
    if (!this.down.has(e.code)) this.pressed.add(e.code);
    this.down.add(e.code);
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(e.code)) e.preventDefault();
  };
  private onKeyUp = (e: KeyboardEvent) => {
    this.down.delete(e.code);
  };
  private onBlur = () => this.clear();
  private onMouseDown = (e: MouseEvent) => {
    if (!this.enabled) return;
    if (e.button === 0) {
      if (this.locked) {
        this.attackClicked = true;
        this.attackHeld = true;
      } else {
        this.dragging = true;
        this.dragMoved = 0;
      }
    } else if (e.button === 2) {
      this.dragging = true;
      this.dragMoved = 99; // right-drag never attacks
    }
  };
  private onMouseUp = (e: MouseEvent) => {
    if (e.button === 0) {
      if (this.dragging && this.dragMoved < 6 && this.enabled && !this.locked) {
        // A click without drag: attack, and try to capture the pointer for mouse-look.
        this.attackClicked = true;
        this.requestLock();
      }
      this.attackHeld = false;
    }
    this.dragging = false;
  };
  private onMouseMove = (e: MouseEvent) => {
    if (!this.enabled) return;
    if (this.locked || this.dragging) {
      this.mouseDX += e.movementX;
      this.mouseDY += e.movementY;
      this.dragMoved += Math.abs(e.movementX) + Math.abs(e.movementY);
    }
  };
  private onWheel = (e: WheelEvent) => {
    if (!this.enabled) return;
    e.preventDefault();
    this.wheel += Math.sign(e.deltaY);
  };
  private onContext = (e: Event) => e.preventDefault();
}

export const input = new InputState();
