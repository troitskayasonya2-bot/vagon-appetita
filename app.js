import {keepWordsTogether} from './typography.js';
import {createStartScreen} from './start-screen.js';
import {createTicketIntro} from './ticket-intro.js';
import {createLayout} from './layout.js';
import {createFramedLayout} from './frame-layout.js';
import {RailSound} from './sound.js';
import {createResultScreen} from './result-screen.js';
import {Game, BASES, SIDES, EXTRAS, LABELS, orderItems, trayItems} from './engine.js';

const $=s=>document.querySelector(s), scene=$('#scene'), viewport=$('#viewport');
const getSaved=(key,fallback)=>{try{return localStorage.getItem('vagon:'+key)??fallback;}catch{return fallback;}};
const save=(key,value)=>{try{localStorage.setItem('vagon:'+key,String(value));}catch{/* Play remains available. */}};
const pointNumbers=new Intl.NumberFormat('ru-RU');
const pointPlurals=new Intl.PluralRules('ru-RU');
const pointText=points=>pointNumbers.format(points)+' '+({one:'очко',few:'очка',many:'очков'}[pointPlurals.select(points)]??'очка');
let layout=null,ticketLayoutKey='',sceneLayoutKey='',sceneLaidOut=false;
const duration=60;
let game, assets, scale=1, ready=false, lastClock=performance.now(), lastAction=0;
let candidate=null, dragging=null, selected=null, feedbackUntil=0, hintKey='', hintAnimation=null;
let deliveryAnimation=null,guestSpeech=null,roundLaunchUntil=0,pointsBurstIndex=0;
let lastPhase='', lastIndex=-1, lastSecond=-1, lastPoints=-1, dialogMode='ready', warned=false;
const cast=['dad','meloman','grandma','grandpa','teen','ticket-girl','tourist','baby','schoolgirl','sailor-grandma'];
const castNames=['Папа с какао','Меломан','Бабушка с жемчугом','Дедушка в кепке','Подросток в худи','Девушка с билетом','Турист с рюкзаком','Малыш в панамке','Школьница с пучками','Бабушка в тельняшке'];
const guestNames={dad:'Паша Паровозов',meloman:'Диджей Купе',grandma:'Зина Кипяткова',grandpa:'Дед Сапсан',teen:'Саня Безбилетов','ticket-girl':'Лиза Попуткина',tourist:'Гоша Походов',baby:'Лёва Ту-Ту',schoolgirl:'Соня Перронова','sailor-grandma':'Рая Плацкартова'};
const guestName=()=>guestNames[guestSequence[game.index%guestSequence.length]];
let guestSequence=[...cast];
const guestThanks={
  dad:['Спасибо! Теперь доеду сытым.','С таким обедом — хоть до Владивостока!'],
  meloman:['Обед — хит этого рейса!','Вкусно! Едем дальше.'],
  grandma:['Спасибо, золотце! Сытого пути!','Вот и обед под стук колёс!'],
  grandpa:['Вот это скорый обед!','Хорош состав! Всё на месте.'],
  teen:['Огонь! Голод сошёл на этой станции.','Обед прибыл. Голод отбыл!'],
  'ticket-girl':['Спасибо! Мне билет до Сытово!','С таким обедом путь короче!'],
  tourist:['Запас сил — на весь маршрут!','Спасибо! Дальше поеду сытым.'],
  baby:['Чух‑чух! Хрум‑хрум!','Ура! Вкусная остановка!'],
  schoolgirl:['Следующая станция — Сытово!','Спасибо! Перекус по пути!'],
  'sailor-grandma':['Голод остался на перроне. Спасибо!','За такой обед — полный вперёд!']
};
const guestReplyCounts=new Map();
function nextGuestThanks(){
  const key=guestSequence[game.index%guestSequence.length],lines=guestThanks[key];
  const count=guestReplyCounts.get(key)||0;guestReplyCounts.set(key,count+1);
  return lines[count%lines.length];
}
function shuffledGuests(){const pool=cast.slice(1);for(let i=pool.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[pool[i],pool[j]]=[pool[j],pool[i]];}return ['dad',...pool];}
function renderGuest(){
  // All ten approved figures use the same 480 × 470 artboard, including the small child.
  const key=guestSequence[game.index%guestSequence.length],guest=$('#guest');
  guest.replaceChildren(sprite(key,0,0,528));guest.dataset.character=key;
  guest.setAttribute('aria-label',guestNames[key]+' — отдать поднос');if(layout)layoutGuest();
}
const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)').matches;
const ticketIntro=createTicketIntro({overlay:$('#overlay'),dialog:$('.dialog'),button:$('#primary'),reducedMotion,onMotion:(direction,delay)=>sound.ticket(direction,delay)});
const stations={puree:[10,839,244.8,165.6],pasta:[276,839,244.8,165.6],cutlet:[542,839,244.8,165.6],sausage:[808,839,244.8,165.6],vegetables:[1074,839,244.8,165.6],cake:[1340,839,244.8,165.6],tea:[1318,545,176,209]};
const bounds=el=>{const r=el.getBoundingClientRect(),v=scene.getBoundingClientRect();return [r.left-v.left,r.top-v.top,r.width,r.height];};
const trayBounds=()=>bounds($('#tray'));
const boxBounds=()=>$('#tray .box-art')?bounds($('#tray .box-art')):trayArea([80,21,280,168]);
const guestBounds=()=>{
  const b=bounds($('#guest'));
  if(layout?.phone&&layout.portrait&&$('#guest').dataset.character==='baby')return [b[0],b[1]+b[3]*233/470,b[2],b[3]*237/470];
  return b;
};
const stationBounds=item=>bounds($(`#supplies [data-value="${item}"]`));
const trayArea=b=>[layout.tray.x+b[0]*layout.tray.s,layout.tray.y+b[1]*layout.tray.s,b[2]*layout.tray.s,b[3]*layout.tray.s];
const trayPoint=(x,y)=>({x:layout.tray.x+x*layout.tray.s,y:layout.tray.y+y*layout.tray.s});
const center=b=>({x:b[0]+b[2]/2,y:b[1]+b[3]/2});
const homeTransform=()=>layout?`scale(${layout.tray.s})`:'';
const inside=(p,b)=>p.x>=b[0]&&p.x<=b[0]+b[2]&&p.y>=b[1]&&p.y<=b[1]+b[3];
const near=(p,b,margin)=>inside(p,[b[0]-margin,b[1]-margin,b[2]+margin*2,b[3]+margin*2]);
const boxStation=size=>bounds($(`#supplies [data-drag="box"][data-value="${size}"]`));
const point=e=>{const r=scene.getBoundingClientRect();return {x:(e.clientX-r.left)/scale,y:(e.clientY-r.top)/scale};};
function rectangle(el,x,y,w,h){Object.assign(el.style,{left:x+'px',top:y+'px',width:w+'px',height:h+'px'});}

// SVGs retain their original dimensions. Wrappers apply a uniform transform.
function sprite(key,x=0,y=0,width=assets[key].width){
  const a=assets[key],factor=width/a.width,el=document.createElement('div');
  el.className='sprite';el.dataset.asset=key;if(a.node)el.dataset.nodeId=a.node;
  rectangle(el,x,y,width,a.height*factor);
  const img=document.createElement('img');img.src=a.src;img.alt='';img.draggable=false;
  Object.assign(img.style,{width:a.width+'px',height:a.height+'px',transform:`scale(${factor})`});el.append(img);return el;
}
function fitSprite(key,cx,cy,w,h){const a=assets[key],s=Math.min(w/a.width,h/a.height);return sprite(key,cx-a.width*s/2,cy-a.height*s/2,a.width*s);}
function supply(kind,value,asset,bounds){
  const b=document.createElement('button');b.className='supply';b.dataset.drag=kind;b.dataset.value=value;
  b.setAttribute('aria-label',kind==='box'?`Бокс на ${value} отсека`:LABELS[value]);rectangle(b,...bounds);b.append(sprite(asset,0,0,bounds[2]));return b;
}
function setupScene(){
  const bg=$('#scenery');
  for(const [key,x,y,w] of [['wall',0,0,1600],['window',190,112,1242],['door',1440,110,318],['seat',-62,320,192],['rack',-168,124.999687,351.56055],['curtain',186,125,209],['towel',95,260,119]])bg.append(sprite(key,x,y,w));
  $('#guest').append(sprite('dad',0,0,528));
  $('#station').append(sprite('counter',0,560,1600),sprite('doily',1299.85,685.03,198));
  $('#tray').append(sprite('tray',0,0,680.8));
  const supplies=$('#supplies');supplies.append(supply('box',2,'stack2',[8,580,260,192.4]),supply('box',3,'stack3',[270,580,260,192.4]));
  for(const [key,bounds] of Object.entries(stations))supplies.append(supply('food',key,key==='tea'?'tea':'supply-'+key,bounds));
  const header=$('#header');
  for(const [key,x,y,w] of [['timer',930,6.50024,235.2],['logos',45,8,340]])header.insertBefore(sprite(key,x,y,w),header.firstChild);
  $('#pause').append(sprite('pause',0,0,64));renderSound();setupTicket();resize();
}

