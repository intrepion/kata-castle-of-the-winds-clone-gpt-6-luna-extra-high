const vm=require('node:vm'),fs=require('node:fs'),a=require('node:assert/strict'),test=require('node:test');
let save, ctx; const contexts=[];
function world(script){
 class El{
  constructor(){this.style={};this.dataset={};this.children=[];this.listeners={};this.classList={toggle(){}};this.hidden=false;}
  addEventListener(k,v){this.listeners[k]=v;}
  append(...v){this.children.push(...v);}
  prepend(...v){this.children.unshift(...v);}
  replaceChildren(...v){this.children=v;}
  click(){this.listeners.click?.({target:this});}
  showModal(){this.open=true;}
  close(){this.open=false;}
  closest(sel){if(sel==="[data-item-action]"&&this.dataset.itemAction)return this;return null;} scrollIntoView(){}
  setAttribute(){}
 }
 const methods=['arc','beginPath','clearRect','closePath','ellipse','fill','fillRect','fillText','lineTo','moveTo','stroke','strokeRect'];
 class Canvas extends El{getBoundingClientRect(){return {left:12,top:24,width:768,height:512};}constructor(){super();this.width=768;this.height=512;}getContext(k){a.equal(k,'2d');return Object.fromEntries(methods.map(k=>[k,()=>{}]));}}
 const ids=new Map(), el=(name)=>{if(!ids.has(name))ids.set(name,name==='#dungeon'?new Canvas():new El());return ids.get(name);};
 const klass=new El(); klass.dataset.class='arcanist';
 const handlers={},timers=new Map();let last=0;
 const document={querySelector:el,querySelectorAll:s=>s==='.class-choice'?[klass]:[],createElement:()=>new El(),addEventListener:(k,v)=>handlers[k]=v};
 let seed=1234;const math=Object.create(Math);math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296); ctx=vm.createContext({Math:math,Element:El,HTMLElement:El,HTMLCanvasElement:Canvas,HTMLDialogElement:El,HTMLButtonElement:El,document,
 localStorage:{getItem:()=>save??null,setItem(k,v){save=v},removeItem(){save=null}},
 setTimeout:(fn,ms)=>{a.equal(ms,115); timers.set(++last,fn);return last;},clearTimeout:id=>timers.delete(id)});
 vm.runInContext(fs.readFileSync(script,'utf8'),ctx,{filename:script,timeout:2500});
 contexts.push(ctx); return {el,klass,timers,tick(){const [id,fn]=timers.entries().next().value;timers.delete(id);fn();},key:key=>handlers.keydown({key,preventDefault(){}})};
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
process.on('exit',()=>{
 const output=process.argv[3]; if(!output||process.exitCode)return;
 a.ok(contexts.length>=2);
 const raw=contexts.map((c)=>JSON.parse(JSON.stringify(c.__windglassCov)));
 fs.writeFileSync(output,JSON.stringify(raw),{flag:'wx'});
});
