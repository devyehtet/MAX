/* MAX native games and product experiences. No dependencies or visitor storage. */
(function(){'use strict';
var games=['memory','spin','puzzle','playable','scratch','quiz'];
function shuffled(values){var a=values.slice();for(var i=a.length-1;i>0;i--){var j=Math.floor(Math.random()*(i+1)),v=a[i];a[i]=a[j];a[j]=v;}return a;}
window.ReachExperiences={mount:function(c,ad,api){
 if(c.format==='parallax-cube')return window.ReachCube.mount(c,ad,api);
 var game=games.includes(c.format),shop=c.format.startsWith('shop-');if(!game&&!shop)return false;
 var p=c.payload,el=api.el,event=api.event;ad.addEventListener('pointerdown',function(e){ad.setAttribute('data-reach-input',e.pointerType||'unknown');});var cinematic=p.presentation==='cinematic';ad.className='experience '+(game?'game-ad ':'shop-ad ')+c.format+(cinematic?' cinematic':'');
 function button(text,parent,fn,cls){var b=el('button',text,parent,cls);b.type='button';b.onclick=fn;return b;}
 function photo(src,parent,alt,cls){var n=el('img','',parent,cls);n.src=src;n.alt=alt;n.draggable=false;return n;}
 function link(text,parent,href,cls){var a=el('a',text,parent,cls);a.href=href||'#';a.target='_blank';a.rel='noopener sponsored';a.onclick=function(e){if(!href)e.preventDefault();else event('product');};return a;}
 if(cinematic){var backdrop=el('div','',ad,'cinematic-backdrop');if(c.assets[0]||c.products?.[0]?.image)photo(c.assets[0]||c.products[0].image,backdrop,'');}
 var mast=el('header','',ad,'experience-mast');el('span',p.brand,mast,'experience-brand');el('span',game?'PLAY / DISCOVER':'THE CURATED EDIT',mast,'experience-kicker');
 var heading=el('h1',p.headline,ad,'experience-title'),arena=el('div','',ad,'experience-arena');arena.setAttribute('aria-label',game?'Interactive game':'Product collection');
 var footer=el('footer','',ad,'experience-footer'),status=el('span',game?'A little play. A new discovery.':p.body,footer,'experience-status');status.setAttribute('aria-live','polite');
 var cta=link(cinematic?'↗':p.cta+' ↗',footer,c.click,'experience-cta');if(cinematic)cta.setAttribute('aria-label',p.cta);
 if(game){
  var restart=button('↻',mast,function(){start();},'game-restart');restart.setAttribute('aria-label','Restart game');var epoch=0,metric=el('span','',arena,'game-metric'),board=el('div','',arena,'game-board');
  function win(text,kind){status.textContent=text;ad.classList.add('complete');event(kind);event('game');}
  function start(){epoch++;var run=epoch;board.replaceChildren();metric.textContent='';status.textContent='A little play. A new discovery.';ad.classList.remove('complete');
   if(c.format==='quiz'){
    status.textContent='Pick an answer to reveal the city.';metric.textContent='ONE QUICK QUESTION';var answered=false;
    p.options.forEach(function(o,i){var answer=button(o,board,function(){if(answered)return;answered=true;board.querySelectorAll('button').forEach(function(b){b.disabled=true;});answer.classList.add(i===p.correctAnswer?'correct':'incorrect');metric.textContent=i===p.correctAnswer?'YOU GOT IT':'A NEW DISCOVERY';win(i===p.correctAnswer?'Exactly. '+p.options[i]+'.':'The answer: '+p.options[p.correctAnswer]+'.','quiz');},'city-answer');if(cinematic&&c.assets[i%c.assets.length]){photo(c.assets[i%c.assets.length],answer,'','answer-photo');}el('span','0'+(i+1),answer,'answer-number');});
   }
   if(c.format==='scratch'){
    status.textContent='Scratch the cover to reveal the view.';metric.textContent='0% uncovered';var surface=el('div','',board,'scratch-surface');if(c.assets[0])photo(c.assets[0],surface,p.headline);var canvas=el('canvas','',surface),ctx=canvas.getContext('2d'),covered=new Set(),drawing=false,revealed=false;canvas.width=600;canvas.height=220;var gradient=ctx.createLinearGradient(0,0,600,220);gradient.addColorStop(0,'#1b493b');gradient.addColorStop(1,'#46765d');ctx.fillStyle=gradient;ctx.fillRect(0,0,600,220);ctx.strokeStyle='#ffffff16';for(var line=-220;line<600;line+=20){ctx.beginPath();ctx.moveTo(line,0);ctx.lineTo(line+220,220);ctx.stroke();}ctx.fillStyle='#e3edc7';ctx.font='italic bold 58px Georgia';ctx.textAlign='center';ctx.fillText('S',300,105);ctx.font='bold 14px Arial';ctx.fillText('SCRATCH TO DISCOVER',300,150);
    if(cinematic&&c.assets[0]){var coverPhoto=new Image();coverPhoto.onload=function(){if(revealed||covered.size||run!==epoch)return;ctx.filter='blur(7px) saturate(.5)';ctx.drawImage(coverPhoto,0,0,600,220);ctx.filter='none';ctx.fillStyle='#112d2855';ctx.fillRect(0,0,600,220);ctx.strokeStyle='#ffffff99';ctx.lineWidth=2;ctx.beginPath();ctx.arc(300,110,36,0,Math.PI*2);ctx.stroke();ctx.fillStyle='#ffffff';ctx.font='28px Arial';ctx.fillText('↔',300,120);};coverPhoto.src=c.assets[0];}
    function reveal(){if(revealed)return;revealed=true;canvas.remove();revealButton.remove();metric.textContent='YOUR NEXT VIEW';win('The view is yours. Go explore.','scratch');}
    function erase(e){if(!drawing||revealed)return;var r=canvas.getBoundingClientRect(),x=(e.clientX-r.left)/r.width,y=(e.clientY-r.top)/r.height;ctx.globalCompositeOperation='destination-out';ctx.beginPath();ctx.arc(x*600,y*220,35,0,Math.PI*2);ctx.fill();covered.add(Math.max(0,Math.min(11,Math.floor(x*12)))+','+Math.max(0,Math.min(5,Math.floor(y*6))));metric.textContent=Math.min(100,Math.round(covered.size/25*100))+'% uncovered';if(covered.size>=25)reveal();}
    canvas.onpointerdown=function(e){drawing=true;canvas.setPointerCapture(e.pointerId);erase(e);};canvas.onpointermove=erase;canvas.onpointerup=canvas.onpointercancel=function(){drawing=false;};var revealButton=button('Reveal the view',surface,reveal,'scratch-reveal');
   }
   if(c.format==='memory'){
    status.textContent='Turn two cards. Find the matching photos.';metric.textContent='0 / 3 pairs';var pairs=0,first=null,locked=false;var faces=shuffled([0,0,1,1,2,2]);
    faces.forEach(function(v,i){var b=button('',board,function(){if(locked||b.disabled||b===first)return;b.classList.add('turned');b.setAttribute('aria-label','Photo card '+(v+1)+', revealed');if(!first){first=b;return;}var previous=first;first=null;if(previous.dataset.face===b.dataset.face){previous.disabled=b.disabled=true;previous.classList.add('matched');b.classList.add('matched');pairs++;metric.textContent=pairs+' / 3 pairs';if(pairs===3)win('Perfect match. Your next discovery awaits.','memory');}else{locked=true;setTimeout(function(){if(run!==epoch)return;previous.classList.remove('turned');b.classList.remove('turned');previous.setAttribute('aria-label','Reveal card '+previous.dataset.position);b.setAttribute('aria-label','Reveal card '+(i+1));locked=false;},750);}},'memory-card');b.dataset.face=String(v);b.dataset.position=String(i+1);b.setAttribute('aria-label','Reveal card '+(i+1));var back=el('span',cinematic?'✦':'S',b,'card-back');if(cinematic){var backImage=photo(c.assets[0],back,'','card-back-photo');backImage.setAttribute('aria-hidden','true');}photo(c.assets[v%c.assets.length],b,'Matching photo '+(v+1),'card-front');});
   }
   if(c.format==='spin'){
    status.textContent='One spin. A different kind of plan.';var wheel=el('div','',board,'discovery-wheel');var slice=360/p.options.length,palette=['#dbe7bc','#edc5a4','#769c89','#c8d5dc','#e6d5a0'];wheel.style.background='conic-gradient(from '+(-slice/2)+'deg,'+p.options.map(function(_,i){return palette[i]+' '+(i*slice)+'deg '+((i+1)*slice)+'deg';}).join(',')+')';p.options.forEach(function(o,i){var label=el('span',o,wheel,'wheel-label');label.style.setProperty('--angle',(i*360/p.options.length)+'deg');});el('span','',board,'wheel-pointer');var busy=false;
    var rotation=0;var spin=button('Spin your next plan',board,function(){if(busy)return;busy=true;spin.disabled=true;var selected=Math.floor(Math.random()*p.options.length);rotation+=1080+((360-(rotation+selected*360/p.options.length)%360)%360);wheel.style.transform='rotate('+rotation+'deg)';setTimeout(function(){if(run!==epoch)return;metric.textContent=p.options[selected];spin.textContent='Spin again';spin.disabled=false;busy=false;win('Your next plan: '+p.options[selected],'spin');},1100);},'spin-action');
   }
   if(c.format==='playable'){
    status.textContent='Collect five city stamps.';metric.textContent='0 / 5 stamps';var n=0;var scene=el('div','',board,'stamp-scene');if(c.assets[0])photo(c.assets[0],scene,p.headline);var target=button('↗',scene,function(){n++;metric.textContent=n+' / 5 stamps';target.setAttribute('aria-label','Collect city stamp '+(n+1));target.style.left=(8+Math.random()*65)+'%';target.style.top=(6+Math.random()*48)+'%';if(n===5){target.remove();win('Five stamps. One new adventure.','game');}},'city-stamp');target.setAttribute('aria-label','Collect city stamp 1');
   }
   if(c.format==='puzzle'){
    status.textContent='Slide a tile beside the empty space.';var tiles=[0,1,2,3,4,5],empty=5,moves=0,previous=-1;
    function neighbors(i){return [i-3,i+3,i%3?i-1:-1,i%3<2?i+1:-1].filter(v=>v>=0&&v<6);}
    // Shuffle by legal moves, so every board can be solved.
    for(var step=0;step<22;step++){var choices=neighbors(empty).filter(v=>v!==previous),next=choices[Math.floor(Math.random()*choices.length)];tiles[empty]=tiles[next];tiles[next]=5;previous=empty;empty=next;}
    if(tiles.every(function(v,i){return v===i;})){tiles[5]=tiles[4];tiles[4]=5;empty=4;}
    function draw(){board.replaceChildren();metric.textContent=moves+' moves';tiles.forEach(function(v,i){var b=button(v===5?'':String(v+1),board,function(){if(!neighbors(empty).includes(i))return;tiles[empty]=v;tiles[i]=5;empty=i;moves++;draw();if(tiles.every(function(v,j){return v===j;})){board.querySelectorAll('button').forEach(function(b){b.disabled=true;});win('Picture perfect. Explore the real thing.','puzzle');}},'puzzle-tile'+(v===5?' empty':''));b.disabled=v===5;b.setAttribute('aria-label',v===5?'Empty space':'Move tile '+(v+1));if(v!==5){b.style.backgroundImage='linear-gradient(#0001,#0003),url("'+c.assets[0]+'")';b.style.backgroundPosition=(v%3*50)+'% '+(Math.floor(v/3)*100)+'%';}});}
    draw();
   }
  }start();
 }else{
  var products=c.products||[],index=0;if(!products.length){status.textContent='No products configured.';return true;}
  function productCard(v,i,parent,cls){var card=el('article','',parent,'product-card '+(cls||''));var a=link('',card,v.href,'product-photo');a.setAttribute('aria-label','View '+v.title);photo(v.image,a,v.title);var details=el('div','',card,'product-info');if(v.badge)el('span',v.badge,details,'product-badge');el('h2',v.title,details,'product-name');if(v.price)el('span',v.price,details,'product-price');link('View ↗',details,v.href,'product-link');return card;}
  if(c.format==='shop-grid'||c.format==='shop-compare'){
   cta.remove();products.slice(0,c.format==='shop-compare'?2:4).forEach(function(v,i){productCard(v,i,arena);});status.textContent=c.format==='shop-compare'?'Compare the details. Choose your favourite.':'Tap a product to explore.';
  }else{
   var hero=el('div','',arena,'shop-hero'),info=el('div','',arena,'shop-feature'),nav=el('div','',arena,'shop-navigation');
   if(c.format==='shop-lookbook'&&c.assets[0])photo(c.assets[0],hero,p.headline,'lookbook-scene');
   function show(i){if(typeof popup!=='undefined'&&popup){popup.hidden=true;pin?.setAttribute('aria-expanded','false');}index=(i+products.length)%products.length;var v=products[index];info.replaceChildren();if(c.format!=='shop-lookbook'){hero.replaceChildren();photo(v.image,hero,v.title,cinematic?'shop-current-photo':'');if(cinematic&&products.length>1){photo(products[(index+1)%products.length].image,hero,'','deck-peek');}}else{hero.querySelector('.lookbook-product')?.remove();photo(v.image,hero,v.title,'lookbook-product');}if(v.badge)el('span',v.badge,info,'product-badge');el('h2',v.title,info,'product-name');if(v.price)el('span',v.price,info,'product-price');cta.textContent=cinematic?'↗':p.cta+' ↗';cta.href=v.href||'#';cta.onclick=function(e){if(!v.href)e.preventDefault();else event('product');};status.textContent=(index+1)+' / '+products.length+' · '+v.title;nav.querySelectorAll('button').forEach(function(b,j){b.setAttribute('aria-pressed',String(j===index));var start=Math.max(0,Math.min(index-1,products.length-3));b.hidden=cinematic&&(j<start||j>=start+3);});}
   products.forEach(function(v,i){var b=button(cinematic?'':String(i+1),nav,function(){show(i);event('product');},'product-dot');if(cinematic)photo(v.image,b,'');b.setAttribute('aria-label','Show '+v.title);});show(0);
   if(cinematic){
    var prev=button('‹',arena,function(){show(index-1);event('swipe');},'deck-arrow deck-previous');prev.setAttribute('aria-label','Previous product');var next=button('›',arena,function(){show(index+1);event('swipe');},'deck-arrow deck-next');next.setAttribute('aria-label','Next product');
    var popup=el('div','',arena,'product-tooltip');popup.hidden=true;var pin=button('+',arena,function(){popup.replaceChildren();var v=products[index];el('strong',v.title,popup);if(v.price)el('span',v.price,popup);link('↗',popup,v.href,'hotspot-exit').setAttribute('aria-label','Open '+v.title);button('×',popup,function(){popup.hidden=true;pin.setAttribute('aria-expanded','false');pin.focus();},'product-detail-close').setAttribute('aria-label','Close product details');popup.hidden=!popup.hidden;pin.setAttribute('aria-expanded',String(!popup.hidden));event('product');},'product-pin');pin.setAttribute('aria-label','Product details');pin.setAttribute('aria-expanded','false');el('span','↔',arena,'deck-gesture').setAttribute('aria-hidden','true');
    arena.addEventListener('keydown',function(e){if(e.key==='Escape'&&!popup.hidden){e.stopPropagation();popup.hidden=true;pin.setAttribute('aria-expanded','false');pin.focus();}});var startPoint=null;hero.style.touchAction='pan-y';function resetDrag(){hero.style.setProperty('--drag-x','0px');hero.classList.remove('dragging');startPoint=null;}
    hero.addEventListener('pointerdown',function(e){if(e.button!==0||e.isPrimary===false||startPoint)return;startPoint={x:e.clientX,y:e.clientY,id:e.pointerId};hero.classList.add('dragging');hero.setPointerCapture(e.pointerId);});
    hero.addEventListener('pointermove',function(e){if(!startPoint||e.pointerId!==startPoint.id)return;var dx=e.clientX-startPoint.x,dy=e.clientY-startPoint.y;hero.style.setProperty('--drag-x',Math.abs(dx)>Math.abs(dy)*1.2?Math.max(-100,Math.min(100,dx))+'px':'0px');});
    hero.addEventListener('pointerup',function(e){if(!startPoint||e.pointerId!==startPoint.id)return;var dx=e.clientX-startPoint.x,dy=e.clientY-startPoint.y;resetDrag();if(Math.abs(dx)>35&&Math.abs(dx)>Math.abs(dy)){show(index+(dx<0?1:-1));popup.hidden=true;pin.setAttribute('aria-expanded','false');event('swipe');}});hero.addEventListener('pointercancel',function(e){if(startPoint&&e.pointerId===startPoint.id)resetDrag();});hero.addEventListener('lostpointercapture',function(e){if(startPoint&&e.pointerId===startPoint.id)resetDrag();});
   }

  }
 }
 return true;
}};
})();