// A new visit always starts with sound enabled; the toggle applies to this visit.
const sound=new RailSound();
const resultScreen=createResultScreen({onReplay:()=>startRound({skipTraining:true}),onToggleSound:()=>{sound.setMuted(!sound.muted);if(!sound.muted)sound.unlock();renderSound();}});
const startScreen=createStartScreen({root:$('#start-screen'),viewport,reducedMotion,muted:sound.muted,onStart:()=>showDialog('ready'),onToggleSound:()=>{sound.setMuted(!sound.muted);if(!sound.muted)sound.unlock();renderSound();}});
function renderSound(){startScreen.setMuted(sound.muted);if(!assets)return;$('#sound').replaceChildren(sprite(sound.muted?'sound-off':'sound-on',0,0,64));$('#sound').setAttribute('aria-label',sound.muted?'Включить звук':'Выключить звук');$('#sound').setAttribute('aria-pressed',String(sound.muted));resultScreen.setMuted(sound.muted);if(layout)layoutHeader();}

function placeSprite(el,x,y,width){
  if(!el)return;const a=assets[el.dataset.asset],s=width/a.width;
  rectangle(el,x,y,width,a.height*s);el.firstElementChild.style.transform=`scale(${s})`;
}
function placeSupply(el,b){
  rectangle(el,...b);const art=el.firstElementChild,a=assets[art.dataset.asset],w=Math.min(b[2],b[3]*a.width/a.height);
  placeSprite(art,(b[2]-w)/2,(b[3]-a.height*w/a.width)/2,w);
}
function layoutGuest(){
  const b=[...layout.guest],guest=$('#guest');
  // Native child ink occupies y233–470. Keep its eyes above the foreground stacks.
  if(layout.phone&&layout.portrait&&guest.dataset.character==='baby'){
    const edge=Math.min(layout.workY+12,layout.boxes[2][1]+12),top=layout.order.y+layout.order.available+18;
    b[3]=Math.min(b[3],(edge-top)*470/237);b[2]=b[3]*528/517;b[0]=(layout.w-b[2])/2;b[1]=edge-b[3];
  }
  // The peeking child's artwork must reach behind the counter on short phones.
  // Offset only the picture; retain the approved guest interaction rectangle.
  const artY=layout.phone&&layout.portrait&&guest.dataset.character==='baby'?Math.max(0,layout.workY+2-b[1]-b[3]):0;
  rectangle(guest,...b);placeSprite(guest.firstElementChild,0,artY,b[2]);
}
function layoutHeader(){
  const {w,hud,portrait,phoneLandscape,phone}=layout,pad=phone?(phoneLandscape?32:w<360?24:28):Math.max(32,Math.min(64,w*.055)),ctl=portrait||phoneLandscape?44:Math.min(64,Math.max(44,hud*.65));
  const pauseX=w-pad-ctl*2-(phone?8:12),soundX=w-pad-ctl,controlY=portrait&&!phone?6:Math.max(0,(hud-ctl)/2);
  for(const [id,x]of [['#pause',pauseX],['#sound',soundX]]){
    rectangle($(id),x,controlY,ctl,ctl);
    const artW=phone?(id==='#pause'?40:36):ctl;
    // Align the visible speaker edge, excluding the SVG's transparent margin.
    const artX=id==='#sound'?ctl-artW*(sound.muted?35.5:33.46)/40:(ctl-artW)/2;
    placeSprite($(id).firstElementChild,artX,(ctl-artW)/2,artW);
  }
  let timerW,timerX,timerY,scoreW,scoreX,scoreY,logoW,logoX,logoY;
  if(phone){
    timerW=phoneLandscape?122:w<360?104:116;timerX=pad;timerY=(hud-timerW/2.8)/2;
    scoreW=w<360?64:82;scoreX=timerX+timerW+10;scoreY=(hud-scoreW*80/180)/2;
    logoW=176;logoX=pad;logoY=10;
  }else if(portrait){
    timerW=145;timerX=pad;timerY=58;scoreW=118;scoreX=w-pad-scoreW;scoreY=61;
    logoW=Math.min(185,pauseX-28);logoX=pad;logoY=11;
  }else{
    scoreW=phoneLandscape?82:ctl*2.6;scoreX=pauseX-(phoneLandscape?24:18)-scoreW;
    timerW=phoneLandscape?122:ctl*3.6;timerX=scoreX-(phoneLandscape?14:18)-timerW;
    timerY=(hud-timerW/2.8)/2;scoreY=(hud-scoreW*80/180)/2;
    logoW=Math.min(phoneLandscape?180:252,w*.18,timerX-40);logoX=pad;logoY=(hud-logoW*84/340)/2;
  }
  const ctx=document.createElement('canvas').getContext('2d');
  const scoreSize=Math.min(38,scoreW*.265),starSize=Math.min(42,scoreW*.32),scoreGap=phone?5:8;
  // Reserve the widest four-digit score, including the thousands separator.
  ctx.font=`500 ${scoreSize}px Inter`;
  const scoreContentW=starSize+scoreGap+ctx.measureText('8\u00a0888').width;
  if(!phone&&!portrait){const extra=Math.max(0,scoreContentW-scoreW);scoreX-=extra;timerX-=extra;}
  if(portrait&&!phone)scoreX=w-pad-scoreContentW;
  logoW*=.82;logoX=pad-logoW*1.12648/340;logoY=portrait&&!phone?11:(hud-logoW*84/340)/2;
  // Keep the timer centered while adding breathing room above and below.
  const timerCenter=timerX+timerW/2;timerW=Math.min(timerW*.84,hud*.7*2.8);timerX=phone||portrait?pad:timerCenter-timerW/2;if(phone)scoreX=Math.min(timerX+timerW+12,pauseX-scoreContentW-6);timerY=portrait&&!phone?hud-timerW/2.8-12:(hud-timerW/2.8)/2;
  const header=$('#header');header.style.height=hud+'px';const logos=header.querySelector('[data-asset="logos"]');logos.hidden=phone;placeSprite(logos,logoX,logoY,logoW);
  placeSprite(header.querySelector('[data-asset="timer"]'),timerX,timerY,timerW);
  const svg=$('.hud-text');svg.setAttribute('width',w);svg.setAttribute('height',hud);svg.setAttribute('viewBox',`0 0 ${w} ${hud}`);
  const scoreCenterY=scoreY+scoreW*80/180/2;
  $('#score-star').setAttribute('transform',`translate(${scoreX},${scoreCenterY-starSize/2}) scale(${starSize/24})`);
  $('#score-value').style.textAnchor='start';
  for(const [id,size,x,y,sample]of [
    ['#time-value',timerW*48/235.2,timerX+timerW/2,timerY+timerW/2.8/2,'01:00'],
    ['#score-value',scoreSize,scoreX+starSize+scoreGap,scoreCenterY,'0123'],
  ]){
    ctx.font=`500 ${size}px Inter`;const m=ctx.measureText(sample);$(id).style.fontSize=size+'px';$(id).setAttribute('x',x);$(id).setAttribute('y',y+(m.actualBoundingBoxAscent-m.actualBoundingBoxDescent)/2);
  }
}
// Visible artwork bounds (transparent SVG padding excluded). Preview portions are
// fitted to the wells, independently of the approved interactive tray geometry.
const orderFoodInk={puree:[26,34,251,190],pasta:[47,43,215,182],cutlet:[43,46,273,174],sausage:[38,35,260,181],vegetables:[22,24,289,201]};
function orderFoodWell(item,slot,box){
  if(item==='pasta')return [34,24,120,108];
  if(BASES.includes(item))return [48,32,94,88];
  if(item==='vegetables'){
    if(box===2)return [163,32,82,88];
    return slot===0?[162,26,80,47]:[156,84.5,96,43];
  }
  if(item==='cutlet'){
    if(box===2)return [166,32,76,88];
    return slot===0?[165,27.5,74,44]:[160,85.5,88,41];
  }
  if(box===2)return [165,28,80,92];
  return slot===0?[163,26,78,46]:[157,84,94,44];
}
function layoutOrder(){
  if(!game)return;
  const l=layout.frameDesign||layout,k=layout.frameScale||1,card=$('#order'),row=card.querySelector('.order-items');if(!row)return;
  const extras=Number(game.order.cake)+Number(game.order.tea),artW=280+extras*116,artH=180;
  const phone=l.phone,heading=phone?25:46,pad=phone?10:18;
  const availableH=phone?l.order.available-heading-6:180;
  const availableW=phone?(l.portrait?l.w-36:Math.min(l.w*.42,340)):l.order.w;
  const f=Math.min(1,Math.max(42,availableH)/artH,(availableW-pad*2)/artW);
  const width=Math.max(artW*f+pad*2,phone?Math.min(246,availableW):Math.min(360,availableW)),height=heading+artH*f+(phone?5:12);
  const x=phone?(l.portrait?(l.w-width)/2:l.w-width-16):l.order.x,y=phone?l.hud+8:l.order.y;
  card.className='packed-order'+(phone&&l.portrait?' phone-portrait-order':'')+(guestSpeech?' is-speaking':'')+(game.phase==='leaving'&&guestSpeech?' reply-leaving':'');
  rectangle(card,x*k,y*k,width,height);Object.assign(card.style,{transformOrigin:'top left',transform:`scale(${k})`});
  const title=card.querySelector('.guest-name');rectangle(title,pad,0,width-pad*2,heading);title.style.fontSize=(phone?17:30)+'px';
  rectangle(row,(width-artW*f)/2,heading,artW,artH);Object.assign(row.style,{display:'block',transformOrigin:'top left',transform:`scale(${f})`});
  placeSprite(row.querySelector('.order-box'),0,0,280);
  let extraIndex=0;
  for(const cell of row.querySelectorAll('.order-item')){
    const item=cell.dataset.item,isExtra=EXTRAS.includes(item);
    const a=assets[item];let x,y,f;
    if(item==='vegetables'){
      // Individually layered cucumber slices and tomato wedges, composed for the well.
      const well=orderFoodWell(item,game.order.sides.indexOf(item),game.order.box);
      rectangle(cell,...well);
      const salad=document.createElement('img');salad.className='order-salad';salad.alt='';salad.draggable=false;
      salad.src=assets[game.order.box===2?'order-salad-tall':'order-salad-wide'].src;
      cell.querySelector('.item-art').replaceChildren(salad);
      continue;
    }
    if(isExtra){
      const width=item==='tea'?90:108,height=item==='tea'?132:104;
      f=Math.min(width/a.width,height/a.height);x=280+58+116*extraIndex++-a.width*f/2;y=96-a.height*f/2;
    }else{
      const well=orderFoodWell(item,game.order.sides.indexOf(item),game.order.box),ink=orderFoodInk[item];
      f=Math.min(well[2]/ink[2],well[3]/ink[3])*(item==='cutlet'?1.13:1);
      x=well[0]+(well[2]-ink[2]*f)/2-ink[0]*f;
      // Anchor its lower edge inside the well; additional volume rises above it.
      y=well[1]+(well[3]-ink[3]*f)/(item==='cutlet'?1:2)-ink[1]*f;
    }
    rectangle(cell,x,y,a.width*f,a.height*f);
    cell.querySelector('.item-art').replaceChildren(sprite(item,0,0,a.width*f));
  }
  if(guestSpeech)layoutGuestReply();
  layoutGuideNote($('#hint-label'));layoutGuideNote($('#feedback'));
}

