import { initializeApp } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-app.js";
import { getAuth, signInWithEmailAndPassword, signOut, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js";
import { getFirestore, collection, doc, getDocs, getDoc, setDoc, deleteDoc, updateDoc, addDoc, query, orderBy, onSnapshot, runTransaction, serverTimestamp } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js";
import { firebaseConfig } from "./firebase-config.js";

const configured = firebaseConfig.apiKey && !firebaseConfig.apiKey.startsWith("HIER_") && firebaseConfig.projectId && !firebaseConfig.projectId.startsWith("HIER-");
const $ = id => document.getElementById(id);
const msg = (id, text, error=false) => { const el=$(id); if(el){el.textContent=text;el.classList.toggle("error",error);} };
let app, auth, db, currentAdmin=null, unsubscribeDrivers=null;
let drivers=[], events=[], results=[];

if (!configured) {
  $("driverRows").innerHTML='<tr><td colspan="4" class="empty">Firebase ist noch nicht eingerichtet. Bitte firebase-config.js ausfüllen.</td></tr>';
  msg("registerMessage","Bitte zuerst Firebase-Konfiguration eintragen.",true);
} else {
  app=initializeApp(firebaseConfig); auth=getAuth(app); db=getFirestore(app);
  startPublicListeners();
  onAuthStateChanged(auth, user => {
    currentAdmin=user;
    $("loginForm").classList.toggle("hidden",!!user);
    $("adminWorkspace").classList.toggle("hidden",!user);
    if(user){$("adminIdentity").textContent="Angemeldet: "+user.email; loadAdminData();}
  });
}

function startPublicListeners(){
  if(unsubscribeDrivers) unsubscribeDrivers();
  unsubscribeDrivers=onSnapshot(query(collection(db,"registrations"),orderBy("createdAt","asc")), snap=>{
    drivers=snap.docs.map(d=>({id:d.id,...d.data()})); renderDrivers(); fillNumberOptions(); fillResultDrivers();
  }, err=>showFirebaseError("driverNotice",err));
  onSnapshot(query(collection(db,"events"),orderBy("date","asc")),snap=>{events=snap.docs.map(d=>({id:d.id,...d.data()}));renderEvents();},err=>console.warn(err));
  onSnapshot(query(collection(db,"results"),orderBy("createdAt","desc")),snap=>{results=snap.docs.map(d=>({id:d.id,...d.data()}));renderResults();},err=>console.warn(err));
}
function showFirebaseError(target,err){console.error(err); if(target==="driverNotice") $(target).textContent="Firebase-Fehler: "+friendlyError(err);}
function friendlyError(err){
  if(err?.code==="permission-denied") return "Zugriff verweigert. Bitte Firestore-Sicherheitsregeln prüfen.";
  if(err?.code==="failed-precondition") return "Firestore-Index oder Datenbank-Konfiguration prüfen.";
  if(err?.code==="unavailable") return "Firebase ist momentan nicht erreichbar.";
  return err?.message || "Unbekannter Fehler.";
}
function renderDrivers(){
  $("driverCount").textContent=drivers.length;
  $("approvedCount").textContent=drivers.filter(d=>d.status==="approved").length;
  $("driverRows").innerHTML=drivers.length?drivers.map(d=>`<tr><td><b>#${esc(d.number)}</b></td><td>${esc(d.driverName)}</td><td>${esc(d.vehicle)}</td><td><span class="pill ${d.status==="approved"?"approved":""}">${d.status==="approved"?"Bestätigt":"Eingegangen"}</span></td></tr>`).join(""):'<tr><td colspan="4" class="empty">Noch keine Anmeldungen. Sei der Erste im Grid!</td></tr>';
}
function renderEvents(){
  $("calendarRows").innerHTML=events.length?events.map(e=>`<tr><td>${esc(e.round)}</td><td>${esc(e.date)}</td><td>${esc(e.track)}</td><td><span class="pill">Geplant</span></td></tr>`).join(""):'<tr><td colspan="4" class="empty">Noch keine Termine veröffentlicht.</td></tr>';
}
function renderResults(){
  const score={};
  results.forEach(r=>{if(!score[r.driverId])score[r.driverId]={name:r.driverName,points:0,starts:0};score[r.driverId].starts++;score[r.driverId].points+=Number(r.points)||0;});
  const rows=Object.values(score).sort((a,b)=>b.points-a.points);
  $("standingRows").innerHTML=rows.length?rows.map((r,i)=>`<tr><td>${i+1}</td><td>${esc(r.name)}</td><td>${r.starts}</td><td><b>${r.points}</b></td></tr>`).join(""):'<tr><td colspan="4" class="empty">Noch keine Wertungsdaten vorhanden.</td></tr>';
  $("resultRows").innerHTML=results.length?results.map(r=>`<tr><td>${esc(r.round)}</td><td>${esc(r.track)}</td><td>${esc(r.driverName)}</td><td>${esc(r.status)}${Number(r.penalty)?` · +${esc(r.penalty)} s`:""}</td><td>${esc(r.points)}</td></tr>`).join(""):'<tr><td colspan="5" class="empty">Noch keine Rennergebnisse veröffentlicht.</td></tr>';
}
function fillNumberOptions(){
  const select=$("numberSelect"), selected=select.value;
  const taken=new Set(drivers.map(d=>Number(d.number)));
  select.innerHTML='<option value="">Nummer wählen</option>'+Array.from({length:98},(_,i)=>i+2).filter(n=>!taken.has(n)).map(n=>`<option value="${n}">${n}</option>`).join("");
  if(selected && !taken.has(Number(selected))) select.value=selected;
}
function fillResultDrivers(){
  const s=$("resultDriver"), old=s.value;
  s.innerHTML='<option value="">Fahrer wählen</option>'+drivers.map(d=>`<option value="${esc(d.id)}">${esc(d.driverName)} (#${esc(d.number)})</option>`).join("");
  if(old) s.value=old;
}
function esc(v){return String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}


$("registerForm").addEventListener("submit", async e => {
  e.preventDefault();
  if (!configured) return;

  const form = e.currentTarget;
  const f = new FormData(form);
  const number = Number(f.get("number"));

  const payload = {
    driverName: String(f.get("driverName")).trim(),
    number,
    vehicle: String(f.get("vehicle")).trim(),
    email: String(f.get("email")).trim(),
    discord: String(f.get("discord") || "").trim()
  };

  if (!f.get("accepted")) {
    msg("registerMessage", "Bitte Regelwerk bestätigen.", true);
    return;
  }

  if (!payload.driverName || !payload.vehicle ||
      !payload.email || number < 2 || number > 99) {
    msg("registerMessage", "Bitte alle Pflichtfelder korrekt ausfüllen.", true);
    return;
  }

  $("registerButton").disabled = true;
  msg("registerMessage", "Anmeldung wird übertragen …");

  try {
    const publicRef = doc(db, "registrations", String(number));
    const privateRef = doc(db, "registrationPrivate", String(number));

    await runTransaction(db, async tx => {
      const existing = await tx.get(publicRef);

      if (existing.exists()) {
        throw new Error("Diese Startnummer ist leider bereits vergeben.");
      }

      tx.set(publicRef, {
        driverName: payload.driverName,
        number: payload.number,
        vehicle: payload.vehicle,
        status: "pending",
        createdAt: serverTimestamp()
      });

      tx.set(privateRef, {
        email: payload.email,
        discord: payload.discord,
        createdAt: serverTimestamp()
      });
    });

    form.reset();
    msg("registerMessage", "Danke! Deine Anmeldung ist eingegangen und erscheint jetzt im Fahrerfeld.");

  } catch (err) {
    console.error(err);
    msg("registerMessage", friendlyError(err), true);
  } finally {
    $("registerButton").disabled = false;
  }
});


$("adminToggle").addEventListener("click",()=>{$("adminPanel").classList.toggle("hidden");});
$("loginForm").addEventListener("submit",async e=>{
  e.preventDefault();const f=new FormData(e.currentTarget);
  try{await signInWithEmailAndPassword(auth,String(f.get("email")),String(f.get("password")));msg("loginMessage","Login erfolgreich.");}
  catch(err){msg("loginMessage",friendlyError(err),true);}
});
$("logoutButton").addEventListener("click",()=>signOut(auth));
$("refreshButton").addEventListener("click",()=>loadAdminData());

async function loadAdminData(){
  try{
    const snap=await getDocs(query(collection(db,"registrations"),orderBy("createdAt","asc")));
    const rows=snap.docs.map(d=>({id:d.id,...d.data()}));
    $("adminRegistrations").innerHTML=rows.length?rows.map(d=>`<div class="admin-item"><div><b>#${esc(d.number)} · ${esc(d.driverName)}</b><small>${esc(d.vehicle)} · ${d.status==="approved"?"Bestätigt":"Offen"}</small></div><div class="admin-actions">${d.status!=="approved"?`<button class="mini-btn good" data-action="approve" data-id="${esc(d.id)}">Freigeben</button>`:""}<button class="mini-btn bad" data-action="reject" data-id="${esc(d.id)}">Ablehnen</button><button class="mini-btn" data-action="contact" data-id="${esc(d.id)}">Kontakt</button></div></div>`).join(""):'<p class="muted">Noch keine Anmeldungen.</p>';
    $("adminRegistrations").querySelectorAll("button").forEach(b=>b.addEventListener("click",()=>handleRegistrationAction(b.dataset.action,b.dataset.id)));
    fillResultDrivers();
  }catch(err){$("adminRegistrations").textContent=friendlyError(err);}
}
async function handleRegistrationAction(action,id){
  try{
    const pub=doc(db,"registrations",id), priv=doc(db,"registrationPrivate",id);
    if(action==="approve"){await updateDoc(pub,{status:"approved",approvedAt:serverTimestamp()});}
    if(action==="reject"){
      if(!confirm("Anmeldung wirklich ablehnen und Startnummer freigeben?"))return;
      await deleteDoc(pub); await deleteDoc(priv);
    }
    if(action==="contact"){
      const snap=await getDoc(priv);
      if(!snap.exists()){alert("Keine privaten Kontaktdaten gefunden.");return;}
      const d=snap.data();alert("E-Mail: "+(d.email||"—")+"\nDiscord: "+(d.discord||"—"));
    }
    await loadAdminData();
  }catch(err){alert(friendlyError(err));}
}
$("eventForm").addEventListener("submit",async e=>{
  e.preventDefault();const f=new FormData(e.currentTarget);
  try{await addDoc(collection(db,"events"),{round:String(f.get("round")).trim(),date:String(f.get("date")),track:String(f.get("track")).trim(),createdAt:serverTimestamp()});e.currentTarget.reset();msg("eventMessage","Termin veröffentlicht.");}
  catch(err){msg("eventMessage",friendlyError(err),true);}
});
$("resultForm").addEventListener("submit",async e=>{
  e.preventDefault();const f=new FormData(e.currentTarget), driver=drivers.find(d=>d.id===f.get("driverId"));
  if(!driver){msg("resultMessage","Bitte einen Fahrer auswählen.",true);return;}
  const status=String(f.get("status")), points=status==="FIN"?Number(f.get("points")):0;
  try{await addDoc(collection(db,"results"),{round:String(f.get("round")).trim(),track:String(f.get("track")).trim(),driverId:driver.id,driverName:driver.driverName,status,points,penalty:Number(f.get("penalty"))||0,createdAt:serverTimestamp()});e.currentTarget.reset();msg("resultMessage","Ergebnis veröffentlicht.");}
  catch(err){msg("resultMessage",friendlyError(err),true);}
});
