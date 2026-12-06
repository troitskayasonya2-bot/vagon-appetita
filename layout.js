const clamp=(a,v,b)=>Math.max(a,Math.min(v,b));
const ratio=230/340;
export function createLayout(w,h,{mobile=false}={}){
 const portrait=h>w,compact=h<560,phoneLandscape=mobile&&!portrait&&h<=500&&w<=1100,phonePortrait=mobile&&portrait&&w<600,phone=phonePortrait||phoneLandscape;
 const hud=portrait?(phone?58:w<600?112:118):(phoneLandscape?52:compact?56:clamp(72,h*.09,104));
 const cols=portrait?3:6,rows=portrait?2:1,gap=portrait?8:12,pad=portrait?12:16;
 const foodH=portrait?Math.min(Math.max(phonePortrait?120:0,h*(phonePortrait ? .22 : .25)),((w-pad*2-gap*2)/3)*ratio*2+28):phoneLandscape?clamp(72,h*.22,98):clamp(88,w/6*ratio+16,Math.min(190,h*.25));
 const workH=portrait?clamp(phonePortrait?160:176,h*.27,290):phoneLandscape?clamp(108,h*.34,164):clamp(108,h*.28,300);
 const foodY=h-foodH,workY=foodY-workH,stageH=workY-hud;
 const supplyCellW=(w-pad*2-gap*(cols-1))/cols,supplyCellH=(foodH-pad*2-gap*(rows-1))/rows;
 const foodKeys=['puree','pasta','cutlet','sausage','vegetables','cake'];
 const supplies=Object.fromEntries(foodKeys.map((key,i)=>[key,[pad+(i%cols)*(supplyCellW+gap),foodY+pad+Math.floor(i/cols)*(supplyCellH+gap),supplyCellW,supplyCellH]]));
 let tray,boxes,tea;
 if(portrait){
  const ts=Math.min((w-24)/680.8,(workH-(phonePortrait?64:80))/257.6,1.35),tw=680.8*ts,th=257.6*ts;
  tray={x:(w-tw)/2,y:foodY-th-8,s:ts};
  if(phonePortrait){
   const bw=Math.min(w*.275,118),bh=bw*370/500,teaBaseW=Math.min(w*.17,76),teaW=teaBaseW*1.3,teaH=teaW*380/320;
   const gap=16,rowW=bw*2+teaBaseW+gap*2,rowX=(w-rowW)/2,rowBottom=tray.y-18;
   boxes={2:[rowX,rowBottom-bh+12,bw,bh],3:[rowX+bw+gap,rowBottom-bh+12,bw,bh]};
   const teaX=rowX+bw*2+gap*2-(teaW-teaBaseW)*80.85/176;
   tea=[teaX,rowBottom-teaH,teaW,teaH];
  }else{
   const bw=clamp(72,w*.235,112),bh=bw*370/500;
   boxes={2:[12,workY+5,bw,bh],3:[24+bw,workY+5,bw,bh]};
   const teaW=Math.min(76,workH*.34);tea=[w-teaW-12,workY+1,teaW,teaW*380/320];
  }
 }else{
  const ts=Math.min((w*.56)/680.8,(workH-(phoneLandscape?8:18))/257.6,1.35),tw=680.8*ts,th=257.6*ts;
  tray={x:w*.56-tw/2,y:workY+(workH-th)/2,s:ts};
  const bw=Math.min(w*(phoneLandscape ? .115 : .153),(workH-20)*500/370,230),bh=bw*370/500;
  boxes={2:[12,workY+(workH-bh)/2,bw,bh],3:[24+bw,workY+(workH-bh)/2,bw,bh]};
  const teaW=Math.min(w*.11,(workH-12)*320/380,176);tea=[w-teaW-24,workY+(workH-teaW*380/320)/2,teaW,teaW*380/320];
 }
 const guestH=portrait?(phonePortrait?w*(h<650 ? .76 : .82)*517/528:Math.min(w*.53*517/528,stageH)):phoneLandscape?Math.min(250,h*.55):Math.max(100,Math.min(stageH+8,560)),guestW=guestH*528/517;
 const guest=portrait?(phonePortrait?[(w-guestW)/2,Math.max(hud+8+(h<650?76:90)+18,workY-guestH+12),guestW,guestH]:[Math.max(-12,w*.015),workY-guestH+12,guestW,guestH]):phoneLandscape?[w*.16,hud+6,guestW,guestH]:[w*.18,workY-guestH+12,guestW,guestH];
 const order=portrait?(phonePortrait?{x:12,y:hud+8,w:w-24,available:h<650?76:90}:{x:w*.55,y:hud+8,w:w*.43-10,available:stageH-16}):{x:w*.45,y:hud+Math.min(52,stageH*.1),w:Math.min(w*.51-24,700),available:stageH-Math.min(52,stageH*.1)-12};
 return {w,h,portrait,compact,phoneLandscape,phone,hud,foodY,foodH,workY,workH,stageH,supplies,tray,boxes,tea,guest,order};
}