function layoutScene(){
  const l=layout.frameDesign||layout,k=layout.frameScale||1,{w,h}=l;layoutHeader();layoutGuest();
  const winW=Math.min(w*.83,Math.max(140,l.stageH-18)*1242/424.35),winX=w*.12,winY=l.hud+8;
  const deco=(key,x,y,width)=>placeSprite($(`#scenery [data-asset="${key}"]`),x*k,y*k,width*k);
  const wallW=Math.max(w,(l.workY+20)*1600/580);deco('wall',(w-wallW)/2,0,wallW);
  let mobileWindow=$('#mobile-window');
  if(!mobileWindow){
    mobileWindow=document.createElement('div');mobileWindow.id='mobile-window';
    const view=document.createElement('img');view.src=assets['window-view'].src;view.alt='';view.draggable=false;
    const frame=document.createElement('div');frame.className='mobile-window-frame';frame.style.borderImageSource=`url("${assets['window-frame'].src}")`;
    mobileWindow.append(view,frame);$('#scenery [data-asset="window"]').after(mobileWindow);
  }
  $('#scenery [data-asset="seat"]').style.zIndex=l.phone?'1':'';
  mobileWindow.hidden=!l.phone;$('#scenery [data-asset="window"]').hidden=l.phone;
  $('#scenery [data-asset="door"]').hidden=l.phone;
  if(l.phone){
    const wx=l.portrait?12:104,wy=l.hud+8,ww=w-wx-(l.portrait?12:16),wh=Math.max(70,l.stageH-20);
    rectangle(mobileWindow,wx,wy,ww,wh);
    // Anchor the visible cloth (native y=19), keeping its neck and lower panel on screen.
    const curtainScale=(wh+8)/361,curtainW=209*curtainScale;
    deco('curtain',wx-14*curtainScale,wy+2-19*curtainScale,curtainW);
    const seatW=l.portrait?Math.min(108,w*.28):72;
    deco('seat',l.portrait?12:14,l.workY-seatW*336/192+26,seatW);
  }else{
    deco('window',winX,winY,winW);deco('curtain',winX,winY+4,Math.max(40,winW*209/1242));
    // Door artwork ends at native y550.14, before its transparent SVG bottom.
    const doorY=l.hud+6,doorW=Math.max(100,(l.workY+4-doorY)*318/550.14);
    deco('door',w-Math.max(50,w*.1),doorY,doorW);
    deco('seat',-24,l.workY-Math.min(l.stageH*.55,230),Math.min(w*.12,170));
  }
  deco('rack',-35,l.hud+20,Math.min(180,w*.15));deco('towel',l.phone?Math.min(w*.06,95):66,l.hud+110,l.phone?Math.min(100,l.stageH*.22):140);
  if(l.portrait||l.stageH<180){for(const key of ['rack','towel'])$(`#scenery [data-asset="${key}"]`).style.display='none';}
  else for(const key of ['rack','towel'])$(`#scenery [data-asset="${key}"]`).style.display='';
  // The counter's first visible row is y18: place that row at the work boundary.
  // Guests and door then overlap the counter instead of floating over transparent padding.
  const counterW=Math.max(w,l.workH*1600/250);placeSprite($('#station [data-asset="counter"]'),(w-counterW)/2*k,(l.workY-18*counterW/1600)*k,counterW*k);
  let bg=$('#food-background');if(!bg){bg=document.createElement('div');bg.id='food-background';$('#station').append(bg);}rectangle(bg,0,layout.foodY,layout.w,layout.foodH);
  for(const [item,b]of Object.entries(layout.supplies))placeSupply($(`#supplies [data-value="${item}"]`),b);
  for(const size of [2,3])placeSupply($(`#supplies [data-drag="box"][data-value="${size}"]`),layout.boxes[size]);
  placeSupply($('#supplies [data-value="tea"]'),layout.tea);
  const portraitPhone=layout.phone&&layout.portrait,doilyW=layout.tea[2]*(portraitPhone?1:1.12),doilyCenter=layout.tea[0]+layout.tea[2]*(portraitPhone?80.85/176:.5);placeSprite($('#station [data-asset="doily"]'),doilyCenter-doilyW/2,layout.tea[1]+layout.tea[3]-doilyW*190/400*.7,doilyW);
  const tray=$('#tray');tray.style.left=layout.tray.x+'px';tray.style.top=layout.tray.y+'px';
  if(!dragging&&game?.phase!=='thanks')tray.style.transform=homeTransform();
  layoutOrder();
  layoutGuideNote($('#hint-label'));layoutGuideNote($('#feedback'));
}

