
test('title rejects bad saves, permits legal alternate classes and restores from menu',()=>{
 const script=process.argv[2];
 for(const candidate of ['{bad','null',JSON.stringify({version:2}),JSON.stringify({version:1,map:{}}),JSON.stringify({version:1,map:[]})]){
  save=candidate;
  const title=world(script);
  a.equal(title.el('#continue-button').hidden,true);
  title.el('#continue-button').click();
  title.el('#menu-button').click();
  title.key('w');
  a.equal(save,candidate);
 }
 for(const classId of ['sentinel','wayfarer']){
  save=null;const ui=world(script);
  ui.klass.dataset.class='invalid';ui.klass.click();a.equal(save,null);
  ui.klass.dataset.class=classId;ui.klass.click();
  const started=JSON.parse(save);
  a.equal(started.classId,classId);
  ui.key('i');ui.key('Escape');
  a.equal(ui.el('#game-dialog').open,true);
  ui.key('w');a.deepEqual(JSON.parse(save),started);
  ui.key('Escape');a.equal(ui.el('#game-dialog').open,false);
 }
});

test('blocked movement, empty gathering and unavailable spells spend no turn',()=>{
 save=null;
 const script=process.argv[2], first=world(script);
 first.klass.click();const started=JSON.parse(save);
 const s={...started,level:3,enemies:[],ground:[],mp:0};
 s.map[s.player.y][s.player.x+1]='wall';
 save=JSON.stringify(s);
 const ui=world(script);ui.el('#continue-button').click();
 const initial=JSON.parse(save);
 ui.key('d');ui.key('g');ui.key('1');ui.key('4');
 a.equal(JSON.parse(save).turns,initial.turns);
 a.equal(JSON.parse(save).mp,0);
 save=JSON.stringify({...s,mp:15});
 const ready=world(script);ready.el('#continue-button').click();
 ready.key('1');ready.key('3');
 a.equal(JSON.parse(save).mp,15);
 a.equal(JSON.parse(save).turns,initial.turns);
});

test('visible spell controls reflect unlocks and activate learned magic',()=>{
 save=null;
 const script=process.argv[2],first=world(script);
 a.equal(first.spells[0].disabled,true);
 first.klass.click();
 a.equal(first.spells[0].disabled,false);
 a.equal(first.spells[2].disabled,true);
 a.equal(first.spells[2].label.textContent,'Learn at level 2');
 a.equal(first.spells[3].label.textContent,'Learn at level 3');
 const started=JSON.parse(save);
 save=JSON.stringify({...started,level:3,hp:started.maxHp-8,enemies:[]});
 const later=world(script);later.el('#continue-button').click();
 a.equal(later.spells[2].disabled,false);
 a.equal(later.spells[3].label.textContent,'6 mana');
 later.spells[1].click();
 a.equal(JSON.parse(save).hp,started.maxHp);
});
