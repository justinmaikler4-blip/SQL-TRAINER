"use strict";
/* Diagramm, Tabellen-Editor, Versionen und Notizen */
meta.pos||={};meta.grid||={};meta.versions||={};meta.zoom||=1;
if(!Array.isArray(meta.notes)||!meta.notes.length)meta.notes=[{title:"Meine Notizen",text:""}];
meta.note=Math.min(meta.note||0,meta.notes.length-1);
function saveAll(){try{localStorage.setItem(KEY,JSON.stringify(meta));return true;}catch(e){message("Speichern fehlgeschlagen: Gerätespeicher voll oder gesperrt.");return false;}}

/* ===== Diagramm ===== */
const W=220,HEAD=44,ROW=24;
function layout(s){
  const by=new Map(s.map(t=>[t.name.toLowerCase(),t]));
  const level=(t,seen)=>seen.has(t)?0:Math.max(0,...t.fks.map(f=>{const r=by.get(f[2].toLowerCase());return r&&r!==t?1+level(r,new Set(seen).add(t)):0;}));
  const y={},out={};
  s.forEach(t=>{const l=level(t,new Set());y[l]??=20;out[t.name]={x:20+l*(W+80),y:y[l]};y[l]+=HEAD+t.cols.length*ROW+40;});
  return out;
}
function diagram(){
  const s=schema(),auto=layout(s),pos=meta.pos[meta.current]||={};
  s.forEach(t=>pos[t.name]||=auto[t.name]);
  const canvas=$("#canvas");
  canvas.innerHTML='<svg id="lines"></svg>'+s.map(t=>`<div class="tbox" data-t="${esc(t.name)}" style="left:${pos[t.name].x}px;top:${pos[t.name].y}px"><div class="thead" title="Ziehen zum Verschieben"><span>⠿ ${esc(t.name)}</span><button data-edit="${esc(t.name)}" aria-label="${esc(t.name)} bearbeiten">✎</button></div>${t.cols.map(c=>`<div class="trow"><b>${c[5]?"PK ":""}${t.fks.some(f=>f[3]===c[1])?"FK":""}</b><span>${esc(c[1])}</span><i>${esc(c[2])}</i></div>`).join("")}</div>`).join("");
  if(!s.length)canvas.innerHTML='<p class="box">Noch keine Tabellen.</p>';
  else lines(s);
}
function lines(s){
  const pos=meta.pos[meta.current],by=new Map(s.map(t=>[t.name.toLowerCase(),t]));
  let paths="",mx=300,my=300;
  s.forEach(t=>{mx=Math.max(mx,pos[t.name].x+W+80);my=Math.max(my,pos[t.name].y+HEAD+t.cols.length*ROW+60);
    t.fks.forEach(f=>{
      const r=by.get(f[2].toLowerCase());if(!r)return;
      const i=t.cols.findIndex(c=>c[1]===f[3]),j=Math.max(0,r.cols.findIndex(c=>f[4]?c[1].toLowerCase()===f[4].toLowerCase():c[5]));
      const a=pos[t.name],b=pos[r.name],ay=a.y+HEAD+i*ROW+ROW/2,by_=b.y+HEAD+j*ROW+ROW/2;
      let ax,bx,da,db_;
      if(b.x+W<a.x){ax=a.x;bx=b.x+W;da=-1;db_=1;}else if(a.x+W<b.x){ax=a.x+W;bx=b.x;da=1;db_=-1;}else{ax=a.x+W;bx=b.x+W;da=db_=1;}
      paths+=`<path class="rel" d="M${ax} ${ay} C${ax+da*60} ${ay},${bx+db_*60} ${by_},${bx} ${by_}" marker-end="url(#arrow)"/><text x="${ax+da*8-4}" y="${ay-5}">n</text><text x="${bx+db_*14-4}" y="${by_-6}">1</text>`;
    });
  });
  const svg=$("#lines");svg.setAttribute("width",mx);svg.setAttribute("height",my);
  svg.innerHTML='<defs><marker id="arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="8" markerHeight="8" orient="auto"><path d="M0 0L10 5L0 10z"/></marker></defs>'+paths;
  const c=$("#canvas");c.style.width=mx+"px";c.style.height=my+"px";c.style.transform=`scale(${meta.zoom})`;
  $("#sizer").style.width=mx*meta.zoom+"px";$("#sizer").style.height=my*meta.zoom+"px";
}
let drag=null;
$("#canvas").addEventListener("pointerdown",e=>{
  const h=e.target.closest(".thead");if(!h||e.target.closest("button"))return;
  const box=h.parentElement,p=meta.pos[meta.current][box.dataset.t];
  drag={box,p,x:e.clientX,y:e.clientY,ox:p.x,oy:p.y,s:schema()};h.setPointerCapture(e.pointerId);e.preventDefault();
});
$("#canvas").addEventListener("pointermove",e=>{
  if(!drag)return;
  drag.p.x=Math.max(0,Math.round(drag.ox+(e.clientX-drag.x)/meta.zoom));drag.p.y=Math.max(0,Math.round(drag.oy+(e.clientY-drag.y)/meta.zoom));
  drag.box.style.left=drag.p.x+"px";drag.box.style.top=drag.p.y+"px";lines(drag.s);
});
const drop=()=>{if(drag){drag=null;saveAll();}};
$("#canvas").addEventListener("pointerup",drop);$("#canvas").addEventListener("pointercancel",drop);

