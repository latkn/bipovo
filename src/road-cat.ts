import "./game/pixi/tabby.js";

declare global { interface Window { tabbyFrame(pose:string, frame:number):HTMLCanvasElement } }

class RoadCat extends HTMLElement {
  private cleanup?: () => void;
  connectedCallback() {
    const canvas = document.createElement("canvas");
    canvas.width = 40;
    canvas.height = 25;
    this.replaceChildren(canvas);
    const ctx = canvas.getContext("2d")!;
    const {tabbyFrame} = window;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    const road = this.parentElement!;
    let x = road.clientWidth * .19, dir = 1, distance = 0;
    let timer = 0, pause = 0, last = performance.now();
    let petUntil = 0;
    let pointer: {x:number,y:number}|undefined;
    const move = (e:PointerEvent) => {
      if(e.pointerType !== "touch") pointer = {x:e.clientX,y:e.clientY};
    };
    const leave = () => {pointer = undefined};
    const tick = () => {
      clearTimeout(timer);
      if(document.hidden) return;
      const now = performance.now();
      const still = reduced.matches || !!this.closest("#prologue")?.querySelector(".stillSky");
      const bounds = this.getBoundingClientRect();
      const margin = bounds.width * .6;
      const end = road.clientWidth - margin;
      x = Math.max(margin, Math.min(end,x));
      const petting = now < petUntil;
      if(!petting) this.removeAttribute("data-pet");
      if(!still && !petting && now >= pause) {
        const ahead = pointer ? (pointer.x - bounds.left - bounds.width/2)*dir : Infinity;
        const blocked = pointer && pointer.y >= bounds.top-5 && pointer.y <= bounds.bottom+4
          && ahead >= 0 && ahead < margin && (dir === 1 ? x-margin : end-x) > margin;
        if(blocked || (dir === 1 ? x >= end : x <= margin)){
          dir *= -1;
          pause = now + 240;
        } else {
          const stride = Math.min(now-last,80)*bounds.width/1250;
          distance += stride;
          x += stride*dir;
        }
      }
      last = now;
      this.style.transform = "translateX("+Math.round(x-bounds.width/2)+"px)";
      canvas.style.transform = "scaleX("+(-dir)+")";
      ctx.clearRect(0,0,40,25);
      if(petting) {
        // The shared shelf pose includes a small heart at the tail. Draw only the cat here.
        ctx.drawImage(tabbyFrame("pet",0),0,0,32,25,0,0,32,25);
      } else ctx.drawImage(tabbyFrame(still?"curl":"walk",Math.floor(distance/5)%8),0,0);
      if(!still || petting) timer = window.setTimeout(tick, petting ? Math.ceil(petUntil-now) : 50);
    };
    const pet = () => {
      if(performance.now()<petUntil) return;
      petUntil = performance.now()+1650;
      pause = petUntil+50;
      leave();
      this.setAttribute("data-pet","");
      tick();
      this.dispatchEvent(new CustomEvent("bip-purr",{bubbles:true}));
    };
    const key = (event:KeyboardEvent) => {
      if(event.key==="Enter" || event.key===" "){
        event.preventDefault();
        if(!event.repeat) pet();
      }
    };
    this.addEventListener("click",pet);
    this.addEventListener("keydown",key);
    document.addEventListener("pointermove",move);
    document.documentElement.addEventListener("pointerleave",leave);
    window.addEventListener("blur",leave);
    document.addEventListener("visibilitychange",tick);
    reduced.addEventListener("change",tick);
    tick();
    this.cleanup = () => {
      clearTimeout(timer);
      this.removeEventListener("click",pet);
      this.removeEventListener("keydown",key);
      document.removeEventListener("pointermove",move);
      document.documentElement.removeEventListener("pointerleave",leave);
      window.removeEventListener("blur",leave);
      document.removeEventListener("visibilitychange",tick);
      reduced.removeEventListener("change",tick);
    };
  }
  disconnectedCallback(){this.cleanup?.()}
}
customElements.define("road-cat",RoadCat);
