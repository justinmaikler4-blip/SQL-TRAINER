"use strict";
const $=s=>document.querySelector(s);
const esc=t=>String(t).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
const CDN="https://cdnjs.cloudflare.com/ajax/libs/sql.js/1.13.0/";
const KEY="sqlsandbox.v1";
let SQL,db,meta={current:"shop",own:{},drafts:{},history:[],solved:{},auto:true,tab:"editor",task:0};
const open={};
try{Object.assign(meta,JSON.parse(localStorage.getItem(KEY)||"{}"));}catch(e){}
const saveMeta=()=>{try{localStorage.setItem(KEY,JSON.stringify(meta));}catch(e){}};

/* ===== Speicher (IndexedDB) ===== */
let idbP;
function idb(){return idbP||(idbP=new Promise((ok,no)=>{const r=indexedDB.open("sqlsandbox",1);r.onupgradeneeded=()=>r.result.createObjectStore("f");r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error);}));}
async function store(mode,fn){const d=await idb();return new Promise((ok,no)=>{const t=d.transaction("f",mode),r=fn(t.objectStore("f"));t.oncomplete=()=>ok(r.result);t.onerror=t.onabort=()=>no(t.error);});}
const put=(k,v)=>store("readwrite",s=>s.put(v,k));
const get=k=>store("readonly",s=>s.get(k));
const del=k=>store("readwrite",s=>s.delete(k));

/* ===== Datenbanken ===== */
const dbName=id=>DEFAULT_DBS[id]?DEFAULT_DBS[id].name:meta.own[id];
function make(bytes){const d=new SQL.Database(bytes);d.exec("PRAGMA foreign_keys = ON");return d;}
function seeded(id){const d=make();if(DEFAULT_DBS[id])d.exec(DEFAULT_DBS[id].sql);return d;}
async function use(id){
  if(!dbName(id))id="shop";
  if(!open[id]){
    let bytes;try{bytes=await get("db:"+id);}catch(e){}
    open[id]=bytes?make(bytes):seeded(id);
  }
  db=open[id];meta.current=id;saveMeta();
}
function inTransaction(d){try{d.exec("BEGIN");d.exec("ROLLBACK");return false;}catch(e){return true;}}
async function persist(){
  if(inTransaction(db))return;
  const bytes=db.export();db.exec("PRAGMA foreign_keys = ON"); /* export() setzt die Einstellung zurück */
  try{await put("db:"+meta.current,bytes);}catch(e){message("Speichern nicht möglich. Änderungen bleiben nur bis zum Schließen erhalten.");}
}
async function reset(){
  const id=meta.current;let base;
  if(!DEFAULT_DBS[id])try{base=await get("base:"+id);}catch(e){}
  db.close();open[id]=db=base?make(base):seeded(id);
  await persist();refresh();$("#out").innerHTML="";message("Zurückgesetzt auf den Ausgangszustand.");
}