/* ===== Tabellen-Editor ===== */
const TYPES=["INTEGER","VARCHAR(50)","DECIMAL(8,2)","DATE","TEXT"];
const quote=n=>/^[A-Za-z_ÄÖÜäöüß][\wÄÖÜäöüß]*$/.test(n)&&!KEYWORDS.has(n.toUpperCase())?n:ident(n);
const grid=()=>meta.grid[meta.current];
function readTable(name){
  const t=schema().find(t=>t.name===name&&t.type==="table");if(!t)return null;
  let data;try{data=rows(db,`SELECT _rowid_, * FROM ${ident(name)} LIMIT 200`);}catch(e){return null;}
  return {t,data,print:JSON.stringify([t.cols,data])};
}
function openTable(name){
  const r=readTable(name);if(!r)return message("Diese Tabelle lässt sich nur mit SQL bearbeiten.");
  meta.grid[meta.current]={table:name,dirty:false,print:r.print,total:r.t.count,cols:r.t.cols.map(c=>({old:c[1],name:c[1],type:c[2],pk:!!c[5]})),rows:r.data.map(d=>({id:d[0],v:d.slice(1).map(x=>x===null?"":String(x)),was:d.slice(1).map(x=>x===null?"":String(x))})),gone:[],dropped:[]};
  saveAll();drawGrid();
}
function newTable(){
  meta.grid[meta.current]={table:null,dirty:false,name:"",cols:[{name:"id",type:"INTEGER",pk:true},{name:"name",type:"VARCHAR(50)"}],rows:[0,1,2].map(()=>({v:["",""]})),gone:[],dropped:[]};
  saveAll();drawGrid();
}
function targets(){return schema().flatMap(t=>t.cols.filter(c=>c[5]&&t.cols.filter(x=>x[5]).length===1).map(c=>`${quote(t.name)}(${quote(c[1])})`));}
function drawGrid(){
  const g=grid(),list=schema().filter(t=>t.type==="table");
  $("#pick").innerHTML='<option value="">Tabelle zum Bearbeiten wählen …</option>'+list.map(t=>`<option ${g&&g.table===t.name?"selected":""}>${esc(t.name)}</option>`).join("");
  if(!g){$("#grid").innerHTML="";return;}
  const refs=g.table?[]:targets();
  const opt=(list,v)=>list.map(o=>`<option ${o===v?"selected":""}>${esc(o)}</option>`).join("");
  const head=g.cols.map((c,i)=>{const fresh=!g.table||!c.old;return `<th>${fresh?`<input data-col="${i}" data-k="name" value="${esc(c.name)}" placeholder="Spaltenname" aria-label="Spaltenname" autocapitalize="off"><select data-col="${i}" data-k="type" aria-label="Datentyp">${opt(TYPES,c.type)}</select>`:`${esc(c.name)}<br><small>${esc(c.type)}${c.pk?" · PK":""}</small>`}${!g.table?`<label><input type="checkbox" data-col="${i}" data-k="pk" ${c.pk?"checked":""}>PK</label><select data-col="${i}" data-k="ref" aria-label="Fremdschlüssel"><option value="">kein FK</option>${refs.map(r=>`<option value="${esc(r)}" ${r===c.ref?"selected":""}>FK → ${esc(r)}</option>`).join("")}</select>`:""}<button data-delcol="${i}" aria-label="Spalte entfernen">✕ Spalte</button></th>`}).join("");
  $("#grid").innerHTML=`<div class="box">${g.table?`<b>${esc(g.table)}</b>${g.total>200?'<p class="muted">Hier werden die ersten 200 Zeilen angezeigt.</p>':""}`:`<input id="gname" value="${esc(g.name)}" placeholder="Name der neuen Tabelle" aria-label="Tabellenname" autocapitalize="off">`}
  <div class="scroll grid"><table><thead><tr>${head}<th></th></tr></thead><tbody>${g.rows.map((r,y)=>`<tr>${g.cols.map((c,x)=>`<td><input data-r="${y}" data-c="${x}" value="${esc(r.v[x]??"")}" placeholder="NULL" aria-label="${esc(c.name)} Zeile ${y+1}" autocapitalize="off"></td>`).join("")}<td><button data-delrow="${y}" aria-label="Zeile ${y+1} entfernen">✕</button></td></tr>`).join("")}</tbody></table></div>
  <div class="row"><button data-act="addrow">+ Zeile</button><button data-act="addcolumn">+ Spalte</button></div>
  <div class="row"><button class="primary" data-act="savegrid">Tabelle speichern</button><button data-act="closegrid">${g.dirty?"Verwerfen":"Schließen"}</button>${g.table?'<button data-act="droptable">Tabelle löschen</button>':""}</div>
  <p class="muted" id="gstate">${g.dirty?"Entwurf noch nicht in die Datenbank gespeichert.":""}</p><div id="gerr"></div></div>`;
}
function dirty(){const g=grid();g.dirty=true;saveAll();$("#gstate").textContent="Entwurf noch nicht in die Datenbank gespeichert.";}
async function discardOk(){return !grid()||!grid().dirty||await ask("Nicht gespeicherte Änderungen im Tabellen-Editor verwerfen?");}
function value(v,type){if(v==="")return null;return /INT|DEC|NUM|REAL/i.test(type)&&/^-?\d+,\d+$/.test(v)?v.replace(",","."):v;}
async function saveGrid(){
  const g=grid(),fail=t=>$("#gerr").innerHTML=`<div class="box bad">${esc(t)}</div>`;
  if(inTransaction(db))return fail("Erst im Editor COMMIT oder ROLLBACK ausführen.");
  const cols=g.cols.map(c=>({...c,name:c.name.trim()})),name=g.table||g.name.trim();
  if(!name||!cols.length||cols.some(c=>!c.name))return fail("Bitte Tabellenname und alle Spaltennamen ausfüllen.");
  if(g.table){const now=readTable(g.table);if(!now||now.print!==g.print)return fail("Die Tabelle wurde inzwischen anders geändert. Bitte „Verwerfen“ und neu öffnen.");}
  const T=quote(name);
  const add=r=>{const use=cols.map((c,i)=>[c,value(r.v[i]??"",c.type)]).filter(x=>x[1]!==null);if(use.length)db.run(`INSERT INTO ${T} (${use.map(x=>quote(x[0].name)).join(", ")}) VALUES (${use.map(()=>"?").join(", ")})`,use.map(x=>x[1]));};
  try{
    db.exec("BEGIN");db.exec("PRAGMA defer_foreign_keys = ON");
    if(!g.table){
      const pks=cols.filter(c=>c.pk);
      const def=cols.map(c=>`${quote(c.name)} ${c.type}${c.pk&&pks.length===1?" PRIMARY KEY":""}${c.ref?" REFERENCES "+c.ref:""}`);
      if(pks.length>1)def.push(`PRIMARY KEY (${pks.map(c=>quote(c.name)).join(", ")})`);
      db.exec(`CREATE TABLE ${T} (${def.join(", ")})`);
      g.rows.forEach(add);
    }else{
      g.dropped.forEach(c=>db.exec(`ALTER TABLE ${T} DROP COLUMN ${quote(c)}`));
      cols.filter(c=>!c.old).forEach(c=>db.exec(`ALTER TABLE ${T} ADD COLUMN ${quote(c.name)} ${c.type}`));
      g.gone.forEach(id=>db.run(`DELETE FROM ${T} WHERE _rowid_ = ?`,[id]));
      g.rows.forEach(r=>{
        if(r.id===undefined)return add(r);
        const ch=cols.map((c,i)=>[c,r.v[i]??"",r.was[i]??""]).filter(x=>x[1]!==x[2]);
        if(ch.length)db.run(`UPDATE ${T} SET ${ch.map(x=>quote(x[0].name)+" = ?").join(", ")} WHERE _rowid_ = ?`,[...ch.map(x=>value(x[1],x[0].type)),r.id]);
      });
    }
    db.exec("COMMIT");
  }catch(e){try{db.exec("ROLLBACK");}catch(x){}$("#gerr").innerHTML=errorBox(e)+'<p class="muted">Nichts wurde geändert. Dein Entwurf bleibt erhalten.</p>';return;}
  delete meta.grid[meta.current];await persist();refresh();openTable(name);message("Tabelle gespeichert.");
}

