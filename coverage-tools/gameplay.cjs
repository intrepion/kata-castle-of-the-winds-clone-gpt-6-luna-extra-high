const vm=require('node:vm'),fs=require('node:fs'),a=require('node:assert/strict'),test=require('node:test');
let save, ctx; const contexts=[];
function world(script,{seed:initialSeed=1234,random,wrongCanvas=false,noContext=false,storageDenied=false}={}){
 class El{
  constructor(){this.style={};this.dataset={};this.children=[];this.listeners={};this.classes=new Set();this.classList={toggle:(k,v)=>v?this.classes.add(k):this.classes.delete(k)};this.hidden=false;}
  addEventListener(k,v){this.listeners[k]=v;}
  append(...v){this.children.push(...v);}
  prepend(...v){this.children.unshift(...v);}
  replaceChildren(...v){this.children=v;}
  click(){if(!this.disabled)this.listeners.click?.({target:this});}
  showModal(){this.open=true;}
  close(){this.open=false;}
  closest(sel){if(sel==="[data-item-action]"&&this.dataset.itemAction)return this;return null;} scrollIntoView(options){this.scrolled=options;}
  setAttribute(){}
 }
 const methods=['arc','beginPath','clearRect','closePath','ellipse','fill','fillRect','fillText','lineTo','moveTo','stroke','strokeRect'];
 class Canvas extends El{getBoundingClientRect(){return {left:12,top:24,width:768,height:512};}constructor(){super();this.width=768;this.height=512;}getContext(k){a.equal(k,'2d');if(noContext)return null;return Object.fromEntries(methods.map(k=>[k,()=>{}]));}}
 const ids=new Map(), el=(name)=>{if(!ids.has(name))ids.set(name,name==='#dungeon'&&!wrongCanvas?new Canvas():new El());return ids.get(name);};
 const choices=Object.fromEntries(['sentinel','arcanist','wayfarer'].map(id=>{const item=new El();item.dataset.class=id;return [id,item];}));
 const klass=choices.arcanist;
 const spellButtons=Object.fromEntries(['frost','mend','storm','ward'].map(id=>{
  const item=new El();item.dataset.spell=id;item.label=new El();item.querySelector=s=>s==='small'?item.label:null;return [id,item];
 }));
 const floorIndicators=Array.from({length:4},()=>new El());
 const handlers={},timers=new Map();let last=0;
 const document={querySelector:el,querySelectorAll:s=>({'.class-choice':Object.values(choices),'.spell-button':Object.values(spellButtons),'.floor-progress i':floorIndicators})[s]??[],createElement:()=>new El(),addEventListener:(k,v)=>handlers[k]=v};
 let seed=initialSeed;const math=Object.create(Math);math.random=random??(()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)); ctx=vm.createContext({Math:math,Element:El,HTMLElement:El,HTMLCanvasElement:Canvas,HTMLDialogElement:El,HTMLButtonElement:El,document,
 localStorage:{getItem:()=>save??null,setItem(k,v){if(storageDenied)throw new Error('Storage denied');save=v},removeItem(){save=null}},
 setTimeout:(fn,ms)=>{a.equal(ms,115); timers.set(++last,fn);return last;},clearTimeout:id=>timers.delete(id)});
 contexts.push(ctx);
 vm.runInContext(fs.readFileSync(script,'utf8'),ctx,{filename:script,timeout:2500});
 return {el,klass,choices,spellButtons,floorIndicators,timers,tick(){const [id,fn]=timers.entries().next().value;timers.delete(id);fn();},key:key=>handlers.keydown({key,preventDefault(){}})};
}
test('new arcanist save reloads through Continue and retains a normal keyboard movement',()=>{
 const script=process.argv[2], first=world(script);
 a.equal(first.el('#continue-button').hidden,true);
 first.klass.click();
 const opened=JSON.parse(save);
 a.deepEqual(opened.turns,0);
 const {x,y}=opened.player;
 const [key,dx,dy]=[['d',1,0],['w',0,-1],['a',-1,0],['s',0,1]].find(([_,dx,dy])=> opened.map[y+dy]?.[x+dx]==='floor' && !opened.enemies.some(e=>e.x===x+dx&&e.y===y+dy));
 first.key(key);
 const moved=JSON.parse(save);
 a.deepEqual(moved.player,{x:x+dx,y:y+dy});a.equal(moved.turns,1);
 const reloaded=world(script);
 a.equal(reloaded.el('#continue-button').hidden,false);
 reloaded.el('#continue-button').click();
 a.deepEqual(JSON.parse(save).player,moved.player);
 a.equal(JSON.parse(save).turns,1);
});
test('descend only from the staircase; final floor preserves the adventurer and cannot descend again',()=>{
 save=null;
 const script=process.argv[2], first=world(script);
 first.klass.click();
 const fresh=JSON.parse(save);
 a.equal(fresh.floor,1);
 first.key('e');
 a.deepEqual(JSON.parse(save),fresh);
 // Load a normal save at the third floor stairs to isolate the final descent.
 const atStairs={...fresh,floor:3,player:{...fresh.stairs},turns:17};
 save=JSON.stringify(atStairs);
 const resumed=world(script);
 a.equal(resumed.el('#continue-button').hidden,false);
 resumed.el('#continue-button').click();
 resumed.el('#descend-button').click();
 const final=JSON.parse(save);
 a.equal(final.floor,4);
 a.equal(final.stairs,null);
 a.equal(final.turns,17);
 a.deepEqual(final.inventory,atStairs.inventory);
 a.equal(final.hp,atStairs.hp);
 a.equal(final.mp,atStairs.mp);
 a.ok(final.enemies.some(e=>e.boss));
 resumed.key('e');
 a.deepEqual(JSON.parse(save),final);
});
test('Mend consumes focus and a turn only when actually restoring health, and Ward unlocks by level',()=>{
 save=null;
 const script=process.argv[2], first=world(script);
 first.klass.click();
 const fresh=JSON.parse(save);
 first.key('2');
 first.key('4');
 a.deepEqual(JSON.parse(save),fresh);
 // Resume a valid later save, away from combat, to isolate spell effects.
 const fixture={...fresh,level:3,hp:fresh.maxHp-9,enemies:[],turns:17};
 save=JSON.stringify(fixture);
 const live=world(script);
 live.el('#continue-button').click();
 live.key('2');
 const healed=JSON.parse(save);
 a.equal(healed.hp,fixture.maxHp);
 a.equal(healed.mp,fixture.mp-5+1);
 a.equal(healed.turns,18);
 live.key('2');
 a.deepEqual(JSON.parse(save),healed);
 live.key('4');
 const warded=JSON.parse(save);
 a.equal(warded.mp,healed.mp-6+1);
 a.equal(warded.turns,19);
 a.equal(warded.ward,2);
 a.equal(warded.hp,healed.hp);
});
test('Frost Dart kill grants XP, advances level and unlocks Storm Lash',()=>{
 save=null;
 const script=process.argv[2], first=world(script);first.klass.click();
 const fresh=JSON.parse(save), {x,y}=fresh.player;
 const [tx,ty]=[[x+1,y],[x-1,y],[x,y+1],[x,y-1]].find(([px,py])=>fresh.map[py]?.[px]==='floor');
 const foe={id:'training-rat',kind:'rat',name:'Cellar Rat',glyph:'r',color:'#aaa',x:tx,y:ty,hp:1,maxHp:15,attack:3,xp:9,boss:false,ranged:false};
 const stage={...fresh,enemies:[foe],xp:fresh.nextXp-1,turns:12};
 save=JSON.stringify(stage);
 const live=world(script);live.el('#continue-button').click();
 live.key('3');
 a.equal(JSON.parse(save).turns,12);
 live.key('1');
 const won=JSON.parse(save);
 a.equal(won.enemies.length,0);
 a.equal(won.level,2);
 a.equal(won.xp,8);
 a.equal(won.force,stage.force+1);
 a.equal(won.maxHp,stage.maxHp+5);
 a.equal(won.maxMp,stage.maxMp+3);
 a.equal(won.turns,13);
 a.match(JSON.stringify(won),/You learn Storm Lash/);
});
test('Storm Lash damages its nearest target and adjacent foes, not a distant foe',()=>{
 save=null;
 const script=process.argv[2], first=world(script);first.klass.click();
 const fresh=JSON.parse(save);
 const map=Array.from({length:16},(_,y)=>Array.from({length:24},(_,x)=>x&&x<23&&y&&y<15?'floor':'wall'));
 const enemy=(id,x,y)=>({id,kind:'rat',name:'Cellar Rat',glyph:'r',color:'#aaa',x,y,hp:80,maxHp:80,attack:3,xp:9,boss:false,ranged:false});
 const stage={...fresh,map,player:{x:5,y:5},stairs:{x:12,y:4},level:2,enemies:[enemy('near',7,5),enemy('splash',7,6),enemy('far',11,5)],traps:[],turns:12};
 save=JSON.stringify(stage);
 const live=world(script);live.el('#continue-button').click();
 live.key('3');
 const after=JSON.parse(save), by=Object.fromEntries(after.enemies.map(e=>[e.id,e.hp]));
 const damage=80-by.near, splash=80-by.splash;
 a.ok(damage>=8+stage.insight*2 && damage<=11+stage.insight*2);
 a.ok(splash>=4+stage.insight && splash<=6+stage.insight);
 a.equal(by.far,80);
 a.equal(after.mp,stage.mp-8+1);
 a.equal(after.turns,13);
});
test('inventory actions equip, reject overweight loot, and clear an equipped slot on drop',()=>{
 save=null;
 const script=process.argv[2], first=world(script);first.klass.click();
 const fresh=JSON.parse(save),{x,y}=fresh.player;
 const coat={id:'test-coat',type:'armor',name:'Test Coat',weight:3,icon:'a',detail:'guard',defense:3};
 const carry=18+fresh.force*2, load=[...fresh.inventory,coat].reduce((n,item)=>n+item.weight,0);
 const loot={...coat,id:'heavy-coat',name:'Heavy Coat',weight:carry-load+1};
 a.ok(loot.weight>0);
 const fixture={...fresh,enemies:[],inventory:[...fresh.inventory,coat],ground:[{x,y,item:loot}]};
 save=JSON.stringify(fixture);
 const live=world(script);live.el('#continue-button').click();
 const inventory=live.el('#inventory-list');
 const walk=(node)=>[node,...node.children.flatMap(walk)];
 const action=(kind,id)=>{
   const button=walk(inventory).find(x=>x.dataset.itemId===id&&x.dataset.itemAction===kind);
   a.ok(button,kind+' '+id);inventory.listeners.click({target:button});
 };
 action('equip','test-coat');
 const equipped=JSON.parse(save);
 a.equal(equipped.equipment.armor,'test-coat');
 a.equal(equipped.turns,fixture.turns+1);
 live.key('g');
 a.deepEqual(JSON.parse(save),equipped);
 action('drop','test-coat');
 const dropped=JSON.parse(save);
 a.equal(dropped.equipment.armor,null);
 a.ok(!dropped.inventory.some(x=>x.id==='test-coat'));
 a.ok(dropped.ground.some(x=>x.item.id==='test-coat'));
 live.key('g');
 const gathered=JSON.parse(save);
 a.ok(gathered.inventory.some(x=>x.id==='heavy-coat'));
 a.ok(gathered.ground.some(x=>x.item.id==='test-coat'));
 a.ok(!gathered.ground.some(x=>x.item.id==='heavy-coat'));
});
test('health and focus potions refuse full meters, cap recovery, and consume only the chosen dose',()=>{
 save=null;
 const script=process.argv[2], first=world(script);first.klass.click();
 const fresh=JSON.parse(save);
 const pot=(id,effect)=>({id,type:'potion',name:effect+' vial',weight:1,icon:'p',detail:'restorative',effect,amount:12});
 const flask=pot('heal-vial','heal'), vial=pot('focus-vial','mana');
 const full={...fresh,enemies:[],inventory:[...fresh.inventory,flask,vial]};
 const walk=(node)=>[node,...node.children.flatMap(walk)];
 function use(live,id){
   const inv=live.el('#inventory-list');
   const button=walk(inv).find(x=>x.dataset.itemId===id&&x.dataset.itemAction==='use');
   a.ok(button,id);inv.listeners.click({target:button});
 }
 save=JSON.stringify(full);
 const ready=world(script);ready.el('#continue-button').click();
 const settled=JSON.parse(save);
 use(ready,flask.id);use(ready,vial.id);
 a.deepEqual(JSON.parse(save),settled);
 save=JSON.stringify({...full,hp:full.maxHp-4,mp:full.maxMp-5});
 const injured=world(script);injured.el('#continue-button').click();
 use(injured,flask.id);
 const healed=JSON.parse(save);
 a.equal(healed.hp,full.maxHp);a.equal(healed.mp,full.maxMp-4);
 a.equal(healed.turns,full.turns+1);
 a.ok(!healed.inventory.some(x=>x.id===flask.id));
 a.ok(healed.inventory.some(x=>x.id===vial.id));
 use(injured,vial.id);
 const restored=JSON.parse(save);
 a.equal(restored.mp,full.maxMp);a.equal(restored.hp,full.maxHp);
 a.equal(restored.turns,full.turns+2);
 a.ok(!restored.inventory.some(x=>x.id===vial.id));
});
test('a lethal hidden rune clears Continue and Try again creates a fresh run',()=>{
 save=null;
 const script=process.argv[2], first=world(script);first.klass.click();
 const fresh=JSON.parse(save),{x,y}=fresh.player;
 const [key,dx,dy]=[['d',1,0],['w',0,-1],['a',-1,0],['s',0,1]].find(([_,dx,dy])=>fresh.map[y+dy]?.[x+dx]==='floor');
 const fixture={...fresh,turns:23,hp:1,enemies:[],traps:[{x:x+dx,y:y+dy,damage:5,revealed:false}]};
 save=JSON.stringify(fixture);
 const live=world(script);live.el('#continue-button').click();
 live.key(key);
 a.equal(save,null);
 const dialog=live.el('#game-dialog');a.equal(dialog.open,true);
 const walk=(e)=>[e,...e.children.flatMap(walk)];
 const content=walk(live.el('#dialog-content'));
 a.ok(content.some(n=>n.textContent==='The storm takes you'));
 const retry=content.find(n=>n.textContent==='Try again');a.ok(retry);retry.click();
 a.equal(dialog.open,false);a.equal(live.el('#continue-button').hidden,true);
 live.klass.click();
 const freshAgain=JSON.parse(save);
 a.equal(freshAgain.turns,0);a.equal(freshAgain.floor,1);a.equal(freshAgain.hp,freshAgain.maxHp);
});
test('pointer autowalk routes around walls and stops without descending on reached stairs',()=>{
 save=null;
 const script=process.argv[2], first=world(script);first.klass.click();
 const fresh=JSON.parse(save);
 const map=Array.from({length:16},()=>Array(24).fill('wall'));
 for(const [x,y] of [[5,5],[5,6],[6,6],[7,6],[8,6],[8,5]])map[y][x]='floor';
 save=JSON.stringify({...fresh,map,player:{x:5,y:5},stairs:{x:8,y:5},seen:map.map(row=>row.map(c=>c==='floor')),enemies:[],ground:[],traps:[]});
 const live=world(script);live.el('#continue-button').click();
 const canvas=live.el('#dungeon');
 canvas.listeners.click({clientX:12+8.5*32,clientY:24+5.5*32});
 a.deepEqual(JSON.parse(save).player,{x:5,y:6});
 for(const [x,y] of [[6,6],[7,6],[8,6],[8,5]]){
   a.equal(live.timers.size,1);
   live.tick();
   a.deepEqual(JSON.parse(save).player,{x,y});
 }
 const arrived=JSON.parse(save);
 a.equal(arrived.turns,5);a.equal(arrived.floor,1);a.equal(live.timers.size,0);
 // Clicking an unseen wall cannot move the indexed player or start another route.
 canvas.listeners.click({clientX:12+13.5*32,clientY:24+12.5*32});
 a.deepEqual(JSON.parse(save),arrived);a.equal(live.timers.size,0);
});
test('Ward mitigates both enemy attack styles and the Warden’s defeat clears the finished run',()=>{
 save=null;
 const script=process.argv[2], first=world(script);first.klass.click();
 const fresh=JSON.parse(save);
 const map=Array.from({length:16},(_,y)=>Array.from({length:24},(_,x)=>x&&x<23&&y&&y<15?'floor':'wall'));
 const enemy=(id,x,y,opts={})=>({id,kind:'rat',name:id,glyph:'r',color:'#aaa',x,y,hp:30,maxHp:30,attack:6,xp:9,boss:false,ranged:false,...opts});
 const fixture={...fresh,level:3,floor:4,map,player:{x:5,y:5},stairs:null,ground:[],traps:[],enemies:[enemy('Sentry',8,5,{ranged:true}),enemy('Rat',5,6)]};
 save=JSON.stringify(fixture);
 const live=world(script);live.el('#continue-button').click();
 live.key('4');
 const warded=JSON.parse(save);
 a.equal(warded.turns,fixture.turns+1);
 a.ok(fixture.hp-warded.hp>=4 && fixture.hp-warded.hp<=6);
 a.match(JSON.stringify(warded),/Sentry casts into you/);
 a.match(JSON.stringify(warded),/Rat strikes you/);
 a.equal(warded.ward,2);
 save=JSON.stringify({...fixture,enemies:[enemy('Gale Warden',6,5,{boss:true,ranged:true,hp:1,xp:90})]});
 const last=world(script);last.el('#continue-button').click();
 last.key('1');
 a.equal(save,null);
 a.equal(last.el('#game-dialog').open,true);
 const walk=(e)=>[e,...e.children.flatMap(walk)];
 const contents=walk(last.el('#dialog-content'));
 a.ok(contents.some(e=>e.textContent==='The wind falls silent'));
 contents.find(e=>e.textContent==='Begin another journey').click();
 a.equal(last.el('#continue-button').hidden,true);
 a.equal(last.el('#game-dialog').open,false);
});
test('startup reports an unavailable canvas and refuses corrupt or vanished saves',()=>{
 const script=process.argv[2];
 a.throws(()=>world(script,{wrongCanvas:true}),/Unexpected element at #dungeon/);
 a.throws(()=>world(script,{noContext:true}),/Canvas 2D unavailable/);
 save='{';
 const title=world(script);
 a.equal(title.el('#continue-button').hidden,true);
 title.el('#continue-button').click();
 a.equal(title.el('#continue-button').hidden,true);
 title.el('#menu-button').click();
 a.equal(title.el('#intro-scrim').hidden,false);
});

test('class and spell controls reflect actual loadouts, and saving to title is reversible',()=>{
 save=null;
 const script=process.argv[2], title=world(script);
 a.equal(title.spellButtons.storm.disabled,true);
 a.equal(title.spellButtons.storm.label.textContent,'Learn at level 2');
 a.equal(title.floorIndicators.filter(bar=>bar.classes.has('active')).length,0);
 title.choices.wayfarer.click();
 a.match(title.el('#class-label').textContent,/Wayfarer/);
 a.equal(title.spellButtons.frost.disabled,false);
 a.equal(title.floorIndicators[0].classes.has('active'),true);
 title.key('i');
 a.equal(title.el('.inventory-card').scrolled.block,'center');
 title.key('Escape');
 a.equal(title.el('#game-dialog').open,true);
 title.key('w');
 a.equal(JSON.parse(save).turns,0);
 title.key('Escape');
 a.equal(title.el('#game-dialog').open,false);
 title.el('#menu-button').click();
 title.el('#menu-button').click(); // Opening twice keeps the same dialog instead of stacking.
 const walk=node=>[node,...node.children.flatMap(walk)];
 const returnTitle=walk(title.el('#dialog-content')).find(node=>node.textContent==='Save & return to title');
 a.equal(returnTitle.className,'secondary');returnTitle.click();
 a.equal(title.el('#intro-scrim').hidden,false);
 a.equal(title.el('#continue-button').hidden,false);
 title.el('#continue-button').click();
 a.equal(title.el('#intro-scrim').hidden,true);
});

test('repeated procedural room candidates trigger a nonempty fallback layout',()=>{
 save=null;
 const script=process.argv[2], w=world(script,{random:()=>.25});
 w.choices.sentinel.click(); const game=JSON.parse(save);
 a.match(w.el('#class-label').textContent,/Sentinel/);
 const reached=new Set(), queue=[game.player];
 while(queue.length){
  const {x,y}=queue.shift(), k=x+','+y;
  if(reached.has(k)||!['floor','stairs'].includes(game.map[y]?.[x]))continue;
  reached.add(k);queue.push({x:x-1,y},{x:x+1,y},{x,y:y-1},{x,y:y+1});
 }
 a.equal(game.map[game.stairs.y][game.stairs.x],'floor');
 a.ok(reached.size>=26);
});

test('a melee strike spends a turn, unlocks Ward at level three, and rejects redundant or stale item actions',()=>{
 save=null;
 const script=process.argv[2], initial=world(script); initial.klass.click();
 const fresh=JSON.parse(save);
 const map=Array.from({length:16},(_,y)=>Array.from({length:24},(_,x)=>x&&x<23&&y&&y<15?'floor':'wall'));
 const enemy={id:'melee-1',kind:'rat',name:'Cellar Rat',glyph:'r',color:'#aaa',x:6,y:5,hp:1,maxHp:15,attack:3,xp:12,boss:false,ranged:false};
 const tool={id:'w',type:'weapon',name:'Sabre',weight:2,icon:'w',detail:'slashing',attack:4};
 const stage={...fresh,map,player:{x:5,y:5},stairs:{x:12,y:4},level:2,xp:fresh.nextXp-1,enemies:[enemy],traps:[],inventory:[...fresh.inventory,tool]};
 save=JSON.stringify(stage);
 const live=world(script,{random:()=>.9}); live.el('#continue-button').click();
 const inventory=live.el('#inventory-list');
 // Send through the actual event boundary for an authored inventory item.
 const element=(action,id)=>{const item=new inventory.constructor();item.dataset={itemId:id,itemAction:action};return item;};
 inventory.listeners.click({target:null});
 inventory.listeners.click({target:element('equip','w')});
 const equipped=JSON.parse(save);
 a.equal(equipped.equipment.weapon,'w');
 inventory.listeners.click({target:element('equip','w')});
 inventory.listeners.click({target:element('drop','unknown')});
 a.deepEqual(JSON.parse(save),equipped);
 live.key('d');
 const after=JSON.parse(save);
 a.equal(after.enemies.length,0);a.equal(after.level,3);
 a.equal(live.spellButtons.ward.disabled,false);
 a.match(JSON.stringify(after),/You learn Wind Ward/);
 inventory.listeners.click({target:element('use','w')});
 inventory.listeners.click({target:element('drop','w')});
 a.equal(JSON.parse(save).equipment.weapon,null);
});

test('low mana, missing targets and empty ground leave turns and resources unchanged',()=>{
 save=null;
 const script=process.argv[2], title=world(script);title.klass.click();
 const fresh=JSON.parse(save), snapshot=()=>JSON.parse(save);
 save=JSON.stringify({...fresh,mp:0,enemies:[],ground:[]});
 const live=world(script);live.el('#continue-button').click();
 const before=snapshot();
 live.spellButtons.frost.click();live.key('g');a.deepEqual(snapshot(),before);
 save=JSON.stringify({...fresh,enemies:[],ground:[]});
 const fit=world(script);fit.el('#continue-button').click();
 const active=snapshot();
 fit.spellButtons.frost.click();a.deepEqual(snapshot(),active);
});

test('both corridor generation orderings allocate a final floor and place a Warden',()=>{
 save=null; const script=process.argv[2];
 const first=world(script,{random:()=>.75});first.klass.click();
 const opened=JSON.parse(save);
 save=JSON.stringify({...opened,floor:3,player:{...opened.stairs}});
 const next=world(script,{random:()=>.75});next.el('#continue-button').click();
 next.key('e');
 const final=JSON.parse(save);
 a.equal(final.floor,4);a.equal(final.stairs,null);
 const [boss]=final.enemies.filter(enemy=>enemy.boss);
 a.ok(boss);
 a.equal(final.map[boss.y][boss.x],'floor');
});

test('nonlethal and lethal enemy attacks, critical rune survival, and splash victory persist correctly',()=>{
 save=null;const script=process.argv[2], initial=world(script);initial.klass.click();
 const base=JSON.parse(save), map=Array.from({length:16},(_,y)=>Array.from({length:24},(_,x)=>x&&x<23&&y&&y<15?'floor':'wall'));
 const enemy=(options)=>({id:'foe',kind:'rat',name:'Cellar Rat',glyph:'r',color:'#aaa',x:6,y:5,hp:80,maxHp:80,attack:8,xp:9,boss:false,ranged:false,...options});
 const baseRoom={...base,map,player:{x:5,y:5},stairs:{x:12,y:5},traps:[],equipment:{weapon:null,armor:null},level:2};
 function start(overrides,random){save=JSON.stringify({...baseRoom,...overrides});const w=world(script,{random});w.el('#continue-button').click();return w;}
 const live=start({enemies:[enemy({})]},()=>.9);
 live.key('d'); const melee=JSON.parse(save);
 a.ok(melee.enemies[0].hp<80);a.ok(melee.hp<base.hp);a.ok(melee.hp>0);
 live.key('1'); const frost=JSON.parse(save);
 a.ok(frost.enemies[0].hp>0&&frost.enemies[0].hp<melee.enemies[0].hp);
 const rune=start({enemies:[],traps:[{x:6,y:5,revealed:false,damage:3}]});
 rune.key('d');a.equal(JSON.parse(save).hp,base.hp-3);
 const defeated=start({hp:1,enemies:[enemy({attack:12}),enemy({id:'other',x:8,y:7})]});
 defeated.key('d');a.equal(save,null);a.equal(defeated.el('#game-dialog').open,true);
 const storm=start({enemies:[enemy({boss:true,hp:1}),enemy({id:'nearby',x:7,y:5,hp:1})]},()=>0);
 storm.key('3');a.equal(save,null);a.equal(storm.el('#game-dialog').open,true);
 a.ok(storm.el('#dialog-content').children[0].children.some(node=>node.textContent==='The wind falls silent'));
});

test('pointer routing stops beside an enemy and rejects unreachable or blocked tiles',()=>{
 save=null;const script=process.argv[2], initial=world(script);initial.klass.click();
 const base=JSON.parse(save), map=Array.from({length:16},()=>Array(24).fill('wall'));
 for(let x=4;x<=10;x++)map[5][x]='floor';
 map[8][9]='floor';
 const foe={id:'f',kind:'rat',name:'Cellar Rat',glyph:'r',color:'#aaa',x:8,y:5,hp:70,maxHp:70,attack:1,xp:9,boss:false,ranged:false};
 save=JSON.stringify({...base,map,player:{x:4,y:5},stairs:{x:10,y:5},enemies:[foe],traps:[]});
 const live=world(script);
 const point=(x,y)=>live.el('#dungeon').listeners.click({clientX:12+(x+.5)*32,clientY:24+(y+.5)*32});
 point(5,5); a.equal(live.timers.size,0,'no game yet');
 live.el('#continue-button').click();
 live.key('w');a.deepEqual(JSON.parse(save).player,{x:4,y:5});
 point(8,5);
 for(let i=0;i<8&&live.timers.size;i++)live.tick();
 a.ok(JSON.parse(save).player.x>4);
 a.notEqual(JSON.parse(save).player.x,8);
 const blocked=JSON.parse(save);
 point(9,8);a.equal(live.timers.size,0);
 a.deepEqual(JSON.parse(save).player,blocked.player);
 live.key('Escape');point(4,5);a.equal(live.timers.size,0);
});

test('broken storage leaves a playable in-memory session without replacing a prior save',()=>{
 const script=process.argv[2];save=null;
 const denied=world(script,{storageDenied:true});
 denied.klass.click();
 a.equal(save,null);
 a.match(denied.el('#class-label').textContent,/Arcanist/);
 a.equal(denied.el('#intro-scrim').hidden,true);
});

test('compact or stale interface controls remain safe without labels or known action IDs',()=>{
 save=null; const script=process.argv[2], w=world(script);
 w.choices.wayfarer.dataset.class='obsolete';
 w.choices.wayfarer.click();
 w.key('w');a.equal(save,null);
 w.spellButtons.storm.dataset.spell='obsolete';
 w.spellButtons.storm.listeners.click();
 w.spellButtons.ward.querySelector=()=>null;
 w.klass.click();a.ok(save);
 const before=JSON.parse(save);
 w.key('x');a.deepEqual(JSON.parse(save),before);
});

test('adjacent pointer clicks move immediately, while a diagonal caster and a trapped enemy resolve correctly',()=>{
 save=null;const script=process.argv[2], initial=world(script);initial.klass.click();
 const base=JSON.parse(save), map=Array.from({length:16},()=>Array(24).fill('wall'));
 for(let x=4;x<=10;x++)map[5][x]='floor';
 map[6][6]='floor';map[7][9]='floor';
 const enemy=(options)=>({id:'diagonal',kind:'rat',name:'Diagonal hexer',glyph:'r',color:'#aaa',x:6,y:6,hp:70,maxHp:70,attack:3,xp:9,boss:false,ranged:true,...options});
 save=JSON.stringify({...base,map,player:{x:4,y:5},stairs:{x:10,y:5},enemies:[enemy({}),enemy({id:'trapped',x:9,y:7,ranged:false})],traps:[]});
 const live=world(script);live.el('#continue-button').click();
 live.el('#dungeon').listeners.click({clientX:12+5.5*32,clientY:24+5.5*32});
 const moved=JSON.parse(save);
 a.deepEqual(moved.player,{x:5,y:5});a.equal(live.timers.size,0);
 a.deepEqual(moved.enemies.map(({x,y})=>[x,y]),[[6,6],[9,7]]);
 a.match(JSON.stringify(moved),/Diagonal hexer casts into you/);
});

test('late spell and inventory callbacks cannot mutate a finished run',()=>{
 save=null;const script=process.argv[2], init=world(script);init.klass.click();
 const base=JSON.parse(save), map=Array.from({length:16},(_,y)=>Array.from({length:24},(_,x)=>x&&x<23&&y&&y<15?'floor':'wall'));
 const pot={id:'late-tonic',type:'potion',name:'Late tonic',weight:1,icon:'p',detail:'restorative',effect:'heal',amount:12};
 save=JSON.stringify({...base,map,player:{x:5,y:5},stairs:{x:12,y:5},hp:1,enemies:[],ground:[],inventory:[...base.inventory,pot],traps:[{x:6,y:5,revealed:false,damage:8}]});
 const w=world(script);w.el('#continue-button').click();w.key('d');
 a.equal(save,null);a.equal(w.el('#game-dialog').open,true);
 w.spellButtons.mend.listeners.click();
 const inventory=w.el('#inventory-list'), target=new inventory.constructor();
 target.dataset={itemId:pot.id,itemAction:'use'};inventory.listeners.click({target});
 a.equal(save,null);
 a.equal(w.el('#game-dialog').open,true);
});

process.on('exit',()=>{
 const output=process.argv[3]; if(!output||process.exitCode)return;
 a.ok(contexts.length>=2);
 const raw=contexts.map((c)=>JSON.parse(JSON.stringify(c.__windglassCov)));
 fs.writeFileSync(output,JSON.stringify(raw),{flag:'wx'});
});
