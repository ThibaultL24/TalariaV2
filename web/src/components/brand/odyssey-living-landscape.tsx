import { useEffect, useRef, useState } from "react";
import { useI18n } from "@/lib/i18n";
import { BRAND_HERO_DAY, BRAND_HERO_NIGHT } from "@/components/brand/brand-assets";
import { useThemeStore } from "@/stores/theme-store";

const W = 1024, H = 576;
const DURATION = 3200;
const clamp = (x: number) => Math.max(0, Math.min(1, x));
const smooth = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
type Ctx = CanvasRenderingContext2D;
function surface() {
  const c = document.createElement("canvas");
  c.width = W; c.height = H;
  return c;
}
function load(src: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}
function glow(g: Ctx, x: number, y: number, r: number, color: string, alpha: number) {
  if (alpha <= 0) return;
  g.save();
  g.globalAlpha = clamp(alpha);
  const grad = g.createRadialGradient(x, y, 0, x, y, r);
  grad.addColorStop(0, color);
  grad.addColorStop(.38, color);
  grad.addColorStop(1, "transparent");
  g.fillStyle = grad;
  g.fillRect(x-r,y-r,r*2,r*2);
  g.restore();
}
// Replace the baked-in moon with nearby clean sky using a feathered patch.
// The original assets themselves are not modified.
function cleanMoon(img: HTMLImageElement) {
  const c = surface(), g = c.getContext("2d")!;
  g.drawImage(img, 0, 0, W, H);
  const patch = document.createElement("canvas");
  patch.width = patch.height = 124;
  const p = patch.getContext("2d")!;
  p.drawImage(img, 702, 34, 124, 124, 0, 0, 124, 124);
  p.globalCompositeOperation = "destination-in";
  const m = p.createRadialGradient(62,62,18,62,62,62);
  m.addColorStop(0,"#fff"); m.addColorStop(.45,"#fff"); m.addColorStop(1,"transparent");
  p.fillStyle=m; p.fillRect(0,0,124,124);
  g.drawImage(patch,774,34);
  return c;
}
// Retain the pale daylight glow but soften the bright baked sun disk.
// A separately drawn sun then travels down behind the fixed ridge.
function cleanSun(img: HTMLImageElement) {
  const c=surface(), g=c.getContext("2d")!;
  g.drawImage(img,0,0,W,H);
  const p=document.createElement("canvas"); p.width=p.height=116;
  const x=p.getContext("2d")!;
  x.drawImage(img,842,4,116,116,0,0,116,116);
  x.globalCompositeOperation="destination-in";
  const m=x.createRadialGradient(58,58,14,58,58,58);
  m.addColorStop(0,"#fff");m.addColorStop(.45,"#fff");m.addColorStop(1,"transparent");
  x.fillStyle=m;x.fillRect(0,0,116,116);
  g.drawImage(p,893,-10);
  return c;
}
function seaMask() {
  const c=surface(),g=c.getContext("2d")!;
  // Conservative offshore polygon, avoids cliffs, near-shore rocks and islands.
  const path=new Path2D("M0 267 L1024 267 L975 270 947 297 908 335 877 354 840 370 790 376 748 381 696 402 669 419 720 425 764 446 801 455 792 470 750 484 708 492 670 510 630 525 590 541 540 559 511 576 H0Z");
  g.fillStyle="#fff"; g.fill(path);
  // Fade horizon and shore boundaries to prevent seams.
  g.globalCompositeOperation="destination-in";
  const v=g.createLinearGradient(0,267,0,303);
  v.addColorStop(0,"transparent");v.addColorStop(1,"#fff");
  g.fillStyle=v;g.fillRect(0,0,W,H);
  g.globalCompositeOperation="destination-out";
  for(const [x,y,rx,ry] of [[615,407,21,12],[648,405,15,12],[825,456,24,23]]) {
    g.beginPath();g.ellipse(x,y,rx,ry,0,0,Math.PI*2);g.fillStyle="#fff";g.fill();
  }
  return c;
}
const stars=Array.from({length:66},(_,i)=>({
  x:40+(i*137.51)%946,y:10+(i*67.37)%158,r:.45+(i%5)*.19,phase:i*2.39
}));
const clouds=[
  {x:570,y:110,w:122,h:14,opacity:.14,period:76},
  {x:810,y:135,w:154,h:17,opacity:.18,period:95},
  {x:340,y:87,w:115,h:11,opacity:.10,period:108},
  {x:958,y:177,w:100,h:9,opacity:.13,period:83}
];
function cloud(g:Ctx,x:number,y:number,w:number,h:number,alpha:number){
  g.save();g.globalAlpha=alpha;g.translate(x,y);g.scale(w,h);
  const m=g.createRadialGradient(0,0,0,0,0,1);
  m.addColorStop(0,"rgba(255,244,220,.7)");m.addColorStop(.5,"rgba(255,249,235,.35)");m.addColorStop(1,"rgba(255,255,255,0)");
  g.fillStyle=m;
  // Overlapping wisps rather than cartoon-shaped clouds.
  for(let i=0;i<5;i++){g.save();g.translate((i-2)*.24,Math.sin(i*1.7)*.23);g.scale(.52+i%2*.18,.55+i%3*.13);g.fillRect(-1,-1,2,2);g.restore();}
  g.restore();
}

