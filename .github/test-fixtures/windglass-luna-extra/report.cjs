const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {spawnSync}=require('node:child_process');
const root=path.resolve(__dirname,'../../..'), tools=path.join(root,'coverage-tools');
const scratch=fs.mkdtempSync(path.join(os.tmpdir(),'windglass-extra-'));
try{
 for(const file of ['game.ts','game.js','tsconfig.json'])fs.copyFileSync(path.join(root,file),path.join(scratch,file));
 const staged=path.join(scratch,'coverage-tools');fs.mkdirSync(staged);
 fs.symlinkSync(path.join(tools,'node_modules'),path.join(staged,'node_modules'),'junction');
 fs.copyFileSync(path.join(tools,'report.cjs'),path.join(staged,'report.cjs'));
 let original=fs.readFileSync(path.join(tools,'gameplay.cjs'),'utf8');
 const setup="const klass=new El(); klass.dataset.class='arcanist';";
 if(!original.includes(setup))throw new Error('Expected existing class fixture');
 original=original.replace(setup,setup+" const spells=['frost','mend','storm','ward','invalid'].map(spell=>{const el=new El();el.dataset.spell=spell;el.querySelector=()=>el.label??=new El();return el;});")
   .replace("s==='.class-choice'?[klass]:[]", "s==='.class-choice'?[klass]:s==='.spell-button'?spells:[]")
   .replace("return {el,klass,timers", "return {el,klass,spells,timers");
 const extra=fs.readFileSync(path.join(__dirname,'extra.inc'),'utf8');
 fs.writeFileSync(path.join(staged,'gameplay.cjs'),original+'\n'+extra);
 const run=spawnSync(process.execPath,[path.join(staged,'report.cjs')],{stdio:'inherit'});
 if(run.status!==0)throw run.error || new Error('Coverage tests failed');
}finally{fs.rmSync(scratch,{recursive:true,force:true});}