/* ===== Versionen ===== */
const versions=()=>meta.versions[meta.current]||=[];
function snapshot(){const b=db.export();db.exec("PRAGMA foreign_keys = ON");return b;}
async function backup(){
  if(inTransaction(db))try{db.exec("ROLLBACK");}catch(e){}
  try{await put("auto:"+meta.current,snapshot());(meta.hasAuto||={})[meta.current]=new Date().toLocaleString("de-DE");saveAll();return true;}catch(e){return false;}
}
function drawVersions(){
  const auto=(meta.hasAuto||{})[meta.current];
  $("#versions").innerHTML=(auto?`<div class="box row"><span class="grow"><b>Automatische Sicherung</b><br><span class="muted">Stand vor dem letzten Zurücksetzen oder Laden · ${esc(auto)}</span></span><button data-load="auto:${meta.current}">Laden</button></div>`:"")+versions().map((v,i)=>`<div class="box row"><span class="grow"><b>${esc(v.name)}</b><br><span class="muted">${esc(v.date)}</span></span><button data-load="${v.key}">Laden</button><button data-delver="${i}" aria-label="Version löschen">✕</button></div>`).join("")||'<p class="muted">Noch keine Version gespeichert.</p>';
}
async function saveVersion(){
  if(inTransaction(db))return message("Erst COMMIT oder ROLLBACK ausführen.");
  if(grid()&&grid().dirty)return message("Speichere zuerst die Tabelle im Editor oder verwirf den Entwurf.");
  const name=$("#vname").value.trim()||"Version "+(versions().length+1),key=`ver:${meta.current}:${Date.now()}`;
  try{await put(key,snapshot());}catch(e){return message("Version konnte nicht gespeichert werden.");}
  versions().unshift({key,name,date:new Date().toLocaleString("de-DE")});$("#vname").value="";saveAll();drawVersions();message("Version „"+name+"“ gespeichert.");
}
async function loadVersion(key){
  if(!await ask("Diese Version laden? Der jetzige Stand wird vorher automatisch gesichert."))return;
  const bytes=await get(key);if(!bytes)return message("Version nicht gefunden.");
  if(!await backup()&&!await ask("Die automatische Sicherung ist fehlgeschlagen. Trotzdem laden?"))return;
  db.close();open[meta.current]=db=make(bytes);delete meta.grid[meta.current];await persist();refresh();$("#out").innerHTML="";message("Version geladen.");
}