function boxSlot(item,p,fromTray=false){
  if(BASES.includes(item))return {slot:0,bounds:trayArea([103,43,136,106])};
  const boxes=game.tray.box===2?[[241,43,100,106]]:[[241,43,90,52],[231,103,108,48]];
  let slot=boxes.findIndex(b=>inside(p,trayArea(b)));
  if(!fromTray){
    const existing=game.tray.sides.indexOf(item);
    const empty=game.tray.sides.findIndex(x=>!x);
    const incorrect=game.tray.sides.findIndex(x=>!game.order.sides.includes(x));
    if(existing>=0)slot=existing;
    else if(empty>=0)slot=empty;
    else if(game.order.sides.includes(item)&&incorrect>=0)slot=incorrect;
  }
  if(slot<0){const empty=game.tray.sides.map((x,i)=>x?null:i).filter(x=>x!==null),possible=empty.length?empty:boxes.map((_,i)=>i);
    slot=possible.sort((a,b)=>Math.abs(p.y-center(trayArea(boxes[a])).y)-Math.abs(p.y-center(trayArea(boxes[b])).y))[0];}
  return {slot,bounds:trayArea(boxes[slot])};
}
function foodGeometry(item,slot=0,box=game.tray.box){
  if(item==='pasta')return [166,91,156,124.8];
  if(item==='puree')return [165,93.4,126,100.8]; // relative to tray; exact approved puree position
  if(item==='tea')return [578,115.125,140,166.25];
  if(item==='cake')return [437,136.85,142,121.7];
  return box===2?[282,94,130,118]:[282,slot===0?73:129,118,84];
}
function renderTray(){
  $('#tray').querySelectorAll('.box-art,.placed').forEach(n=>n.remove());
  if(game.tray.box){
    const box=document.createElement('button');box.className='box-art unstyled';box.dataset.drag='box';box.dataset.value=game.tray.box;box.dataset.from='tray';
    box.setAttribute('aria-label',`Бокс на ${game.tray.box} отсека на подносе — вернуть`);rectangle(box,80,21,280,168);
    box.append(sprite('box'+game.tray.box,0,0,280));$('#tray').append(box);
  }
  for(const item of trayItems(game.tray)){
    const slot=game.tray.sides.indexOf(item),g=foodGeometry(item,slot);const a=assets[item],s=Math.min(g[2]/a.width,g[3]/a.height);
    const b=document.createElement('button');b.className='placed';b.dataset.drag='food';b.dataset.value=item;b.dataset.from='tray';b.setAttribute('aria-label',LABELS[item]+' на подносе — заменить или вернуть');
    rectangle(b,g[0]-a.width*s/2,g[1]-a.height*s/2,a.width*s,a.height*s);b.append(sprite(item,0,0,a.width*s));$('#tray').append(b);
  }
  const tea=$('#supplies [data-value="tea"]');tea.style.visibility=game.tray.tea?'hidden':'visible';tea.disabled=game.tray.tea;
  $('#tray').classList.toggle('complete',game.isComplete);
  $('#tray').setAttribute('aria-label',game.isComplete?'Заказ собран — перетяни поднос гостю':'Поднос — перетащить гостю');
  updateOrderMarks();
}
function renderOrder(){
  guestSpeech=null;const card=$('#order');card.classList.remove('is-speaking','reply-leaving');card.style.minHeight='';const title=document.createElement('h2');title.className='guest-name';title.textContent=guestName();card.replaceChildren(title);
  const row=document.createElement('div');row.className='order-items';
  const box=sprite('box'+game.order.box,0,0,280);box.classList.add('order-box');row.append(box);
  for(const item of orderItems(game.order)){
    const cell=document.createElement('div');cell.className='order-item';cell.dataset.item=item;
    const image=document.createElement('div');image.className='item-art';
    const label=document.createElement('p');label.className='sr-only';label.textContent=LABELS[item];cell.append(image,label);row.append(cell);
  }
  const reply=document.createElement('p');reply.className='guest-reply';reply.setAttribute('aria-hidden','true');reply.innerHTML='<span class="guest-reply-reserve"></span><span class="guest-reply-ink"></span>';
  card.append(row,reply);card.setAttribute('aria-label',`${guestName()}: бокс на ${game.order.box} отсека, `+orderItems(game.order).map(x=>LABELS[x]).join(', '));updateOrderMarks();if(layout)layoutOrder();
}
function updateOrderMarks(){if(!game)return;const have=trayItems(game.tray);document.querySelectorAll('.order-item').forEach(el=>el.classList.toggle('fulfilled',have.includes(el.dataset.item)));}
function announce(text){$('#live').textContent=text;}
// Guidance uses spare HUD space; portrait phones get a caption below the order.
// Names and instructions are separate, without changing any pointer geometry.
function layoutGuideNote(note){
  if(!layout)return;
  let x,y,w,h=24,size=layout.phone?13:18;
  if(layout.phone&&layout.portrait){
    const b=bounds($('#order'));x=b[0];y=b[1]+b[3]+3;w=b[2];h=18;
  }else{
    const timer=bounds($('#header [data-asset="timer"]')),pause=bounds($('#pause'));
    if(layout.phoneLandscape){
      const score=bounds($('#score-value'));x=score[0]+Math.max(score[2],52)+14;w=pause[0]-14-x;
    }else if(layout.portrait){
      x=timer[0]+timer[2]+18;w=bounds($('#score-star'))[0]-18-x;
    }else{
      const logo=bounds($('#header [data-asset="logos"]'));x=logo[0]+logo[2]+24;w=timer[0]-24-x;
    }
    y=layout.portrait?timer[1]+(timer[3]-h)/2:(layout.hud-h)/2;
  }
  const measure=document.createElement('canvas').getContext('2d');measure.font=`600 ${size}px Inter`;
  note.dataset.caption=String(layout.phone&&layout.portrait);
  if(layout.phone&&layout.portrait){const fitted=Math.min(w,measure.measureText(note.textContent||'').width+20);x+=(w-fitted)/2;w=fitted;}
  size=Math.min(size,size*w/Math.max(w,measure.measureText(note.textContent||'').width));
  Object.assign(note.style,{left:x+'px',top:y+'px',width:w+'px',maxWidth:w+'px',height:h+'px',fontSize:size+'px'});
}
function feedback(text,error=false){
  const note=$('#feedback');
  clearFeedback();hideHint();
  if(error&&/бокс/.test(text)){
    // Wrong boxes already return with the error sound; no extra visual warning.
    announce(`Для этого заказа нужен бокс на ${game.order.box} отсека`);return;
  }
  const have=trayItems(game.tray),extra=have.filter(x=>!orderItems(game.order).includes(x));
  const copy=error?(extra.length?'Убери лишнее с подноса':'Заказ ещё не собран'):'Уже на подносе';
  note.textContent=copy;note.className='feedback-note'+(error?' error':'');note.style.display='flex';
  layoutGuideNote(note);
  feedbackUntil=game.elapsed+1800;announce(copy);
}
function clearFeedback(){
  $('#feedback').style.display='none';
  feedbackUntil=0;document.querySelectorAll('.incorrect').forEach(n=>n.classList.remove('incorrect'));delete $('#tray').dataset.boxError;
}
function layoutGuestReply(){
  const card=$('#order'),reply=card.querySelector('.guest-reply');if(!reply)return;
  reply.style.fontSize=(layout.phone?18:26)+'px';card.style.height='auto';card.style.minHeight=(layout.phone?64:88)+'px';
}
function speakGuest(text){
  text=keepWordsTogether(text);
  const card=$('#order');guestSpeech={text,started:game.elapsed};
  card.classList.add('is-speaking');card.style.opacity='1';
  card.querySelector('.guest-reply-reserve').textContent=text;
  card.querySelector('.guest-reply-ink').textContent=reducedMotion?text:text.slice(0,1);
  layoutGuestReply();announce(text);
}
function updateGuestSpeech(){
  if(!guestSpeech)return;
  const ink=$('#order .guest-reply-ink');if(!ink)return;
  const count=reducedMotion?guestSpeech.text.length:Math.min(guestSpeech.text.length,1+Math.floor((game.elapsed-guestSpeech.started)/10));
  const text=guestSpeech.text.slice(0,count);if(ink.textContent!==text)ink.textContent=text;
}
function showPoints(points){
  if(!points)return;
  const el=document.createElement('div'),b=bounds($('#order')),phone=layout.phone;
  el.className='points-burst';el.setAttribute('aria-hidden','true');el.style.fontSize=(phone?25:33)+'px';
  el.innerHTML='<svg width="24" height="24" viewBox="0 0 24 24"><path d="m12 2 3 6.1 6.7 1-4.85 4.73 1.15 6.67-6-3.15-6 3.15 1.15-6.67L2.3 9.1l6.7-1Z" fill="#ffdb27" stroke="#a10f33" stroke-width="1.3" stroke-linejoin="round"/></svg><span></span>';
  el.lastElementChild.textContent='+'+pointNumbers.format(points);
  const offsets=[[0,0],[24,12],[8,-10],[36,4]],offset=offsets[pointsBurstIndex++%offsets.length];
  const right=b[0]+b[2]+12,left=b[0]-12-145-36;
  const besideRight=right+145+36<=layout.w-12,besideLeft=!besideRight&&left>=12;
  const x=besideRight?right+offset[0]:besideLeft?left+offset[0]:Math.min(layout.w-157,b[0]+b[2]-145)-offset[0];
  const y=(besideRight||besideLeft?Math.min(layout.workY-54,b[1]+b[3]+20):b[1]+b[3]+60)+offset[1];
  Object.assign(el.style,{left:Math.max(12,x)+'px',top:Math.max(layout.hud+60,y)+'px'});scene.append(el);
  const animation=el.animate(reducedMotion?[{opacity:1},{opacity:1},{opacity:0}]:[
    {transform:'translateY(8px)',opacity:0},
    {transform:'translateY(-2px)',opacity:1,offset:.14},
    {transform:'translateY(-30px)',opacity:1,offset:.72},
    {transform:'translateY(-46px)',opacity:0}
  ],{duration:850,fill:'forwards',easing:'ease-out'});
  animation.id='points-burst';animation.finished.then(()=>el.remove(),()=>el.remove());
  announce('Плюс '+pointText(points));
}

