// ABOUTME: Shared keyboard-event helpers for global shortcuts.
// ABOUTME: Keeps shell shortcuts from stealing keystrokes from editable controls.

export function isEditableKeyboardTarget(target: EventTarget | null): boolean {
  if (!(target instanceof Element)) {
    return false;
  }

  if (
    target instanceof HTMLInputElement ||
    target instanceof HTMLTextAreaElement ||
    target instanceof HTMLSelectElement
  ) {
    return true;
  }

  if (target.closest("[contenteditable]:not([contenteditable='false'])")) {
    return true;
  }

  return target.closest("[role='textbox']") !== null;
}
