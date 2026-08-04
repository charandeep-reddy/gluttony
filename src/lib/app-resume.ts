/** Dispatched when the app returns from background (lock screen, app switch). */
export const APP_RESUME_EVENT = "gluttony:resume";

export function dispatchAppResume() {
  window.dispatchEvent(new CustomEvent(APP_RESUME_EVENT));
}