function updatePhase(){
  if(game.index!==lastIndex){
    lastIndex=game.index;deliveryAnimation?.cancel();deliveryAnimation=null;
    const tray=$('#tray');tray.classList.remove('moving');tray.style.transition='none';tray.style.opacity='1';tray.style.transform=homeTransform();
    renderGuest();renderOrder();renderTray();clearFeedback();hideCue();
  }
  if(game.phase===lastPhase)return;
  lastPhase=game.phase;
  if(game.phase==='paused'){hideIdleHint();hideHint();showDialog('paused');return;}
  const guest=$('#guest');guest.classList.remove('arriving','leaving','ready');
  $('#order').style.opacity=['playing','thanks','leaving'].includes(game.phase)?'1':'0';
  if(game.phase==='ready')guest.classList.add('ready');
  if(game.phase==='arriving'){
    deliveryAnimation?.cancel();deliveryAnimation=null;
    $('#tray').classList.remove('moving');
    $('#tray').style.transition='none';$('#tray').style.transform=homeTransform();$('#tray').style.opacity='1';
    guest.classList.add('arriving');requestAnimationFrame(()=>requestAnimationFrame(()=>{if(game.phase==='arriving')guest.classList.remove('arriving');}));
  }
  if(game.phase==='playing'){
    guest.classList.remove('arriving');lastAction=game.elapsed;
    announce('Новый заказ: '+orderItems(game.order).map(x=>LABELS[x]).join(', '));
    if(game.training)announce('Первый гость — тренировка. Время пока не идёт.');
  }
  if(game.phase==='thanks'){
    const tray=$('#tray'),from=getComputedStyle(tray).transform,target=center(guestBounds()),ts=layout.tray.s*.56;
    const end=`translate(${target.x-680.8*ts/2-layout.tray.x}px,${target.y-257.6*ts/2-layout.tray.y}px) scale(${ts})`;
    tray.classList.add('moving');tray.style.transition='none';
    deliveryAnimation?.cancel();const flight=deliveryAnimation=tray.animate([
      {transform:from==='none'?homeTransform():from,opacity:1,easing:'cubic-bezier(.32,0,.2,1)'},
      {transform:end,opacity:1,offset:.86,easing:'ease-out'},
      {transform:end,opacity:0},
    ],{duration:reducedMotion?1:540,easing:'linear'});
    flight.id='serve-flight';tray.style.opacity='0';flight.onfinish=()=>{tray.style.transform=homeTransform();};
    clearFeedback();
    speakGuest(game.training?'Спасибо! Всё получилось.':nextGuestThanks());showPoints(game.lastAward);
  }
  if(game.phase==='leaving'){guest.classList.add('leaving');$('#order').classList.add('reply-leaving');clearFeedback();}
  if(game.phase==='finished'){hideIdleHint();cancelDrag();hideHint();sound.cue('finish');finish();}
}

function clearRoundLaunch(){
  roundLaunchUntil=0;
  scene.querySelectorAll('.round-launch').forEach(el=>{el.getAnimations().forEach(a=>a.cancel());el.remove();});
}
function showRoundLaunch(){
  clearRoundLaunch();sound.horn();
  roundLaunchUntil=game.elapsed+1150;
  const el=document.createElement('div');el.className='round-launch';el.setAttribute('aria-hidden','true');
  const text=document.createElement('span');text.textContent='Сыто-поехало!';el.append(text);scene.append(el);
  const animation=text.animate(reducedMotion?[
    {opacity:1},{opacity:1,offset:.8},{opacity:0}
  ]:[
    {opacity:0,transform:'translateY(10px) scale(.9)'},
    {opacity:1,transform:'translateY(0) scale(1)',offset:.16},
    {opacity:1,transform:'translateY(0) scale(1)',offset:.75},
    {opacity:0,transform:'translateY(-8px) scale(1.03)'}
  ],{duration:1150,easing:'ease-out',fill:'forwards'});
  animation.id='round-launch';animation.finished.then(()=>el.remove(),()=>el.remove());
  announce('Сыто-поехало! У тебя 60 секунд.');
}
function syncClock(){
  const now=performance.now(),wasTraining=game?.training;
  if(game)game.advance(now-lastClock);lastClock=now;
  if(wasTraining&&!game.training){sound.setMode('game');showRoundLaunch();}
}
function frame(){
  syncClock();if(game){
    updatePhase();const second=Math.ceil(game.remaining/1000);
    if(second!==lastSecond){lastSecond=second;$('#time-value').textContent=`${String(Math.floor(second/60)).padStart(2,'0')}:${String(second%60).padStart(2,'0')}`;$('#time-accessible').value=second+' секунд';
      $('#time-value').classList.toggle('urgent',second<=10&&game.active);
      if(second<=10&&game.active&&!warned){warned=true;sound.cue('warning');}}
    if(game.points!==lastPoints){
      lastPoints=game.points;
      $('#score-value').textContent=pointNumbers.format(game.points);
      $('#score-accessible').value=pointText(game.points);
    }
    if(feedbackUntil&&game.elapsed>=feedbackUntil)clearFeedback();
    if(roundLaunchUntil&&game.elapsed>=roundLaunchUntil)clearRoundLaunch();
    sound.tick();updateGuestSpeech();updateHint();updateIdleHint();
  }requestAnimationFrame(frame);
}

