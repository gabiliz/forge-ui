import type { SyntheticEvent } from 'react';

/**
 * Stops a press on a popup from moving focus away from the field that owns it. Use it for both
 * `onPointerDown` and `onMouseDown`: Safari on iOS 26.6 sends mousedown, which moves focus, even when
 * pointerdown was prevented.
 */
export const keepFocus = (event: SyntheticEvent) => event.preventDefault();
