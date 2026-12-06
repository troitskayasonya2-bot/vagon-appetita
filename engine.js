/** Pure game rules. All durations are milliseconds; no DOM or frame-rate assumptions. */
export const BASES = ['puree', 'pasta'];
export const SIDES = ['cutlet', 'sausage', 'vegetables'];
export const EXTRAS = ['tea', 'cake'];
export const LABELS = {puree:'Пюре', pasta:'Макароны', cutlet:'Котлета', sausage:'Сосиски', vegetables:'Овощи', tea:'Чай', cake:'Медовик'};
export const emptyTray = () => ({box:0, base:null, sides:[], tea:false, cake:false});

export function makeOrder(index, random = Math.random) {
  if (index === 0) return {box:2, base:'puree', sides:['cutlet'], tea:true, cake:false};
  const pick = list => list[Math.min(list.length - 1, Math.floor(random()*list.length))];
  if (index === 1) return {box:2, base:'pasta', sides:[pick(['sausage','vegetables'])], tea:random()<0.5, cake:false};
  const box = index === 2 || random()<0.65 ? 3 : 2;
  const pool = [...SIDES], sides = [];
  for(let i=0;i<box-1;i++) {
    const side=pick(pool); sides.push(side); pool.splice(pool.indexOf(side),1);
  }
  // At guest 3 introduce the larger box before stacking both extras.
  const extra = index === 2 ? pick(['tea','cake','none']) : pick(['tea','cake','both','none']);
  return {box, base:pick(BASES), sides, tea:extra==='tea'||extra==='both', cake:extra==='cake'||extra==='both'};
}

export const orderItems = order => [order.base, ...order.sides, ...(order.cake?['cake']:[]), ...(order.tea?['tea']:[])];
export const trayItems = tray => [tray.base, ...tray.sides, ...(tray.cake?['cake']:[]), ...(tray.tea?['tea']:[])].filter(Boolean);
export function differences(order,tray) {
  const want=orderItems(order), have=trayItems(tray);
  return {box:order.box!==tray.box, missing:want.filter(x=>!have.includes(x)), extra:have.filter(x=>!want.includes(x)),
    duplicate:new Set(have).size!==have.length};
}
export function matches(order,tray) {
  const d=differences(order,tray);
  return !d.box&&!d.missing.length&&!d.extra.length&&!d.duplicate && tray.sides.filter(Boolean).length===order.box-1;
}

