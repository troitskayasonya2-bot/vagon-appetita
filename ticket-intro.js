// The cashier scene owns only the ready-screen animation, never game input.
export function createTicketIntro({overlay,dialog,button,reducedMotion,onMotion=()=>{}}){
  const home=overlay.parentElement,clip=document.createElement('div'),motion=document.createElement('div');
  clip.className='ticket-clip';motion.className='ticket-motion';clip.append(motion);
  const background=new Image();background.src='./assets/ticket-office-background.png';
  let state='hidden',generation=0,animation=null;
  const setState=value=>{state=value;overlay.dataset.ticketState=value;};
  const animate=async(frames,options)=>{
    animation=motion.animate(frames,{...options,fill:'both'});
    try{await animation.finished;return true;}catch{return false;}
  };
  return {
    get active(){return state!=='hidden';},
    preload(){return background.decode().catch(()=>{});},
    mount(){
      if(state!=='hidden')return;
      generation++;setState('mounted');
      document.body.append(overlay);overlay.classList.add('office-mode');
      overlay.append(clip);motion.append(dialog);button.disabled=true;
    },
    layout(w,h){
      const width=overlay.clientWidth,height=overlay.clientHeight,portrait=height>width;
      const factor=Math.min(portrait?1:1.5,width*(portrait?.90:.70)/w,height*.66/h);
      dialog.style.transform=`scale(${factor})`;
      motion.style.width=w*factor+'px';motion.style.height=h*factor+'px';
      motion.style.left=(width-w*factor)/2+'px';
      motion.style.top=Math.min(height*.045,36)+'px';
      overlay.classList.toggle('office-portrait',portrait);
    },
    async enter(){
      if(state!=='mounted')return;
      const token=generation;setState('entering');button.disabled=true;
      onMotion('in',reducedMotion?0:.2);
      const done=await animate([
        {transform:'translateY(calc(-100% - 60px))',filter:'drop-shadow(0 1px 2px #302b2920)'},
        {transform:'translateY(0)',filter:'drop-shadow(0 10px 9px #302b292b)'}
      ],{duration:reducedMotion?1:1250,delay:reducedMotion?0:200,easing:'cubic-bezier(.22,.65,.25,1)'});
      if(!done||token!==generation)return;
      setState('waiting');button.disabled=false;button.focus({preventScroll:true});
    },
    async leave(onStart){
      if(state!=='waiting')return;
      const token=generation;setState('leaving');button.disabled=true;onMotion('out');
      const done=await animate([
        {transform:'translateY(0)',opacity:1},
        {transform:'translateY(100vh)',opacity:1}
      ],{duration:reducedMotion?1:760,easing:'cubic-bezier(.42,0,.65,1)'});
      if(!done||token!==generation)return;
      setState('departing');
      // Keep the existing transition to the training guest after the ticket slides away.
      await new Promise(resolve=>setTimeout(resolve,reducedMotion?0:820));
      if(token!==generation)return;
      onStart();
    },
    hide(){
      if(state==='hidden')return;
      generation++;animation?.cancel();animation=null;
      overlay.prepend(dialog);clip.remove();home.append(overlay);
      overlay.classList.remove('office-mode','office-portrait');setState('hidden');
    }
  };
}
