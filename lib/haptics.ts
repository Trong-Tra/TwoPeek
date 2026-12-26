/**
 * A tick you can feel, on phones whose browser allows it (Android). Many phones
 * can't make a pulse much shorter than this. Browsers stay silent until the
 * first tap on the page, and Chrome also while the phone is muted.
 */
export const tick = () => {
  navigator.vibrate?.(25);
};
