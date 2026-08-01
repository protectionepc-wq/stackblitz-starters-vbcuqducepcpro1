/import React, { useState, useEffect, useRef, useCallback } from "react";

// ═══════════════════════════════════════════════════════════════════════════
// CONSTANTES
// ═══════════════════════════════════════════════════════════════════════════
const STATUTS = ["Planifié", "En cours", "Terminé", "Suspendu"];
const PRIORITES = ["Basse", "Normale", "Haute", "Urgente"];
const ROLES = ["Chef de chantier","CSPS","MOE","MOA","BET","Contrôleur technique","Client","Sous-traitant","Autre"];

const STATUT_META = {
  "Planifié":  { color:"#6366F1", bg:"#EEF2FF", icon:"◷" },
  "En cours":  { color:"#F59E0B", bg:"#FFFBEB", icon:"▶" },
  "Terminé":   { color:"#10B981", bg:"#ECFDF5", icon:"✓" },
  "Suspendu":  { color:"#94A3B8", bg:"#F1F5F9", icon:"‖" },
};
const PRIOR_META = {
  "Basse":   { color:"#64748B", bg:"#F8FAFC" },
  "Normale": { color:"#3B82F6", bg:"#EFF6FF" },
  "Haute":   { color:"#F97316", bg:"#FFF7ED" },
  "Urgente": { color:"#EF4444", bg:"#FEF2F2" },
};
const DOC_TYPES = {
  pdf:"application/pdf", doc:"application/msword",
  docx:"application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  xls:"application/vnd.ms-excel",
  xlsx:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  txt:"text/plain", jpg:"image/jpeg", jpeg:"image/jpeg", png:"image/png",
};

// ═══════════════════════════════════════════════════════════════════════════
// UTILITAIRES
// ═══════════════════════════════════════════════════════════════════════════
const uid = () => Math.random().toString(36).slice(2,10);
const today = () => new Date().toISOString().split("T")[0];
const fmt = (d) => d ? new Date(d).toLocaleDateString("fr-FR",{day:"2-digit",month:"short",year:"numeric"}) : "—";
const fmtShort = (d) => d ? new Date(d).toLocaleDateString("fr-FR",{day:"2-digit",month:"short"}) : "—";
const norm = (s) => s ? s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"") : "";
const sm = (s) => STATUT_META[s] || STATUT_META["Planifié"];
const pm = (p) => PRIOR_META[p] || PRIOR_META["Normale"];
const fmtSize = (b) => { if(!b) return "0 B"; const k=1024,s=["B","KB","MB","GB"],i=Math.floor(Math.log(b)/Math.log(k)); return Math.round(b/Math.pow(k,i)*100)/100+" "+s[i]; };
const getProgress = (taches) => { const t=taches?.length||0,d=taches?.filter(x=>x.statut==="Terminé").length||0; return {total:t,done:d,pct:t?Math.round(d/t*100):0}; };

// ═══════════════════════════════════════════════════════════════════════════
// STOCKAGE
// ═══════════════════════════════════════════════════════════════════════════
const store = {
  async get(key) {
    try { if(window.storage){const r=await window.storage.get(key);return r?JSON.parse(r.value):null;} } catch {}
    try { const v=localStorage.getItem(key);return v?JSON.parse(v):null; } catch { return null; }
  },
  async set(key,value) {
    try { if(window.storage){await window.storage.set(key,JSON.stringify(value));return;} } catch {}
    try { localStorage.setItem(key,JSON.stringify(value)); } catch {}
  },
};

// ═══════════════════════════════════════════════════════════════════════════
// PDF (jsPDF via CDN)
// ═══════════════════════════════════════════════════════════════════════════
const loadJsPDF = (() => {
  let p = null;
  return () => {
    if(window.jspdf) return Promise.resolve(window.jspdf);
    if(p) return p;
    p = new Promise((res,rej) => {
      const s = document.createElement("script");
      s.src = "https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js";
      s.onload = () => res(window.jspdf); s.onerror = rej;
      document.head.appendChild(s);
    });
    return p;
  };
})();

async function buildPDFDoc(chantier) {
  const { jsPDF } = await loadJsPDF();
  const doc = new jsPDF();
  let y = 20;
  const lh = 7, ph = 280, ml = 20, pw = 170;
  const newPage = (space=20) => { if(y+space>ph){doc.addPage();y=20;} };

  doc.setFontSize(20); doc.setTextColor(196,80,0);
  doc.text("EPC PRO — FICHE CHANTIER", ml, y); y+=10;
  doc.setFontSize(10); doc.setTextColor(100);
  doc.text("Edité le "+new Date().toLocaleDateString("fr-FR"), ml, y); y+=12;
  doc.setDrawColor(196,80,0); doc.line(ml,y,ml+pw,y); y+=10;

  doc.setFontSize(14); doc.setFont(undefined,"bold"); doc.setTextColor(0);
  doc.text("INFORMATIONS GÉNÉRALES", ml, y); y+=10; doc.setFontSize(10);
  [["Chantier",chantier.nom],["Client",chantier.client],["Adresse",chantier.adresse],
   ["Début",fmt(chantier.dateDebut)],["Fin",fmt(chantier.dateFin)],["Statut",chantier.statut]]
  .forEach(([label,val]) => {
    if(!val||val==="—") return;
    newPage();
    doc.setFont(undefined,"bold"); doc.text(label+" :",ml,y);
    doc.setFont(undefined,"normal");
    doc.splitTextToSize(val,120).forEach((l,i)=>{ if(i>0){y+=lh;newPage();} doc.text(l,ml+30,y); });
    y+=lh;
  });

  if(chantier.notes){ newPage(25); y+=3;
    doc.setFont(undefined,"bold"); doc.text("Notes :",ml,y); y+=lh;
    doc.setFont(undefined,"normal");
    doc.splitTextToSize(chantier.notes,pw).forEach(l=>{newPage();doc.text(l,ml,y);y+=lh;});
  }

  if(chantier.taches?.length){ newPage(30); y+=8;
    doc.setFontSize(13); doc.setFont(undefined,"bold");
    doc.text("TÂCHES ("+chantier.taches.length+")",ml,y); y+=8; doc.setFontSize(10);
    chantier.taches.forEach((t,i)=>{
      newPage(22); doc.setFont(undefined,"bold");
      doc.text((i+1)+". "+t.titre,ml,y); y+=lh;
      doc.setFont(undefined,"normal");
      doc.text("Statut: "+t.statut+" | Priorité: "+t.priorite,ml+5,y); y+=lh;
      if(t.dateDebut||t.dateFin){doc.text("Dates: "+fmtShort(t.dateDebut)+" → "+fmtShort(t.dateFin),ml+5,y);y+=lh;}
      if(t.description){doc.splitTextToSize(t.description,pw-10).forEach(l=>{newPage();doc.text(l,ml+5,y);y+=lh;});}
      y+=3;
    });
  }

  if(chantier.intervenants?.length){ newPage(30); y+=8;
    doc.setFontSize(13); doc.setFont(undefined,"bold");
    doc.text("INTERVENANTS ("+chantier.intervenants.length+")",ml,y); y+=8; doc.setFontSize(10);
    chantier.intervenants.forEach(p=>{
      newPage(18); doc.setFont(undefined,"bold");
      doc.text(p.nom+" ("+p.role+")",ml,y); y+=lh; doc.setFont(undefined,"normal");
      if(p.tel){doc.text("Tél: "+p.tel,ml+5,y);y+=lh;}
      if(p.email){doc.text("Email: "+p.email,ml+5,y);y+=lh;}
      y+=3;
    });
  }

  if(chantier.documents?.length){ newPage(25); y+=8;
    doc.setFontSize(13); doc.setFont(undefined,"bold");
    doc.text("DOCUMENTS ("+chantier.documents.length+")",ml,y); y+=8; doc.setFontSize(10);
    doc.setFont(undefined,"normal");
    chantier.documents.forEach((d,i)=>{newPage();doc.text((i+1)+". "+d.name+" ("+fmtSize(d.size)+")",ml,y);y+=lh;});
  }

  const pc = doc.internal.getNumberOfPages();
  for(let i=1;i<=pc;i++){
    doc.setPage(i); doc.setFontSize(8); doc.setTextColor(150);
    doc.text("EPC PRO — SIRET 83395595800016",ml,285);
    doc.text("Page "+i+" / "+pc,190,285,{align:"right"});
  }
  return doc;
}

async function generatePDF(chantier) {
  try {
    const doc = await buildPDFDoc(chantier);
    return doc.output("datauristring"); // renvoie le data URI
  } catch(e) {
    console.error("PDF error:",e);
    return null;
  }
}

// ═══════════════════════════════════════════════════════════════════════════
// COMPRESSION PHOTO
// ═══════════════════════════════════════════════════════════════════════════
async function compressPhoto(file) {
  return new Promise((res,rej) => {
    const img = new Image(); const url = URL.createObjectURL(file);
    img.onload = () => {
      const canvas = document.createElement("canvas");
      const MAX=900; let w=img.width,h=img.height;
      if(w>MAX){h=h*MAX/w;w=MAX;} if(h>MAX){w=w*MAX/h;h=MAX;}
      canvas.width=w;canvas.height=h;
      canvas.getContext("2d").drawImage(img,0,0,w,h);
      URL.revokeObjectURL(url); res(canvas.toDataURL("image/jpeg",0.72));
    };
    img.onerror=()=>{URL.revokeObjectURL(url);rej(new Error("Erreur image"));};
    img.src=url;
  });
}

async function fileToBase64(file) {
  return new Promise((res,rej) => {
    const r = new FileReader(); r.onload=()=>res(r.result); r.onerror=rej; r.readAsDataURL(file);
  });
}

function gcalUrl(chantier,tache) {
  const base="https://calendar.google.com/calendar/render?action=TEMPLATE";
  const title=encodeURIComponent("[EPC PRO] "+chantier.nom+" – "+tache.titre);
  const dates=tache.dateDebut?`&dates=${tache.dateDebut.replace(/-/g,"")}/${tache.dateFin?.replace(/-/g,"")||tache.dateDebut.replace(/-/g,"")}` :"";
  const details=encodeURIComponent("Chantier: "+chantier.nom+"\nAdresse: "+chantier.adresse);
  return `${base}&text=${title}${dates}&details=${details}&location=${encodeURIComponent(chantier.adresse||"")}`;
}