/** One continuous landscape, driven by existing theme store; no API or global CSS changes. */
export function OdysseyLivingLandscape(){
  const {locale}=useI18n();
  const theme=useThemeStore(s=>s.theme);
  const canvas=useRef<HTMLCanvasElement>(null);
  const target=useRef(theme==="dark"?1:0);
  const stop=useRef(window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  const [paused,setPaused]=useState(false);
  const [reduced,setReduced]=useState(()=>window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  const [ready,setReady]=useState(false);
  useEffect(()=>{target.current=theme==="dark"?1:0;},[theme]);
  useEffect(()=>{stop.current=paused||reduced;},[paused,reduced]);
  useEffect(()=>{
    const m=window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync=()=>setReduced(m.matches);
    m.addEventListener("change",sync);sync();
    return()=>m.removeEventListener("change",sync);
  },[]);
  useEffect(()=>{
    let cancelled=false,frame=0,visible=true;
    const c=canvas.current;
    const g=c?.getContext("2d",{alpha:false});
    if(!c||!g)return;
    const obs=new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;});
    obs.observe(c);
    Promise.all([load(BRAND_HERO_DAY),load(BRAND_HERO_NIGHT)]).then(([dayImg,nightImg])=>{
      if(cancelled)return;
      const day=cleanSun(dayImg),night=cleanMoon(nightImg);
      const base=surface(),b=base.getContext("2d")!;
      const sea=surface(),s=sea.getContext("2d")!;
      const mask=seaMask();
      let progress=target.current,from=progress,to=progress,started=0,clock=0,last=0,painted=false,lastPaused=false;
      const draw=(now:number)=>{
        if(cancelled)return;
        frame=requestAnimationFrame(draw);
        if(!visible||document.hidden){last=0;return;}
        if(last&&now-last<32)return;
        if(painted&&stop.current&&lastPaused&&to===target.current)return;
        const dt=last?Math.min(100,now-last):0;last=now;
        painted=true;lastPaused=stop.current;
        if(!stop.current)clock+=dt;
        if(to!==target.current){from=progress;to=target.current;started=now;}
        if(stop.current)progress=to;
        else progress=from+(to-from)*smooth(0,1,(now-started)/DURATION);
        const t=clock/1000,n=progress;
        // The photographic landscape remains at exactly the same coordinates.
        const dark=smooth(.15,.83,n);
        b.globalAlpha=1;b.drawImage(day,0,0);
        b.globalAlpha=dark;b.drawImage(night,0,0);b.globalAlpha=1;
        g.drawImage(base,0,0);
        // Amber twilight at mid-transition, not a blanket opacity fade.
        const twilight=Math.sin(n*Math.PI)**2;
        g.save();g.globalCompositeOperation="screen";
        const dusk=g.createRadialGradient(907,215,5,907,215,360);
        dusk.addColorStop(0,"rgba(255,128,55,.48)");dusk.addColorStop(.48,"rgba(221,101,55,.12)");dusk.addColorStop(1,"transparent");
        g.globalAlpha=twilight*.72;g.fillStyle=dusk;g.fillRect(0,0,W,H);g.restore();
        // Sky is clipped at the ridge. Sun sinks behind terrain, never over the sea.
        g.save();g.clip(new Path2D("M0 0 H1024 V194 L975 190 940 186 905 197 865 213 829 208 790 215 741 220 680 221 612 229 550 219 500 215 448 224 393 222 335 231 280 229 220 232 160 219 99 208 35 213 0 211Z"));
        const sunY=47+187*smooth(0,.66,n),sunX=951-48*smooth(0,.66,n);
        const sunA=1-smooth(.54,.72,n);
        glow(g,sunX,sunY,105,"rgba(255,177,73,.23)",sunA);
        glow(g,sunX,sunY,44,"rgba(255,218,141,.30)",sunA);
        g.globalAlpha=sunA;g.fillStyle=n>.22?"#ffd38e":"#fff7d9";g.beginPath();g.arc(sunX,sunY,13.5,0,Math.PI*2);g.fill();g.globalAlpha=1;
        for(const v of clouds){
          const drift=60+60*Math.sin(t*2*Math.PI/v.period);
          cloud(g,v.x+drift-60,v.y,v.w,v.h,v.opacity*(1-smooth(.34,.75,n))*(.8+.2*Math.sin(t*.16+v.x)));
        }
        const starA=smooth(.52,.96,n);
        for(const a of stars){
          g.globalAlpha=starA*(.24+.52*(.5+.5*Math.sin(t*.8+a.phase)));
          g.fillStyle="#f1e7d5";g.beginPath();g.arc(a.x,a.y,a.r,0,Math.PI*2);g.fill();
        }
        g.globalAlpha=1;
        const moonA=smooth(.62,.95,n),my=96+145*(1-smooth(.55,1,n));
        glow(g,836,my,46,"rgba(255,203,113,.14)",moonA);
        if(moonA>0){
          g.save();g.globalAlpha=moonA;g.beginPath();g.arc(836,my,14.4,0,Math.PI*2);g.clip();
          g.drawImage(nightImg,820,80,32,32,820,my-16,32,32);g.restore();
        }
        // Rare shooting stars: brief streaks in two staggered 23-second cycles.
        if(!stop.current){
          for(let k=0;k<2;k++){
            const phase=(t+5+k*11.7)%23;
            if(phase<1.05){
              const f=phase/1.05,x=710-k*218+f*145,y=36+k*19+f*53;
              const a=starA*Math.sin(Math.PI*f)*.85;
              const m=g.createLinearGradient(x-58,y-21,x,y);m.addColorStop(0,"transparent");m.addColorStop(1,"#fff6dc");
              g.globalAlpha=a;g.strokeStyle=m;g.lineWidth=1.1;g.beginPath();g.moveTo(x-58,y-21);g.lineTo(x,y);g.stroke();g.globalAlpha=1;
            }
          }
        }
        g.restore();
        // Refract the actual photographic water with travelling horizontal wave bands.
        if(!stop.current){
          s.globalCompositeOperation="source-over";s.clearRect(0,0,W,H);
          for(let y=264;y<H;y+=3){
            const depth=clamp((y-264)/312);
            const dx=(Math.sin(y*.18-t*1.7)+.42*Math.sin(y*.39+t*2.2))*(.45+depth*2.1);
            const sy=Math.max(0,Math.min(H-3,y+Math.sin(y*.11-t*1.2)*depth*1.25));
            s.drawImage(base,0,sy,W,3,dx,y,W,3.2);
          }
          // Delicate wind ripples: highlights drift horizontally and fade, no graphic wave icons.
          for(let i=0;i<94;i++){
            const depth=((i*43.7)%100)/100,y=279+depth*290;
            const x=((i*137.1+t*(3+depth*10))%(W+120))-60;
            const len=7+depth*34+(i%5)*2;
            const a=(.035+depth*.045)*(.45+.55*Math.sin(t*1.35+i*2.1)**2)*(1-dark*.48);
            const m=s.createLinearGradient(x,y,x+len,y);m.addColorStop(0,"transparent");m.addColorStop(.5,"rgba(236,245,236,"+a+")");m.addColorStop(1,"transparent");
            s.strokeStyle=m;s.lineWidth=.65+depth*.8;s.beginPath();s.moveTo(x,y);s.quadraticCurveTo(x+len*.5,y-1.6*depth,x+len,y);s.stroke();
          }
          // The photographic reflection shimmers in place; twilight adds warm highlights.
          for(let i=0;i<34;i++){
            const y=276+i*5.3,x=835+Math.sin(i*2.31+t*.9)*(4+i*.7),len=5+i*.8;
            const a=(.045+.15*Math.sin(t*1.6+i*1.8)**2)*(1+twilight*.6);
            const m=s.createLinearGradient(x-len,y,x+len,y);m.addColorStop(0,"transparent");m.addColorStop(.5,"rgba(255,221,157,"+a+")");m.addColorStop(1,"transparent");
            s.fillStyle=m;s.fillRect(x-len,y,len*2,.8+i*.025);
          }
          s.globalCompositeOperation="destination-in";s.drawImage(mask,0,0);s.globalCompositeOperation="source-over";
          g.drawImage(sea,0,0);
        }
      };
      // The canvas is not shown until the first frame can be rendered.
      frame=requestAnimationFrame(now=>{draw(now);setReady(true);});
    }).catch(()=>{if(!cancelled)setReady(false);});
    return()=>{cancelled=true;cancelAnimationFrame(frame);obs.disconnect();};
  },[]);
  return (
    <>
      <div className="odyssey-backdrop odyssey-backdrop--living" aria-hidden="true" style={{overflow:"hidden"}}>
        <div style={{position:"absolute",inset:0,backgroundImage:"url("+ (theme==="dark"?BRAND_HERO_NIGHT:BRAND_HERO_DAY)+")",backgroundSize:"cover",backgroundPosition:"right top"}} />
        <canvas ref={canvas} width={W} height={H} style={{display:"block",opacity:ready?1:0,position:"absolute",inset:0,width:"100%",height:"100%",objectFit:"cover",objectPosition:"right top",pointerEvents:"none"}} />
      </div>
      {!reduced&&<button type="button" className="odyssey-motion-control" aria-pressed={paused} onClick={()=>setPaused(v=>!v)}><span aria-hidden="true">{paused?"▶":"Ⅱ"}</span>{locale==="fr"?(paused?"Animer le paysage":"Pause du paysage"):(paused?"Animate landscape":"Pause landscape")}</button>}
    </>
  );
}
