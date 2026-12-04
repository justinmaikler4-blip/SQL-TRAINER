"use strict";
/* Großschreibung und Tippfehler-Korrektur. Texte in Anführungszeichen und Kommentare bleiben unberührt. */
const KEYWORDS=new Set("ADD ALL ALTER AND AS ASC AUTOINCREMENT BEGIN BETWEEN BY CASCADE CASE CHECK COLUMN COMMIT CONSTRAINT CREATE CROSS DEFAULT DELETE DESC DISTINCT DROP ELSE END EXCEPT EXISTS FOREIGN FROM FULL GROUP HAVING IN INDEX INNER INSERT INTERSECT INTO IS JOIN KEY LEFT LIKE LIMIT NATURAL NOT NULL OFFSET ON OR ORDER OUTER PRIMARY REFERENCES RENAME RIGHT ROLLBACK SELECT SET TABLE THEN TO TRANSACTION UNION UNIQUE UPDATE USING VALUES VIEW WHEN WHERE INTEGER INT VARCHAR CHAR DECIMAL NUMERIC REAL TEXT DATE BOOLEAN".split(" "));
const FUNCS=new Set("COUNT SUM AVG MIN MAX ROUND UPPER LOWER LENGTH SUBSTR COALESCE ABS CONCAT REPLACE TRIM CAST".split(" "));
const TYPOS={selct:"SELECT",selet:"SELECT",slect:"SELECT",sleect:"SELECT",seelct:"SELECT",selec:"SELECT",selecct:"SELECT",selectt:"SELECT",secelt:"SELECT",form:"FROM",fomr:"FROM",frmo:"FROM",frm:"FROM",wher:"WHERE",whre:"WHERE",wehre:"WHERE",were:"WHERE",whree:"WHERE",ordr:"ORDER",oder:"ORDER",orde:"ORDER",gropu:"GROUP",gruop:"GROUP",grup:"GROUP",havin:"HAVING",haivng:"HAVING",jion:"JOIN",joni:"JOIN",isnert:"INSERT",insret:"INSERT",inser:"INSERT",inot:"INTO",itno:"INTO",vlaues:"VALUES",valeus:"VALUES",valuse:"VALUES",udpate:"UPDATE",updaet:"UPDATE",updat:"UPDATE",delte:"DELETE",deleet:"DELETE",delet:"DELETE",dleete:"DELETE",craete:"CREATE",creat:"CREATE",crate:"CREATE",tabel:"TABLE",talbe:"TABLE",dsitinct:"DISTINCT",distnct:"DISTINCT",disctinct:"DISTINCT",limt:"LIMIT",lmit:"LIMIT",betwen:"BETWEEN",beetween:"BETWEEN",liek:"LIKE",pirmary:"PRIMARY",primray:"PRIMARY",refernces:"REFERENCES",referencs:"REFERENCES"};
const TOKEN=/(--[^\n]*|\/\*[\s\S]*?(?:\*\/|$))|('(?:[^']|'')*'?|"[^"]*"?|`[^`]*`?|\[[^\]]*\]?)|([A-Za-zÄÖÜäöüß_][A-Za-z0-9ÄÖÜäöüß_]*)|(\d+(?:\.\d+)?)|([\s\S])/g;
const tokens=s=>[...s.matchAll(TOKEN)].map(m=>({t:m[0],i:m.index,type:m[1]?"com":m[2]?"str":m[3]?"word":m[4]?"num":"other"}));
/* names: bekannte Tabellen-/Spaltennamen. limit: nur Wörter korrigieren, die vor dieser Stelle enden. */
function correctSql(sql,names,limit=Infinity){
  const list=tokens(sql),sig=list.filter(x=>x.type!=="com"&&x.t.trim()),fixes=[];
  sig.forEach((x,k)=>{
    if(x.type!=="word"||x.i+x.t.length>limit)return;
    const low=x.t.toLowerCase(),up=x.t.toUpperCase(),prev=sig[k-1],next=sig[k+1];
    if(names.has(low)||(prev&&(prev.t==="."||prev.t.toUpperCase()==="AS"))||(next&&next.t==="."))return;
    let out=x.t;
    if(KEYWORDS.has(up)||(FUNCS.has(up)&&next&&next.t==="("))out=up;
    else if(Object.hasOwn(TYPOS,low)){
      const to=TYPOS[low],nu=next?next.t.toUpperCase():"";
      const needsBy=(low==="oder"||low==="grup")&&!/^(BY|$)/.test(nu);
      if(!needsBy){out=to;fixes.push(x.t+" → "+to);}
    }
    x.t=out;
  });
  return {sql:list.map(x=>x.t).join(""),fixes};
}
/* iPhone-"intelligente" Anführungszeichen zurückwandeln */
const plainQuotes=s=>s.replace(/[‘’‚´]/g,"'").replace(/[“”„]/g,'"');
function distance(a,b){
  const d=Array.from({length:a.length+1},(_,i)=>[i,...Array(b.length).fill(0)]);
  for(let j=0;j<=b.length;j++)d[0][j]=j;
  for(let i=1;i<=a.length;i++)for(let j=1;j<=b.length;j++){
    d[i][j]=Math.min(d[i-1][j]+1,d[i][j-1]+1,d[i-1][j-1]+(a[i-1]!==b[j-1]));
    if(i>1&&j>1&&a[i-1]===b[j-2]&&a[i-2]===b[j-1])d[i][j]=Math.min(d[i][j],d[i-2][j-2]+1);
  }
  return d[a.length][b.length];
}
function suggest(word,names){
  const w=word.toLowerCase();
  return [...names,...[...KEYWORDS].map(k=>k.toLowerCase())].find(c=>c!==w&&distance(w,c)<=(w.length>5?2:1));
}
