import fs from "node:fs";
import assert from "node:assert/strict";
const out=".tmp-voice-review";
fs.mkdirSync(out,{recursive:true});
for(const f of fs.readdirSync("src-tauri")){
  if(!["gen","target"].includes(f))fs.cpSync("src-tauri/"+f,out+"/"+f,{recursive:true});
}
function change(name,pattern,value){
  const file=out+"/"+name;
  const data=fs.readFileSync(file,"utf8");
  const next=data.replace(pattern,value);
  assert.notEqual(next,data,"Review patch no longer matches "+name+" "+pattern);
  fs.writeFileSync(file,next);
}
const config=JSON.parse(fs.readFileSync(out+"/tauri.conf.json","utf8"));
config.identifier="app.efir.desktop.voicereview";
config.productName=config.mainBinaryName="BipovoVoiceReview";
config.app.windows[0].title="Бипово · Проверка связи";
config.bundle.active=false;
fs.writeFileSync(out+"/tauri.conf.json",JSON.stringify(config,null,2));
for(const file of ["Cargo.toml","Cargo.lock"]) change(file,/name\s*=\s*"efir"/,'name = "bipovo-voice-review"');
const main="src/main.rs";
change(main,'.app_name("EFIR")','.app_name("BipovoVoiceReview")');
change(main,/updates::install_pending\(app.handle\(\)\);\s*updates::background\(app.handle\(\).clone\(\)\);/,"");
change(main,"updates::check_update, updates::install_update,","");
change(main,"windows(&a, &e, end > 0);","// No forced breaks in the voice review.");
change(main,/"auto" => \{[\s\S]*?\n        \}/,'"auto" => return Ok(Value::Bool(false)),');
change(main,'tr("Бипово", "Bipovo")','tr("Бипово · Проверка связи", "Bipovo Voice Review")');
change(main,'tr("Завершить Бипово", "Quit Bipovo")','tr("Завершить проверку связи", "Quit Voice Review")');
change("src/integration.rs",/"app\.efir\.desktop"/g,'"app.efir.desktop.voicereview"');
change("src/integration.rs",'const CURRENT: &str = "Bipovo";','const CURRENT: &str = "BipovoVoiceReview";');
change("src/integration.rs","let m = app.global_shortcut();","let keys: Vec<String> = Vec::new(); let m = app.global_shortcut();");