// Native SVG exports retain their intrinsic dimensions; this stage scales uniformly.
function setupTicket(){
  const el=$('#ticket-art');
  const layers=[['paper',0,0],['pattern',0,0],['border',0,0],['perforation',0,0],['title',76,42],['subtitle1',76,118],['subtitle60',76,151],['number1',76,210],['step1',112,210],['number2',76,253],['step2a',112,253],['step2b',112,280],['number3',76,323],['step3',112,323]];
  for(const [key,x,y]of layers)el.append(sprite('ticket-'+key,x,y,assets['ticket-'+key].width*(key==='title'?60/44:key.startsWith('subtitle')?(60*17/36)/26:(key.startsWith('step')||key.startsWith('number'))?(60*14/36)/26:1)));
}
function fitTicket(){
  const dialog=$('.dialog');if(!dialog.classList.contains('ticket-dialog'))return;
  const availableWidth=ticketIntro.active?innerWidth:viewport.clientWidth,availableHeight=ticketIntro.active?innerHeight:viewport.clientHeight;
  const mobile=availableHeight>availableWidth,w=mobile?Math.min(460,availableWidth-28):900,stageH=mobile?456:496;
  const key=mobile+':'+w;
  if(ticketLayoutKey!==key){
    ticketLayoutKey=key;const el=$('#ticket-art');el.replaceChildren();
    dialog.classList.toggle('mobile-ticket',mobile);dialog.style.width=w+'px';dialog.style.height=stageH+'px';el.style.width=w+'px';el.style.height=(mobile?456:496)+'px';
    if(mobile){
      const sep=372,h=456,shape=document.createElementNS('http://www.w3.org/2000/svg','svg');shape.setAttribute('width',w);shape.setAttribute('height',h);shape.style.position='absolute';
      shape.innerHTML=`<defs><linearGradient id="mobile-paper"><stop stop-color="#fff5e5"/><stop offset="1" stop-color="#ffefdf"/></linearGradient></defs><path d="M24 0 H${w-24} Q${w} 0 ${w} 24 V${sep-14} C${w-19} ${sep-14} ${w-19} ${sep+14} ${w} ${sep+14} V${h-24} Q${w} ${h} ${w-24} ${h} H24 Q0 ${h} 0 ${h-24} V${sep+14} C19 ${sep+14} 19 ${sep-14} 0 ${sep-14} V24 Q0 0 24 0 Z" fill="url(#mobile-paper)"/><path d="M24 10 H${w-24} Q${w-10} 10 ${w-10} 24 V${sep-24} C${w-32} ${sep-16} ${w-32} ${sep+16} ${w-10} ${sep+24} V${h-24} Q${w-10} ${h-10} ${w-24} ${h-10} H24 Q10 ${h-10} 10 ${h-24} V${sep+24} C32 ${sep+16} 32 ${sep-16} 10 ${sep-24} V24 Q10 10 24 10 Z" fill="none" stroke="#decbb7" stroke-width="1.6"/><path d="M36 ${sep} H${w-36}" stroke="#77746a" stroke-dasharray="3 7" fill="none"/>`;
      el.append(shape);
      const stub=document.createElement('div');stub.className='ticket-stub-mobile';rectangle(stub,12,386,w-24,56);const f=.9;for(let i=0;i<Math.ceil((w-24)/(222*f));i++)stub.append(sprite('ticket-pattern',(w-24)-887*f-i*222*f,-70,900*f));const clippedStub=document.createElement('div');rectangle(clippedStub,0,0,w,h);clippedStub.style.clipPath=`path("${shape.querySelectorAll('path')[1].getAttribute('d')}")`;clippedStub.append(stub);el.append(clippedStub);
      // Match the earlier rules screen: subtitle 17, steps 14, same text color.
      const bodyScale=Math.min(15/26,(w-48)/(372*17/14)),headingScale=32/44;
      const layers=[['title',24,26,headingScale],['subtitle1',24,76,bodyScale*17/14],['subtitle60',24,100,bodyScale*17/14],['number1',24,140,bodyScale],['step1',54,140,bodyScale],['number2',24,186,bodyScale],['step2a',54,186,bodyScale],['step2b',54,209,bodyScale],['number3',24,252,bodyScale],['step3',54,252,bodyScale]];
      for(const [name,x,y,factor]of layers)el.append(sprite('ticket-'+name,x,y,assets['ticket-'+name].width*factor));
    }else setupTicket();
  }
  $('#primary').textContent='Поехали';
  if(ticketIntro.active){ticketIntro.layout(w,stageH);return;}
  const factor=Math.min(1,(viewport.clientWidth-28)/w,(viewport.clientHeight-32)/stageH);dialog.style.transform=`scale(${Math.max(.2,factor)})`;
}
function renderDialogSkin(mode){
  $('.dialog').classList.toggle('pause-dialog',mode==='paused');
  const ticket=mode==='ready'&&ready;$('.dialog').classList.toggle('ticket-dialog',ticket);$('#ticket-art').hidden=!ticket;
  $('#primary').removeAttribute('aria-label');$('.dialog').style.transform='';if(!ticket){$('.dialog').classList.remove('mobile-ticket');$('.dialog').style.width='';$('.dialog').style.height='';ticketLayoutKey='';}
  if(ticket){$('#primary').textContent='Поехали';$('#primary').setAttribute('aria-label','Поехали');fitTicket();}
}
function dialogElements(mode){
  $('#dialog-eyebrow').hidden=mode==='paused';
  $('#rules').hidden=mode!=='ready';$('#round-points').hidden=mode!=='finished';$('#load-status').hidden=ready;
  $('#secondary').hidden=mode!=='paused';$('#primary').disabled=!ready;
}
function showDialog(mode){
  if(mode==='ready'&&ready)ticketIntro.mount();else ticketIntro.hide();
  document.body.classList.toggle('is-intro',mode==='ready');
  dialogMode=mode;$('#overlay').hidden=false;scene.inert=true;dialogElements(mode);
  if(mode==='paused'){$('#dialog-eyebrow').textContent='Остановка по требованию';$('#dialog-title').textContent='Остановка по требованию';$('#dialog-description').textContent='Твой поднос и оставшееся время на месте.';$('#primary').textContent='Продолжить';}
  if(mode==='ready'){$('#dialog-eyebrow').textContent='ВкусВилл × РЖД';$('#dialog-title').textContent='Вкусного пути!';$('#dialog-description').textContent=`Собери обед для попутчика за ${duration} секунд.`;$('#primary').textContent='Поехали';sound.setMode('calm');}
  if(mode==='finished'){
    $('#dialog-eyebrow').textContent='Рейс завершён';$('#dialog-title').textContent='Билет до Сытово';
    $('#round-points').textContent=pointText(game.points);
    $('#dialog-description').textContent=game.score?'Попутного аппетита всем, кто в пути!':'Ещё один рейс — и всё получится.';
    $('#primary').textContent='Попробовать ещё раз';
  }
  renderDialogSkin(mode);
  if(mode==='ready'&&ready)ticketIntro.enter();
  requestAnimationFrame(()=>$('#primary').focus({preventScroll:true}));
}
function closeDialog(){ticketIntro.hide();document.body.classList.remove('is-intro');$('#overlay').hidden=true;scene.inert=false;}
function startRound({skipTraining=false}={}){
  resultScreen.hide();
  clearRoundLaunch();cancelDrag();clearFeedback();hideHint();guestSequence=shuffledGuests();game=new Game({duration:duration*1000,training:!skipTraining,tutorialComplete:skipTraining,thanksDuration:800});
  lastClock=performance.now();lastAction=0;lastPhase='';lastIndex=-1;lastSecond=-1;warned=false;$('#tray').style.transform=homeTransform();$('#tray').style.opacity='1';
  closeDialog();sound.setMode(skipTraining?'game':'calm');sound.unlock();game.start();updatePhase();if(skipTraining)showRoundLaunch();$('#pause').focus({preventScroll:true});
}
function pause(){syncClock();if(!game?.active)return;cancelDrag();if(game.pause()){scene.getAnimations({subtree:true}).forEach(a=>a.pause());sound.setMode('calm');updatePhase();}}
function resume(){if(game?.phase!=='paused')return;lastClock=performance.now();closeDialog();sound.setMode(game.training?'calm':'game');sound.unlock();game.resume();lastPhase=game.phase;scene.getAnimations({subtree:true}).forEach(a=>a.play());$('#pause').focus({preventScroll:true});}
function finish(){clearRoundLaunch();sound.setMode('calm');clearFeedback();save('tutorial-complete',game.tutorialComplete);closeDialog();scene.inert=true;resultScreen.setMuted(sound.muted);resultScreen.show({points:game.points});}
$('#primary').addEventListener('click',()=>{if(!ready){location.reload();return;}if(dialogMode==='paused')resume();else if(ticketIntro.active){sound.unlock();ticketIntro.leave(()=>startRound());}else startRound();});
$('#secondary').addEventListener('click',()=>{cancelDrag();game=new Game({duration:duration*1000});lastPhase='';lastIndex=-1;updatePhase();showDialog('ready');});
$('#pause').addEventListener('click',pause);
$('#sound').addEventListener('click',()=>{sound.setMuted(!sound.muted);if(!sound.muted)sound.unlock();renderSound();});
document.addEventListener('visibilitychange',()=>{if(document.hidden){pause();sound.pause();}else if(sound.ctx)sound.unlock();});
window.addEventListener('blur',()=>{if(game?.active)pause();sound.pause();});
window.addEventListener('focus',()=>{if(sound.ctx&&!document.hidden)sound.unlock();});
// Browsers permit sound after a gesture. The calm intro starts on first interaction.
document.addEventListener('pointerdown',()=>{if(game?.phase==='ready'||game?.phase==='finished')sound.unlock();},true);
document.addEventListener('keydown',e=>{if(['Enter',' '].includes(e.key)&&(game?.phase==='ready'||game?.phase==='finished'))sound.unlock();},true);