// ═══════════════════════════════════════════════════════════════════════════
// SHARE SHEET (texte)
// ═══════════════════════════════════════════════════════════════════════════
function buildTexte(c) {
  const sep="─".repeat(36);
  let t="EPC PRO — FICHE CHANTIER\n"+sep+"\n";
  t+="Edite le "+new Date().toLocaleDateString("fr-FR")+"\n\n";
  t+="CHANTIER : "+(c.nom||"")+"\n";
  if(c.client) t+="Client   : "+c.client+"\n";
  if(c.adresse) t+="Adresse  : "+c.adresse+"\n";
  if(c.dateDebut) t+="Debut    : "+fmt(c.dateDebut)+"\n";
  if(c.dateFin) t+="Fin      : "+fmt(c.dateFin)+"\n";
  t+="Statut   : "+(c.statut||"")+"\n";
  if(c.notes) t+="\nNotes :\n"+c.notes+"\n";
  if(c.taches?.length){ t+="\n"+sep+"\nTACHES ("+c.taches.length+")\n"+sep+"\n"; c.taches.forEach(tk=>{t+="• "+(tk.titre||"")+"\n  "+(tk.statut||"")+"  "+fmtShort(tk.dateDebut)+" → "+fmtShort(tk.dateFin)+"\n";}); }
  if(c.intervenants?.length){ t+="\n"+sep+"\nINTERVENANTS\n"+sep+"\n"; c.intervenants.forEach(p=>{t+="• "+(p.nom||"")+" ("+(p.role||")")+"\n"; if(p.tel)t+="  Tel: "+p.tel+"\n"; if(p.email)t+="  Email: "+p.email+"\n";}); }
  t+="\n"+sep+"\nEPC PRO — SIRET 83395595800016\n";
  return t;
}

