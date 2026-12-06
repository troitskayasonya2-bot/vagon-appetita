import {createLayout} from './layout.js';

// The board keeps one composition. Project its geometry into CSS pixels so
// the approved pointer handlers and magnetic tolerances stay in screen pixels.
export function createFramedLayout(w,h){
 const base=createLayout(1600,1000),k=Math.min(w/1600,h/1000);
 const rect=b=>b.map(n=>n*k),mapRects=group=>Object.fromEntries(Object.entries(group).map(([key,b])=>[key,rect(b)]));
 return {...base,w,h,frameScale:k,frameDesign:base,
  hud:base.hud*k,foodY:base.foodY*k,foodH:base.foodH*k,workY:base.workY*k,workH:base.workH*k,stageH:base.stageH*k,
  supplies:mapRects(base.supplies),boxes:mapRects(base.boxes),tea:rect(base.tea),guest:rect(base.guest),
  tray:{x:base.tray.x*k,y:base.tray.y*k,s:base.tray.s*k},
  order:Object.fromEntries(Object.entries(base.order).map(([key,n])=>[key,n*k]))};
}
