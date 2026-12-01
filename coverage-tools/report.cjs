const a=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),cp=require('node:child_process');
const ts=require('typescript'),C=require('istanbul-lib-coverage'),{createInstrumenter}=require('istanbul-lib-instrument');
const root=path.resolve(__dirname,'..'), project=path.join(root,'tsconfig.json');
const config=ts.readConfigFile(project,ts.sys.readFile);
a.ok(!config.error);
const cfg=ts.parseJsonConfigFileContent(config.config,ts.sys,root);
a.ok(!cfg.errors.length);
a.deepEqual(cfg.fileNames.map(p=>path.relative(root,p)).sort(),['game.ts'],'check authored runtime inventory');
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'windglass-coverage-'));
function run(script,args) {
 cp.execFileSync(process.execPath,[script,...args],{cwd:tmp,stdio:'inherit',timeout:30000});
}
try {
 run(require.resolve('typescript/lib/tsc'),['-p',project,'--outDir',tmp]);
 const shipped=path.join(root,'game.js');
 a.deepEqual(fs.readFileSync(path.join(tmp,'game.js')),fs.readFileSync(shipped),'shipped JS is not the exact TS compiler output');
 const test=path.join(__dirname,'gameplay.cjs');
 run(test,[shipped]);
 const i=createInstrumenter({esModules:false,parserPlugins:['typescript'],coverageVariable:'__windglassCov'});
 const instrumented=i.instrumentSync(fs.readFileSync(path.join(root,'game.ts'),'utf8'),'game.ts');
 const reference=JSON.parse(JSON.stringify(i.lastFileCoverage())), f=path.join(tmp,'app.js'), out=path.join(tmp,'raw.json');
 fs.writeFileSync(f,ts.transpileModule(instrumented,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.None},fileName:'game.ts'}).outputText,{flag:'wx'});
 const hash=fs.readFileSync(f,'utf8').match(/var hash = "([a-f0-9]{40})"/)?.[1];
 a.ok(hash);
 run(test,[f,out]);
 const combined=structuredClone(reference), realms=JSON.parse(fs.readFileSync(out));
 a.ok(Array.isArray(realms)&&realms.length>1);
 for(const realm of realms){
  a.deepEqual(Object.keys(realm),['game.ts']);
  const m=realm['game.ts']; a.equal(m.hash,hash);
  for(const key of ['statementMap','fnMap','branchMap']) a.deepEqual(m[key],reference[key]);
  for(const key of ['s','f','b']){
   a.deepEqual(Object.keys(m[key]),Object.keys(reference[key]));
   for(const id of Object.keys(m[key])){
    const v=m[key][id];
    if(key==='b'){
     a.equal(v.length,reference[key][id].length);
     for(let j=0;j<v.length;j++){a.ok(Number.isSafeInteger(v[j])&&v[j]>=0);combined[key][id][j]+=v[j];}
    }else{
     a.ok(Number.isSafeInteger(v)&&v>=0);combined[key][id]+=v;
    }
   }
  }
 }
 const summary=C.createFileCoverage(combined).toSummary().toJSON();
 console.log(JSON.stringify({scope:'game.ts, entire authored shipped application; Node VM, no browser or pixel fidelity',summary},null,2));
} finally { fs.rmSync(tmp,{recursive:true,force:true}); }
