/*
 * Picks the face the meditating character makes as the hills cover him.
 * Poker face all year, sinister in October.
 * Add ?face=sinister or ?face=poker to the address to preview either one.
 */
(() => {
  const OCTOBER = 9; // Months count from 0.
  const forced = new URLSearchParams(location.search).get("face");
  const sinister = forced ? forced === "sinister" : new Date().getMonth() === OCTOBER;
  if (sinister) document.documentElement.dataset.face = "sinister";
})();
