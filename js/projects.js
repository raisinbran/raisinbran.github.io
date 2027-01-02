// Only user-triggered project expansion scrolls; initial page load does not.
let r62UserAction=false;
document.addEventListener("pointerdown",e=>{
 if(e.target.closest("details.project > summary"))r62UserAction=true;
},true);
document.addEventListener("keydown",e=>{
 if((e.key==="Enter"||e.key===" ")&&e.target.closest("details.project > summary"))r62UserAction=true;
},true);
/* R51 standalone gallery. No fetch of engineeringdesign.html and no Bootstrap dependency. */
(() => {
"use strict";
const mount=document.getElementById("pilot-projects");
if(!mount) return;
const allGalleries=[...mount.querySelectorAll(".project-gallery")];
// The Photography page's rows, from js/photography.js. Without it each photo keeps a row of its own.
const photoRows=window.PortfolioPhotoRows;

  const sizes=new WeakMap(), originals=new WeakMap();
  let frame=0;
  function draw(gallery){
    // The photo that js/bookmarks.js shows at the top on phones isn't repeated here.
    const lead=gallery.closest("details")?.querySelector(".project-lead");
    const figures=(originals.get(gallery)||[]).filter(fig=>!(lead?.offsetWidth&&fig.hasAttribute("data-lead")));
    const width=gallery.clientWidth;
    if(!width||!photoRows)return;
    // All that is left of a gallery whose one photo is at the top on phones.
    if(!figures.length)return gallery.replaceChildren();
    const photos=figures.map(fig=>({...sizes.get(fig),displayPriority:fig.dataset.prominence}));
    const gap=photoRows.gapFor(width);
    const rows=photoRows.plan(photos,
      {width,viewportWidth:innerWidth,viewportHeight:innerHeight,fillsLastRows:true});
    gallery.replaceChildren(...rows.map(({begin,end,height,fullWidth})=>{
      const row=document.createElement("div");row.className="project-row";
      row.style.gap=gap+"px";
      let used=0;
      figures.slice(begin,end).forEach((fig,k)=>{
        // The last one takes what rounding left, so the row ends where the others do.
        const w=fullWidth&&begin+k===end-1?Math.max(1,width-used):height*photoRows.ratioOf(photos[begin+k]);
        fig.style.setProperty("width",w+"px","important");
        fig.style.setProperty("height",height+"px","important");
        row.append(fig);used+=w+gap;
      });
      return row;
    }));
  }
  function renderAll(){for(const gallery of allGalleries)draw(gallery)}
  function schedule(){cancelAnimationFrame(frame);frame=requestAnimationFrame(renderAll)}
  for(const gallery of allGalleries){
    const figs=[...gallery.querySelectorAll(":scope > figure")];
    originals.set(gallery,figs);
    for(const fig of figs){
      const media=fig.querySelector("img,video");
      if(!media)continue;
      const ready=()=>{const w=media.naturalWidth||media.videoWidth;const h=media.naturalHeight||media.videoHeight;if(w&&h){
        // Ubertato: narrower portrait presentation crops only the side areas.
        // Height is retained; the image file is not edited.
        const customRatio=Number(fig.dataset.displayRatio || 0);
        const ratio=customRatio>=0.25&&customRatio<=7
          ?customRatio
          :(fig.classList.contains("media-r54-ubertato") ? Math.min(w/h,0.82) : w/h);
        sizes.set(fig,{thumbnailWidth:h*ratio,thumbnailHeight:h});
      }schedule()};
      if(media.tagName==="IMG"&&media.complete)ready();
      else if(media.tagName==="VIDEO"&&media.readyState>=1)ready();
      else media.addEventListener(media.tagName==="VIDEO"?"loadedmetadata":"load",ready,{once:true});
    }
  }
  // The pages ship videos with preload="none" and the browser's own controls, which stay without
  // this script. Here an open project loads and plays its videos, each with its own pause button.
  const pausedByVisitor=new WeakSet();
  const play=video=>video.play()?.catch(()=>{ /* The button still says Play when a browser blocks it. */ });
  for(const video of mount.querySelectorAll("video")){
    video.controls=false;video.loop=true;video.muted=true;
    const button=document.createElement("button");
    button.type="button";button.className="media-toggle";
    const caption=video.parentElement.querySelector(".caption-main")?.textContent;
    const update=()=>{
      button.toggleAttribute("data-paused",video.paused);
      button.setAttribute("aria-label",(video.paused?"Play video":"Pause video")+(caption?": "+caption:""));
    };
    button.addEventListener("click",()=>{
      if(video.paused){pausedByVisitor.delete(video);play(video)}
      else{pausedByVisitor.add(video);video.pause()}
    });
    video.addEventListener("play",update);
    video.addEventListener("pause",update);
    update();
    video.after(button);
    if("sound" in video.dataset)addSoundButton(video,button,caption);
  }
  // Only a video whose sound was kept gets this. It starts silent, as browsers require of autoplay.
  function addSoundButton(video,toggle,caption){
    const button=document.createElement("button");
    button.type="button";button.className="media-sound";
    const update=()=>{
      button.toggleAttribute("data-muted",video.muted);
      button.setAttribute("aria-label",(video.muted?"Turn sound on":"Turn sound off")+(caption?": "+caption:""));
    };
    button.addEventListener("click",()=>{
      const on=video.muted;
      if(on)for(const other of mount.querySelectorAll("video"))other.muted=true;
      video.muted=!on;
    });
    video.addEventListener("volumechange",update);
    update();
    toggle.after(button);
  }
  function updateVideos(project){
    for(const video of project.querySelectorAll("video")){
      if(!project.open){video.pause();video.muted=true;continue}
      video.preload="metadata";
      if(!pausedByVisitor.has(video))play(video);
    }
  }
  window.addEventListener("resize",schedule,{passive:true});
  mount.addEventListener("toggle",schedule,true);
  // Reflow after a project is expanded. Hidden gallery widths can otherwise be zero.
  for(const project of mount.querySelectorAll("details.project")){
    project.addEventListener("toggle",()=>{
      schedule();
      if(project.open){
        // The rows need every photo's size, so none waits until it is scrolled to.
        for(const photo of project.querySelectorAll(".project-gallery img"))photo.loading="eager";
        // Only one project open at once, matching the original Engineering page.
        // Close others before scrolling so geometry is stable.
        for(const other of mount.querySelectorAll("details.project[open]")){
          if(other!==project)other.open=false;
        }
        requestAnimationFrame(()=>{
          requestAnimationFrame(()=>{
            const nav=document.querySelector(".site-nav-2026");
            const sticky=nav && getComputedStyle(nav).position==="sticky";
            const offset=sticky ? nav.getBoundingClientRect().height + 8 : 8;
            const top=window.scrollY + project.getBoundingClientRect().top - offset;
            if(r62UserAction)window.scrollTo({top:Math.max(0,top),behavior:window.matchMedia("(prefers-reduced-motion: reduce)").matches?"instant":"smooth"});
          });
        });
      }
      updateVideos(project);
    });
    // Initial hero is expanded before event handlers are registered.
    updateVideos(project);
  }
  schedule();
})();
