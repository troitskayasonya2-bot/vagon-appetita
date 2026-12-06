import {screenSoundSize,setScreenSound} from './sound-control.js';
// The approved Figma poster is a separate entry screen. Its coordinates never
// participate in game layout, pointer capture, magnetic placement or delivery.
export function createStartScreen({root,viewport,onStart,onToggleSound,reducedMotion,muted}) {
  const canvas=root.querySelector('.start-canvas'),button=root.querySelector('#start-play');
  const status=root.querySelector('#start-status'),speaker=root.querySelector('#start-sound');
  const veil=document.querySelector('#start-transition');
  let state='loading';
  const ratio={napkin:450/420,lunch:522/555,tea:495/406,cake:392/546,logos:84/340,title:368/972};
  function layout(){
    if(root.hidden)return;
    const w=canvas.clientWidth,h=canvas.clientHeight;
    const phone=w<=600&&h>w,tablet=h>w&&!phone,landscape=h<=550&&w>h;
    root.dataset.startLayout=phone?'phone':tablet?'tablet':landscape?'landscape':'desktop';
    const put=(selector,x,y,width,height)=>Object.assign(canvas.querySelector(selector).style,{left:x+'px',top:y+'px',width:width+'px',height:height+'px'});
    const art=(name,x,y,width)=>put(name==='logos'?'.start-logos':name==='title'?'#start-title':'.start-'+name,x,y,width,width*ratio[name]);
    const text=(selector,y,size,lines=1)=>{put(selector,0,y,w,size*1.25*lines);canvas.querySelector(selector).style.fontSize=size+'px';};
    const sound=(x,y,size)=>{size=screenSoundSize();const hit=Math.max(44,size);put('#start-sound',Math.min(w-hit,x-(hit-size)/2),Math.max(0,y-(hit-size)/2),hit,hit);speaker.style.setProperty('--sound-art',size+'px');};
    const cta=(y,width,height,size)=>{put('#start-play',(w-width)/2,y,width,height);button.style.fontSize=size+'px';button.style.borderRadius=height*.26+'px';put('#start-status',12,y+height+12,w-24,36);};
    if(phone){
      // Interpolate the two approved phone compositions, including their line breaks.
      const t=Math.max(0,Math.min(1,(h/w-568/320)/(844/390-568/320)));
      const lerp=(a,b)=>a+(b-a)*t,rw=lerp(320,390),rh=lerp(568,844),s=Math.min(w/rw,h/rh),ox=(w-rw*s)/2,oy=(h-rh*s)/2;
      const a=(name,x,y,width)=>art(name,ox+x*s,oy+y*s,width*s);
      a('napkin',lerp(-60,-75),-oy/s,lerp(110,165));
      a('tea',lerp(222,265),lerp(43,88),lerp(110,150));
      a('lunch',lerp(-22,-25),lerp(480,650),lerp(175,225));
      a('cake',lerp(168,200),lerp(504,690),lerp(175,220));
      const logo=lerp(190,220);a('logos',(rw-logo)/2,lerp(13,24),logo);
      a('title',16,lerp(184,270),rw-32);
      sound(w-lerp(44,44)*s,oy+lerp(18,29)*s,lerp(27,32)*s);
      text('.start-tagline',oy+lerp(309,431)*s,lerp(15.96,19)*s,2);
      text('.start-description',oy+lerp(359,494)*s,lerp(14.28,17)*s,2);
      cta(oy+lerp(415,571)*s,lerp(208,238)*s,lerp(52,60)*s,lerp(24,27)*s);
    }else if(tablet){
      const s=Math.min(w/834,h/1194),oy=(h-1194*s)/2;
      art('napkin',-40*s,0,270*s);art('tea',w-235*s,oy+60*s,235*s);
      art('lunch',-25*s,h-350*s,420*s);art('cake',w-370*s,h-257*s,370*s);
      art('logos',(w-300*s)/2,oy+32*s,300*s);sound(w-64*s,oy+35*s,40*s);
      art('title',(w-720*s)/2,oy+318*s,720*s);
      text('.start-tagline',oy+636*s,28.16*s);text('.start-description',oy+674.2*s,28.16*s);
      cta(oy+777*s,360*s,88*s,38*s);
    }else if(landscape){
      const s=Math.min(w/844,h/390),oy=(h-390*s)/2;
      art('napkin',-30*s,0,190*s);art('tea',w-129*s,oy+65*s,155*s);
      art('lunch',-30*s,h-200*s,250*s);art('cake',w-189*s,h-140*s,220*s);
      art('logos',(w-180*s)/2,oy+10*s,180*s);sound(w-54*s,oy+20*s,32*s);
      art('title',(w-450*s)/2,oy+71*s,450*s);
      text('.start-tagline',oy+248*s,16*s);text('.start-description',oy+270*s,16*s);
      cta(oy+314*s,238*s,52*s,26*s);
    }else{
      const s=Math.min(w/1586,h/992),oy=(h-992*s)/2;
      art('napkin',0,0,420*s);art('tea',w-406*s,oy+35*s,406*s);
      art('lunch',0,h-522*s,555*s);art('cake',w-546*s,h-392*s,546*s);
      art('logos',w/2-170*s,oy+43*s,340*s);sound(w-91*s,oy+27*s,58*s);
      art('title',w/2-499*s,oy+185*s,972*s);
      text('.start-tagline',oy+573*s,32*s);text('.start-description',oy+614*s,32*s);
      cta(oy+710*s,448*s,110*s,48*s);
    }
  }
  const observer=new ResizeObserver(layout);observer.observe(canvas);layout();
  const setMuted=value=>setScreenSound(speaker,value);
  setMuted(muted);speaker.addEventListener('click',onToggleSound);
  button.addEventListener('click',async()=>{
    if(state==='error'){location.reload();return;}
    if(state!=='ready')return;
    state='leaving';button.disabled=true;root.inert=true;veil.hidden=false;
    await veil.animate([{opacity:0},{opacity:1}],{duration:reducedMotion?0:220,fill:'forwards'}).finished;
    root.hidden=true;document.body.classList.remove('is-splash');viewport.inert=false;observer.disconnect();
    onStart();
    await veil.animate([{opacity:1},{opacity:0}],{duration:reducedMotion?0:260,fill:'forwards'}).finished;
    veil.hidden=true;state='hidden';
  });
  return {
    setMuted,
    setReady(){state='ready';button.disabled=false;status.hidden=true;},
    setError(){state='error';button.disabled=false;button.textContent='Повторить';status.textContent='Не удалось загрузить игру. Попробуй ещё раз.';status.hidden=false;},
    preload(){return Promise.all([...root.querySelectorAll('img')].map(img=>img.decode()));},
  };
}
