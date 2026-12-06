// Keep Russian function words with the word they introduce, at every viewport width.
const leading = 'а|и|но|да|или|либо|зато|однако|также|тоже|что|чтобы|чтоб|если|когда|пока|как|хотя|будто|словно|чем|не|ни|без|безо|близ|в|во|ввиду|вдоль|взамен|вместо|вне|внутри|вокруг|вопреки|возле|вроде|вслед|вследствие|для|до|за|из|изо|из-за|из-под|к|ко|кроме|меж|между|мимо|на|над|надо|напротив|насчёт|насчет|о|об|обо|около|от|ото|перед|передо|по|под|подо|после|при|про|против|ради|с|со|сверх|сквозь|среди|у|через|благодаря|согласно';
const leadingSpace = new RegExp(`(?<![\\p{L}\\p{N}_-])(?:${leading})[ \\t\\u00a0]+(?=[«„“"(\\[\\p{L}\\p{N}])`, 'giu');
const trailingParticle = /[ \t]+(бы|б|же|ж|ли|ль)(?![\p{L}\p{N}_-])/giu;
export function keepWordsTogether(text) {
  return text.replace(leadingSpace, value => value.replace(/[ \t\u00a0]+$/u, '\u00a0'))
    .replace(trailingParticle, '\u00a0$1')
    .replace(/(\d)[ \t]+(?=(?:секунд\p{L}*|балл\p{L}*|очк\p{L}*)(?!\p{L}))/giu, '$1\u00a0')
    .replace(/([^\s])[ \t]+—[ \t]+/gu, '$1\u00a0— ');
}

// Only text nodes are changed. Inputs, artwork, SVG geometry and game events stay intact.
const skip = 'script,style,textarea,pre,code,svg,[contenteditable],#scenery,#tray,#supplies,#header,#drag-layer';
function formatNode(node) {
  if (node.nodeType === Node.TEXT_NODE) {
    if (!node.parentElement || node.parentElement.closest(skip) || !/[а-яё]/iu.test(node.data)) return;
    const next = keepWordsTogether(node.data);
    if (next !== node.data) node.data = next;
    return;
  }
  if (node.nodeType !== Node.ELEMENT_NODE || node.matches(skip)) return;
  for (const child of node.childNodes) formatNode(child);
}
export function installTypography(root) {
  formatNode(root);
  const observer = new MutationObserver(records => {
    for (const record of records) {
      if (record.type === 'characterData') formatNode(record.target);
      else for (const node of record.addedNodes) formatNode(node);
    }
  });
  observer.observe(root, {subtree:true, childList:true, characterData:true});
  return () => observer.disconnect();
}
if (typeof document !== 'undefined') installTypography(document.body);