function sourceOf(el){
  const n=el?.closest('[data-drag]');if(!n)return null;
  if(game.isComplete){if(n.closest('#tray'))return {kind:'tray',from:'tray',el:$('#tray')};return null;}
  return {kind:n.dataset.drag,value:n.dataset.value,from:n.dataset.from||'supply',el:n};
}
function clearSelection(){selected?.el?.classList.remove('selected');selected=null;}
function returnTray(){const tray=$('#tray');tray.classList.remove('moving');tray.style.transition=reducedMotion?'none':'transform .24s cubic-bezier(.2,.7,.25,1)';tray.style.transform=homeTransform();}
function hideCue(){$('#drop-cue').style.display='none';$('#guest').classList.remove('target');}
function cancelDrag(){
  const pointer=candidate?.pointer;candidate=null;dragging=null;$('#drag-layer').replaceChildren();document.querySelectorAll('[data-dim]').forEach(n=>{n.style.opacity='';delete n.dataset.dim;});
  if(game?.phase!=='thanks'){deliveryAnimation?.cancel();deliveryAnimation=null;returnTray();}clearSelection();hideCue();if(pointer!==undefined&&scene.hasPointerCapture(pointer))scene.releasePointerCapture(pointer);
}
function releaseVisual(){dragging=null;$('#drag-layer').replaceChildren();document.querySelectorAll('[data-dim]').forEach(n=>{n.style.opacity='';delete n.dataset.dim;});hideCue();}
function trayDropTarget(src,p){
  const target=trayArea([0,0,680.8,257.6]);
  // Pointer-only selection supports keyboard/taps. Drags use the actual
  // visible footprint, so grabbing an edge does not change the drop rule.
  if(!src.w||!src.h)return inside(p,target);
  const left=p.x-src.w/2,top=p.y-src.h*.7;
  const overlapW=Math.max(0,Math.min(left+src.w,target[0]+target[2])-Math.max(left,target[0]));
  const overlapH=Math.max(0,Math.min(top+src.h,target[1]+target[3])-Math.max(top,target[1]));
  const coverage=overlapW*overlapH/(src.w*src.h);
  if(src.kind==='box')return coverage>=.5;
  // Catch a release just before the food reaches the tray, on every edge.
  // Measure the visible food, not its eventual compartment or the cursor alone.
  // This is only a landing test; holding the pointer never places food.
  const gapX=Math.max(target[0]-(left+src.w),left-(target[0]+target[2]),0);
  const gapY=Math.max(target[1]-(top+src.h),top-(target[1]+target[3]),0);
  let margin=32;
  if(src.value==='tea'&&src.from!=='tray'){
    // Tea starts across a larger empty stretch of counter on desktop.
    // Accept an early release on that approach without reaching its exact spot.
    // Cap the allowance by the source gap so short moves at the cup stay local.
    const source=stationBounds('tea');
    const sourceGapX=Math.max(target[0]-source[0]-source[2],source[0]-target[0]-target[2],0);
    const sourceGapY=Math.max(target[1]-source[1]-source[3],source[1]-target[1]-target[3],0);
    margin=Math.max(32,Math.min(96,Math.hypot(sourceGapX,sourceGapY)/2));
  }
  return near(p,target,margin)||Math.hypot(gapX,gapY)<=margin;
}
function validTarget(src,p){
  if(src.kind==='tray'){
    const start=src.origin,dx=start?p.x-start.x:0,dy=start?p.y-start.y:0;
    const guest=center(guestBounds()),towardX=start?guest.x-start.x:0,towardY=start?guest.y-start.y:0;
    const projected=start?(dx*towardX+dy*towardY)/Math.hypot(towardX,towardY):0;
    // Thresholds are screen pixels: the same short gesture works at every zoom/size.
    const approach=start&&Math.hypot(dx,dy)*scale>=14&&(projected*scale>=8||dy*scale<=-12);
    return near(p,guestBounds(),65)||(game.isComplete&&approach)?{guest:true}:null;
  }
  // Removing a placed object takes priority over magnetic placement. There is no need
  // to reach its supply: taking it outside its home area is enough.
  if(src.from==='tray'){
    const home=src.kind==='box'||!EXTRAS.includes(src.value)?boxBounds():trayBounds();
    const pulled=src.origin&&src.placedBounds&&Math.hypot(p.x-src.origin.x,p.y-src.origin.y)>24&&
      (src.placedBounds[0]+p.x-src.origin.x<home[0]-8||src.placedBounds[1]+p.y-src.origin.y<home[1]-8||
       src.placedBounds[0]+src.placedBounds[2]+p.x-src.origin.x>home[0]+home[2]+8||src.placedBounds[1]+src.placedBounds[3]+p.y-src.origin.y>home[1]+home[3]+8);
    if(pulled||!inside(p,home))return {remove:true,bounds:src.kind==='box'?boxStation(Number(src.value)):stationBounds(src.value)};
  }
  if(src.kind==='box')return trayDropTarget(src,p)?{box:true,bounds:boxBounds()}:null;
  // A generous shared drop area routes food to a compatible compartment automatically.
  // The halo also catches an early release just before the visible tray edge.
  if(EXTRAS.includes(src.value))return trayDropTarget(src,p)?{extra:true,bounds:trayArea(src.value==='tea'?[500,32,160,178]:[360,72,150,130])}:null;
  if(game.tray.box&&trayDropTarget(src,p))return boxSlot(src.value,p,src.from==='tray');
  return null;
}
function flyBack(src,p){
  const key=src.kind==='box'?'box'+src.value:src.value,a=assets[key];
  const b=src.kind==='box'?boxStation(Number(src.value)):stationBounds(src.value);
  const width=src.kind==='box'?280*layout.tray.s:Math.min(156*layout.tray.s,a.width*130*layout.tray.s/a.height),height=a.height*width/a.width;
  const el=sprite(key,0,0,width);el.classList.add('returning');$('#drag-layer').append(el);
  const at=q=>`translate(${q.x-width/2}px,${q.y-height/2}px)`;
  const animation=el.animate([{transform:at(p),opacity:1},{transform:at({x:b[0]+b[2]/2,y:b[1]+b[3]/2}),opacity:.25}],{duration:reducedMotion?1:260,easing:'cubic-bezier(.2,.7,.25,1)',fill:'forwards'});
  animation.finished.then(()=>el.remove(),()=>el.remove());
}
function snapPlaced(src,p){
  if(src.from==='tray')return;
  const el=src.kind==='box'?$('#tray .box-art'):$(`#tray .placed[data-value="${src.value}"]`);
  if(!el)return;
  const b=bounds(el),w=src.w||b[2],h=src.h||b[3];
  const x=(p.x-w/2-b[0])/layout.tray.s,y=(p.y-h*.7-b[1])/layout.tray.s;
  el.firstElementChild.animate([{transform:`translate(${x}px,${y}px) scale(${w/b[2]},${h/b[3]})`},{transform:'none'}],{duration:reducedMotion?1:320,easing:'cubic-bezier(.22,.7,.25,1)'});
}
function showCue(src,p){const target=validTarget(src,p);hideCue();if(!target)return;
  if(target.guest){$('#guest').classList.add('target');return;}
  const area=src.from==='tray'?target.bounds:trayArea([0,0,680.8,257.6]);
  rectangle($('#drop-cue'),...area);$('#drop-cue').classList.toggle('rejected',src.kind==='box'&&!target.remove&&Number(src.value)!==game.order.box);$('#drop-cue').style.display='block';
}
function commit(src,p){
  if(!game.canAssemble){returnTray();return;}
  const target=validTarget(src,p);
  if(src.kind==='tray'){
    if(!target?.guest){returnTray();return;}
    const result=game.serve();
    if(result.ok){sound.cue('success');save('tutorial-complete',true);updatePhase();}
    else{sound.cue('error');returnTray();if(result.reason==='order'){
      feedback(result.differences.box?'Проверь размер бокса':'В заказе что-то не совпало',true);
      $('#tray').dataset.boxError=String(result.differences.box);
      document.querySelectorAll('.order-item').forEach(n=>n.classList.toggle('incorrect',result.differences.missing.includes(n.dataset.item)));
    }}return;
  }
  if(!game.canModify)return;
  if(!target){
    if(src.kind==='food'&&!EXTRAS.includes(src.value)&&!game.tray.box&&near(p,trayBounds(),72))feedback('Сначала поставь бокс',true);
    if(src.from!=='tray')flyBack(src,p);return;
  }
  let result;
  const before=structuredClone(game.tray);
  const removedPositions=trayItems(before).map(item=>{const g=foodGeometry(item,before.sides.indexOf(item));return {item,p:trayPoint(g[0],g[1])};});
  if(target.remove)result=src.kind==='box'?game.removeBox():{ok:game.remove(src.value)};
  else if(src.kind==='box')result=game.placeBox(Number(src.value));
  else if(src.from==='tray'&&SIDES.includes(src.value)&&target.slot!==undefined){
    const old=game.tray.sides.indexOf(src.value);[game.tray.sides[old],game.tray.sides[target.slot]]=[game.tray.sides[target.slot],game.tray.sides[old]];result={ok:true};
  }else result=game.place(src.value,target.slot??0);
  if(result?.ok){
    clearFeedback();renderTray();sound.cue('place');
    if(target.remove){
      flyBack(src,p);
      for(const item of result.removed||[]){const old=removedPositions.find(x=>x.item===item);flyBack({kind:'food',value:item},old.p);}
    }else{
      snapPlaced(src,p);
      if(result.replaced&&result.replaced!==src.value){const old=removedPositions.find(x=>x.item===result.replaced);flyBack({kind:'food',value:result.replaced},old.p);}
    }
  }else if(result?.reason==='wrong-box'){
    flyBack(src,p);sound.cue('error');feedback(`Для этого заказа нужен бокс на ${game.order.box} отсека`,true);
  }else if(result?.reason==='already')feedback('Это уже на подносе');
}

scene.addEventListener('pointerdown',e=>{
  if(e.button!==0||!e.isPrimary||!game?.canAssemble||e.target.closest('.control'))return;
  // A new primary press starts a fresh gesture even if the browser lost the
  // previous release. Otherwise one interrupted drag can block later supplies.
  if(candidate)cancelDrag();
  const src=sourceOf(e.target),p=point(e);if(!src&&!selected)return;
  candidate={pointer:e.pointerId,start:p,source:src,originalTarget:e.target,moving:false};
  scene.setPointerCapture(e.pointerId);e.preventDefault();src?.el.focus?.({preventScroll:true});lastAction=game.elapsed;hideHint();hideIdleHint();
});
scene.addEventListener('pointermove',e=>{
  if(!candidate||candidate.sent||candidate.pointer!==e.pointerId)return;const p=point(e);
  if(!(e.buttons&1)){cancelDrag();return;}
  if(!candidate.moving&&Math.hypot(p.x-candidate.start.x,p.y-candidate.start.y)>8){
    const src=candidate.source||selected;if(!src)return;
    clearSelection();candidate.moving=true;dragging={...src,origin:candidate.start};
    if(src.from==='tray'){const r=src.el.getBoundingClientRect(),at=point({clientX:r.left,clientY:r.top});dragging.origin=candidate.start;dragging.placedBounds=[at.x,at.y,r.width/scale,r.height/scale];}
    if(src.kind==='tray'){
      $('#tray').classList.add('moving');$('#tray').style.transition='none';dragging.grab={x:candidate.start.x-layout.tray.x,y:candidate.start.y-layout.tray.y};
    }else{
      const key=src.kind==='box'?'box'+src.value:src.value;const a=assets[key],w=src.kind==='box'?280*layout.tray.s:Math.min(160*layout.tray.s,a.width*150*layout.tray.s/a.height);
      dragging.visual=sprite(key,0,0,w);dragging.w=w;dragging.h=a.height*w/a.width;$('#drag-layer').append(dragging.visual);
      if(src.from==='tray'){src.el.style.opacity='.25';src.el.dataset.dim='true';}
    }
  }
  if(!dragging)return;e.preventDefault();lastAction=game.elapsed;hideHint();hideIdleHint();
  if(dragging.kind==='tray'){
    const progress=Math.min(1,Math.max(0,(candidate.start.y-p.y)/200)),s=1-.32*progress;
    $('#tray').style.transform=`translate(${p.x-dragging.grab.x*s-layout.tray.x}px,${p.y-dragging.grab.y*s-layout.tray.y}px) scale(${layout.tray.s*s})`;
  }else{dragging.visual.style.transform=`translate(${p.x-dragging.w/2}px,${p.y-dragging.h*.7}px)`;}
  showCue(dragging,p);
  if(dragging.kind==='tray'&&game.phase==='playing'&&game.isComplete&&validTarget(dragging,p)?.guest){
    syncClock();const src=dragging;candidate.sent=true;releaseVisual();commit(src,p);lastAction=game.elapsed;
  }
});
function finishDrag(e){
  if(!candidate||candidate.pointer!==e.pointerId)return;syncClock();const c=candidate,p=point(e),src=dragging;candidate=null;
  if(scene.hasPointerCapture(e.pointerId))scene.releasePointerCapture(e.pointerId);
  if(c.sent){lastAction=game.elapsed;return;}
  if(!game.canAssemble){releaseVisual();returnTray();return;}
  if(c.moving&&src){releaseVisual();clearSelection();commit(src,p);}
  else handleTap(c.originalTarget,p);
  lastAction=game.elapsed;
}
window.addEventListener('pointerup',finishDrag);
window.addEventListener('pointercancel',e=>{if(candidate?.pointer===e.pointerId)cancelDrag();});
scene.addEventListener('lostpointercapture',e=>{
  if(candidate?.pointer!==e.pointerId)return;
  // Native mouse/trackpad input can report capture loss just before pointerup.
  // If the button is already released, finish the same drop exactly once.
  // Explicit pointer cancellation and capture loss while held still cancel.
  if(e.buttons===0)finishDrag(e);else cancelDrag();
});
scene.addEventListener('dragstart',e=>e.preventDefault());
function handleTap(el,p){
  const src=sourceOf(el);
  if(selected&&(!src||src.kind==='tray'||src.from==='tray'||selected.from==='tray')&&validTarget(selected,p)){
    const previous=selected;clearSelection();commit(previous,p);return;
  }
  if(src){const same=selected?.el===src.el;clearSelection();if(!same){selected=src;src.el.classList.add('selected');}}
  else clearSelection();
}
// Target can be selected with keyboard as well as dragged. No speed-dependent double click.
scene.addEventListener('keydown',e=>{
  if(e.key==='Escape'){e.preventDefault();e.stopPropagation();if(game?.phase==='paused')resume();else if(candidate||selected){cancelDrag();lastAction=game.elapsed;}else pause();return;}
  if(!['Enter',' '].includes(e.key)||!game?.canAssemble||e.target.closest('.control'))return;
  const r=e.target.getBoundingClientRect();e.preventDefault();syncClock();handleTap(e.target,point({clientX:r.x+r.width/2,clientY:r.y+r.height/2}));lastAction=game.elapsed;
});
$('#guest').addEventListener('click',e=>{
  if(selected?.kind==='tray'&&game?.phase==='playing'){const src=selected;clearSelection();syncClock();commit(src,center(guestBounds()));lastAction=game.elapsed;}
});
document.addEventListener('keydown',e=>{
  document.body.classList.remove('using-pointer');
  if(e.key==='Escape'&&game?.phase==='paused'){e.preventDefault();resume();}
  if(!$('#overlay').hidden&&e.key==='Tab'){
    const buttons=[...$('#overlay').querySelectorAll('button:not([disabled])')].filter(b=>!b.hidden&&b.getClientRects().length),first=buttons[0],last=buttons.at(-1);
    if(e.shiftKey&&document.activeElement===first){e.preventDefault();last?.focus();}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first?.focus();}
  }
});
document.addEventListener('pointerdown',()=>document.body.classList.add('using-pointer'),true);