export class Game {
  constructor({duration=60000, random=Math.random, tutorialComplete=false, training=false, thanksDuration=560}={}) {
    this.duration=duration; this.random=random; this.tutorialComplete=tutorialComplete;
    // elapsed keeps gestures, inactivity and animation time monotonic during practice.
    // Only roundElapsed controls the sixty-second competition clock.
    this.training=training; this.roundElapsed=0;
    this.thanksDuration=thanksDuration;
    this.phase='ready'; this.elapsed=0; this.score=0; this.index=0;
    this.points=0; this.lastAward=0; this.orderStartedAt=0; this.wrongDelivery=false;
    this.tray=emptyTray(); this.order=makeOrder(0,random); this.transition=0; this.beforePause=null;
  }
  get remaining(){return Math.max(0,this.duration-this.roundElapsed);}
  get active(){return ['arriving','playing','thanks','leaving'].includes(this.phase);}
  get canAssemble(){return this.phase==='playing'||this.phase==='arriving';}
  get isComplete(){return matches(this.order,this.tray);}
  get canModify(){return this.canAssemble&&!this.isComplete;}
  get showTutorial(){return this.index===0&&!this.tutorialComplete&&this.phase==='playing';}
  start(){if(this.phase!=='ready')return false;if(this.index!==0)this.training=false;this.phase='arriving';this.transition=420;return true;}
  advance(ms) {
    if(!this.active||!Number.isFinite(ms)||ms<=0)return;
    this.elapsed+=this.training?ms:Math.min(ms,this.remaining);
    if(!this.training)this.roundElapsed=Math.min(this.duration,this.roundElapsed+ms);
    if(!this.remaining){this.phase='finished';this.transition=0;return;}
    if(this.phase==='playing')return;
    this.transition-=ms;
    while(this.transition<=0&&this.phase!=='playing') {
      if(this.phase==='arriving'){
        this.orderStartedAt=this.elapsed+this.transition;
        this.phase='playing';this.transition=0;
      }
      else if(this.phase==='thanks'){
        // Finish the practice farewell before starting the timed round once,
        // accounting for any part of this frame after the farewell.
        if(this.training){
          this.training=false;this.roundElapsed=Math.min(this.duration,Math.max(0,-this.transition));
          if(!this.remaining){this.phase='finished';this.transition=0;return;}
        }
        this.phase='leaving';this.transition+=420;
      }
      else if(this.phase==='leaving'){
        this.index++;this.order=makeOrder(this.index,this.random);this.tray=emptyTray();
        this.wrongDelivery=false;
        this.phase='arriving';this.transition+=420;
      }
    }
  }
  pause(){if(!this.active)return false;this.beforePause=this.phase;this.phase='paused';return true;}
  resume(){if(this.phase!=='paused')return false;this.phase=this.beforePause;this.beforePause=null;return true;}
  placeBox(size) {
    if(!this.canAssemble||![2,3].includes(size))return {ok:false};
    if(size!==this.order.box)return {ok:false,reason:'wrong-box'};
    if(this.isComplete)return {ok:false,reason:'complete'};
    const removed=this.tray.sides.slice(size-1).filter(Boolean);
    this.tray.box=size;this.tray.sides=this.tray.sides.slice(0,size-1);
    while(this.tray.sides.length<size-1)this.tray.sides.push(null);
    return {ok:true,removed};
  }
  place(item,slot=0) {
    if(!this.canModify)return {ok:false,reason:this.isComplete?'complete':'inactive'};
    if(EXTRAS.includes(item)){
      if(this.tray[item])return {ok:false,reason:'already'};
      this.tray[item]=true;return {ok:true};
    }
    if(!this.tray.box)return {ok:false,reason:'box'};
    if(BASES.includes(item)){
      const replaced=this.tray.base;this.tray.base=item;return {ok:true,replaced};
    }
    if(SIDES.includes(item)&&Number.isInteger(slot)&&slot>=0&&slot<this.tray.box-1){
      if(this.tray.sides.includes(item))return {ok:false,reason:'already',slot:this.tray.sides.indexOf(item)};
      const replaced=this.tray.sides[slot];this.tray.sides[slot]=item;return {ok:true,replaced};
    }
    return {ok:false};
  }
  removeBox(){
    if(!this.canModify||!this.tray.box)return {ok:false};
    const removed=[this.tray.base,...this.tray.sides].filter(Boolean);
    this.tray.box=0;this.tray.base=null;this.tray.sides=[];
    return {ok:true,removed};
  }
  remove(item){
    if(!this.canModify)return false;
    if(this.tray.base===item){this.tray.base=null;return true;}
    const slot=this.tray.sides.indexOf(item);
    if(slot>=0){this.tray.sides[slot]=null;return true;}
    if(EXTRAS.includes(item)&&this.tray[item]){this.tray[item]=false;return true;}
    return false;
  }
  serve(){
    if(this.phase!=='playing'||!this.remaining)return {ok:false,reason:'inactive'};
    if(!matches(this.order,this.tray)){
      this.wrongDelivery=true;
      return {ok:false,reason:'order',differences:differences(this.order,this.tray)};
    }
    const orderTime=this.elapsed-this.orderStartedAt;
    const speedBonus=orderTime<=5000?25:orderTime<=8000?10:0;
    const accuracyBonus=this.wrongDelivery?0:25;
    this.lastAward=this.training?0:100+accuracyBonus+speedBonus;
    this.points+=this.lastAward;
    if(!this.training)this.score++;
    this.tutorialComplete=true;this.phase='thanks';this.transition=this.thanksDuration;
    return {ok:true};
  }
  nextAction(){
    if(!this.canAssemble)return null;
    if(this.tray.box!==this.order.box)return {kind:'box',value:this.order.box};
    if(this.tray.base!==this.order.base)return {kind:'food',value:this.order.base};
    for(const item of this.order.sides)if(!this.tray.sides.includes(item))return {kind:'food',value:item};
    for(const item of EXTRAS)if(this.order[item]&&!this.tray[item])return {kind:'food',value:item};
    const extra=trayItems(this.tray).find(x=>!orderItems(this.order).includes(x));
    if(extra)return {kind:'remove',value:extra};
    return {kind:'serve'};
  }
  nextHint(){return this.showTutorial?this.nextAction():null;}
}
