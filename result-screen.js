import './typography.js';
import {setScreenSound} from './sound-control.js';
// Result-page navigation is separate from the approved game input handlers.
import {createCampaignSection} from './campaign-section.js';
export function createResultScreen({onReplay,onToggleSound}) {
 const screen=document.createElement('section');
 screen.id='result-screen';screen.hidden=true;screen.setAttribute('aria-labelledby','result-title');
 screen.innerHTML=`
  <div class="result-room">
  <img class="result-curtain" src="./assets/live-curtain.svg" alt="" aria-hidden="true">
  <div class="result-stage">
  <header class="result-header">
   <img class="result-brand" src="./assets/live-logos.svg" alt="ВкусВилл × РЖД" width="340" height="80">
   <nav class="result-nav" aria-label="Навигация по результатам">
    <button class="result-sound" type="button" aria-label="Включить звук" aria-pressed="false"><img src="./assets/sound-off.svg" alt="" width="40" height="40"></button>
   </nav>
  </header>
  <div class="result-hero">
   <div class="result-portrait">
    <figure class="result-picture">
     <img src="./assets/result-framed-portrait.png" alt="Попутчица с билетом и готовым обедом в рамке на стене вагона" width="1122" height="1402" decoding="async">
    </figure>
    <div class="result-points" aria-label="Баллы за игру">
     <svg viewBox="0 0 48 48" width="48" height="48" aria-hidden="true"><path d="m24 4 6 12.2 13.5 2-9.8 9.5 2.3 13.4L24 34.8l-12 6.3 2.3-13.4-9.8-9.5 13.5-2Z" fill="#efbc4b" stroke="#941131" stroke-width="3.2" stroke-linejoin="round"/></svg>
     <span id="result-points-value"></span>
    </div>
   </div>
   <div class="result-copy">
    <h1 id="result-title" class="result-description" tabindex="-1"><span>Вот это</span><span>питательный</span><span>состав!</span></h1>
    <p class="result-note">Все сыты. Можно ехать дальше.</p>
    <div class="result-actions">
     <button class="result-replay" type="button">Попробовать ещё раз</button>
     <button class="result-campaign" type="button">Перейти к розыгрышу</button>
    </div>
   </div>
  </div>
  </div>
  </div>
  `;
 document.body.append(screen);
 const campaign=createCampaignSection({screen,onReplay,mount:screen.querySelector('.result-room')});
 const points=screen.querySelector('#result-points-value'),title=screen.querySelector('#result-title');
 const format=new Intl.NumberFormat('ru-RU'),plural=new Intl.PluralRules('ru-RU');
 screen.querySelector('.result-replay').addEventListener('click',onReplay);
 screen.querySelector('.result-sound').addEventListener('click',onToggleSound);
 screen.querySelector('.result-campaign').addEventListener('click',campaign.open);
 return {
  show({points:score}) {
   const value=Math.max(0,Math.floor(score));
   points.textContent=format.format(value);
   points.parentElement.dataset.digits=String(value).length;
   title.setAttribute('aria-label','Результат: '+format.format(value)+' '+({one:'очко',few:'очка',many:'очков'}[plural.select(value)]||'очка'));
   screen.hidden=false;screen.scrollTop=0;document.querySelector('#viewport').inert=true;
   title.focus({preventScroll:true});
  },
  hide(){campaign.reset();screen.hidden=true;document.querySelector('#viewport').inert=false;},
  setMuted(muted){
   const button=screen.querySelector('.result-sound');
   setScreenSound(button,muted);
  }
 };
}