function hideIdleHint(){document.querySelectorAll('.idle-hint').forEach(el=>el.classList.remove('idle-hint'));}
function updateIdleHint(){
  if(game?.phase!=='playing'||candidate||dragging||(feedbackUntil>game.elapsed&&$('#feedback').classList.contains('error'))||(!game.training&&game.elapsed-lastAction<3000)){hideIdleHint();return;}
  const next=game.nextAction();let el;
  if(next?.kind==='box')el=$(`#supplies [data-drag="box"][data-value="${next.value}"]`);
  if(next?.kind==='food')el=$(`#supplies [data-value="${next.value}"]`);
  if(next?.kind==='remove')el=$(`#tray .placed[data-value="${next.value}"]`);
  if(next?.kind==='serve')el=$('#tray');
  if(el&&!el.classList.contains('idle-hint')){hideIdleHint();el.classList.add('idle-hint');}
  if(!el)hideIdleHint();
}

function hideHint(){hintAnimation?.cancel();hintAnimation=null;hintKey='';$('#hint').style.display='none';$('#hint-label').style.display='none';}
function updateHint(){
  if(game?.phase!=='playing'||candidate||dragging||(feedbackUntil>game.elapsed&&$('#feedback').classList.contains('error'))||(!game.training&&game.elapsed-lastAction<3000)){if(hintKey)hideHint();return;}
  const h=game.nextAction();if(!h){hideHint();return;}const key=JSON.stringify(h);if(key===hintKey)return;hideHint();hintKey=key;
  let from,to,label;
  if(h.kind==='box'){from=center(boxStation(h.value));to=center(boxBounds());label=`Выбери бокс на ${h.value} отсека`;}
  if(h.kind==='food'){from=center(stationBounds(h.value));const g=foodGeometry(h.value,0);to=trayPoint(g[0],g[1]);const name={puree:'пюре',pasta:'макароны',cutlet:'котлету',sausage:'сосиски',vegetables:'овощи',tea:'чай',cake:'медовик'}[h.value];label=EXTRAS.includes(h.value)?'Поставь '+name+' на поднос':'Добавь '+name+' в бокс';}
  if(h.kind==='remove'){const g=foodGeometry(h.value,game.tray.sides.indexOf(h.value));from=trayPoint(g[0],g[1]);to=center(stationBounds(h.value));label='Убери лишнее с подноса';}
  if(h.kind==='serve'){from=trayPoint(620,210);to=center(guestBounds());label='Отдай поднос гостю';}
  from=[from.x,from.y];to=[to.x,to.y];
  $('#hint-label').textContent=label;$('#hint-label').style.display='flex';layoutGuideNote($('#hint-label'));$('#hint').style.display='block';
  if(reducedMotion){$('#hint').style.transform=`translate(${from[0]}px,${from[1]}px)`;return;}
  hintAnimation=$('#hint').animate([{transform:`translate(${from[0]}px,${from[1]}px)`,opacity:0},{transform:`translate(${from[0]}px,${from[1]}px)`,opacity:1,offset:.15},{transform:`translate(${to[0]}px,${to[1]}px)`,opacity:1,offset:.8},{transform:`translate(${to[0]}px,${to[1]}px)`,opacity:0}],{duration:1900,iterations:Infinity,easing:'ease-in-out'});
}

function resize(){
  const css=getComputedStyle(viewport),safe=key=>parseFloat(css.getPropertyValue('--safe-'+key))||0;
  const w=viewport.clientWidth-safe('left')-safe('right'),h=viewport.clientHeight-safe('top')-safe('bottom');
  const mobileInput=matchMedia('(pointer:coarse)').matches&&navigator.maxTouchPoints>0;
  const key=[w,h,safe('left'),safe('top'),mobileInput].join(':');if(sceneLaidOut&&key===sceneLayoutKey)return;
  sceneLayoutKey=key;if(candidate)cancelDrag();hideHint();
  Object.assign(scene.style,{left:safe('left')+'px',top:safe('top')+'px',width:w+'px',height:h+'px',transform:'none'});
  scale=1;layout=mobileInput&&window.innerWidth<=1100?createLayout(w,h,{mobile:true}):createFramedLayout(w,h);scene.dataset.layout=layout.portrait?'portrait':'landscape';scene.dataset.framed=String(!!layout.frameScale);$('#orientation').hidden=true;
  if(assets&&$('#scenery').children.length){layoutScene();sceneLaidOut=true;}
}
window.addEventListener('resize',()=>{resize();fitTicket();});window.visualViewport?.addEventListener('resize',()=>{resize();fitTicket();});
matchMedia('(pointer:coarse)').addEventListener('change',()=>{resize();fitTicket();});
new ResizeObserver(()=>{resize();fitTicket();}).observe(viewport);resize();

async function init(){
  let loadingFailed=false;
  try{
    const response=await fetch('./assets/manifest.json');if(!response.ok)throw new Error('manifest');assets=await response.json();
    let count=0;await Promise.all(Object.values(assets).map(a=>new Promise((resolve,reject)=>{
      const img=new Image();const timeout=setTimeout(()=>reject(new Error('timeout')),15000);
      img.onload=async()=>{clearTimeout(timeout);try{await img.decode();}catch{}count++;if(!loadingFailed)$('#load-status').textContent=`Собираем питательный состав… ${Math.round(count/Object.keys(assets).length*100)}%`;resolve();};img.onerror=()=>{clearTimeout(timeout);reject(new Error('asset'));};img.src=a.src;
    })));
    await Promise.all([document.fonts.load('500 48px Inter'),document.fonts.load('600 36px Inter'),ticketIntro.preload(),startScreen.preload()]);
    setupScene();game=new Game({duration:duration*1000});ready=true;lastClock=performance.now();updatePhase();scene.inert=true;startScreen.setReady();
    resize();fitTicket();
    requestAnimationFrame(frame);
  }catch(error){loadingFailed=true;startScreen.setError();$('#load-status').textContent='Не получилось загрузить рисунки. Попробуй ещё раз.';$('#primary').textContent='Повторить загрузку';$('#primary').disabled=false;console.error('Game assets could not load:',error);}
}
init();
