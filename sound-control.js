// Shared appearance and state for the first and last screen; the game HUD is separate.
export function screenSoundSize(w=innerWidth,h=innerHeight) {
  if (w<=600 && h>w) {
    const t=Math.max(0,Math.min(1,(h/w-568/320)/(844/390-568/320)));
    const lerp=(a,b)=>a+(b-a)*t;
    return lerp(27,32)*Math.min(w/lerp(320,390),h/lerp(568,844));
  }
  if (h>w) return 40*Math.min(w/834,h/1194);
  if (h<=550) return 32*Math.min(w/844,h/390);
  return 58*Math.min(w/1586,h/992);
}
function resizeSoundControls() {
  document.documentElement.style.setProperty('--screen-sound-art',screenSoundSize()+'px');
}
export function setScreenSound(button,muted) {
  button.classList.add('screen-sound');
  button.firstElementChild.src=`./assets/sound-${muted?'off':'on'}.svg`;
  button.setAttribute('aria-label',muted?'Включить звук':'Выключить звук');
  button.setAttribute('aria-pressed',String(muted));
}
resizeSoundControls();
addEventListener('resize',resizeSoundControls);
window.visualViewport?.addEventListener('resize',resizeSoundControls);
