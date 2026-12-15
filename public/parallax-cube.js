/* MAX full-slot 3D parallax cube. Original renderer, no third-party runtime. */
(function(){'use strict';window.ReachCube={mount:function(c,ad,api){
 var p=c.payload,el=api.el,event=api.event,index=0,drag=null,interacted=false,scheduled=false;
 var reduced=window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches;
 ad.className='parallax-cube';
 var scene=el('div','',ad,'pc-scene');scene.tabIndex=0;scene.setAttribute('role','group');scene.setAttribute('aria-label','Interactive product cube. Swipe or use arrow buttons to turn.');
 var object=el('div','',scene,'pc-object'),faces=[],width=300,height=238,depth=150;
 for(var i=0;i<6;i++){var face=el('div','',object,'pc-face pc-face-'+i),img=el('img','',face);img.src=c.assets[(i%4)%Math.min(c.assets.length,3)];img.alt=i<3?(p.options[i]||p.headline):'';img.draggable=false;faces.push(face);if(i===1){el('strong',p.headline,face,'pc-face-headline');if(p.videoUrl){var video=el('video','',face,'pc-video');video.muted=true;video.playsInline=true;video.loop=true;video.poster=img.src;video.src=p.videoUrl;video.preload='metadata';if(!reduced){video.autoplay=true;document.addEventListener('visibilitychange',function(){if(document.visibilityState==='hidden')video.pause();else video.play().catch(function(){});});}}}}
 var float=null;if(c.assets[3]){float=el('img','',ad,'pc-floating');float.src=c.assets[3];float.alt='';float.draggable=false;}
 var ribbon=el('div','',ad,'pc-ribbon');el('strong',p.brand,ribbon,'pc-brand');var cta=el('a',p.cta+' ↗',ribbon,'pc-cta');cta.href=c.click||'#';cta.target='_blank';cta.rel='noopener sponsored';if(!c.click)cta.onclick=function(e){e.preventDefault();};
 var status=el('span','',ad,'pc-status');status.setAttribute('aria-live','polite');var dots=el('div','',ad,'pc-dots');
 function button(text,parent,label,fn,cls){var b=el('button',text,parent,cls);b.type='button';b.setAttribute('aria-label',label);b.onclick=fn;return b;}
 function turn(n){interacted=true;index=((n%4)+4)%4;rest();update();event('cube');}
 var previous=button('‹',ad,'Previous cube face',function(){turn(index-1);},'pc-arrow pc-prev'),next=button('›',ad,'Next cube face',function(){turn(index+1);},'pc-arrow pc-next');
 for(var n=0;n<4;n++)(function(j){button('',dots,'Show cube face '+(j+1),function(){turn(j);},'pc-dot');})(n);
 function update(){status.textContent='Face '+(index+1)+' of 4';dots.querySelectorAll('button').forEach(function(b,i){b.setAttribute('aria-pressed',String(i===index));});ad.setAttribute('data-cube-face',String(index));}
 var x=0,y=0,tx=0,ty=0;
 function draw(){object.style.transform='translateZ('+(-depth)+'px) rotateX('+x+'deg) rotateY('+y+'deg)';if(float)float.style.transform='translate('+Math.sin(y*Math.PI/180)*11+'px,'+(-x*.4)+'px) rotate('+(-x*.25)+'deg)';ad.setAttribute('data-cube-angle',Math.round(y)+','+Math.round(x));}
 function tick(){scheduled=false;if(document.visibilityState==='hidden')return;x+=(tx-x)*.2;y+=(ty-y)*.2;if(Math.abs(tx-x)<.08&&Math.abs(ty-y)<.08){x=tx;y=ty;draw();return;}draw();scheduled=true;requestAnimationFrame(tick);}
 function setTarget(a,b){tx=a;ty=b;if(reduced){x=tx;y=ty;draw();}else if(!scheduled){scheduled=true;requestAnimationFrame(tick);}}
 function rest(){setTarget(reduced?0:-5,-index*90+(reduced?0:-16));}
 function resize(){width=ad.clientWidth||300;height=(ad.clientHeight||250)-12;depth=width/2;scene.style.setProperty('--pc-width',width+'px');scene.style.setProperty('--pc-height',height+'px');scene.style.setProperty('--pc-depth',depth+'px');draw();}
 new ResizeObserver(resize).observe(ad);resize();update();
 ad.addEventListener('pointerdown',function(e){ad.setAttribute('data-reach-input',e.pointerType||'unknown');});
 scene.addEventListener('pointerdown',function(e){if(e.button!==0||e.isPrimary===false||drag)return;interacted=true;drag={x:e.clientX,y:e.clientY,id:e.pointerId};scene.setPointerCapture(e.pointerId);scene.classList.add('dragging');});
 scene.addEventListener('pointermove',function(e){var r=scene.getBoundingClientRect();if(drag){if(e.pointerId!==drag.id)return;var dx=e.clientX-drag.x,dy=e.clientY-drag.y;if(Math.abs(dy)>Math.abs(dx)*1.2&&Math.abs(dy)>10)return;setTarget(Math.max(-14,Math.min(14,-dy/height*30)),-index*90+dx/width*110);}else if(e.pointerType==='mouse'){interacted=true;setTarget((.5-(e.clientY-r.top)/height)*24,-index*90+((e.clientX-r.left)/width-.5)*56);}});
 function release(e,cancel){if(!drag||drag.id!==e.pointerId)return;var dx=e.clientX-drag.x,dy=e.clientY-drag.y;drag=null;scene.classList.remove('dragging');if(!cancel&&Math.abs(dx)>35&&Math.abs(dx)>Math.abs(dy)){turn(index+(dx<0?1:-1));event('swipe');}else rest();}
 scene.addEventListener('pointerup',function(e){release(e,false);});scene.addEventListener('pointercancel',function(e){release(e,true);});scene.addEventListener('lostpointercapture',function(e){release(e,true);});scene.addEventListener('pointerleave',function(){if(!drag)rest();});
 scene.addEventListener('keydown',function(e){if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();turn(index+(e.key==='ArrowRight'?1:-1));}});
 if(!reduced){setTimeout(function(){if(!interacted)setTarget(-7,-20);},350);setTimeout(function(){if(!interacted)rest();},1700);}
 return true;
}};})();