function rows(d,sql){const r=d.exec(sql);return r.length?r[0].values:[];}
const ident=n=>'"'+n.replace(/"/g,'""')+'"';
function schema(){
  return rows(db,"SELECT name, type FROM sqlite_master WHERE type IN ('table','view') AND name NOT LIKE 'sqlite_%' ORDER BY name").map(([name,type])=>({name,type,
    cols:rows(db,`PRAGMA table_info(${ident(name)})`),fks:rows(db,`PRAGMA foreign_key_list(${ident(name)})`),count:rows(db,`SELECT COUNT(*) FROM ${ident(name)}`)[0][0]}));
}
function names(){const s=new Set();try{schema().forEach(t=>{s.add(t.name.toLowerCase());t.cols.forEach(c=>s.add(c[1].toLowerCase()));});}catch(e){}return s;}
let known=new Set();

/* ===== Ausführen ===== */
function table(cols,vals){
  const shown=vals.slice(0,500);
  return `<div class="scroll"><table><thead><tr>${cols.map(c=>`<th>${esc(c)}</th>`).join("")}</tr></thead><tbody>${shown.map(r=>`<tr>${r.map(v=>v===null?'<td class="null">NULL</td>':`<td>${esc(v)}</td>`).join("")}</tr>`).join("")}</tbody></table></div><p class="muted">${vals.length} Zeile${vals.length===1?"":"n"}${vals.length>500?" (die ersten 500 werden angezeigt)":""}</p>`;
}
function explain(msg){
  let m;
  if(m=msg.match(/no such table: (\S+)/))return `Die Tabelle „${m[1]}“ gibt es nicht.`+hint(m[1]);
  if(m=msg.match(/no such column: (\S+)/))return `Die Spalte „${m[1]}“ gibt es nicht. Text gehört in 'einfache Anführungszeichen'.`+hint(m[1].split(".").pop());
  if(m=msg.match(/near "(.*?)": syntax error/))return `Syntaxfehler bei „${m[1]}“. Prüfe Schreibweise, Kommas und die Reihenfolge SELECT, FROM, WHERE, GROUP BY, HAVING, ORDER BY.`+hint(m[1]);
  if(/incomplete input/.test(msg))return "Der Befehl ist unvollständig. Fehlt eine Klammer oder ein Anführungszeichen?";
  if(/FOREIGN KEY/.test(msg))return "Fremdschlüssel verletzt: Der verwiesene Datensatz fehlt, oder andere Datensätze verweisen noch auf diesen.";
  if(/UNIQUE constraint/.test(msg))return "Dieser Wert muss eindeutig sein und existiert schon (Primärschlüssel oder UNIQUE).";
  if(/NOT NULL constraint/.test(msg))return "Eine Pflichtspalte (NOT NULL) hat keinen Wert.";
  if(/CHECK constraint/.test(msg))return "Der Wert verletzt eine CHECK-Regel der Tabelle.";
  if(/ambiguous column/.test(msg))return "Spaltenname ist mehrdeutig. Schreibe die Tabelle davor, z. B. kunden.kunden_id.";
  if(/already exists/.test(msg))return "Das gibt es bereits.";
  if(/misuse of aggregate/.test(msg))return "Aggregatfunktionen wie COUNT oder AVG sind in WHERE nicht erlaubt. Nutze HAVING oder eine Unterabfrage.";
  return "";
}
function hint(w){const s=suggest(w,known);return s?` Meintest du „${KEYWORDS.has(s.toUpperCase())?s.toUpperCase():s}“?`:"";}
function errorBox(e){const m=e.message||String(e),x=explain(m);return `<div class="box bad" role="alert"><b>Fehler</b>${x?`<p>${esc(x)}</p>`:""}<code>${esc(m)}</code></div>`;}
function execute(d,sql){
  let html="",last=null,n=0;
  try{
    for(const st of d.iterateStatements(sql)){
      const cols=st.getColumnNames(),vals=[];
      while(st.step())vals.push(st.get());
      n++;
      if(cols.length){last={cols,vals};html+=table(cols,vals);}
      else{const text=st.getSQL().replace(/^(\s|--[^\n]*\n|\/\*[\s\S]*?\*\/)+/,"");
        html+=`<div class="box good">Ausgeführt: ${esc(text.split(/\s+/)[0].toUpperCase().replace(";",""))}${/^(insert|update|delete)/i.test(text)?` · ${d.getRowsModified()} Zeile(n) betroffen`:""}</div>`;}
    }
  }catch(e){html+=errorBox(e);return {html,error:e,last,n};}
  if(!n)html='<p class="muted">Kein SQL-Befehl eingegeben.</p>';
  return {html,last,n};
}
const bare=sql=>tokens(sql).map(x=>x.type==="com"||x.type==="str"?" ":x.t).join("");
function risky(sql){return bare(sql).split(";").some(s=>/^\s*(delete\s+from|update)\b/i.test(s)&&!/\bwhere\b/i.test(s));}
async function run(){
  const ed=$("#sql");ed.value=plainQuotes(ed.value);
  if(meta.auto){const r=correctSql(ed.value,known);ed.value=r.sql;note(r.fixes);}
  paint();
  const sql=ed.value.trim();if(!sql)return;
  if(risky(sql)&&!await ask("UPDATE oder DELETE ohne WHERE betrifft ALLE Zeilen. Wirklich ausführen? (Mit „Zurücksetzen“ bekommst du die Daten wieder.)"))return;
  const r=execute(db,sql);
  $("#out").innerHTML=r.html+(inTransaction(db)?'<div class="box">Transaktion offen: COMMIT speichert, ROLLBACK verwirft.</div>':"");
  meta.history=[sql,...meta.history.filter(h=>h!==sql)].slice(0,30);saveMeta();
  await persist();refresh();
}

/* ===== Editor ===== */
function paint(){
  const v=$("#sql").value;
  $("#hl").innerHTML=tokens(v).map(x=>{const c=x.type==="word"?(KEYWORDS.has(x.t.toUpperCase())&&!known.has(x.t.toLowerCase())||FUNCS.has(x.t.toUpperCase())?"kw":""):x.type==="word"?"":x.type;return c&&c!=="other"?`<span class="${c}">${esc(x.t)}</span>`:esc(x.t);}).join("")+"\n ";
  meta.drafts[meta.current]=v;saveMeta();
}
let undoText=null;
function note(fixes){if(fixes.length){$("#fix").hidden=false;$("#fixtext").textContent="Korrigiert: "+fixes.join(", ");}}
function onInput(e){
  const ed=e.target;
  if(!e.isComposing){
    const pos=ed.selectionStart,q=plainQuotes(ed.value);
    if(q!==ed.value){ed.value=q;ed.setSelectionRange(pos,pos);}
    const ch=ed.value[pos-1];
    if(meta.auto&&e.inputType&&e.inputType.startsWith("insert")&&ch&&/[\s;,()*=]/.test(ch)){
      const before=ed.value,r=correctSql(before,known,pos-1);
      if(r.sql!==before){
        if(r.fixes.length)undoText=before;
        ed.value=r.sql;const p=pos+r.sql.length-before.length;ed.setSelectionRange(p,p);note(r.fixes);
      }
    }
  }
  paint();
}
function insert(t){const ed=$("#sql");ed.setRangeText(t,ed.selectionStart,ed.selectionEnd,"end");ed.focus();paint();}
function setSql(t){$("#sql").value=t;paint();show("editor");}

/* ===== Oberfläche ===== */
function show(tab){
  meta.tab=tab;saveMeta();
  document.querySelectorAll("[data-page]").forEach(p=>p.hidden=p.dataset.page!==tab);
  document.querySelectorAll("[data-tab]").forEach(b=>b.setAttribute("aria-selected",b.dataset.tab===tab));
}
function refresh(){
  known=names();
  $("#dbs").innerHTML=[...Object.keys(DEFAULT_DBS),...Object.keys(meta.own)].map(id=>`<option value="${id}" ${id===meta.current?"selected":""}>${esc(dbName(id))}</option>`).join("");
  const own=!DEFAULT_DBS[meta.current];
  $("#ownbar").hidden=!own;
  const s=schema();
  $("#schema").innerHTML=s.length?s.map(t=>`<details class="box"><summary><b>${esc(t.name)}</b> <span class="muted">${t.count} Zeilen${t.type==="view"?" · View":""}</span></summary><ul>${t.cols.map(c=>{const f=t.fks.find(k=>k[3]===c[1]);return `<li><code>${esc(c[1])}</code> ${esc(c[2])}${c[5]?' <em>PK</em>':""}${c[3]?" NOT NULL":""}${f?` <em>FK → ${esc(f[2])}${f[4]?"."+esc(f[4]):""}</em>`:""}</li>`}).join("")}</ul><button data-view="${esc(t.name)}">Inhalt anzeigen</button></details>`).join(""):'<p class="box">Noch keine Tabellen. Lege unten eine an oder schreibe CREATE TABLE.</p>';
  paint();
}
function tasks(){
  const [id,level,text]=TASKS[meta.task];
  $("#tasklist").innerHTML=TASKS.map((t,i)=>`<option value="${i}" ${i===meta.task?"selected":""}>${meta.solved[i]?"✓ ":""}${i+1}. ${t[1]} · ${DEFAULT_DBS[t[0]].name}</option>`).join("");
  $("#tasktext").textContent=text;
  $("#taskinfo").textContent=`${level} · Datenbank ${DEFAULT_DBS[id].name} · ${Object.keys(meta.solved).length} von ${TASKS.length} gelöst`;
  $("#taskout").innerHTML="";
  const d=seeded(id);
  $("#tasktables").innerHTML=rows(d,"SELECT name FROM sqlite_master WHERE type='table'").map(([n])=>`<li><b>${n}</b> (${rows(d,`PRAGMA table_info(${n})`).map(c=>c[1]).join(", ")})</li>`).join("");
  d.close();
}
const norm=v=>typeof v==="number"?Math.round(v*1e6)/1e6:v;
function check(){
  const [id,,,solution]=TASKS[meta.task],ta=$("#answer");
  ta.value=plainQuotes(ta.value);if(meta.auto)ta.value=correctSql(ta.value,known).sql;
  if(!/^\s*(select|with)\b/i.test(bare(ta.value))){$("#taskout").innerHTML='<div class="box bad">Schreibe eine SELECT-Abfrage.</div>';return;}
  /* Prüfung immer auf frischen Standarddaten */
  const a=seeded(id),b=seeded(id),mine=execute(a,ta.value),want=execute(b,solution);a.close();b.close();
  if(mine.error){$("#taskout").innerHTML=mine.html;return;}
  const ordered=/order by/i.test(solution);
  const key=r=>{const x=r.vals.map(v=>JSON.stringify(v.map(norm)));return JSON.stringify(ordered?x:x.sort());};
  const ok=mine.n===1&&mine.last&&mine.last.cols.length===want.last.cols.length&&key(mine.last)===key(want.last);
  if(ok){meta.solved[meta.task]=1;saveMeta();tasks();}
  $("#taskout").innerHTML=(ok?'<div class="box good"><b>Richtig!</b></div>':'<div class="box bad"><b>Noch nicht richtig.</b> Vergleiche Spalten (auch ihre Reihenfolge), Zeilen und Sortierung.</div>')+mine.html;
}
let answer;
function ask(text){$("#mtext").textContent=text;$("#modal").showModal();return new Promise(r=>answer=r);}
function message(t){$("#msg").textContent=t;$("#msg").hidden=false;clearTimeout(message.t);message.t=setTimeout(()=>$("#msg").hidden=true,3500);}
function colRow(){
  const d=document.createElement("div");d.className="col";
  d.innerHTML='<input placeholder="Spaltenname" aria-label="Spaltenname" autocapitalize="off"><select aria-label="Datentyp"><option>INTEGER</option><option>VARCHAR(50)</option><option>DECIMAL(8,2)</option><option>DATE</option><option>TEXT</option></select><label><input type="checkbox" class="pk">PK</label><label><input type="checkbox" class="nn">NOT NULL</label><input class="ref" placeholder="Verweist auf: tabelle(spalte)" aria-label="Fremdschlüssel" autocapitalize="off">';
  $("#cols").append(d);
}
function build(){
  const q=n=>/^[A-Za-z_ÄÖÜäöüß][\wÄÖÜäöüß]*$/.test(n)&&!KEYWORDS.has(n.toUpperCase())?n:ident(n);
  const name=$("#tname").value.trim(),list=[...document.querySelectorAll(".col")].map(c=>({n:c.querySelector("input").value.trim(),t:c.querySelector("select").value,pk:c.querySelector(".pk").checked,nn:c.querySelector(".nn").checked,ref:c.querySelector(".ref").value.trim()})).filter(c=>c.n);
  if(!name||!list.length)return message("Bitte Tabellenname und mindestens eine Spalte angeben.");
  const pks=list.filter(c=>c.pk);
  const lines=list.map(c=>`  ${q(c.n)} ${c.t}${c.pk&&pks.length===1?" PRIMARY KEY":""}${c.nn?" NOT NULL":""}${c.ref?" REFERENCES "+c.ref:""}`);
  if(pks.length>1)lines.push(`  PRIMARY KEY (${pks.map(c=>q(c.n)).join(", ")})`);
  setSql(`CREATE TABLE ${q(name)} (\n${lines.join(",\n")}\n);`);
  message("SQL erzeugt. Mit „Ausführen“ wird die Tabelle angelegt.");
}
const actions={
  run,
  async reset(){if(await ask(`„${dbName(meta.current)}“ zurücksetzen? Alle Änderungen an den Tabellen gehen verloren.`))await reset();},
  async newdb(){
    const n=$("#newname").value.trim();if(!n)return message("Gib zuerst einen Namen ein.");
    const id="own"+Date.now();meta.own[id]=n;$("#newname").value="";await use(id);await persist();$("#sql").value="";refresh();$("#out").innerHTML="";message("Neue leere Datenbank angelegt.");
  },
  async savebase(){if(inTransaction(db))return message("Erst COMMIT oder ROLLBACK ausführen.");const b=db.export();db.exec("PRAGMA foreign_keys = ON");await put("base:"+meta.current,b);message("Gespeichert. „Zurücksetzen“ stellt diesen Stand wieder her.");},
  async deldb(){
    const id=meta.current;if(!await ask(`Eigene Datenbank „${dbName(id)}“ endgültig löschen?`))return;
    await del("db:"+id);await del("base:"+id);delete meta.own[id];delete meta.drafts[id];open[id].close();delete open[id];await switchTo("shop");
  },
  undo(){if(undoText!==null){setSql(undoText);undoText=null;meta.auto=false;$("#auto").checked=false;saveMeta();message("Rückgängig. Auto-Korrektur ist jetzt aus.");}$("#fix").hidden=true;},
  clear(){$("#sql").value="";$("#out").innerHTML="";$("#fix").hidden=true;paint();},
  addcol:colRow,build,check,
  solution(){$("#taskout").innerHTML=`<div class="box"><b>Eine mögliche Lösung</b><pre>${esc(TASKS[meta.task][3])};</pre></div>`;},
  next(){meta.task=(meta.task+1)%TASKS.length;saveMeta();$("#answer").value="";tasks();}
};
async function switchTo(id){await use(id);$("#sql").value=meta.drafts[meta.current]||"";$("#out").innerHTML="";$("#fix").hidden=true;refresh();}
document.addEventListener("click",async e=>{
  const b=e.target.closest("button");if(!b||!db)return;const d=b.dataset;
  if(d.act)await actions[d.act]();
  else if(d.tab){show(d.tab);if(d.tab==="history")$("#history").innerHTML=meta.history.map((h,i)=>`<button class="hist" data-h="${i}">${esc(h)}</button>`).join("")||'<p class="muted">Noch keine Befehle.</p>';}
  else if(d.ins)insert(d.ins);
  else if(d.view){setSql(`SELECT * FROM ${/^\w+$/.test(d.view)?d.view:ident(d.view)};`);await run();}
  else if(d.h)setSql(meta.history[d.h]);
  else if(d.cheat){if(meta.current!=="shop")await switchTo("shop");setSql(CHEATS[d.cheat][1]);message("Im Editor eingefügt (Datenbank Online-Shop).");}
});
$("#modal").addEventListener("close",()=>answer&&answer($("#modal").returnValue==="yes"));
$("#sql").addEventListener("input",onInput);
$("#sql").addEventListener("scroll",()=>{$("#hl").scrollTop=$("#sql").scrollTop;$("#hl").scrollLeft=$("#sql").scrollLeft;});
$("#sql").addEventListener("keydown",e=>{if(e.key==="Enter"&&(e.ctrlKey||e.metaKey)){e.preventDefault();run();}});
$("#dbs").addEventListener("change",e=>switchTo(e.target.value));
$("#auto").addEventListener("change",e=>{meta.auto=e.target.checked;saveMeta();});
$("#tasklist").addEventListener("change",e=>{meta.task=Number(e.target.value);saveMeta();$("#answer").value="";tasks();});
$("#keys").innerHTML=["SELECT ","* ","FROM ","WHERE ","AND ","ORDER BY ","GROUP BY ","JOIN ","ON ","INSERT INTO ","VALUES ","UPDATE ","SET ","DELETE FROM ","= ","'","(",")",", ",";"].map(k=>`<button data-ins="${esc(k).replace(/'/g,"&#39;")}">${esc(k.trim()||k)}</button>`).join("");
$("#cheats").innerHTML=CHEATS.map(([t,s],i)=>`<div class="box"><b>${t}</b><pre>${esc(s)}</pre><button data-cheat="${i}">Ausprobieren</button></div>`).join("");
async function start(){
  try{
    if(typeof initSqlJs!=="function")throw new Error("SQL-Modul nicht geladen");
    SQL=await initSqlJs({locateFile:f=>CDN+f});
    $("#auto").checked=meta.auto;
    if(!TASKS[meta.task])meta.task=0;
    await switchTo(meta.current);tasks();colRow();colRow();show(meta.tab);
    $("#loading").hidden=true;$("#main").hidden=false;
  }catch(e){$("#loading").textContent="Die Datenbank konnte nicht geladen werden. Beim ersten Start brauchst du Internet. Bitte neu laden. ("+e.message+")";}
}
start();
if("serviceWorker" in navigator&&location.protocol.startsWith("http"))navigator.serviceWorker.register("sw.js").catch(()=>{});
if(navigator.storage&&navigator.storage.persist)navigator.storage.persist().catch(()=>{});
