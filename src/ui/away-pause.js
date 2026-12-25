// @ts-check
/**
 * Pause the fight when the player clicks into another window, switches tab or opens the Controls screen
 * (`src/ui/away-pause.js`).
 * It stays paused on return, so nobody comes back to a fight already in motion.
 */

/** Pause, unless there is no fight running to pause. @param {any} game */
export function pauseFight(game) {
  const c = game.campaign;
  const between = c.active && ['failed', 'outro_wait'].includes(c.phase);
  const over = game.hud.root.classList.contains('ko-concluded');
  if (game.held || game.userPaused || game.titleMenu.isOpen || game.coldOpen.active || c.isModalOverlayOpen() || between || over) return;
  game.toggleUserPause();
}

/** @param {any} game */
export function pauseWhenAway(game) {
  const leave = () => pauseFight(game);
  game.tunePanel.controls.onOpen = leave;
  window.addEventListener('blur', leave);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) leave();
  });
}