/* ===== Notizen ===== */
function drawNotes(){
  const n=meta.notes[meta.note];
  $("#notelist").innerHTML=meta.notes.map((x,i)=>`<option value="${i}" ${i===meta.note?"selected":""}>${esc(x.title||"Ohne Titel")}</option>`).join("");
  $("#ntitle").value=n.title;$("#ntext").value=n.text;
}
$("#notelist").addEventListener("change",e=>{meta.note=Number(e.target.value);saveAll();drawNotes();});
["#ntitle","#ntext"].forEach(id=>$(id).addEventListener("input",()=>{
  const n=meta.notes[meta.note];n.title=$("#ntitle").value;n.text=$("#ntext").value;
  $("#nstate").textContent=saveAll()?"Automatisch gespeichert":"Nicht gespeichert!";
  $("#notelist").options[meta.note].textContent=n.title||"Ohne Titel";
}));

/* ===== Bedienung ===== */
Object.assign(actions,{
  zoomin(){meta.zoom=Math.min(1.5,meta.zoom+.15);saveAll();diagram();},
  zoomout(){meta.zoom=Math.max(.4,meta.zoom-.15);saveAll();diagram();},
  arrange(){delete meta.pos[meta.current];diagram();saveAll();},
  async newtable(){if(await discardOk())newTable();},
  addrow(){const g=grid();g.rows.push({v:g.cols.map(()=>"")});dirty();drawGrid();},
  addcolumn(){const g=grid();g.cols.push({name:"",type:"VARCHAR(50)"});g.rows.forEach(r=>{r.v.push("");if(r.was)r.was.push("");});dirty();drawGrid();},
  savegrid:saveGrid,
  async closegrid(){if(await discardOk()){delete meta.grid[meta.current];saveAll();drawGrid();}},
  async droptable(){
    const g=grid();if(inTransaction(db))return message("Erst COMMIT oder ROLLBACK ausführen.");
    if(!await ask(`Tabelle „${g.table}“ löschen? Der jetzige Stand wird vorher automatisch gesichert.`))return;
    await backup();
    try{db.exec("DROP TABLE "+ident(g.table));}catch(e){drawVersions();$("#gerr").innerHTML=errorBox(e);return;}
    delete meta.grid[meta.current];await persist();refresh();
  },
  savever:saveVersion,
  newnote(){meta.notes.push({title:"Notiz "+(meta.notes.length+1),text:""});meta.note=meta.notes.length-1;saveAll();drawNotes();},
  async delnote(){if(!await ask("Diese Notiz löschen?"))return;meta.notes.splice(meta.note,1);if(!meta.notes.length)meta.notes=[{title:"Meine Notizen",text:""}];meta.note=Math.max(0,meta.note-1);saveAll();drawNotes();},
  exportnotes(){const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([meta.notes.map(n=>`# ${n.title}\n\n${n.text}\n`).join("\n")],{type:"text/plain"}));a.download="sql-notizen.txt";a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000);}
});
document.addEventListener("click",async e=>{
  const b=e.target.closest("button");if(!b||!db)return;const d=b.dataset,g=grid();
  if(d.edit){if(g&&g.table===d.edit){}else if(await discardOk())openTable(d.edit);else return;show("tables");$("#grid").scrollIntoView();}
  else if(d.delrow){const [r]=g.rows.splice(Number(d.delrow),1);if(r.id!==undefined)g.gone.push(r.id);dirty();drawGrid();}
  else if(d.delcol){const i=Number(d.delcol),[c]=g.cols.splice(i,1);if(c.old)g.dropped.push(c.old);g.rows.forEach(r=>{r.v.splice(i,1);if(r.was)r.was.splice(i,1);});dirty();drawGrid();}
  else if(d.load)await loadVersion(d.load);
  else if(d.delver){const i=Number(d.delver);if(await ask(`Version „${versions()[i].name}“ löschen?`)){const [v]=versions().splice(i,1);await del(v.key);saveAll();drawVersions();}}
});
function gridInput(e){
  const t=e.target,g=grid();if(!g)return;
  if(t.id==="gname")g.name=t.value;
  else if(t.dataset.r)g.rows[t.dataset.r].v[t.dataset.c]=plainQuotes(t.value);
  else if(t.dataset.col)g.cols[t.dataset.col][t.dataset.k]=t.type==="checkbox"?t.checked:t.value;
  else return;
  dirty();
}
$("#grid").addEventListener("input",gridInput);$("#grid").addEventListener("change",gridInput);
$("#pick").addEventListener("change",async e=>{const n=e.target.value;if(n&&await discardOk())openTable(n);else drawGrid();});
function extrasRefresh(){
  const g=grid();
  if(g&&g.table&&!g.dirty){if(readTable(g.table))return openTable(g.table),diagram(),drawVersions();delete meta.grid[meta.current];}
  drawGrid();diagram();drawVersions();
}
drawNotes();