function ShareSheet({ chantier, onClose }) {
  const texte = buildTexte(chantier);
  const [copied, setCopied] = useState(false);
  const taRef = useRef(null);
  const selectAll = () => { if(taRef.current){taRef.current.focus();taRef.current.select();} };
  const copyAll = () => {
    try{ if(navigator.clipboard){navigator.clipboard.writeText(texte).then(()=>{setCopied(true);setTimeout(()=>setCopied(false),2500);}); return;} }catch{}
    if(taRef.current){taRef.current.select();document.execCommand("copy");}
    setCopied(true); setTimeout(()=>setCopied(false),2500);
  };
  const tryShare = () => {
    if(navigator.share){navigator.share({title:"EPC PRO — "+chantier.nom,text:texte}).catch(e=>{if(e.name!=="AbortError")copyAll();}); return;}
    copyAll();
  };
  return (
    <div style={{ position:"fixed",inset:0,zIndex:3000,background:"#111",display:"flex",flexDirection:"column" }}>
      <div style={{ background:"#C45000",padding:"52px 16px 14px",display:"flex",gap:8,alignItems:"center",flexShrink:0 }}>
        <button onClick={onClose} style={{ background:"#ffffff22",border:"none",color:"#fff",borderRadius:10,padding:"8px 12px",fontSize:14,cursor:"pointer" }}>✕</button>
        <span style={{ color:"#fff",fontWeight:700,fontSize:15,flex:1 }}>📤 {chantier.nom}</span>
        <button onClick={tryShare} style={{ background:"#fff",color:"#C45000",border:"none",borderRadius:10,padding:"9px 14px",fontWeight:800,fontSize:14,cursor:"pointer" }}>📤 Partager</button>
        <button onClick={copyAll} style={{ background:copied?"#10B981":"#ffffff22",border:"none",color:"#fff",borderRadius:10,padding:"9px 14px",fontWeight:800,fontSize:14,cursor:"pointer" }}>{copied?"✅":"📋"}</button>
      </div>
      <div style={{ background:"#1e293b",padding:"10px 16px",flexShrink:0 }}>
        <span style={{ fontSize:12,color:"#94a3b8" }}>Appuie sur <b style={{ color:"#fff" }}>📤 Partager</b> ou appuie long sur le texte → Copier</span>
      </div>
      <textarea ref={taRef} readOnly value={texte} onClick={selectAll} onFocus={selectAll}
        style={{ flex:1,background:"#0f172a",color:"#e2e8f0",fontSize:13,lineHeight:1.7,padding:"16px",border:"none",outline:"none",resize:"none",fontFamily:"'Courier New',monospace",WebkitUserSelect:"text",userSelect:"text" }} />
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════
// PDF SHEET
// ═══════════════════════════════════════════════════════════════════════════
function PDFSheet({ chantier, onClose }) {
  const [generating, setGenerating] = useState(false);
  const [pdfUri, setPdfUri] = useState(null);
  const [error, setError] = useState(null);

  const handleGenerate = async () => {
    setGenerating(true); setError(null);
    const uri = await generatePDF(chantier);
    setGenerating(false);
    if(uri) setPdfUri(uri);
    else setError("Erreur de génération — vérifiez la connexion (CDN jsPDF requis)");
  };

  // Ouvre le PDF dans Safari — méthode la plus fiable sur iOS
  const openInSafari = () => {
    if(!pdfUri) return;
    // Safari ouvre le data URI comme PDF natif avec barre de partage
    window.open(pdfUri, "_blank");
  };

  // Partager via navigator.share (texte) ou copier
  const shareText = () => {
    const text = buildTexte(chantier);
    if(navigator.share){ navigator.share({title:"EPC PRO — "+chantier.nom,text}).catch(()=>{}); return; }
    navigator.clipboard?.writeText(text).then(()=>alert("Copié dans le presse-papier")).catch(()=>{});
  };

  return (
    <div style={{ position:"fixed",inset:0,zIndex:3000,background:"#F7F4F1",display:"flex",flexDirection:"column" }}>
      {/* Header */}
      <div style={{ background:"#C45000",padding:"52px 16px 14px",display:"flex",gap:8,alignItems:"center",flexShrink:0 }}>
        <button onClick={onClose} style={{ background:"#ffffff22",border:"none",color:"#fff",borderRadius:10,padding:"8px 12px",fontSize:14,cursor:"pointer" }}>✕</button>
        <span style={{ color:"#fff",fontWeight:700,fontSize:15,flex:1 }}>📄 {chantier.nom}</span>
        {!pdfUri ? (
          <button onClick={handleGenerate} disabled={generating}
            style={{ background:"#fff",color:"#C45000",border:"none",borderRadius:10,padding:"9px 16px",fontWeight:800,fontSize:14,cursor:"pointer",opacity:generating?0.6:1 }}>
            {generating?"⏳…":"📥 Générer PDF"}
          </button>
        ) : (
          <button onClick={openInSafari}
            style={{ background:"#fff",color:"#C45000",border:"none",borderRadius:10,padding:"9px 14px",fontWeight:800,fontSize:14,cursor:"pointer" }}>
            🌐 Ouvrir PDF
          </button>
        )}
      </div>

      {error && (
        <div style={{ background:"#FEF2F2",padding:"14px 20px",borderBottom:"1px solid #FCA5A5" }}>
          <span style={{ fontSize:13,color:"#EF4444" }}>⚠️ {error}</span>
        </div>
      )}

      <div style={{ flex:1,overflow:"auto",padding:"20px 20px 40px" }}>

        {/* Aperçu texte — toujours visible */}
        <div style={{ background:"#fff",borderRadius:16,padding:"20px",marginBottom:16,boxShadow:"0 1px 4px #00000009" }}>
          <div style={{ fontSize:13,fontWeight:700,color:"#C45000",marginBottom:12,textTransform:"uppercase",letterSpacing:.5 }}>
            Aperçu de la fiche
          </div>
          <pre style={{ fontFamily:"'Courier New',monospace",fontSize:11,lineHeight:1.7,color:"#1C1917",whiteSpace:"pre-wrap",margin:0 }}>
            {buildTexte(chantier)}
          </pre>
        </div>

        {/* Actions PDF */}
        {pdfUri ? (
          <div style={{ display:"flex",flexDirection:"column",gap:12 }}>
            <button onClick={openInSafari}
              style={{ background:"#C45000",color:"#fff",border:"none",borderRadius:14,padding:"16px",fontSize:15,fontWeight:800,cursor:"pointer",display:"flex",alignItems:"center",justifyContent:"center",gap:10 }}>
              🌐 Ouvrir dans Safari — puis ⬆ pour partager
            </button>
            <button onClick={shareText}
              style={{ background:"#EDE9E3",color:"#44403C",border:"none",borderRadius:14,padding:"14px",fontSize:14,fontWeight:600,cursor:"pointer" }}>
              📤 Partager le texte
            </button>
          </div>
        ) : (
          <button onClick={handleGenerate} disabled={generating}
            style={{ width:"100%",background:"#C45000",color:"#fff",border:"none",borderRadius:14,padding:"16px",fontSize:15,fontWeight:800,cursor:"pointer",opacity:generating?0.6:1 }}>
            {generating?"⏳ Génération du PDF…":"📥 Générer le PDF"}
          </button>
        )}

        {pdfUri && (
          <div style={{ marginTop:16,background:"#EEF2FF",borderRadius:12,padding:"12px 16px" }}>
            <div style={{ fontSize:12,color:"#6366F1",lineHeight:1.6 }}>
              💡 Sur iOS : appuie sur <b>🌐 Ouvrir dans Safari</b>, puis le bouton <b>⬆</b> en bas de Safari pour enregistrer dans Fichiers ou partager.
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════
// DOCUMENTS MANAGER
// ═══════════════════════════════════════════════════════════════════════════
function DocumentsManager({ documents=[], onUpdate }) {
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef(null);

  const docIcon = (ext) => ({pdf:"📕",doc:"📘",docx:"📘",xls:"📗",xlsx:"📗",txt:"📝",jpg:"🖼",jpeg:"🖼",png:"🖼"})[ext]||"📎";

  const handleFiles = async (e) => {
    const files = Array.from(e.target.files); if(!files.length) return;
    setUploading(true);
    const newDocs = [];
    for(const file of files){
      if(file.size>10*1024*1024){alert("Fichier trop volumineux (max 10 MB): "+file.name);continue;}
      const ext = file.name.split(".").pop().toLowerCase();
      if(!DOC_TYPES[ext]){alert("Type non supporté: "+file.name);continue;}
      const data = await fileToBase64(file);
      newDocs.push({id:uid(),name:file.name,type:file.type||DOC_TYPES[ext],size:file.size,data,uploadDate:today(),extension:ext});
    }
    onUpdate([...documents,...newDocs]);
    setUploading(false); if(fileRef.current) fileRef.current.value="";
  };

  const deleteDoc = (id) => { if(confirm("Supprimer ?")) onUpdate(documents.filter(d=>d.id!==id)); };
  const downloadDoc = (doc) => { const a=document.createElement("a");a.href=doc.data;a.download=doc.name;a.click(); };

  return (
    <div>
      <button className="btn-primary" onClick={()=>fileRef.current.click()} disabled={uploading} style={{ width:"100%",fontSize:13,marginBottom:8 }}>
        {uploading?"⏳ Chargement…":"📎 Ajouter des documents"}
      </button>
      <div style={{ fontSize:11,color:"#A8A29E",textAlign:"center",marginBottom:16 }}>PDF, Word, Excel, Images • Max 10 MB</div>
      <input ref={fileRef} type="file" multiple accept={Object.values(DOC_TYPES).join(",")} style={{ display:"none" }} onChange={handleFiles} />
      {!documents.length&&<div style={{ textAlign:"center",padding:"40px 0",color:"#C4B8AE" }}><div style={{ fontSize:40,marginBottom:8 }}>📁</div><div style={{ fontWeight:600 }}>Aucun document</div><div style={{ fontSize:12,marginTop:4 }}>Plans, devis, PPSPS…</div></div>}
      {documents.map(doc=>(
        <div key={doc.id} className="card" style={{ marginBottom:10,padding:"12px 16px",display:"flex",alignItems:"center",gap:12 }}>
          <span style={{ fontSize:24 }}>{docIcon(doc.extension)}</span>
          <div style={{ flex:1 }}>
            <div style={{ fontWeight:600,fontSize:13,color:"#1C1917",marginBottom:2 }}>{doc.name}</div>
            <div style={{ fontSize:11,color:"#A8A29E" }}>{fmtSize(doc.size)} • {doc.uploadDate}</div>
          </div>
          <button onClick={()=>downloadDoc(doc)} style={{ background:"none",border:"none",cursor:"pointer",fontSize:20,padding:0 }}>⬇️</button>
          <button onClick={()=>deleteDoc(doc.id)} style={{ background:"none",border:"none",cursor:"pointer",fontSize:20,padding:0 }}>🗑</button>
        </div>
      ))}
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════
// AUTOCOMPLETE
// ═══════════════════════════════════════════════════════════════════════════
const COMMUNES = [
  // Rhône-Alpes / Lyon métropole (couverture détaillée EPC PRO)
  ["Lyon 1er","69001"],["Lyon 2ème","69002"],["Lyon 3ème","69003"],["Lyon 4ème","69004"],
  ["Lyon 5ème","69005"],["Lyon 6ème","69006"],["Lyon 7ème","69007"],["Lyon 8ème","69008"],
  ["Lyon 9ème","69009"],["Villeurbanne","69100"],["Bron","69500"],["Vénissieux","69200"],
  ["Vaulx-en-Velin","69120"],["Caluire-et-Cuire","69300"],["Décines-Charpieu","69150"],
  ["Mions","69780"],["Saint-Priest","69800"],["Meyzieu","69330"],["Rillieux-la-Pape","69140"],
  ["Écully","69130"],["Tassin-la-Demi-Lune","69160"],["Craponne","69290"],["Francheville","69340"],
  ["Sainte-Foy-lès-Lyon","69110"],["Oullins","69600"],["Pierre-Bénite","69310"],
  ["Givors","69700"],["Grigny","69520"],["Charly","69390"],["Irigny","69540"],
  ["Communay","69360"],["Corbas","69960"],["Chaponnay","69970"],["Marennes","69970"],
  ["Solaize","69360"],["Feyzin","69320"],["Chassieu","69680"],["Genas","69740"],
  ["Jonage","69330"],["Pusignan","69330"],["Jons","69330"],["Saint-Laurent-de-Mure","69720"],
  ["Toussieu","69780"],["Montanay","69250"],["Sathonay-Camp","69580"],["Roche-Carrée","69120"],
  ["Albigny-sur-Saône","69250"],["Neuville-sur-Saône","69250"],["Collonges-au-Mont-d'Or","69660"],
  ["Couzon-au-Mont-d'Or","69270"],["Fontaines-sur-Saône","69270"],["Rochetaillée-sur-Saône","69270"],
  ["Saint-Cyr-au-Mont-d'Or","69450"],["Saint-Didier-au-Mont-d'Or","69370"],["Limonest","69760"],
  ["Dardilly","69570"],["Champagne-au-Mont-d'Or","69410"],["Poleymieux-au-Mont-d'Or","69250"],
  ["Belmont-de-la-Loire","69870"],["Monsols","69860"],["Mornant","69440"],["Riverie","69440"],
  ["Thurins","69510"],["Brignais","69530"],["Messimy","69510"],["Saint-Genis-Laval","69230"],
  ["Chaponost","69630"],["Marcy-l'Étoile","69280"],["Cailloux-sur-Fontaines","69270"],
  ["Ambérieu-en-Bugey","01500"],["Miribel","01700"],["Beynost","01700"],["Montluel","01120"],
  ["Villars-les-Dombes","01330"],["Trévoux","01600"],["Reyrieux","01600"],["Thoissey","01140"],
  // Ain
  ["Bourg-en-Bresse","01000"],["Oyonnax","01100"],["Belley","01300"],["Gex","01170"],
  // Isère
  ["Grenoble","38000"],["Bourgoin-Jallieu","38300"],["Vienne","38200"],["Givors","38000"],
  ["Pont-de-Claix","38800"],["Échirolles","38130"],["Fontaine","38600"],["Meylan","38240"],
  ["Crolles","38920"],["Voiron","38500"],["Tullins","38210"],["Rives","38140"],
  // Savoie / Haute-Savoie
  ["Chambéry","73000"],["Annecy","74000"],["Annemasse","74100"],["Thonon-les-Bains","74200"],
  ["Albertville","73200"],["Moûtiers","73600"],["Bourg-Saint-Maurice","73700"],
  // Drôme / Ardèche
  ["Valence","26000"],["Romans-sur-Isère","26100"],["Montélimar","26200"],["Aubenas","07200"],
  // Loire
  ["Saint-Étienne","42000"],["Roanne","42300"],["Firminy","42700"],["Rive-de-Gier","42800"],
  // France entière – grandes villes
  ["Paris 1er","75001"],["Paris 2ème","75002"],["Paris 3ème","75003"],["Paris 4ème","75004"],
  ["Paris 5ème","75005"],["Paris 6ème","75006"],["Paris 7ème","75007"],["Paris 8ème","75008"],
  ["Paris 9ème","75009"],["Paris 10ème","75010"],["Paris 11ème","75011"],["Paris 12ème","75012"],
  ["Paris 13ème","75013"],["Paris 14ème","75014"],["Paris 15ème","75015"],["Paris 16ème","75016"],
  ["Paris 17ème","75017"],["Paris 18ème","75018"],["Paris 19ème","75019"],["Paris 20ème","75020"],
  ["Marseille 1er","13001"],["Marseille 2ème","13002"],["Marseille 3ème","13003"],
  ["Marseille 6ème","13006"],["Marseille 8ème","13008"],["Marseille 13ème","13013"],
  ["Bordeaux","33000"],["Nantes","44000"],["Strasbourg","67000"],["Lille","59000"],
  ["Rennes","35000"],["Reims","51100"],["Toulon","83000"],["Nice","06000"],
  ["Montpellier","34000"],["Aix-en-Provence","13100"],["Dijon","21000"],["Angers","49000"],
  ["Nîmes","30000"],["Villeurbanne","69100"],["Clermont-Ferrand","63000"],
  ["Le Mans","72000"],["Amiens","80000"],["Limoges","87000"],["Tours","37000"],
  ["Metz","57000"],["Besançon","25000"],["Perpignan","66000"],["Brest","29200"],
  ["Caen","14000"],["Rouen","76000"],["Nancy","54000"],["Orléans","45000"],
  ["Mulhouse","68100"],["Pau","64000"],["Avignon","84000"],["Poitiers","86000"],
  ["Dunkerque","59140"],["Calais","62100"],["Boulogne-sur-Mer","62200"],["Valenciennes","59300"],
  ["Roubaix","59100"],["Tourcoing","59200"],["Lens","62300"],["Arras","62000"],
  ["Douai","59500"],["Colmar","68000"],["Belfort","90000"],["Troyes","10000"],
  ["Auxerre",  "89000"],["Châlon-sur-Saône","71100"],["Mâcon","71000"],
  ["Béziers","34500"],["Sète","34200"],["Narbonne","11100"],["Carcassonne","11000"],
  ["Albi","81000"],["Castres","81100"],["Toulouse","31000"],["Agen","47000"],
  ["Périgueux","24000"],["Angoulême","16000"],["Poitiers","86000"],["La Rochelle","17000"],
  ["Niort","79000"],["Rochefort","17300"],["Bayonne","64100"],["Biarritz","64200"],
  ["Tarbes","65000"],["Auch","32000"],["Cahors","46000"],["Rodez","12000"],
  ["Aurillac","15000"],["Le Puy-en-Velay","43000"],["Privas","07000"],["Gap","05000"],
  ["Digne-les-Bains","04000"],["Draguignan","83300"],["Fréjus","83600"],["Antibes","06600"],
  ["Cannes","06400"],["Grasse","06130"],["Menton","06500"],["Monaco","98000"],
  ["Ajaccio","20000"],["Bastia","20200"],
];

const COORDS = {
  "Lyon":{"lat":45.764,"lng":4.836},"Bron":{"lat":45.738,"lng":4.919},
  "Villeurbanne":{"lat":45.771,"lng":4.879},"Vénissieux":{"lat":45.697,"lng":4.889},
  "Vaulx-en-Velin":{"lat":45.775,"lng":4.917},"Saint-Priest":{"lat":45.693,"lng":4.944},
  "Décines-Charpieu":{"lat":45.765,"lng":4.954},"Chassieu":{"lat":45.73,"lng":4.960},
  "Meyzieu":{"lat":45.767,"lng":5.007},"Genas":{"lat":45.726,"lng":4.994},
  "Corbas":{"lat":45.656,"lng":4.937},"Mions":{"lat":45.661,"lng":4.963},
  "Feyzin":{"lat":45.665,"lng":4.861},"Givors":{"lat":45.589,"lng":4.770},
  "Caluire-et-Cuire":{"lat":45.802,"lng":4.848},"Rillieux-la-Pape":{"lat":45.821,"lng":4.899},
  "Tassin-la-Demi-Lune":{"lat":45.758,"lng":4.765},"Oullins":{"lat":45.715,"lng":4.808},
  "Saint-Genis-Laval":{"lat":45.699,"lng":4.793},"Brignais":{"lat":45.672,"lng":4.757},
  "Écully":{"lat":45.773,"lng":4.779},"Grenoble":{"lat":45.188,"lng":5.724},
  "Saint-Étienne":{"lat":45.439,"lng":4.387},"Marseille":{"lat":43.296,"lng":5.370},
  "Paris":{"lat":48.857,"lng":2.347},"Bordeaux":{"lat":44.837,"lng":-0.580},
  "Toulouse":{"lat":43.605,"lng":1.444},"Nantes":{"lat":47.218,"lng":-1.554},
  "Strasbourg":{"lat":48.574,"lng":7.752},"Lille":{"lat":50.629,"lng":3.057},
  "Nice":{"lat":43.710,"lng":7.262},"Montpellier":{"lat":43.611,"lng":3.877},
  "Rennes":{"lat":48.117,"lng":-1.678},"Reims":{"lat":49.258,"lng":4.032},
  "Toulon":{"lat":43.125,"lng":5.930},"Dijon":{"lat":47.322,"lng":5.041},
  "Angers":{"lat":47.478,"lng":-0.563},"Nîmes":{"lat":43.836,"lng":4.360},
  "Clermont-Ferrand":{"lat":45.777,"lng":3.087},"Le Mans":{"lat":48.006,"lng":0.200},
  "Aix-en-Provence":{"lat":43.530,"lng":5.447},"Brest":{"lat":48.390,"lng":-4.486},
  "Tours":{"lat":47.394,"lng":0.685},"Amiens":{"lat":49.894,"lng":2.302},
  "Limoges":{"lat":45.834,"lng":1.261},"Caen":{"lat":49.183,"lng":-0.370},
  "Metz":{"lat":49.119,"lng":6.177},"Nancy":{"lat":48.692,"lng":6.184},
  "Pau":{"lat":43.300,"lng":-0.371},"Valence":{"lat":44.933,"lng":4.892},
  "Avignon":{"lat":43.949,"lng":4.806},"Bayonne":{"lat":43.493,"lng":-1.474},
  "Rouen":{"lat":49.443,"lng":1.100},"Annecy":{"lat":45.900,"lng":6.117},
  "Chambéry":{"lat":45.564,"lng":5.917},"Besançon":{"lat":47.238,"lng":6.020},
};

function getCoords(adresse) {
  if (!adresse) return null;
  // Cherche un code postal 5 chiffres
  const cpMatch = adresse.match(/\b(\d{5})\b/);
  if (cpMatch) {
    const cp = cpMatch[1];
    for (const [name, cp2] of COMMUNES) {
      if (cp2 === cp) {
        // Cherche dans COORDS
        for (const [city, coord] of Object.entries(COORDS)) {
          if (norm(name).includes(norm(city)) || norm(city).includes(norm(name).split("-")[0])) return coord;
        }
      }
    }
  }
  // Cherche nom de ville directement
  const na = norm(adresse);
  for (const [city, coord] of Object.entries(COORDS)) {
    if (na.includes(norm(city))) return coord;
  }
  return null;
}

const NOMS_RUES = [
  "Victor Hugo","Jean Jaurès","de la République","Pasteur","Gambetta","Carnot",
  "Foch","de la Paix","de Gaulle","de la Liberté","de la Mairie","de l'Église",
  "de la Gare","du Moulin","de la Fontaine","du Château","des Acacias","des Roses",
  "des Lilas","des Fleurs","du Parc","de la Forêt","du Bois","des Érables",
  "des Chênes","des Pins","des Cerisiers","des Platanes","des Tilleuls",
  "Georges Clemenceau","Aristide Briand","Léon Gambetta","Jules Ferry","Jules Guesde",
  "Francis de Pressensé","Jean Moulin","Pierre Brossolette","Résistance","Libération",
  "8 Mai 1945","11 Novembre 1918","19 Mars 1962","de Verdun","de la Marne",
  "Louis Pasteur","Marie Curie","Albert Einstein","Frédéric Joliot-Curie","Pierre Curie",
  "Émile Zola","Honoré de Balzac","Alexandre Dumas","Victor Hugo","Marcel Proust",
  "Alfred de Musset","Paul Verlaine","Arthur Rimbaud","Charles Baudelaire","Molière",
  "Racine","Corneille","de la Croix","Saint-Nicolas","Saint-Jean","Sainte-Marie",
  "Saint-Pierre","Notre-Dame","du Calvaire","des Martyrs","du Sacré-Cœur",
  "de l'Abbaye","du Prieuré","du Cloître","de la Chapelle","du Couvent",
  "Grande Rue","Rue Neuve","des Artisans","des Commerçants","du Commerce",
  "du Marché","de la Halle","des Halles","du Faubourg","de la Cité",
  "Nationale","Départementale","des Nations","de l'Europe","de la France",
  "de Paris","de Lyon","de Marseille","de Bordeaux","de Toulouse",
  "de Grenoble","de Nantes","de Strasbourg","de Lille","de Rennes",
  "des Alpes","du Rhône","de la Loire","de la Seine","de la Garonne",
  "du Jura","des Vosges","des Pyrénées","des Cévennes","du Massif Central",
  "du Soleil","de l'Aurore","du Levant","du Couchant","du Midi","du Nord",
  "du Stade","des Sports","du Gymnase","de la Piscine","du Tennis",
  "des Entrepreneurs","de l'Artisanat","de l'Industrie","Marius Berliet",
  "Tony Garnier","Auguste et Louis Lumière","des Frères Lumière","Edison",
  "Ampère","Volta","Lavoisier","Laplace","Lamarck","Buffon","Linné",
  "Condorcet","Diderot","Rousseau","Montesquieu","Voltaire","D'Alembert",
  "Franklin Roosevelt","Winston Churchill","Dwight Eisenhower",
  "de la Solidarité","de l'Amitié","de la Fraternité","de l'Égalité",
  "de l'Espérance","de l'Avenir","du Progrès","de la Science","du Savoir",
  "des Écoles","de l'École","du Collège","du Lycée","de l'Université",
  "des Jardins","du Jardin","du Pré","de la Prairie","du Champ","des Champs",
  "des Vignes","de la Vigne","du Vignoble","des Vendanges","du Pressoir",
  "du Moulin à Vent","de la Meunerie","du Lavoir","de la Fontaine du Loup",
  "des Alouettes","des Hirondelles","des Moineaux","du Rossignol","des Tourterelles",
  "du Lièvre","du Renard","du Sanglier","du Chevreuil","des Cerfs",
  "de la Source","du Ruisseau","du Torrent","du Lac","de l'Étang","de la Mare",
  "des Prés","du Pré Fleuri","du Pré Vert","du Grand Pré","du Beau Pré",
  "des Quatre Saisons","du Printemps","de l'Été","de l'Automne","de l'Hiver",
  "du Soleil Levant","du Soleil Couchant","des Étoiles","de la Lune","du Ciel",
  "de la Colline","du Coteau","du Coteau Fleuri","de la Côte","du Plateau",
  "de la Vallée","du Vallon","de la Côte des Roses","de Bourgogne",
  "de Provence","d'Alsace","de Bretagne","de Normandie","de Picardie",
  "des Alpes","du Languedoc","du Roussillon","de la Champagne","de Touraine",
  "des Deux Sèvres","de la Charente","de l'Ardèche","de la Drôme","de l'Isère",
  "Pierre et Marie Curie","Jean-Baptiste de La Salle","Henri IV","François Ier",
  "Napoléon Bonaparte","Maréchal Joffre","Maréchal Foch","Maréchal de Lattre",
  "du Général Leclerc","du Général de Gaulle","du Colonel Fabien",
];

const TYPES_VOIE = ["rue","avenue","boulevard","chemin","allée","impasse","route",
  "voie","passage","place","square","résidence","cité","hameau","lieu-dit",
  "domaine","lotissement","villa","ruelle","sente","sentier","route nationale",
  "route départementale","chemin rural","voie communale"];

function parseInput(q) {
  const q2 = q.trim();
  // Extrait numéro initial
  const numM = q2.match(/^(\d+)\s*(bis|ter|quater)?\s*/i);
  const num = numM ? numM[0].trim() : "";
  const rest = numM ? q2.slice(numM[0].length) : q2;

  // Détecte type de voie
  let typeVoie = "", nomPart = rest;
  for (const t of TYPES_VOIE) {
    const re = new RegExp("^" + t + "\\s+", "i");
    if (re.test(rest)) { typeVoie = t; nomPart = rest.slice(t.length).trim(); break; }
  }

  // Détecte partie ville (après virgule ou code postal)
  let nomRue = nomPart, ville = "";
  if (nomPart.includes(",")) {
    const parts = nomPart.split(",");
    nomRue = parts[0].trim();
    ville = parts.slice(1).join(",").trim();
  } else {
    // Détecte code postal
    const cpM = nomPart.match(/\b(\d{5})\b/);
    if (cpM) {
      nomRue = nomPart.slice(0, cpM.index).trim();
      ville = nomPart.slice(cpM.index).trim();
    }
  }
  return { num, typeVoie, nomRue, ville };
}

function buildSuggestions(q) {
  if (!q || q.length < 2) return [];
  const nq = norm(q);
  const { num, typeVoie, nomRue, ville } = parseInput(q);
  const nNomRue = norm(nomRue);
  const nVille = norm(ville);

  // ── Cas 1 : le user tape juste une ville / code postal ────────────────────
  if (!typeVoie && !num && nomRue.length < 4) {
    return COMMUNES
      .filter(([n, cp]) => norm(n).startsWith(nq) || cp.startsWith(nq))
      .slice(0, 6)
      .map(([n, cp]) => cp + " " + n);
  }

  // ── Cas 2 : cherche les noms de rues correspondants ───────────────────────
  const nomMatches = nNomRue.length >= 2
    ? NOMS_RUES.filter(n => norm(n).includes(nNomRue)).slice(0, 4)
    : NOMS_RUES.slice(0, 4);

  // ── Cas 3 : cherche les communes ──────────────────────────────────────────
  let commMatch = [];
  if (nVille.length >= 2) {
    commMatch = COMMUNES.filter(([n, cp]) => norm(n).includes(nVille) || cp.startsWith(nVille)).slice(0, 3);
  }
  if (!commMatch.length) {
    // Communes par défaut (zone EPC PRO)
    commMatch = COMMUNES.filter(([n]) => ["Bron","Lyon 3ème","Lyon 7ème","Vénissieux","Saint-Priest","Chassieu","Décines-Charpieu"].includes(n)).slice(0, 3);
  }

  // ── Assemble ──────────────────────────────────────────────────────────────
  const type = typeVoie || "rue";
  const results = [];
  for (const nomR of nomMatches) {
    for (const [nomC, cp] of commMatch) {
      const prefix = num ? num + " " : "";
      results.push(`${prefix}${type.charAt(0).toUpperCase() + type.slice(1)} ${nomR}, ${cp} ${nomC}`);
      if (results.length >= 6) break;
    }
    if (results.length >= 6) break;
  }
  return results;
}

function AdresseInput({ value, onChange, placeholder="Adresse du chantier" }) {
  const [suggestions, setSuggestions] = useState([]);
  const [open, setOpen] = useState(false);
  const timer = useRef(null);
  const search = useCallback((q) => {
    clearTimeout(timer.current);
    if(q.length<2){setSuggestions([]);setOpen(false);return;}
    timer.current = setTimeout(()=>{ const res=buildSuggestions(q); setSuggestions(res); setOpen(res.length>0); },150);
  },[]);
  return (
    <div style={{ position:"relative" }}>
      <input className="inp" value={value} placeholder={placeholder} onChange={e=>{onChange(e.target.value);search(e.target.value);}} onFocus={()=>suggestions.length&&setOpen(true)} onBlur={()=>setTimeout(()=>setOpen(false),200)} />
      {open&&(<div style={{ position:"absolute",zIndex:999,left:0,right:0,top:"calc(100% + 4px)",background:"#fff",borderRadius:12,boxShadow:"0 8px 32px #00000018",border:"1px solid #f0ebe4",overflow:"hidden" }}>
        {suggestions.map((s,i)=>(
          <div key={i} onMouseDown={()=>{onChange(s);setSuggestions([]);setOpen(false);}} style={{ padding:"11px 14px",fontSize:14,cursor:"pointer",borderBottom:i<suggestions.length-1?"1px solid #f7f3ef":"none",display:"flex",alignItems:"center",gap:8 }} onMouseEnter={e=>e.currentTarget.style.background="#FFF5EE"} onMouseLeave={e=>e.currentTarget.style.background="#fff"}>
            <span style={{ color:"#C45000",fontSize:12 }}>📍</span>
            <div><div style={{ fontWeight:500 }}>{s.split(",")[0]}</div><div style={{ fontSize:11,color:"#A8A29E" }}>{s.split(",").slice(1).join(",").trim()}</div></div>
          </div>
        ))}
      </div>)}
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════
// LEAFLET MAP
// ═══════════════════════════════════════════════════════════════════════════
function LeafletMap({ adresse, nom }) {
  const mapRef = useRef(null); const instanceRef = useRef(null);
  const coords = getCoords(adresse);
  useEffect(()=>{
    if(!mapRef.current||instanceRef.current) return;
    const load = async () => {
      if(!window.L){
        await Promise.all([
          new Promise((res,rej)=>{const l=document.createElement("link");l.rel="stylesheet";l.href="https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.css";l.onload=res;l.onerror=rej;document.head.appendChild(l);}),
          new Promise((res,rej)=>{const s=document.createElement("script");s.src="https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.js";s.onload=res;s.onerror=rej;document.head.appendChild(s);}),
        ]);
      }
      const L=window.L;
      const center=coords?[coords.lat,coords.lng]:[45.764,4.836];
      const map=L.map(mapRef.current,{zoomControl:true,attributionControl:false}).setView(center,coords?14:11);
      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png").addTo(map);
      if(coords){
        const icon=L.divIcon({html:`<div style="background:#C45000;width:28px;height:28px;border-radius:50% 50% 50% 0;transform:rotate(-45deg);border:3px solid #fff;box-shadow:0 2px 8px #0004"></div>`,iconSize:[28,28],iconAnchor:[14,28],className:""});
        L.marker([coords.lat,coords.lng],{icon}).addTo(map).bindPopup(`<b>${nom}</b><br>${adresse}`).openPopup();
      }
      instanceRef.current=map;
    };
    load().catch(console.error);
    return ()=>{ if(instanceRef.current){instanceRef.current.remove();instanceRef.current=null;} };
  },[]);
  if(!coords) return (<div style={{ background:"#F5F0EB",borderRadius:16,padding:32,textAlign:"center",color:"#A8A29E" }}><div style={{ fontSize:36,marginBottom:8 }}>🗺️</div><div style={{ fontWeight:600,fontSize:14 }}>Adresse non localisable</div></div>);
  return <div ref={mapRef} style={{ height:320,borderRadius:16,overflow:"hidden",boxShadow:"0 2px 12px #0001" }} />;
}

// ═══════════════════════════════════════════════════════════════════════════
// FORMS
// ═══════════════════════════════════════════════════════════════════════════
function Modal({ title, onClose, children }) {
  return (
    <div onClick={e=>e.target===e.currentTarget&&onClose()} style={{ position:"fixed",inset:0,background:"#00000055",zIndex:1000,display:"flex",alignItems:"flex-end",backdropFilter:"blur(2px)" }}>
      <div style={{ background:"#FAFAF9",borderRadius:"24px 24px 0 0",width:"100%",maxHeight:"92vh",overflow:"auto",paddingBottom:48 }}>
        <div style={{ position:"sticky",top:0,background:"#FAFAF9",padding:"20px 20px 16px",borderBottom:"1px solid #f0ebe4",display:"flex",justifyContent:"space-between",alignItems:"center" }}>
          <span style={{ fontWeight:700,fontSize:17,color:"#1C1917" }}>{title}</span>
          <button onClick={onClose} style={{ background:"#EDE9E3",border:"none",borderRadius:"50%",width:30,height:30,fontSize:16,cursor:"pointer",color:"#78716C",display:"flex",alignItems:"center",justifyContent:"center" }}>×</button>
        </div>
        <div style={{ padding:"20px 20px 0" }}>{children}</div>
      </div>
    </div>
  );
}

const CHANTIER_VIDE = () => ({id:uid(),nom:"",client:"",adresse:"",dateDebut:today(),dateFin:"",statut:"Planifié",notes:"",taches:[],photos:[],documents:[],intervenants:[]});

function ChantierForm({ initial, onSave, onCancel }) {
  const [c,setC] = useState(initial||CHANTIER_VIDE());
  const s=(k,v)=>setC(p=>({...p,[k]:v}));
  return (
    <div style={{ display:"flex",flexDirection:"column",gap:16 }}>
      <div className="fld"><label className="lbl">Nom *</label><input className="inp" value={c.nom} onChange={e=>s("nom",e.target.value)} placeholder="ex: Eurexpo Bâtiment 4.2A" /></div>
      <div className="fld"><label className="lbl">Client</label><input className="inp" value={c.client} onChange={e=>s("client",e.target.value)} placeholder="ex: BBE SAS" /></div>
      <div className="fld"><label className="lbl">Adresse</label><AdresseInput value={c.adresse} onChange={v=>s("adresse",v)} /></div>
      <div style={{ display:"grid",gridTemplateColumns:"1fr 1fr",gap:12 }}>
        <div className="fld"><label className="lbl">Début</label><input className="inp" type="date" value={c.dateDebut} onChange={e=>s("dateDebut",e.target.value)} /></div>
        <div className="fld"><label className="lbl">Fin prévue</label><input className="inp" type="date" value={c.dateFin} onChange={e=>s("dateFin",e.target.value)} /></div>
      </div>
      <div className="fld"><label className="lbl">Statut</label><select className="inp" value={c.statut} onChange={e=>s("statut",e.target.value)}>{STATUTS.map(st=><option key={st}>{st}</option>)}</select></div>
      <div className="fld"><label className="lbl">Notes</label><textarea className="inp" rows={3} value={c.notes} onChange={e=>s("notes",e.target.value)} placeholder="PPSPS, consignes…" style={{ resize:"vertical" }} /></div>
      <div style={{ display:"flex",gap:10,paddingTop:4 }}>
        <button className="btn-ghost" onClick={onCancel} style={{ flex:1 }}>Annuler</button>
        <button className="btn-primary" onClick={()=>c.nom.trim()&&onSave(c)} style={{ flex:2 }} disabled={!c.nom.trim()}>Enregistrer</button>
      </div>
    </div>
  );
}

const TACHE_VIDE = ()=>({id:uid(),titre:"",description:"",dateDebut:today(),dateFin:"",statut:"Planifié",priorite:"Normale"});
function TacheForm({ initial, onSave, onCancel }) {
  const [t,setT]=useState(initial||TACHE_VIDE());
  const s=(k,v)=>setT(p=>({...p,[k]:v}));
  return (
    <div style={{ display:"flex",flexDirection:"column",gap:16 }}>
      <div className="fld"><label className="lbl">Titre *</label><input className="inp" value={t.titre} onChange={e=>s("titre",e.target.value)} placeholder="ex: Pose filets niveau 3" /></div>
      <div className="fld"><label className="lbl">Description</label><textarea className="inp" rows={2} value={t.description} onChange={e=>s("description",e.target.value)} style={{ resize:"vertical" }} /></div>
      <div style={{ display:"grid",gridTemplateColumns:"1fr 1fr",gap:12 }}>
        <div className="fld"><label className="lbl">Début</label><input className="inp" type="date" value={t.dateDebut} onChange={e=>s("dateDebut",e.target.value)} /></div>
        <div className="fld"><label className="lbl">Fin</label><input className="inp" type="date" value={t.dateFin} onChange={e=>s("dateFin",e.target.value)} /></div>
      </div>
      <div style={{ display:"grid",gridTemplateColumns:"1fr 1fr",gap:12 }}>
        <div className="fld"><label className="lbl">Statut</label><select className="inp" value={t.statut} onChange={e=>s("statut",e.target.value)}>{STATUTS.map(st=><option key={st}>{st}</option>)}</select></div>
        <div className="fld"><label className="lbl">Priorité</label><select className="inp" value={t.priorite} onChange={e=>s("priorite",e.target.value)}>{PRIORITES.map(p=><option key={p}>{p}</option>)}</select></div>
      </div>
      <div style={{ display:"flex",gap:10,paddingTop:4 }}>
        <button className="btn-ghost" onClick={onCancel} style={{ flex:1 }}>Annuler</button>
        <button className="btn-primary" onClick={()=>t.titre.trim()&&onSave(t)} style={{ flex:2 }} disabled={!t.titre.trim()}>Enregistrer</button>
      </div>
    </div>
  );
}

function IntervenantForm({ initial, onSave, onCancel }) {
  const [p,setP]=useState(initial||{id:uid(),nom:"",role:"CSPS",tel:"",email:"",notes:""});
  const s=(k,v)=>setP(prev=>({...prev,[k]:v}));
  return (
    <div style={{ display:"flex",flexDirection:"column",gap:14 }}>
      <div className="fld"><label className="lbl">Nom *</label><input className="inp" value={p.nom} onChange={e=>s("nom",e.target.value)} placeholder="ex: Eric Martinetti" /></div>
      <div className="fld"><label className="lbl">Rôle</label><select className="inp" value={p.role} onChange={e=>s("role",e.target.value)}>{ROLES.map(r=><option key={r}>{r}</option>)}</select></div>
      <div className="fld"><label className="lbl">Téléphone</label><input className="inp" type="tel" value={p.tel} onChange={e=>s("tel",e.target.value)} placeholder="06 XX XX XX XX" /></div>
      <div className="fld"><label className="lbl">Email</label><input className="inp" type="email" value={p.email} onChange={e=>s("email",e.target.value)} placeholder="contact@exemple.fr" /></div>
      <div className="fld"><label className="lbl">Notes</label><textarea className="inp" rows={2} value={p.notes} onChange={e=>s("notes",e.target.value)} style={{ resize:"vertical" }} /></div>
      <div style={{ display:"flex",gap:10,paddingTop:4 }}>
        <button className="btn-ghost" onClick={onCancel} style={{ flex:1 }}>Annuler</button>
        <button className="btn-primary" onClick={()=>p.nom.trim()&&onSave(p)} style={{ flex:2 }} disabled={!p.nom.trim()}>Enregistrer</button>
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════
// CARTE CHANTIER
// ═══════════════════════════════════════════════════════════════════════════
function CarteChantier({ c, onClick }) {
  const {total,done,pct}=getProgress(c.taches); const m=sm(c.statut);
  return (
    <div onClick={onClick} className="card" style={{ marginBottom:12,cursor:"pointer" }}>
      <div style={{ display:"flex",justifyContent:"space-between",alignItems:"flex-start",gap:10 }}>
        <span style={{ fontWeight:700,fontSize:15,color:"#1C1917",lineHeight:1.3 }}>{c.nom}</span>
        <span style={{ background:m.bg,color:m.color,padding:"3px 10px",borderRadius:99,fontSize:11,fontWeight:700,whiteSpace:"nowrap" }}>{m.icon} {c.statut}</span>
      </div>
      {c.client&&<div style={{ fontSize:13,color:"#78716C",marginTop:5 }}>👤 {c.client}</div>}
      {c.adresse&&<div style={{ fontSize:12,color:"#A8A29E",marginTop:3 }}>📍 {c.adresse}</div>}
      {total>0&&(<div style={{ marginTop:12 }}>
        <div style={{ display:"flex",justifyContent:"space-between",fontSize:11,color:"#A8A29E",marginBottom:4 }}><span>{done}/{total} tâches</span><span style={{ fontWeight:700,color:m.color }}>{pct}%</span></div>
        <div style={{ height:5,background:"#F5F0EB",borderRadius:99 }}><div style={{ height:"100%",width:pct+"%",background:m.color,borderRadius:99,transition:"width .5s" }}/></div>
      </div>)}
      {(c.dateDebut||c.dateFin)&&<div style={{ fontSize:11,color:"#C4B8AE",marginTop:10 }}>
        {c.dateDebut&&fmtShort(c.dateDebut)}{c.dateFin&&" → "+fmtShort(c.dateFin)}
        {c.photos?.length>0&&<span style={{ marginLeft:10 }}>📷 {c.photos.length}</span>}
        {c.documents?.length>0&&<span style={{ marginLeft:10 }}>📎 {c.documents.length}</span>}
      </div>}
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════
// DETAIL CHANTIER
// ═══════════════════════════════════════════════════════════════════════════
function DetailChantier({ chantier, onUpdate, onBack, onDelete }) {
  const [tab,setTab]=useState("taches");
  const [tacheModal,setTacheModal]=useState(null);
  const [editModal,setEditModal]=useState(false);
  const [intervModal,setIntervModal]=useState(null);
  const [pdfSheet,setPdfSheet]=useState(false);
  const [shareSheet,setShareSheet]=useState(false);
  const [lightbox,setLightbox]=useState(null);
  const [photoLoading,setPhotoLoading]=useState(false);
  const camRef=useRef(); const libRef=useRef();
  const c=chantier;

  const saveTache=(t)=>{ const taches=tacheModal==="new"?[...(c.taches||[]),t]:c.taches.map(x=>x.id===t.id?t:x); onUpdate({...c,taches}); setTacheModal(null); };
  const deleteTache=(id)=>{ if(confirm("Supprimer ?")) onUpdate({...c,taches:c.taches.filter(t=>t.id!==id)}); };
  const toggleStatut=(id)=>{ const N={"Planifié":"En cours","En cours":"Terminé","Terminé":"Planifié","Suspendu":"Planifié"}; onUpdate({...c,taches:c.taches.map(t=>t.id===id?{...t,statut:N[t.statut]}:t)}); };
  const addPhotos=async(e,ref)=>{ const files=Array.from(e.target.files);if(!files.length)return; setPhotoLoading(true);const news=[]; for(const f of files){const data=await compressPhoto(f);news.push({id:uid(),data,date:today(),name:f.name});} onUpdate({...c,photos:[...(c.photos||[]),...news]}); setPhotoLoading(false);if(ref?.current)ref.current.value=""; };
  const delPhoto=(id)=>{ if(confirm("Supprimer ?")) onUpdate({...c,photos:c.photos.filter(p=>p.id!==id)}); };
  const saveInterv=(p)=>{ const intervenants=intervModal==="new"?[...(c.intervenants||[]),p]:(c.intervenants||[]).map(x=>x.id===p.id?p:x); onUpdate({...c,intervenants}); setIntervModal(null); };
  const delInterv=(id)=>{ if(confirm("Supprimer ?")) onUpdate({...c,intervenants:(c.intervenants||[]).filter(p=>p.id!==id)}); };

  const {total,done,pct}=getProgress(c.taches); const m=sm(c.statut);

  const TABS=[["taches","Tâches ("+total+")"],["intervenants","Équipe ("+(c.intervenants||[]).length+")"],["documents","Docs ("+(c.documents||[]).length+")"],["photos","Photos ("+(c.photos||[]).length+")"],["carte","Carte"],["infos","Infos"]];

  return (
    <div style={{ minHeight:"100vh",background:"#F7F4F1" }}>
      <div style={{ background:"linear-gradient(160deg,#C45000,#9A3D00)",padding:"52px 20px 0",position:"relative",overflow:"hidden" }}>
        <div style={{ position:"absolute",right:-30,top:-30,width:180,height:180,borderRadius:"50%",background:"#ffffff0a" }} />
        <button onClick={onBack} style={{ background:"#ffffff20",border:"none",color:"#fff",borderRadius:99,padding:"6px 14px",fontSize:13,cursor:"pointer",marginBottom:16,display:"inline-flex",alignItems:"center",gap:4 }}>‹ Chantiers</button>
        <div style={{ color:"#fff",marginBottom:16 }}>
          <div style={{ fontSize:10,opacity:.6,textTransform:"uppercase",letterSpacing:2,marginBottom:6 }}>EPC PRO</div>
          <h2 style={{ margin:"0 0 10px",fontSize:22,fontWeight:800,lineHeight:1.2 }}>{c.nom}</h2>
          <div style={{ display:"flex",gap:8,flexWrap:"wrap",alignItems:"center" }}>
            <span style={{ background:"#ffffff25",color:"#fff",padding:"4px 12px",borderRadius:99,fontSize:11,fontWeight:700 }}>{m.icon} {c.statut}</span>
            {c.client&&<span style={{ fontSize:12,opacity:.75 }}>👤 {c.client}</span>}
          </div>
          {total>0&&(<div style={{ marginTop:14 }}>
            <div style={{ display:"flex",justifyContent:"space-between",fontSize:11,opacity:.7,marginBottom:5 }}><span>{done}/{total} tâches</span><span style={{ fontWeight:700 }}>{pct}%</span></div>
            <div style={{ height:6,background:"#ffffff30",borderRadius:99 }}><div style={{ height:"100%",width:pct+"%",background:"#fff",borderRadius:99,transition:"width .5s" }}/></div>
          </div>)}
        </div>
        <div style={{ display:"flex",gap:6,marginBottom:0 }}>
          {[["✏️","Modifier",()=>setEditModal(true)],["📄","PDF",()=>setPdfSheet(true)],["📤","Partager",()=>setShareSheet(true)],["🗑","Suppr.",()=>{if(confirm("Supprimer ?"))onDelete(c.id);}]].map(([ic,lb,fn])=>(
            <button key={lb} onClick={fn} style={{ flex:1,background:"#ffffff18",border:"1px solid #ffffff30",color:"#fff",borderRadius:12,padding:"9px 2px",fontSize:11,fontWeight:600,cursor:"pointer",display:"flex",flexDirection:"column",alignItems:"center",gap:2 }}>
              <span style={{ fontSize:15 }}>{ic}</span>{lb}
            </button>
          ))}
        </div>
        <div style={{ display:"flex",marginTop:20,overflowX:"auto" }}>
          {TABS.map(([key,label])=>(
            <button key={key} onClick={()=>setTab(key)} style={{ flexShrink:0,background:"none",border:"none",color:tab===key?"#fff":"#ffffff66",fontSize:11,fontWeight:tab===key?700:500,cursor:"pointer",padding:"10px 10px",borderBottom:tab===key?"2px solid #fff":"2px solid transparent",whiteSpace:"nowrap" }}>{label}</button>
          ))}
        </div>
      </div>

      <div style={{ padding:"20px 20px 100px" }}>

        {tab==="taches"&&<>
          <div style={{ display:"flex",justifyContent:"flex-end",marginBottom:14 }}><button className="btn-primary" onClick={()=>setTacheModal("new")} style={{ fontSize:13,padding:"9px 18px" }}>+ Nouvelle tâche</button></div>
          {!(c.taches||[]).length&&<div style={{ textAlign:"center",padding:"50px 0",color:"#C4B8AE" }}><div style={{ fontSize:40 }}>📋</div><div style={{ fontWeight:600,marginTop:8 }}>Aucune tâche</div></div>}
          {(c.taches||[]).map(t=>{ const tm=sm(t.statut);const prm=pm(t.priorite); return (
            <div key={t.id} className="card" style={{ marginBottom:10,padding:"14px 16px" }}>
              <div style={{ display:"flex",gap:12,alignItems:"flex-start" }}>
                <button onClick={()=>toggleStatut(t.id)} style={{ width:26,height:26,borderRadius:"50%",border:"2px solid "+tm.color,background:t.statut==="Terminé"?tm.color:"transparent",cursor:"pointer",flexShrink:0,color:t.statut==="Terminé"?"#fff":tm.color,fontSize:12,display:"flex",alignItems:"center",justifyContent:"center",marginTop:1 }}>{t.statut==="Terminé"?"✓":""}</button>
                <div style={{ flex:1 }}>
                  <div style={{ display:"flex",justifyContent:"space-between",gap:8 }}>
                    <span style={{ fontWeight:600,fontSize:14,color:t.statut==="Terminé"?"#C4B8AE":"#1C1917",textDecoration:t.statut==="Terminé"?"line-through":"none" }}>{t.titre}</span>
                    <div style={{ display:"flex",gap:6,flexShrink:0 }}>
                      <a href={gcalUrl(c,t)} target="_blank" rel="noopener noreferrer" style={{ textDecoration:"none",fontSize:15 }}>📅</a>
                      <button onClick={()=>setTacheModal(t)} style={{ background:"none",border:"none",cursor:"pointer",fontSize:15,padding:0 }}>✏️</button>
                      <button onClick={()=>deleteTache(t.id)} style={{ background:"none",border:"none",cursor:"pointer",fontSize:15,padding:0 }}>🗑</button>
                    </div>
                  </div>
                  {t.description&&<div style={{ fontSize:12,color:"#A8A29E",marginTop:4 }}>{t.description}</div>}
                  <div style={{ display:"flex",gap:6,marginTop:8,flexWrap:"wrap" }}>
                    <span style={{ background:tm.bg,color:tm.color,padding:"2px 8px",borderRadius:99,fontSize:11,fontWeight:700 }}>{tm.icon} {t.statut}</span>
                    {t.priorite&&t.priorite!=="Normale"&&<span style={{ background:prm.bg,color:prm.color,padding:"2px 8px",borderRadius:99,fontSize:11 }}>{t.priorite}</span>}
                    {(t.dateDebut||t.dateFin)&&<span style={{ fontSize:11,color:"#C4B8AE" }}>{fmtShort(t.dateDebut)} → {fmtShort(t.dateFin)}</span>}
                  </div>
                </div>
              </div>
            </div>
          );})}
        </>}

        {tab==="intervenants"&&<>
          <div style={{ display:"flex",justifyContent:"flex-end",marginBottom:14 }}><button className="btn-primary" onClick={()=>setIntervModal("new")} style={{ fontSize:13,padding:"9px 18px" }}>+ Intervenant</button></div>
          {!(c.intervenants||[]).length&&<div style={{ textAlign:"center",padding:"50px 0",color:"#C4B8AE" }}><div style={{ fontSize:40 }}>👷</div><div style={{ fontWeight:600,marginTop:8 }}>Aucun intervenant</div></div>}
          {(c.intervenants||[]).map(p=>(
            <div key={p.id} className="card" style={{ marginBottom:10,padding:"14px 16px" }}>
              <div style={{ display:"flex",justifyContent:"space-between",alignItems:"flex-start" }}>
                <div style={{ flex:1 }}>
                  <div style={{ display:"flex",alignItems:"center",gap:8,marginBottom:4 }}>
                    <span style={{ fontWeight:700,fontSize:14 }}>{p.nom}</span>
                    <span style={{ background:"#FFF5EE",color:"#C45000",padding:"2px 8px",borderRadius:99,fontSize:11,fontWeight:700 }}>{p.role}</span>
                  </div>
                  {p.tel&&<a href={"tel:"+p.tel} style={{ display:"flex",alignItems:"center",gap:6,fontSize:13,color:"#3B82F6",textDecoration:"none",marginBottom:2 }}>📞 {p.tel}</a>}
                  {p.email&&<a href={"mailto:"+p.email} style={{ display:"flex",alignItems:"center",gap:6,fontSize:12,color:"#78716C",textDecoration:"none" }}>✉️ {p.email}</a>}
                  {p.notes&&<div style={{ fontSize:12,color:"#A8A29E",marginTop:4 }}>{p.notes}</div>}
                </div>
                <div style={{ display:"flex",gap:6 }}>
                  <button onClick={()=>setIntervModal(p)} style={{ background:"none",border:"none",cursor:"pointer",fontSize:15,padding:0 }}>✏️</button>
                  <button onClick={()=>delInterv(p.id)} style={{ background:"none",border:"none",cursor:"pointer",fontSize:15,padding:0 }}>🗑</button>
                </div>
              </div>
            </div>
          ))}
        </>}

        {tab==="documents"&&<DocumentsManager documents={c.documents||[]} onUpdate={docs=>onUpdate({...c,documents:docs})} />}

        {tab==="photos"&&<>
          <div style={{ display:"flex",gap:10,marginBottom:16 }}>
            <button className="btn-ghost" onClick={()=>libRef.current.click()} disabled={photoLoading} style={{ flex:1,fontSize:13 }}>{photoLoading?"⏳…":"🖼 Bibliothèque"}</button>
            <button className="btn-primary" onClick={()=>camRef.current.click()} disabled={photoLoading} style={{ flex:1,fontSize:13,padding:"11px" }}>{photoLoading?"⏳":"📷 Caméra"}</button>
          </div>
          <input ref={camRef} type="file" accept="image/*" capture="environment" style={{ display:"none" }} onChange={e=>addPhotos(e,camRef)} />
          <input ref={libRef} type="file" accept="image/*" multiple style={{ display:"none" }} onChange={e=>addPhotos(e,libRef)} />
          {!(c.photos||[]).length&&<div style={{ textAlign:"center",padding:"50px 0",color:"#C4B8AE" }}><div style={{ fontSize:40 }}>📷</div><div style={{ fontWeight:600,marginTop:8 }}>Aucune photo</div></div>}
          <div style={{ display:"grid",gridTemplateColumns:"1fr 1fr 1fr",gap:8 }}>
            {(c.photos||[]).map(p=>(
              <div key={p.id} style={{ position:"relative",aspectRatio:"1",borderRadius:12,overflow:"hidden",background:"#E7E2DC" }}>
                <img src={p.data} alt={p.name} onClick={()=>setLightbox(p)} style={{ width:"100%",height:"100%",objectFit:"cover",cursor:"pointer" }} />
                <button onClick={()=>delPhoto(p.id)} style={{ position:"absolute",top:5,right:5,background:"#00000077",border:"none",borderRadius:"50%",width:22,height:22,color:"#fff",cursor:"pointer",fontSize:12,display:"flex",alignItems:"center",justifyContent:"center" }}>×</button>
                <div style={{ position:"absolute",bottom:0,left:0,right:0,background:"linear-gradient(transparent,#00000066)",padding:"12px 6px 4px",fontSize:10,color:"#ffffffbb" }}>{p.date}</div>
              </div>
            ))}
          </div>
        </>}

        {tab==="carte"&&(
          <div>
            {!c.adresse&&<div style={{ textAlign:"center",padding:"50px 0",color:"#C4B8AE" }}><div style={{ fontSize:40 }}>🗺️</div><div style={{ fontWeight:600,marginTop:8 }}>Aucune adresse</div></div>}
            {c.adresse&&<LeafletMap adresse={c.adresse} nom={c.nom} />}
            {c.adresse&&<div className="card" style={{ marginTop:12,padding:"12px 16px",display:"flex",alignItems:"center",gap:10 }}>
              <span style={{ fontSize:20 }}>📍</span>
              <div>
                <div style={{ fontSize:13,fontWeight:600 }}>{c.adresse}</div>
                <a href={"https://maps.google.com/?q="+encodeURIComponent(c.adresse)} target="_blank" rel="noopener noreferrer" style={{ fontSize:12,color:"#C45000",textDecoration:"none",fontWeight:600 }}>Ouvrir dans Maps →</a>
              </div>
            </div>}
          </div>
        )}

        {tab==="infos"&&(
          <div style={{ display:"flex",flexDirection:"column",gap:12 }}>
            {[["📍 Adresse",c.adresse],["👤 Client",c.client],["📅 Début",fmt(c.dateDebut)],["📅 Fin prévue",fmt(c.dateFin)],["⚙️ Statut",c.statut]].map(([label,val])=>val?(
              <div key={label} className="card" style={{ padding:"14px 16px",display:"flex",justifyContent:"space-between",gap:12 }}>
                <span style={{ fontSize:13,color:"#78716C" }}>{label}</span>
                <span style={{ fontSize:13,fontWeight:600,color:"#1C1917",textAlign:"right" }}>{val}</span>
              </div>
            ):null)}
            {c.notes&&<div className="card" style={{ padding:"14px 16px" }}><div style={{ fontSize:12,color:"#78716C",marginBottom:8,fontWeight:600 }}>📝 Notes</div><div style={{ fontSize:14,color:"#44403C",lineHeight:1.7 }}>{c.notes}</div></div>}
          </div>
        )}
      </div>

      {lightbox&&(<div onClick={()=>setLightbox(null)} style={{ position:"fixed",inset:0,background:"#000000ee",zIndex:2000,display:"flex",alignItems:"center",justifyContent:"center" }}>
        <img src={lightbox.data} alt={lightbox.name} style={{ maxWidth:"95vw",maxHeight:"90vh",borderRadius:12,objectFit:"contain" }} />
        <button onClick={()=>setLightbox(null)} style={{ position:"absolute",top:20,right:20,background:"#ffffff22",border:"none",color:"#fff",borderRadius:"50%",width:36,height:36,fontSize:20,cursor:"pointer" }}>×</button>
      </div>)}

      {pdfSheet&&<PDFSheet chantier={c} onClose={()=>setPdfSheet(false)} />}
      {shareSheet&&<ShareSheet chantier={c} onClose={()=>setShareSheet(false)} />}
      {editModal&&<Modal title="Modifier le chantier" onClose={()=>setEditModal(false)}><ChantierForm initial={c} onSave={u=>{onUpdate(u);setEditModal(false);}} onCancel={()=>setEditModal(false)} /></Modal>}
      {tacheModal&&<Modal title={tacheModal==="new"?"Nouvelle tâche":"Modifier"} onClose={()=>setTacheModal(null)}><TacheForm initial={tacheModal==="new"?undefined:tacheModal} onSave={saveTache} onCancel={()=>setTacheModal(null)} /></Modal>}
      {intervModal&&<Modal title={intervModal==="new"?"Nouvel intervenant":"Modifier"} onClose={()=>setIntervModal(null)}><IntervenantForm initial={intervModal==="new"?undefined:intervModal} onSave={saveInterv} onCancel={()=>setIntervModal(null)} /></Modal>}
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════
// APP
// ═══════════════════════════════════════════════════════════════════════════
export default function App() {
  const [chantiers,setChantiers]=useState([]);
  const [view,setView]=useState("list");
  const [selected,setSelected]=useState(null);
  const [newModal,setNewModal]=useState(false);
  const [search,setSearch]=useState("");
  const [filtreStatut,setFiltreStatut]=useState("Tous");
  const [loaded,setLoaded]=useState(false);
  const importRef=useRef();

  useEffect(()=>{store.get("epc_chantiers").then(d=>{if(d)setChantiers(d);setLoaded(true);});},[]);
  useEffect(()=>{if(loaded)store.set("epc_chantiers",chantiers);},[chantiers,loaded]);

  const saveChantier=(c)=>{setChantiers(p=>p.find(x=>x.id===c.id)?p.map(x=>x.id===c.id?c:x):[...p,c]);setNewModal(false);};
  const updateChantier=(c)=>{setChantiers(p=>p.map(x=>x.id===c.id?c:x));setSelected(c);};
  const deleteChantier=(id)=>{setChantiers(p=>p.filter(x=>x.id!==id));setView("list");setSelected(null);};

  const exportJSON=()=>{ const blob=new Blob([JSON.stringify(chantiers,null,2)],{type:"application/json"}); const a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download="EPC_PRO_"+today()+".json";a.click(); };
  const importJSON=(e)=>{ const file=e.target.files[0];if(!file)return; const r=new FileReader();r.onload=ev=>{try{const d=JSON.parse(ev.target.result);if(Array.isArray(d)){setChantiers(d);alert("Importé : "+d.length+" chantiers");}else alert("Format invalide");}catch{alert("Erreur");}};r.readAsText(file);importRef.current.value=""; };

  const filtered=chantiers.filter(c=>{ const q=search.toLowerCase(); return(!q||[c.nom,c.client,c.adresse].some(x=>x?.toLowerCase().includes(q)))&&(filtreStatut==="Tous"||c.statut===filtreStatut); });
  const stats={total:chantiers.length,enCours:chantiers.filter(c=>c.statut==="En cours").length,termines:chantiers.filter(c=>c.statut==="Terminé").length};

  if(view==="detail"&&selected){
    const c=chantiers.find(x=>x.id===selected.id)||selected;
    return <DetailChantier chantier={c} onUpdate={updateChantier} onBack={()=>{setView("list");setSelected(null);}} onDelete={deleteChantier} />;
  }

  return (
    <div style={{ minHeight:"100vh",background:"#F7F4F1",fontFamily:"'Segoe UI',system-ui,-apple-system,sans-serif" }}>
      <style>{`
        .inp{width:100%;padding:12px 14px;border:1.5px solid #E7E2DC;border-radius:12px;font-size:15px;background:#fff;outline:none;box-sizing:border-box;font-family:inherit;color:#1C1917;transition:border-color .15s,box-shadow .15s;}
        .inp:focus{border-color:#C45000;box-shadow:0 0 0 3px #C4500018;}
        .fld{display:flex;flex-direction:column;gap:6px;}
        .lbl{font-size:12px;font-weight:700;color:#A8A29E;text-transform:uppercase;letter-spacing:.5px;}
        .btn-primary{background:#C45000;color:#fff;border:none;border-radius:14px;padding:13px 20px;font-size:15px;font-weight:700;cursor:pointer;font-family:inherit;}
        .btn-primary:disabled{opacity:.4;cursor:default;}
        .btn-ghost{background:#EDE9E3;color:#78716C;border:none;border-radius:14px;padding:13px 20px;font-size:15px;font-weight:600;cursor:pointer;font-family:inherit;}
        .card{background:#fff;border-radius:18px;padding:16px;box-shadow:0 1px 4px #00000009,0 4px 16px #00000006;}
        select.inp{-webkit-appearance:none;}
        *{-webkit-tap-highlight-color:transparent;box-sizing:border-box;}
      `}</style>

      <div style={{ background:"linear-gradient(160deg,#C45000,#9A3D00)",padding:"52px 20px 28px",position:"relative",overflow:"hidden" }}>
        <div style={{ position:"absolute",right:-40,top:-40,width:200,height:200,borderRadius:"50%",background:"#ffffff08" }} />
        <div style={{ display:"flex",justifyContent:"space-between",alignItems:"flex-start",position:"relative" }}>
          <div>
            <div style={{ fontSize:10,color:"#ffffff77",textTransform:"uppercase",letterSpacing:2,marginBottom:4 }}>EPC PRO</div>
            <h1 style={{ margin:0,fontSize:28,fontWeight:800,color:"#fff",letterSpacing:-.5 }}>Chantiers</h1>
          </div>
          <button onClick={()=>setNewModal(true)} style={{ background:"#fff",color:"#C45000",border:"none",borderRadius:14,padding:"10px 16px",fontSize:14,fontWeight:800,cursor:"pointer",boxShadow:"0 4px 14px #00000022" }}>+ Nouveau</button>
        </div>
        <div style={{ display:"grid",gridTemplateColumns:"1fr 1fr 1fr",gap:10,marginTop:20,position:"relative" }}>
          {[["Total",stats.total],["En cours",stats.enCours],["Terminés",stats.termines]].map(([label,val])=>(
            <div key={label} style={{ background:"#ffffff18",borderRadius:14,padding:"12px 10px",textAlign:"center",border:"1px solid #ffffff20" }}>
              <div style={{ fontSize:24,fontWeight:800,color:"#fff" }}>{val}</div>
              <div style={{ fontSize:11,color:"#ffffff88",marginTop:2 }}>{label}</div>
            </div>
          ))}
        </div>
      </div>

      <div style={{ padding:"16px 16px 100px" }}>
        <div style={{ position:"relative",marginBottom:14 }}>
          <span style={{ position:"absolute",left:14,top:"50%",transform:"translateY(-50%)",fontSize:15,color:"#C4B8AE",pointerEvents:"none" }}>🔍</span>
          <input className="inp" value={search} onChange={e=>setSearch(e.target.value)} placeholder="Rechercher un chantier…" style={{ paddingLeft:38 }} />
        </div>
        <div style={{ display:"flex",gap:8,marginBottom:18,overflowX:"auto",paddingBottom:2 }}>
          {["Tous",...STATUTS].map(s=>{ const mx=s==="Tous"?null:sm(s);const active=filtreStatut===s; return(
            <button key={s} onClick={()=>setFiltreStatut(s)} style={{ background:active?(mx?mx.color:"#C45000"):"#fff",color:active?"#fff":(mx?mx.color:"#78716C"),border:"1.5px solid "+(active?"transparent":(mx?mx.color+"44":"#E7E2DC")),borderRadius:99,padding:"6px 14px",fontSize:12,cursor:"pointer",whiteSpace:"nowrap",fontWeight:700,fontFamily:"inherit" }}>
              {mx?mx.icon+" ":""}{s}
            </button>
          );})}
        </div>

        {loaded&&chantiers.filter(c=>c.statut==="En cours"&&c.dateFin).length>0&&(
          <div style={{ marginBottom:20 }}>
            <div style={{ fontSize:12,fontWeight:700,color:"#A8A29E",textTransform:"uppercase",letterSpacing:.6,marginBottom:10 }}>📅 Échéances proches</div>
            {chantiers.filter(c=>c.statut==="En cours"&&c.dateFin).sort((a,b)=>a.dateFin.localeCompare(b.dateFin)).slice(0,3).map(c=>{
              const daysLeft=Math.ceil((new Date(c.dateFin)-new Date())/86400000); const urgent=daysLeft<=7;
              return(<div key={c.id} onClick={()=>{setSelected(c);setView("detail");}} style={{ background:urgent?"#FEF3F2":"#fff",border:"1.5px solid "+(urgent?"#FCA5A5":"#F0EBE4"),borderRadius:14,padding:"12px 14px",marginBottom:8,cursor:"pointer",display:"flex",justifyContent:"space-between",alignItems:"center" }}>
                <div><div style={{ fontWeight:700,fontSize:14 }}>{c.nom}</div>{c.client&&<div style={{ fontSize:12,color:"#78716C" }}>👤 {c.client}</div>}</div>
                <div style={{ textAlign:"right",flexShrink:0 }}>
                  <div style={{ fontSize:13,fontWeight:800,color:urgent?"#EF4444":"#C45000" }}>{daysLeft<=0?"Dépassé":daysLeft===1?"Demain":"J-"+daysLeft}</div>
                  <div style={{ fontSize:11,color:"#A8A29E" }}>{fmtShort(c.dateFin)}</div>
                </div>
              </div>);
            })}
          </div>
        )}

        {!loaded&&<div style={{ textAlign:"center",padding:60,color:"#C4B8AE" }}>Chargement…</div>}
        {loaded&&filtered.length===0&&<div style={{ textAlign:"center",padding:"60px 0",color:"#C4B8AE" }}><div style={{ fontSize:52,marginBottom:12 }}>🏗️</div><div style={{ fontSize:16,fontWeight:700,color:"#A8A29E" }}>{chantiers.length===0?"Aucun chantier":"Aucun résultat"}</div>{chantiers.length===0&&<div style={{ fontSize:13,marginTop:6 }}>Appuie sur + Nouveau pour commencer</div>}</div>}
        {filtered.map(c=><CarteChantier key={c.id} c={c} onClick={()=>{setSelected(c);setView("detail");}} />)}

        {loaded&&<div style={{ display:"flex",gap:10,marginTop:10 }}>
          <button className="btn-ghost" onClick={exportJSON} disabled={chantiers.length===0} style={{ flex:1,fontSize:13 }}>📤 Exporter JSON</button>
          <button className="btn-ghost" onClick={()=>importRef.current.click()} style={{ flex:1,fontSize:13 }}>📥 Importer JSON</button>
        </div>}
        <input ref={importRef} type="file" accept=".json" style={{ display:"none" }} onChange={importJSON} />
      </div>

      {newModal&&<Modal title="Nouveau chantier" onClose={()=>setNewModal(false)}><ChantierForm onSave={saveChantier} onCancel={()=>setNewModal(false)} /></Modal>}
    </div>
  );
}/ run `node index.js` in the terminal

console.log(`Hello Node.js v${process.versions.node}!`);
