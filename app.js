'use strict';
/* STAPEL (karten.js): {zeiten:[{name,ab,bis,farbe}], regeln, karten:[…]}. HISTORISCH und RADIKAL (auswahl.js): Kartencodes für die Auswahl der Reden. */
const ZIEL=10,MAX=6,FEHLER=12,CHIPS=2,CHIPS_MAX=5,ABLAGE='historische-reden';
const m=document.getElementById('m'),ton=new Audio();ton.preload='auto';
const PLAY='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3v18l15-9z"/></svg>',PAUSE='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 3h5v18H5zM14 3h5v18h-5z"/></svg>';
/* Zeichen, 24 x 24, volle Flächen */
const bildzeichen=(d,c='')=>`<svg${c&&` class="${c}"`} viewBox="0 0 24 24" aria-hidden="true"><path fill-rule="evenodd" d="${d}"/></svg>`;
const HAUS=bildzeichen('M12 2L1 12h3v9h6v-6h4v6h6v-9h3z'),PLUS=bildzeichen('M10 3h4v7h7v4h-7v7h-4v-7H3v-4h7z'),HAKEN=bildzeichen('M9 20L1 12l3-3 5 5L20 3l3 3z','haken'),VOR=bildzeichen('M7 2l10 10L7 22l-3-3 7-7-7-7z','vor'),
QR=bildzeichen('M2 2h8v8H2zm3 3v2h2V5zM14 2h8v8h-8zm3 3v2h2V5zM2 14h8v8H2zm3 3v2h2v-2zM14 14h3v3h-3zM19 14h3v3h-3zM14 19h3v3h-3zM19 19h3v3h-3z'),INFO=bildzeichen('M12 1a11 11 0 1 0 0 22 11 11 0 0 0 0-22zm-1.7 17.5h3.4v-8h-3.4zM12 5a2 2 0 1 0 0 4 2 2 0 0 0 0-4z'),
LISTE=bildzeichen('M2 4h3v3H2zM8 4h14v3H8zM2 10.5h3v3H2zM8 10.5h14v3H8zM2 17h3v3H2zM8 17h14v3H8z'),ZITAT=bildzeichen('M2 4h9v9l-4 7H3l3-7H2zM13 4h9v9l-4 7h-4l3-7h-4z'),DRUCKER=bildzeichen('M6 1h12v6H6zM2 8h20v10h-4v-4H6v4H2zM8 16h8v7H8z');
const CHIP='<svg class="chip" viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="19" fill="#161214"/><circle cx="20" cy="20" r="17" fill="#ee4b5e"/><circle cx="20" cy="20" r="14.5" fill="none" stroke="#fff7e8" stroke-width="5" stroke-dasharray="5.7 5.690"/><circle cx="20" cy="20" r="10" fill="#fff7e8" stroke="#161214" stroke-width="2"/><circle cx="20" cy="20" r="5" fill="#ee4b5e"/></svg>';
const nach=Object.fromEntries(STAPEL.karten.map(k=>[k.id,k]));
const farbe=j=>(STAPEL.zeiten.find(z=>j<=z.bis)||STAPEL.zeiten.at(-1)).farbe;
const sek=s=>`${Math.max(0,Math.ceil(s))} s`;
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
/* zuletzt: Inhalt des zuletzt geöffneten QR-Codes. Er gilt erst wieder, wenn die Karte das Bild verlassen hat. */
let strom=null,lauf=0,leser=false,zuletzt='';
function kameraAus(){lauf++;if(strom){strom.getTracks().forEach(t=>t.stop());strom=null}}
function seite(html,grund,strahl){kameraAus();m.className=grund?'farbe':'';document.body.className=strahl?'strahl':'';document.documentElement.style.background=grund||'';document.querySelector('meta[name=theme-color]').content=grund||'#ffc62e';m.innerHTML=html;scrollTo(0,0);an('#zurueck',start)}
const $=s=>m.querySelector(s);const an=(s,f)=>{const e=$(s);if(e)e.onclick=f};
const kopf=t=>`<div class="kopf"><h3>${esc(t)}</h3><button id="zurueck">${HAUS}<span>Startseite</span></button></div>`;
function halt(){ton.pause();ton.onended=ton.ontimeupdate=ton.onplay=ton.onpause=ton.onerror=null;lage.bei=null;wach(false)}
const karten=n=>`${n} ${n===1?'Karte':'Karten'}`;

/* Spielstand S (ohne Pappkarten): {namen, reihen:[[id]], stapel:[id], dran, k: laufende Aufnahme oder null, ende, lang: 10 Karten sind mit der Auswahl nicht erreichbar, genau, umdrehen,
   endlos: kein Ziel von 10 Karten, grenze: Höchstzahl der Fehler je Person (0 = keine), fehler: [Zahl je Person], hand: über „Spiel beenden“ beendet, k bleibt für die Fortsetzung,
   chips: [Zahl je Person] oder null ohne Chips}
   wahl: letzte Einstellungen; umdrehen gilt getrennt für das Spiel mit Pappkarten (pappe) und ohne (ohne). */
const ALLE={de:false,ohne:[],bt:true,hist:true,gruppe:''};
let S=null,wahl={zahl:2,namen:[],filter:ALLE,stufe:1,genau:'Jahr',endlos:false,grenze:0,chips:false,umdrehen:{pappe:true,ohne:false}};
function sichern(){try{localStorage.setItem(ABLAGE,JSON.stringify({S,wahl}))}catch(e){}}
function holen(){try{const d=JSON.parse(localStorage.getItem(ABLAGE));if(!d)return;if(d.wahl)wahl={...wahl,...d.wahl,filter:{...ALLE,...d.wahl.filter},umdrehen:{...wahl.umdrehen,...d.wahl.umdrehen}};
/* Seit der Umstellung auf „Standard“ als Voreinstellung: ältere gespeicherte Einstellungen beginnen einmal damit. */
if(d.wahl&&!d.wahl.stufe)wahl.filter.hist=true;
if(d.S&&d.S.reihen.flat().every(i=>nach[i])){S={endlos:false,grenze:0,fehler:d.S.namen.map(()=>0),hand:false,chips:null,...d.S};S.stapel=S.stapel.filter(i=>nach[i]);if(!nach[S.k])S.k=null}}catch(e){}}

/* Lage des Telefons: 1 = Bildschirm oben, -1 = Bildschirm unten. unten wechselt erst unter -0,85 und über -0,5, damit die Lage nicht flattert.
   grund: null = noch nicht geprüft oder verfügbar, sonst der Grund der Sperre. */
const lage={wert:null,unten:false,bei:null,grund:null},OHNELAGE='Das Gerät meldet seine Lage nicht.',GESPERRT='Der Zugriff auf den Lagesensor ist nicht erlaubt.';
function lageLesen(e){if(e.beta===null||e.gamma===null)return;const r=Math.PI/180;lage.wert=Math.cos(e.beta*r)*Math.cos(e.gamma*r);lage.grund=null;
const u=lage.unten?lage.wert<-.5:lage.wert<-.85;if(u!==lage.unten){lage.unten=u;if(lage.bei)lage.bei(u)}}
addEventListener('deviceorientation',lageLesen);
const erlaubnis=null;
/* Muss direkt im Antippen aufgerufen werden: iPhones fragen nur dann nach der Erlaubnis. */
async function lageFrei(){if(lage.wert!==null)return true;if(lage.grund===OHNELAGE)return false;const D=window.DeviceOrientationEvent;
try{const frage=D?.requestPermission?D.requestPermission():null;frage?.catch(()=>{});if(erlaubnis){if(await erlaubnis.state('motion')==='unavailable')throw 0;await erlaubnis.request(['motion'])}if(frage&&await frage!=='granted'){lage.grund=GESPERRT;return false}}catch(e){lage.grund=GESPERRT;return false}
for(let i=0;i<10&&lage.wert===null;i++)await new Promise(r=>setTimeout(r,60));
lage.grund=lage.wert===null?OHNELAGE:null;return !lage.grund}
let sperre=null;async function wach(an){try{if(an&&!sperre)sperre=await navigator.wakeLock?.request('screen');else if(!an&&sperre){const s=sperre;sperre=null;await s.release()}}catch(e){sperre=null}}
/* Kurze Stille im Antippen gibt den Ton frei, sonst startet er auf iPhones nach dem Scannen oder Umdrehen nicht. */
const STILLE='data:audio/wav;base64,UklGRiwAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQgAAACAgICAgICAgA==';
function tonFrei(){ton.src=STILLE;ton.play().catch(()=>{})}
/* Schalter für den Start durch Umdrehen; dieselbe Bedienung in beiden Spielarten */
const STARTWAHL='<fieldset><legend>Telefon umdrehen startet die Aufnahme</legend><div class="wahl zwei"><button data-u="1">Ein</button><button data-u="">Aus</button></div><p class="klein" id="sensor" role="status" hidden></p></fieldset>';
function startwahl(art){const b=[...m.querySelectorAll('[data-u]')],zeig=()=>{if(!b[0].isConnected)return;const an=wahl.umdrehen[art]&&!lage.grund;b[0].disabled=!!lage.grund;b[0].setAttribute('aria-pressed',an);b[1].setAttribute('aria-pressed',!an);const h=$('#sensor');h.hidden=!lage.grund;h.textContent=lage.grund?`Telefon umdrehen nicht verfügbar: ${lage.grund}`:''};
b.forEach(x=>x.onclick=()=>{wahl.umdrehen[art]=!!x.dataset.u;sichern();zeig();if(x.dataset.u)lageFrei().then(zeig)});zeig();return zeig}

function start(){halt();zuletzt='';const j=STAPEL.karten.map(k=>k.jahr),laeuft=S&&!S.ende;
seite(`<h1 class="name"><i aria-hidden="true"></i><span>Historic Hitster</span></h1><p class="einleitung"><span>${STAPEL.karten.length} Tonaufnahmen von ${Math.min(...j)} bis</span> <span>${Math.max(...j)}. Jede Aufnahme wird nach</span> <span>ihrem Jahr in eine Zeitreihe gelegt.</span></p>
<div class="unten">${laeuft?`<button class="voll mitbild" id="fort">${PLAY}<span>Spiel fortsetzen</span></button>`:''}<button class="mitbild${laeuft?'':' voll'}" id="neu">${PLAY}<span>Spielen</span></button><button class="mitbild" id="pappe">${QR}<span>Mit Karten spielen</span></button></div>
<ul class="menue">${[['einf',INFO,'Einführung'],['regeln',LISTE,'Spielregeln'],['quellen',ZITAT,'Quellen (verrät Lösungen)'],['drucken',DRUCKER,'Karten drucken']].map(([id,z,t])=>`<li><button id="${id}">${z}<span>${t}</span>${VOR}</button></li>`).join('')}</ul><p class="hinweiszeile">Hobbyprojekt. Keine Verbindung zu Hitster oder Jumbo.</p>`,'',true);
an('#fort',zug);an('#pappe',()=>{tonFrei();scannen()});an('#neu',neu);an('#einf',()=>einfuehrung());an('#regeln',()=>regeln(!!laeuft));an('#quellen',quellen);an('#drucken',drucken)}

/* Einführung: erscheint beim ersten Öffnen von selbst, danach über das Hauptmenü. Die Musterkarten zeigen keine Rede aus dem Stapel, damit sie keine Lösung verraten. */
const MUSTERKRANZ='<svg class="mkranz" viewBox="-67 -67 134 134" aria-hidden="true">'+Array.from({length:48},(_,i)=>{const h=[19,8,14,8][i%4];return `<rect x="-1.3" y="${-40-h}" width="2.6" height="${2+h}" rx="1.3" fill="#fff7e8" transform="rotate(${i*7.5})"/>`}).join('')+'</svg>';
const MIKROFON='<svg class="mikro" viewBox="0 0 48 48" aria-hidden="true"><g fill="none" stroke="#161214" stroke-width="4" stroke-linecap="round"><path d="M11 22v2a13 13 0 0 0 26 0v-2M24 37v7M15 45h18"/></g><rect x="16" y="3" width="16" height="28" rx="8" fill="#161214"/><path d="M17 12h14M17 18h14" stroke="#ffc62e" stroke-width="2.5"/></svg>';
const muster=j=>`<li style="background:${farbe(j)}"><b>${j}</b><div>${MUSTERKRANZ}<i></i>${MIKROFON}</div></li>`,skizze=i=>`<svg viewBox="0 0 240 160" aria-hidden="true">${i}</svg>`;
const SCHRITTE=[
['Reden nach Jahr ordnen',`Eine Aufnahme läuft und kommt nach ihrem Jahr an die richtige Stelle der eigenen Zeitreihe. Wer zuerst ${karten(ZIEL)} hat, gewinnt.`,()=>`<ol class="muster">${muster(1925)}<li class="luecke"><b>?</b></li>${muster(1995)}</ol>`],
['Mit oder ohne gedruckte Karten',`„Spielen“ braucht keine gedruckten Karten: Die App wählt die Reden, für 1 bis ${MAX} Personen. „Mit Karten spielen“ liest den QR-Code gedruckter Karten.`,()=>skizze('<g stroke="#161214" stroke-width="5" stroke-linejoin="round"><rect x="24" y="24" width="80" height="112" rx="8" fill="#ffc62e"/><path d="M24 104h80v24q0 8-8 8H32q-8 0-8-8z" fill="#161214"/><rect x="146" y="12" width="70" height="136" rx="12" fill="#161214"/></g><rect x="37" y="37" width="54" height="54" rx="4" fill="#fff"/><path d="M42 42h16v16H42zM70 42h16v16H70zM42 70h16v16H42zM64 64h8v8h-8zM76 68h10v6H76zM66 78h8v8h-8zM78 80h8v6h-8z" fill="#161214"/><path d="M47 47h6v6h-6zM75 47h6v6h-6zM47 75h6v6h-6z" fill="#fff"/><rect x="152" y="24" width="58" height="108" rx="4" fill="#fff7e8"/><g fill="none" stroke="#161214" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"><path d="M160 62V52h10M192 52h10v10M202 92v10h-10M170 102h-10V92M168 77h26"/></g>')],
['Spiel einstellen',`Nach „Spielen“ sind Personen, Ziel, Höchstzahl der Fehler, Genauigkeit und die Auswahl der Reden einstellbar. Voreingestellt sind ${karten(ZIEL)} als Ziel und die Auswahl „Standard“ mit ${STAPEL.karten.filter(k=>HISTORISCH.has(k.id)).length} Reden.`,()=>skizze(STAPEL.zeiten.map((z,i)=>`<g transform="translate(${i%2*108+16} ${(i>>1)*48+10})"><rect x="2.5" y="2.5" width="95" height="35" rx="8" fill="${z.farbe}" stroke="#161214" stroke-width="5"/><path d="M16 20l7 7 13-14M48 20h34" fill="none" stroke="#161214" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/></g>`).join(''))],
['Aufnahme hören','Mit Karten läuft die Aufnahme, solange das Telefon mit dem Bildschirm nach unten liegt. Ohne Karten startet sie sofort. Beides ist umstellbar.',()=>skizze('<g stroke="#161214" stroke-width="5" stroke-linejoin="round"><rect x="22" y="20" width="66" height="120" rx="12" fill="#161214"/><rect x="152" y="20" width="66" height="120" rx="12" fill="#fff7e8"/></g><rect x="28" y="32" width="54" height="94" rx="4" fill="#fff7e8"/><circle cx="55" cy="79" r="20" fill="#161214"/><path d="M49 68v22l18-11z" fill="#ffc62e"/><circle cx="168" cy="37" r="6" fill="#161214"/><path d="M100 66q20-18 38 0M140 52v16h-16M166 82v16M176 74v32M186 80v20M196 70v40M206 84v12" fill="none" stroke="#161214" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>')],
['Einordnen und auflösen','Zuerst eine Stelle in der Zeitreihe wählen, danach „Auflösung zeigen“ drücken. Die Karte dreht sich um und zeigt Jahr und Person. Richtig eingeordnete Karten bleiben in der Zeitreihe.',()=>`<ol class="muster">${muster(1925)}${muster(1961)}${muster(1995)}</ol>`],
['Chips einsetzen',`Chips sind ab 2 Personen einschaltbar. Jede Person beginnt mit ${CHIPS} Chips. 1 Chip überspringt die eigene Aufnahme oder setzt im Zug einer anderen Person auf eine andere Stelle. Wer im eigenen Zug richtig nennt, wer spricht, gewinnt 1 Chip.`,()=>`<div class="gross">${CHIP.repeat(CHIPS)}</div>`]];
function einfuehrung(i=0){halt();const [t,x,b]=SCHRITTE[i],ende=i===SCHRITTE.length-1;try{localStorage.setItem('einfuehrung','1')}catch(e){}
seite(`${kopf('Einführung')}<div class="schau">${b()}</div><div class="schritt"><p class="klein">Schritt ${i+1} von ${SCHRITTE.length}</p><h2>${t}</h2><p>${x}</p></div><div class="unten paar"><button id="davor"${i?'':' disabled'}>Zurück</button><button class="voll" id="danach">${ende?'Fertig':'Weiter'}</button></div>`);
an('#davor',()=>einfuehrung(i-1));an('#danach',()=>ende?start():einfuehrung(i+1))}

/* Mit Pappkarten */
function codeAus(t){const x=String(t).trim().toUpperCase().match(/^(?:REDE-)?([A-Z0-9]{4})$/);return x&&x[1]}
function scannen(){const frei=wahl.umdrehen.pappe?lageFrei():null;halt();seite(`${kopf('Karte scannen')}<div class="sucher"><video playsinline muted hidden></video><p id="kamera">Kamera startet.</p></div>
<p id="hinweis" role="status" hidden></p><div class="unten">${STARTWAHL}<div class="code"><input id="code" aria-label="Kartencode" placeholder="Kartencode, 4 Zeichen" maxlength="4" autocomplete="off" autocapitalize="characters" spellcheck="false"><button disabled>Öffnen</button></div></div>`);
const inp=$('#code'),b=$('.code button');
inp.oninput=()=>{b.disabled=inp.value.trim().length!==4;$('#hinweis').hidden=true};
b.onclick=()=>oeffnen(inp.value);inp.onkeydown=e=>{if(e.key==='Enter'&&!b.disabled)oeffnen(inp.value)};const zeig=startwahl('pappe'),ich=lauf;if(frei)frei.then(()=>{if(ich===lauf){zeig();kamera()}});else kamera()}
function meldung(t){const h=$('#hinweis');if(h){h.textContent=t;h.hidden=false}}
function oeffnen(t){const c=codeAus(t);if(c&&nach[c]){hoeren(nach[c]);return true}meldung('Karte unbekannt: Der Code gehört nicht zu diesem Stapel.');return false}
async function kamera(){const ich=++lauf,feld=$('#kamera'),v=$('video');const aus=g=>{if(ich===lauf)feld.textContent='Kamera nicht verfügbar: '+g};
if(!navigator.mediaDevices?.getUserMedia)return aus('Der Browser gibt sie nur über eine sichere Verbindung (https) frei.');
let s;try{s=await navigator.mediaDevices.getUserMedia({video:{facingMode:'environment',width:{ideal:1280},height:{ideal:720}}})}catch(e){return aus(e.name==='NotAllowedError'?'Der Zugriff ist nicht erlaubt.':e.name==='NotFoundError'?'Das Gerät hat keine Kamera.':'Eine andere App verwendet sie.')}
if(ich!==lauf){s.getTracks().forEach(t=>t.stop());return}
strom=s;v.srcObject=s;try{await v.play()}catch(e){}v.hidden=false;feld.hidden=true;
const c=document.createElement('canvas'),x=c.getContext('2d',{willReadFrequently:true});let letzter=zuletzt,leer=0;const NOCH='Dieselbe Karte ist noch im Bild.';
if(!leser){ZXingWASM.prepareZXingModule({overrides:{wasmBinary:Uint8Array.from(atob(LESER),z=>z.charCodeAt(0)).buffer}});leser=true}
const takt=async()=>{if(ich!==lauf)return;if(v.videoWidth){const q=Math.min(v.videoWidth,v.videoHeight),z=Math.min(720,q);c.width=c.height=z;
x.drawImage(v,(v.videoWidth-q)/2,(v.videoHeight-q)/2,q,q,0,0,z,z);const [r]=await ZXingWASM.readBarcodes(x.getImageData(0,0,z,z),{formats:['QRCode'],tryHarder:true,maxNumberOfSymbols:1});
if(ich!==lauf)return;
if(!r?.text){if(++leer===5){letzter=zuletzt='';const h=$('#hinweis');if(h.textContent===NOCH)h.hidden=true}}
else{leer=0;if(r.text!==letzter){letzter=r.text;if(oeffnen(r.text)){zuletzt=r.text;return}}else if(r.text===zuletzt)meldung(NOCH)}}setTimeout(takt,120)};takt()}

const bild=k=>k.bild&&(STAPEL.bilder?.[k.bild]||k.bild);
const foto=k=>k.bild?`<img alt="" src="${esc(bild(k))}">`:'';
function laden(k){halt();ton.src=k.ton;ton.load();if(k.bild)new Image().src=bild(k)}
/* Wiedergabe: umdrehen = die Aufnahme läuft, solange der Bildschirm unten liegt; sonst startet sie sofort. Antippen geht immer. */
const LIEGT='<p id="liegt" hidden>Die Aufnahme läuft, solange das Telefon mit dem Bildschirm nach unten liegt.</p>';
function steuern(knopf,rest,umdrehen){const teile=m.querySelectorAll('.spur rect'),h=$('#hinweis'),liegt=$('#liegt');const zeig=f=>{const l=f===1||ton.paused;knopf.querySelector('svg').outerHTML=l?PLAY:PAUSE;knopf.setAttribute('aria-label',l?'Abspielen':'Anhalten')};
const sagen=t=>{h.hidden=!t;h.textContent=t},d=()=>isFinite(ton.duration)?ton.duration:0;
const los=()=>document.querySelector('dialog[open]')?Promise.resolve():ton.play().then(()=>{if(knopf.isConnected&&!ton.error)sagen('');return true},e=>{if(knopf.isConnected&&!ton.error&&e.name==='NotAllowedError')sagen('Wiedergabe nicht gestartet: Der Browser verlangt ein Antippen.')});
ton.onplay=ton.onpause=zeig;ton.ontimeupdate=()=>{const a=d()?ton.currentTime/d():0;teile.forEach((t,i)=>t.classList.toggle('an',i/teile.length<a));if(rest&&d())rest.textContent=sek(d()-ton.currentTime)};
ton.onended=()=>{ton.currentTime=0;teile.forEach(t=>t.classList.remove('an'));zeig(1)};
ton.onerror=()=>{knopf.disabled=true;lage.bei=null;liegt.hidden=true;zeig(1);if(rest)rest.parentNode.hidden=true;m.querySelectorAll('.platz').forEach(b=>b.disabled=true);const n=$('#ersatz');if(n)n.hidden=false;sagen('Aufnahme nicht verfügbar: Die Tondatei konnte nicht geladen werden.')};
knopf.onclick=()=>ton.paused?los():ton.pause();zeig();
if(!umdrehen)return void los();
liegt.hidden=false;const bei=u=>{if(u)los();else ton.pause()},warten=()=>{wach(true);lage.bei=bei;if(lage.unten)los()};
if(lage.wert!==null)return warten();
lageFrei().then(ja=>{if(!knopf.isConnected||knopf.disabled)return;if(ja)return warten();liegt.hidden=true;los().then(ja=>ja&&sagen(`Telefon umdrehen nicht verfügbar: ${lage.grund}`))})}
/* Tonspur: 48 Lautstärkewerte als Strahlenkranz (ri Innenradius, l Länge, b Strichbreite) oder als gerade Balken */
const ring=(k,ri,l,b,c='')=>{const R=ri+l+3,n=k.welle.length;return `<svg class="ring ${c}" viewBox="${-R} ${-R} ${2*R} ${2*R}" aria-hidden="true">${k.welle.map((h,i)=>`<rect x="${-b/2}" y="${-(ri+2+l*h/100).toFixed(1)}" width="${b}" height="${(2+l*h/100).toFixed(1)}" rx="${b/2}" transform="rotate(${i*360/n})"/>`).join('')}</svg>`};
const welle=(k,c='')=>`<svg class="welle ${c}" viewBox="0 0 ${k.welle.length*2-1} 100" preserveAspectRatio="none" aria-hidden="true">${k.welle.map((h,i)=>`<rect x="${i*2}" y="${50-h/2}" width="1" height="${h}"/>`).join('')}</svg>`;
function hoeren(k){laden(k);seite(`${kopf('Aufnahme')}<div class="kranz">${ring(k,56,30,3.2,'spur')}<button id="spiel">${PLAY}</button></div><p id="hinweis" role="status" hidden></p>${LIEGT}
<div class="unten"><div class="zeit"><span>Verbleibend</span><span id="rest">${sek(k.dauer)}</span></div><button class="voll" id="loesung">Auflösung zeigen</button><button id="weiter">Nächste Karte scannen</button></div>`);
steuern($('#spiel'),$('#rest'),wahl.umdrehen.pappe&&!lage.grund);an('#loesung',()=>loesung(k));an('#weiter',scannen)}
const verweis=(a,t)=>`<a href="${esc(a)}" target="_blank" rel="noopener">${esc(t)}</a>`;
const fotonachweis=n=>`${verweis(n.quelle,n.urheber==='unbekannt'||n.urheber==='nicht belegt'?'Urheber '+n.urheber:n.urheber)}, ${n.lizenzadresse?verweis(n.lizenzadresse,n.lizenz):esc(n.lizenz)}, bearbeitet`;
const angabe=(t,d,c='')=>d?`<dt>${t}</dt><dd${c}>${d}</dd>`:'';
const daten=(k,voll,ein)=>`<dl class="klein">${angabe('Anlass',esc(k.anlass))}${angabe('Ort',esc(k.ort))}${angabe('Aufnahme',esc(k.aufnahme))}${angabe('Rede',esc(k.rede||''))}${angabe('Sprache',esc(k.sprache))}${ein?angabe('Einordnung',esc(k.einordnung||''),' class="ein"'):''}${angabe('Quelle',verweis(k.quelle,k.quellname))}${voll?angabe('Foto',k.bildnachweis?fotonachweis(k.bildnachweis):'')+angabe('Beleg für das Jahr',k.belege.map(b=>verweis(b,new URL(b).hostname.replace(/^www\./,''))).join('<br>')):''}</dl>`;
/* Karten mit Einordnung: Tonspur als gerade Balken statt Strahlenkranz */
const buehne=k=>k.einordnung?`<div class="buehne gerade">${welle(k)}${foto(k)}</div>`:`<div class="buehne">${ring(k,38,26,2.6)}<div class="kreis"></div>${foto(k)}</div>`;
function loesung(k){halt();seite(`${kopf('Auflösung')}<div class="jahr" style="margin-left:${k.jahr<2000?-0.103:-0.033}em">${k.jahr}</div>${buehne(k)}<div class="tafel"><div><h2>${esc(k.person)}</h2><p class="rolle">${esc(k.rolle)}</p></div>${daten(k,false,true)}<div class="unten"><button class="voll" id="weiter">Nächste Karte scannen</button></div></div>`,farbe(k.jahr));ton.currentTime=0;an('#weiter',scannen)}

/* Ohne Pappkarten */
const ns=k=>(k.merkmale||[]).includes('ns');
const zeit=k=>(STAPEL.zeiten.find(z=>k.jahr<=z.bis)||STAPEL.zeiten.at(-1)).name;
const reden=f=>STAPEL.karten.filter(k=>(!f.de||k.sprache.startsWith('Deutsch'))&&!f.ohne.includes(zeit(k))&&(f.bt||!(k.merkmale||[]).includes('bundestag'))&&(!f.hist||HISTORISCH.has(k.id))&&(!f.gruppe||ns(k)||f.gruppe==='radikal'&&RADIKAL.has(k.id)));
function mischen(a){a=a.slice();for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}

const WAHLEN=[['Sprache',[['Alle Sprachen',{de:false}],['Nur deutschsprachig',{de:true}]]],
['Zeiträume',STAPEL.zeiten.map(z=>[z.name,z.name])],
['Bundestagsreden',[['Mit Bundestagsreden',{bt:true}],['Ohne Bundestagsreden',{bt:false}]]],
['Bedeutung',[['Standard',{hist:true}],['Experten',{hist:false}]]],
['Gruppe',[['Alle Personen',{gruppe:''}],['Nur radikale Kräfte',{gruppe:'radikal'}],['Nur Nationalsozialisten',{gruppe:'ns'}]]]];
/* Vorerst ausgeblendet; die Auswahl und ihre Zuordnung bleiben erhalten. Ein früher gespeicherter Wert wird zurückgesetzt, damit er nicht unsichtbar filtert. */
const AUS=['Gruppe'];
function neu(){halt();wahl.filter.gruppe='';const namen=()=>Array.from({length:wahl.zahl},(_,i)=>(wahl.namen[i]||'').trim()||`Person ${i+1}`);
seite(`${kopf('Spielen')}${S&&!S.ende?'<p>Der Start beendet das laufende Spiel.</p>':''}<fieldset><legend>Zahl der Personen</legend><div class="anzahl">${Array.from({length:MAX},(_,i)=>`<button data-n="${i+1}">${i+1}</button>`).join('')}</div></fieldset>
<fieldset class="namen"><legend>Namen in Spielreihenfolge</legend>${Array.from({length:MAX},(_,i)=>`<input id="name${i}" aria-label="Name von Person ${i+1}" placeholder="Person ${i+1}" maxlength="12" autocomplete="off" spellcheck="false" value="${esc(wahl.namen[i]||'')}">`).join('')}</fieldset>
<h2 class="abschnitt">Einstellungen</h2><fieldset><legend>Ziel</legend><div class="wahl zwei"><button data-z="">${karten(ZIEL)}</button><button data-z="1">Endlos-Modus</button></div></fieldset>
<fieldset><legend>Höchstzahl der Fehler je Person</legend><select id="grenze" aria-label="Höchstzahl der Fehler je Person"><option value="0">Keine Höchstzahl</option>${Array.from({length:FEHLER},(_,i)=>`<option>${i+1}</option>`).join('')}</select></fieldset>
<fieldset><legend>Chips</legend><div class="wahl zwei"><button data-c="1">Ein</button><button data-c="">Aus</button></div></fieldset>
<fieldset><legend>Genauigkeit</legend><div class="wahl drei">${['Jahr','Monat','Tag'].map(g=>`<button data-g="${g}">${g}</button>`).join('')}</div></fieldset>
${STARTWAHL}
${WAHLEN.map(([t,o],i)=>AUS.includes(t)?'':`<fieldset><legend>${t}</legend><div class="wahl${i===1?' zwei':''}">${o.map(([n],j)=>i===1?`<button class="zeitraum" style="--f:${STAPEL.zeiten[j].farbe}" data-w="${i},${j}">${HAKEN}<span>${esc(n)}</span></button>`:`<button data-w="${i},${j}">${esc(n)}</button>`).join('')}</div></fieldset>`).join('')}
<div class="fuss"><p id="hinweis" role="status"></p><button class="voll" id="los">Spiel starten</button></div>`);
/* Was eine Option bewirkt: Zeiträume einzeln an oder ab, alle anderen ersetzen den Wert. */
const F=()=>wahl.filter,knoepfe=[...m.querySelectorAll('[data-w]')].map(b=>{const [i,j]=b.dataset.w.split(',').map(Number);return{b,o:WAHLEN[i][1][j][1]}});
const aktiv=o=>typeof o==='string'?!F().ohne.includes(o):Object.entries(o).every(([k,v])=>F()[k]===v);
/* Ausgegraut wird, was mit den übrigen Einstellungen keine Rede ergibt. */
const leer=o=>typeof o==='string'?!reden({...F(),ohne:STAPEL.zeiten.map(z=>z.name).filter(n=>n!==o)}).length:!aktiv(o)&&!reden({...F(),...o}).length;
const zeig=()=>{m.querySelectorAll('[data-g]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.g===wahl.genau));const n=reden(F()).length,hoechst=Math.floor(n/2);
m.querySelectorAll('[data-z]').forEach(b=>b.setAttribute('aria-pressed',!!b.dataset.z===wahl.endlos));$('#grenze').value=wahl.grenze;const chips=wahl.chips&&wahl.zahl>1;m.querySelectorAll('[data-c]').forEach(b=>{b.setAttribute('aria-pressed',!!b.dataset.c===chips);b.disabled=!!b.dataset.c&&wahl.zahl<2});
m.querySelectorAll('[data-n]').forEach(b=>{b.setAttribute('aria-pressed',+b.dataset.n===wahl.zahl);b.disabled=+b.dataset.n>hoechst&&+b.dataset.n!==wahl.zahl});
m.querySelectorAll('.namen input').forEach((e,i)=>e.hidden=i>=wahl.zahl);
knoepfe.forEach(({b,o})=>{b.disabled=leer(o);b.setAttribute('aria-pressed',aktiv(o)&&!b.disabled)});
const doppelt=new Set(namen().map(x=>x.toLowerCase())).size<wahl.zahl,zahl=`${n} ${n===1?'Rede':'Reden'}`;
const grund=!n?'Die Auswahl enthält keine Reden.':wahl.zahl>hoechst?hoechst?`${zahl} reichen für höchstens ${hoechst} ${hoechst===1?'Person':'Personen'}.`:'1 Rede reicht nicht für ein Spiel.':doppelt?'Ein Name kommt mehrfach vor.':'';
$('#los').disabled=!!grund;$('#hinweis').textContent=grund?`Start nicht verfügbar: ${grund}`:`Auswahl: ${zahl}${wahl.endlos&&wahl.zahl>1||!wahl.endlos&&n-wahl.zahl<ZIEL-1?'. Es gewinnt die längste Zeitreihe.':''}`;sichern()};
m.querySelectorAll('[data-z]').forEach(b=>b.onclick=()=>{wahl.endlos=!!b.dataset.z;zeig()});$('#grenze').onchange=e=>{wahl.grenze=+e.target.value;zeig()};m.querySelectorAll('[data-c]').forEach(b=>b.onclick=()=>{wahl.chips=!!b.dataset.c;zeig()});
m.querySelectorAll('[data-n]').forEach(b=>b.onclick=()=>{wahl.zahl=+b.dataset.n;zeig()});
m.querySelectorAll('.namen input').forEach((e,i)=>e.oninput=()=>{wahl.namen[i]=e.value;zeig()});
knoepfe.forEach(({b,o})=>b.onclick=()=>{wahl.filter=typeof o!=='string'?{...F(),...o}:{...F(),ohne:aktiv(o)?[...F().ohne,o]:F().ohne.filter(x=>x!==o)};zeig()});
m.querySelectorAll('[data-g]').forEach(b=>b.onclick=()=>{wahl.genau=b.dataset.g;zeig()});startwahl('ohne');
an('#los',()=>{const s=mischen(reden(F()).map(k=>k.id)),n=namen();S={namen:n,reihen:n.map(()=>[s.pop()]),stapel:s,dran:0,k:null,ende:false,genau:wahl.genau,umdrehen:wahl.umdrehen.ohne,endlos:wahl.endlos,grenze:wahl.grenze,fehler:n.map(()=>0),hand:false,chips:wahl.chips&&n.length>1?n.map(()=>CHIPS):null};S.lang=s.length<ZIEL-1;zug()});zeig()}

/* Genauigkeit: Spanne in der Form JJJJMMTT; fehlt Monat oder Tag in der Angabe zur Aufnahme, reicht die Spanne über den ganzen Monat oder das ganze Jahr. Falsch ist nur, was sicher vertauscht ist. */
const MONATE=['Januar','Februar','März','April','Mai','Juni','Juli','August','September','Oktober','November','Dezember'],KURZ=['Jan.','Feb.','März','April','Mai','Juni','Juli','Aug.','Sept.','Okt.','Nov.','Dez.'];
const datum=k=>{const [,t,n]=/^(?:(\d{1,2})\. )?(?:([^\d\s]+) )?\d{4}/.exec(k.aufnahme)||[],mo=MONATE.indexOf(n)+1;return{mo,tag:mo&&t?+t:0}};
const spanne=(k,g)=>{const {mo,tag}=datum(k),j=k.jahr*1e4;return g==='Jahr'||!mo?[j,j+9999]:g==='Monat'||!tag?[j+mo*100,j+mo*100+99]:[j+mo*100+tag,j+mo*100+tag]};
const frueher=(a,b,g)=>spanne(a,g)[1]<spanne(b,g)[0];
const passt=(k,r,i,g)=>r.every((x,n)=>n<i?!frueher(k,x,g):!frueher(x,k,g));
const teil=(k,g)=>{const {mo,tag}=datum(k);return g==='Jahr'||!mo?'':g==='Monat'||!tag?KURZ[mo-1]:`${tag}. ${KURZ[mo-1]}`};
const jahr=k=>{const t=teil(k,S.genau);return `<b>${k.jahr}${t?`<small> ${t}</small>`:''}</b>`};
/* Karte im Format der gedruckten Karten (63 x 88): verdeckte Seite für alle Karten gleich aufgebaut, damit sie nichts verrät. */
const verdeckt=k=>`<div class="seite vorn" aria-hidden="true"><div class="feld"><div class="rahmen">${welle(k)}</div></div><div class="band"><p class="titel">Historische Reden</p></div></div>`;
const offen=k=>`<div class="seite hinten" style="background:${farbe(k.jahr)}"><div class="jahr" style="margin-left:${k.jahr<2000?-0.103:-0.033}em">${k.jahr}</div>${buehne(k)}<div class="band"><h2>${esc(k.person)}</h2><p class="rolle">${esc(k.rolle)}</p>${k.einordnung?`<p class="ein">${esc(k.einordnung)}</p>`:''}</div></div>`;
/* Unsichtbare Tippfläche über einer eingeordneten Karte, sichtbar ist nur das Zeichen für die Wiedergabe. */
const auf=k=>`<button class="auf" data-k="${k.id}" aria-label="Karte ansehen: ${k.jahr}, ${esc(k.person)}">${PLAY}</button>`;
const aufrufbar=()=>m.querySelectorAll('.auf').forEach(b=>b.onclick=()=>ansehen(nach[b.dataset.k]));
/* Eingeordnete Karte über der laufenden Ansicht mit eigener Wiedergabe: Zug, gewählte Stelle und Scrollstand bleiben erhalten. */
function ansehen(k){ton.pause();const d=document.createElement('dialog'),t=new Audio(k.ton),q=s=>d.querySelector(s);d.className='sicht';d.setAttribute('aria-label','Karte ansehen');
d.innerHTML=`<div class="blattseite"><div class="kopf"><h3>Karte</h3><button id="zu">Schließen</button></div><div class="wende"><div class="blatt">${verdeckt(k)}${offen(k)}</div></div><div class="angaben">${daten(k)}</div>
<div class="fuss"><p role="status" hidden></p><button class="voll hoerer" aria-label="Abspielen">${PLAY}${welle(k)}</button><button id="wenden">Karte umdrehen</button></div></div>`;
const b=q('.hoerer'),teile=d.querySelectorAll('.hoerer rect'),h=q('[role=status]'),sagen=x=>{h.hidden=!x;h.textContent=x};
const zeig=()=>{b.firstElementChild.outerHTML=t.paused?PLAY:PAUSE;b.setAttribute('aria-label',t.paused?'Abspielen':'Anhalten')},stelle=()=>{const a=t.duration?t.currentTime/t.duration:0;teile.forEach((x,i)=>x.classList.toggle('an',i/teile.length<a))};
t.onplay=t.onpause=zeig;t.ontimeupdate=stelle;t.onended=()=>{t.currentTime=0;zeig()};t.onerror=()=>{b.disabled=true;zeig();sagen('Aufnahme nicht verfügbar: Die Tondatei konnte nicht geladen werden.')};
b.onclick=()=>t.paused?t.play().then(()=>sagen(''),e=>{if(e.name==='NotAllowedError')sagen('Wiedergabe nicht gestartet: Der Browser verlangt ein Antippen.')}):t.pause();
q('#wenden').onclick=q('.wende').onclick=()=>{const zu=q('.blatt').classList.toggle('zu');q('.hinten').setAttribute('aria-hidden',zu);q('.angaben').hidden=zu;d.scrollTo(0,0)};
q('#zu').onclick=()=>d.close();d.onclose=()=>{t.pause();d.remove()};document.body.append(d);d.showModal()}
const klein=(k,i)=>`<li class="klein-karte" style="background:${farbe(k.jahr)};--i:${i}">${jahr(k)}${foto(k)}<span>${esc(k.person)}</span>${auf(k)}</li>`;
const zeile=k=>`<li class="karte${k.einordnung?' knapp':''}${k.bild?' mit':''}" style="background:${farbe(k.jahr)}">${jahr(k)}<span>${esc(k.person)}</span>${k.bild?`<i>${foto(k)}</i>`:''}${auf(k)}</li>`;
const raus=i=>S.grenze>0&&S.fehler[i]>=S.grenze;
const person=(i,chips)=>`<span>${esc(S.namen[i])}</span><b>${S.reihen[i].length}</b>${S.grenze||S.chips?`<small>${S.grenze?`<span>${raus(i)?'Ausgeschieden':`Fehler: ${S.fehler[i]} von ${S.grenze}`}</span>`:''}${S.chips?`<span class="vorrat" role="img" aria-label="${chips===1?'1 Chip':chips+' Chips'}">${CHIP}${chips}</span>`:''}</small>`:''}`;
const stand=wer=>`<ul class="stand" aria-label="Karten je Person">${S.namen.map((n,i)=>`<li${i===wer?' aria-current="true"':''}>${person(i,S.chips?.[i])}</li>`).join('')}</ul>`;

function zug(){const umdrehen=S.umdrehen&&!lage.grund;if(!S.k)S.k=S.stapel.pop();sichern();const k=nach[S.k],r=S.reihen[S.dran].map(i=>nach[i]),mit=S.chips;laden(k);
/* gesetzt: [Stelle, Person] in der Reihenfolge des Setzens; zuerst wählt die Person am Zug, danach können andere mit je 1 Chip eine andere Stelle wählen. wer: Person, die gerade wählt. Chips werden erst mit der Auflösung abgezogen. */
const gesetzt=[],von=i=>gesetzt.find(w=>w[1]===i),auf=i=>gesetzt.find(w=>w[0]===i);let wer=S.dran;
const knopf=i=>`<li><button class="platz" aria-pressed="false" data-i="${i}"></button></li>`;
seite(`${kopf(`${S.namen[S.dran]} ist am Zug`)}${mit?'':stand(S.dran)}<div class="zeit klein">${S.endlos?'<button id="beenden">Spiel beenden</button>':`<span>Ziel: ${S.lang?'längste Zeitreihe':karten(ZIEL)}</span>`}<span>Stapel: ${karten(S.stapel.length)}</span></div>
<div class="klebt"><button id="spiel" class="voll">${PLAY}${welle(k,'spur')}</button>${mit?`<ul class="stand" aria-label="Person, die eine Stelle wählt">${S.namen.map((n,i)=>`<li><button data-p="${i}"></button></li>`).join('')}</ul>`:''}</div>${LIEGT}<p id="hinweis" role="status" hidden></p><button class="voll" id="ersatz" hidden>Andere Aufnahme laden</button>${mit?`<button id="skip" class="mitchip" aria-label="Aufnahme überspringen für 1 Chip"${mit[S.dran]&&S.stapel.length?'':' disabled'}><span>Aufnahme überspringen für</span>${CHIP}</button>`:''}
<ol class="reihe">${r.map((x,i)=>knopf(i)+zeile(x)).join('')}${knopf(r.length)}</ol><div class="fuss"><button class="voll" id="loesung" disabled>Auflösung zeigen</button></div>`);
steuern($('#spiel'),null,umdrehen);const plaetze=m.querySelectorAll('.platz');
/* Die nicht ladbare Aufnahme kommt unter den Stapel, damit keine Karte verloren geht. */
an('#ersatz',()=>{S.stapel.unshift(S.k);S.k=null;zug()});
const mal=()=>{const eigen=von(S.dran);$('#loesung').disabled=!eigen;
plaetze.forEach(b=>{const i=+b.dataset.i,w=auf(i),fremd=wer!==S.dran;b.innerHTML=`${w?w[1]===S.dran?HAKEN:CHIP:fremd?CHIP:PLUS}<span>${w&&mit?esc(S.namen[w[1]]):fremd?'Chip setzen':!i?'Früher einordnen':i===r.length?'Später einordnen':'Hier einordnen'}</span>`;b.setAttribute('aria-pressed',!!w);b.disabled=!!w&&w[1]!==wer});
m.querySelectorAll('[data-p]').forEach(b=>{const i=+b.dataset.p,w=i!==S.dran&&von(i),rest=mit[i]-(w?1:0);b.innerHTML=person(i,rest);b.setAttribute('aria-pressed',i===wer);b.disabled=i!==S.dran&&(raus(i)||!eigen||!w&&!rest)})};
plaetze.forEach(b=>b.onclick=()=>{const i=+b.dataset.i,w=von(wer);if(!w)gesetzt.push([i,wer]);else if(w[0]!==i)w[0]=i;else if(wer!==S.dran)gesetzt.splice(gesetzt.indexOf(w),1);mal()});
m.querySelectorAll('[data-p]').forEach(b=>b.onclick=()=>{wer=+b.dataset.p;mal()});an('#skip',()=>{mit[S.dran]--;S.k=null;zug()});mal();
aufrufbar();an('#beenden',()=>{S.ende=S.hand=true;sichern();ergebnis()});an('#loesung',()=>pruefen(gesetzt))}

function pruefen(gesetzt){const k=nach[S.k],wer=S.dran,r=S.reihen[wer],stimmt=(p,i)=>passt(k,S.reihen[p].map(x=>nach[x]),i,S.genau),ok=stimmt(wer,gesetzt.find(w=>w[1]===wer)[0]);
/* Falsch eingeordnet: Die Karte geht an die erste Person, die mit ihrem Chip eine richtige Stelle gewählt hat. */
const chip=ok?undefined:gesetzt.find(w=>w[1]!==wer&&stimmt(wer,w[0]))?.[1];gesetzt.forEach(w=>{if(w[1]!==wer)S.chips[w[1]]--});
if(ok)r.splice(gesetzt.find(w=>w[1]===wer)[0],0,k.id);else S.fehler[wer]++;
if(chip!==undefined){const z=S.reihen[chip];z.splice(Array.from({length:z.length+1},(_,i)=>i).find(i=>stimmt(chip,i)),0,k.id)}S.k=null;
/* Weiter mit der nächsten Person, die nicht ausgeschieden ist; ohne eine solche endet das Spiel. */
const n=S.namen.length,folge=Array.from({length:n},(_,j)=>(wer+1+j)%n).find(j=>!raus(j));S.dran=folge??wer;
S.ende=!S.endlos&&S.reihen.some(x=>x.length>=ZIEL)||!S.stapel.length||folge===undefined;sichern();halt();
seite(`<div class="kopf"><h3 class="danach">${ok?'Richtig eingeordnet':'Falsch eingeordnet'}</h3><button id="zurueck">${HAUS}<span>Startseite</span></button></div><div class="wende"><div class="blatt">${verdeckt(k)}${offen(k)}</div></div>
<div class="danach angaben">${chip===undefined?'':`<p><b>${esc(S.namen[chip])} hat die richtige Stelle gewählt und erhält die Karte.</b></p>`}<div id="punkte">${stand(wer)}</div>${daten(k)}</div><div class="fuss">${S.chips&&!S.ende&&!raus(wer)?`<button id="genannt" class="mitchip" aria-pressed="false" aria-label="Richtig genannt, wer spricht: 1 Chip gewinnen"${S.chips[wer]<CHIPS_MAX?'':' disabled'}><span>Richtig genannt, wer spricht: +</span>${CHIP}</button>`:''}<button class="voll" id="weiter">${S.ende?'Ergebnis zeigen':`Nächster Zug: ${esc(S.namen[S.dran])}`}</button></div>`);
an('#genannt',()=>{const b=$('#genannt'),ja=b.getAttribute('aria-pressed')!=='true';b.setAttribute('aria-pressed',ja);S.chips[wer]+=ja?1:-1;sichern();$('#punkte').innerHTML=stand(wer)});an('#weiter',S.ende?ergebnis:zug)}

function ergebnis(){halt();const e=S.namen.map((n,i)=>({n,r:S.reihen[i]})).sort((a,b)=>b.r.length-a.r.length),top=e[0].r.length,sieger=e.filter(x=>x.r.length===top),voll=!S.endlos&&top>=ZIEL,allein=S.namen.length===1;
/* Allein gibt es mit Endlos-Modus oder Höchstzahl der Fehler niemanden zu besiegen: Dort steht die Zahl der Karten. */
const zahl=allein&&!voll&&(S.endlos||S.grenze),grund=voll?'':S.hand?'Das Spiel ist beendet.':S.namen.every((_,i)=>raus(i))?`${allein?'Die Höchstzahl der Fehler ist':'Alle Personen haben die Höchstzahl der Fehler'} erreicht.`:'Der Stapel ist leer.';
const groesse=Math.min(48,...sieger[0].n.split(/\s+/).map(w=>Math.floor(300/(w.length*.86))));
seite(`${kopf('Ergebnis')}<h1${zahl?`>${karten(top)}`:`${sieger.length>1?'':` style="font-size:${groesse}px"`}>${sieger.length>1?'Gleich&shy;stand':`${esc(sieger[0].n)}<br>gewinnt`}`}</h1>${grund?`<p>${grund}${zahl?'':' Es gewinnt die längste Zeitreihe.'}</p>`:''}
${sieger.map(x=>`<h3>Zeitreihe von ${esc(x.n)}</h3><ol class="ausgelegt">${x.r.map((i,j)=>klein(nach[i],j)).join('')}</ol>`).join('')}
<h3>Rangfolge</h3><ol class="rang">${e.map(x=>`<li><b>${e.findIndex(y=>y.r.length===x.r.length)+1}</b><span>${esc(x.n)}</span><b>${karten(x.r.length)}</b></li>`).join('')}</ol>
<div class="unten"><button class="voll" id="neu">Neues Spiel</button>${S.hand?'<button id="fort">Spiel fortsetzen</button>':''}</div>`);aufrufbar();an('#neu',neu);an('#fort',()=>{S.ende=S.hand=false;zug()})}

function regeln(ohne){halt();const text=()=>ohne?REGELN:STAPEL.regeln;seite(`${kopf('Spielregeln')}<div class="wahl"><button data-r="">Mit Karten</button><button data-r="1">Ohne Karten</button></div><div class="text"></div>`);
const b=m.querySelectorAll('[data-r]'),zeig=()=>{b.forEach(x=>x.setAttribute('aria-pressed',!!x.dataset.r===ohne));$('.text').innerHTML=text()};b.forEach(x=>x.onclick=()=>{ohne=!!x.dataset.r;zeig()});zeig()}
const REGELN=`<p>Ziel ist eine eigene Zeitreihe aus ${ZIEL} Karten, die nach Aufnahmejahr richtig geordnet ist.</p>
<h2>Vorbereitung</h2><p>Bis zu ${MAX} Personen spielen reihum an einem Gerät. Jede Zeitreihe beginnt mit 1 aufgedeckten Karte, die mitzählt.</p>
<h2>Auswahl der Reden</h2><p>Unter „Spielen“ lassen sich die Reden eingrenzen.</p><ul><li>Standard: bedeutende Anlässe, bekannte Zitate sowie lustige, originelle oder überraschende Äußerungen.</li><li>Experten: alle Reden.</li>${AUS.includes('Gruppe')?'':'<li>Radikale Kräfte: Nationalsozialisten, KPD, SED, Lenin und AfD.</li>'}</ul>
<h2>Ein Zug</h2><ol><li>Die Aufnahme anhören.</li><li>Eine Stelle in der Zeitreihe wählen. Die Wahl lässt sich bis zur Auflösung ändern.</li><li>„Auflösung zeigen“ drücken. Eine richtig eingeordnete Karte bleibt in der Zeitreihe, eine falsch eingeordnete kommt aus dem Spiel.</li><li>Das Gerät an die nächste Person weitergeben.</li></ol>
<p>Eine eingeordnete Karte lässt sich antippen, umdrehen und erneut abspielen.</p>
<p>Bei gleicher Angabe gelten beide Stellen neben der vorhandenen Karte als richtig.</p>
<h2>Chips</h2><p>Chips sind ab 2 Personen einschaltbar. Jede Person beginnt mit ${CHIPS} Chips.</p><ul><li>1 Chip gewinnen: im eigenen Zug vor der Auflösung richtig nennen, wer spricht. Mehr als ${CHIPS_MAX} Chips sind nicht möglich.</li><li>1 Chip abgeben: die Aufnahme überspringen und eine neue hören.</li><li>1 Chip setzen: im Zug einer anderen Person vor der Auflösung eine andere Stelle wählen. Liegt die Karte falsch und stimmt die eigene Stelle, geht sie in die eigene Zeitreihe. Der Chip ist in jedem Fall abgegeben.</li></ul>
<h2>Welches Jahr gilt</h2><p>Es gilt immer das Jahr der Aufnahme, auch wenn die Rede zuerst früher gehalten wurde.</p><p>Voreingestellt zählt nur das groß angezeigte Jahr. Mit der Genauigkeit „Monat“ oder „Tag“ zählt auch das Datum. Ist nur der Monat oder das Jahr belegt, gelten alle damit vereinbaren Stellen als richtig.</p>
<h2>Ende</h2><p>Wer zuerst ${ZIEL} Karten hat, gewinnt sofort. Ist der Stapel vorher leer, gewinnt die längste Zeitreihe.</p>
<p>Im Endlos-Modus entfällt das Ziel von ${ZIEL} Karten. Das Spiel endet mit dem leeren Stapel oder über „Spiel beenden“, und es gewinnt die längste Zeitreihe.</p>
<p>Mit einer Höchstzahl der Fehler scheidet aus, wer sie erreicht. Die anderen spielen weiter. Sind alle ausgeschieden, gewinnt die längste Zeitreihe.</p>`;
function quellen(){seite(`${kopf('Quellen')}${STAPEL.karten.slice().sort((a,b)=>a.jahr-b.jahr).map(k=>`<section class="quelle"><h3>${k.jahr} ${esc(k.person)}</h3>${daten(k,true,true)}</section>`).join('')}`)}

/* Karten drucken: Vorschau der Druckbögen, PDF zum Ausdrucken, Kostenrechner.
   DRUCK (druck.js) enthält je Satz, Bogen und Fassung die Seiten, Blätter, die Summe der Deckung, Dateiname und Größe des PDF in MB. DRUCKORT: Ordner der Druckdateien, leer in Fassungen ohne sie (paket.py). */
const DRUCKORT='druck/';
const euro=x=>x.toLocaleString('de-DE',{style:'currency',currency:'EUR'}),prozent=x=>Math.round(x*100)+' %';
let K={satz:'Deutschsprachig',bogen:'Falzbogen',fassung:'farbig',ort:'Eigener Drucker'};try{K={...K,...JSON.parse(localStorage.getItem('druckkosten')||'{}')}}catch(e){}
const FASSUNGEN=[['farbig','Farbig'],['farbsparend','Farbsparend'],['schwarzweiss','Schwarz-weiß']];
function drucken(){const wahl=(id,t,o)=>`<label>${t}<select data-k="${id}">${o.map(([w,n])=>`<option value="${w}"${K[id]===w?' selected':''}>${n}</option>`).join('')}</select></label>`;
const zahl=(id,t)=>`<label>${t}<input data-k="${id}" inputmode="decimal" autocomplete="off" value="${esc(K[id]||'')}"></label>`;
const felder=()=>K.ort==='Copyshop'?zahl('seiteF','Preis je Seite farbig in €')+zahl('seiteS','Preis je Seite schwarz-weiß in €'):
zahl('preisF','Preis aller Farbpatronen in €')+zahl('weiteF','Reichweite der Farbpatronen in Seiten')+zahl('preisS','Preis der schwarzen Patrone in €')+zahl('weiteS','Reichweite der schwarzen Patrone in Seiten')+zahl('blatt','Preis je Blatt Papier in €');
seite(`${kopf('Karten drucken')}<div class="felder">${wahl('satz','Karten',[['Deutschsprachig','Deutschsprachig'],['International','International'],['beide','Alle Karten']])}${wahl('bogen','Druckbogen',[['Falzbogen','Zum Falten'],['Beidseitig','Beidseitig']])}${wahl('fassung','Fassung',FASSUNGEN)}</div>
${DRUCKORT?`<div class="bogen" tabindex="0" aria-label="Vorschau der Druckseiten"></div><div class="zeit"><span id="seitenzahl"></span><button id="gross">Vergrößern</button></div><div class="wahl zwei"><button id="davor">Zurück</button><button id="danach">Weiter</button></div>
<p id="anleitung"></p><div class="felder" id="dateien"></div><p id="hinweis" role="status" hidden></p>`:'<p>Ansehen und Ausdrucken nicht verfügbar: Diese Fassung der App enthält keine Druckseiten.</p>'}
<h2 class="abschnitt">Druckkosten</h2><div class="felder">${wahl('ort','Druck',[['Eigener Drucker','Eigener Drucker'],['Copyshop','Copyshop']])}</div><div class="felder" id="preise">${felder()}</div><div id="ergebnis" role="status"></div>`);
const n=id=>{const x=String(K[id]||'').trim().replace(',','.');return /^\d+(\.\d+)?$/.test(x)?+x:NaN};
const saetze=f=>(K.satz==='beide'?['Deutschsprachig','International']:[K.satz]).map(s=>({...DRUCK[`${s}/${K.bogen}/${f}`],satz:s})),summe=f=>saetze(f).reduce((a,b)=>Object.fromEntries(Object.keys(a).map(k=>[k,a[k]+b[k]])));
/* Reichweiten von Patronen gelten für 5 % Deckung je Farbe */
const preis=(f,d)=>{if(K.ort==='Copyshop')return d.seiten*n(f==='schwarzweiss'?'seiteS':'seiteF');const farbe=d.farbe?d.farbe/.05*n('preisF')/n('weiteF'):0;return farbe+d.schwarz/.05*n('preisS')/n('weiteS')+d.blatt*n('blatt')};
const rechnen=()=>{const v=summe('farbig'),menge=d=>3*d.farbe+d.schwarz;$('#ergebnis').innerHTML=`<p>${v.seiten} Seiten auf ${v.blatt} Blatt A4</p><table><thead><tr><th>Fassung</th><th>Farbmenge</th><th>Kosten</th></tr></thead><tbody>${FASSUNGEN.map(([f,t])=>{const d=summe(f),p=preis(f,d);return `<tr><th>${t}</th><td>${prozent(menge(d)/menge(v))}</td><td>${isFinite(p)?euro(p):'Angabe fehlt'}</td></tr>`}).join('')}</tbody></table>${K.ort==='Copyshop'?'':'<p class="klein">Die Kosten sind aus der bedruckten Fläche geschätzt; der tatsächliche Verbrauch hängt vom Drucker ab.</p>'}`};
const horchen=()=>m.querySelectorAll('[data-k]').forEach(e=>e.oninput=()=>{K[e.dataset.k]=e.value;try{localStorage.setItem('druckkosten',JSON.stringify(K))}catch(x){}if(e.dataset.k==='ort'){$('#preise').innerHTML=felder();horchen()}if(['satz','bogen','fassung'].includes(e.dataset.k))vorschau();rechnen()});
/* Vorschau: alle Seiten nebeneinander, Wischen und die Knöpfe blättern */
const leiste=$('.bogen'),weite=()=>leiste.firstElementChild.offsetWidth+8;let nr=0,bilder=[];
const stelle=()=>{$('#seitenzahl').textContent=`Seite ${nr+1} von ${bilder.length}`;$('#davor').disabled=!nr;$('#danach').disabled=nr===bilder.length-1;$('#gross').disabled=!!leiste.children[nr].dataset.fehlt};
const zu=(i,b)=>{nr=Math.max(0,Math.min(i,bilder.length-1));leiste.scrollTo({left:nr*weite(),behavior:b||'auto'});stelle()};
const netz=()=>{if(!$('#dateien'))return;const da=navigator.onLine!==false,h=$('#hinweis');if(da&&$('[data-fehlt]'))return vorschau();h.hidden=da;h.textContent=da?'':'Ausdrucken nicht verfügbar: Das Gerät ist offline.';m.querySelectorAll('#dateien a').forEach(a=>da?a.href=a.dataset.pdf:a.removeAttribute('href'))};
function vorschau(){if(!DRUCKORT)return;const s=saetze(K.fassung),falz=K.bogen==='Falzbogen';bilder=s.flatMap(d=>Array.from({length:d.seiten},(_,i)=>`${DRUCKORT}vorschau/${d.datei}-${i+1}.webp`));
leiste.innerHTML=bilder.map((b,i)=>`<div class="blattbild${falz?' quer':''}"><img src="${b}" loading="lazy" alt="Druckseite ${i+1}"></div>`).join('');
leiste.querySelectorAll('img').forEach((b,i)=>{b.onclick=e=>vergroessern(i,e.offsetX/b.offsetWidth,e.offsetY/b.offsetHeight);b.onerror=()=>{b.parentNode.dataset.fehlt=1;b.parentNode.innerHTML='<p>Vorschau nicht verfügbar: Das Bild konnte nicht geladen werden.</p>';stelle()}});
$('#anleitung').textContent=falz?'In Originalgröße (100 %) drucken, jede Karte mit ihrer Rückseite ausschneiden und in der Mitte falten.':'In Originalgröße (100 %) beidseitig drucken, dabei an der langen Kante wenden.';
$('#dateien').innerHTML=s.map(d=>`<a class="knopf voll" target="_blank" rel="noopener" data-pdf="${DRUCKORT}${d.datei}.pdf"><span>${s.length<2?'Karten':d.satz==='International'?'Internationale Karten':'Deutschsprachige Karten'} ausdrucken</span><small>PDF, ${d.seiten} Seiten A4, ${d.mb.toLocaleString('de-DE')} MB</small></a>`).join('');
netz();zu(nr)}
/* Vergrößerte Seite; x und y: angetippte Stelle als Anteil der Seite, sie steht danach in der Mitte */
function vergroessern(i,x=0,y=0){const d=document.createElement('dialog');d.className='sicht';d.setAttribute('aria-label',`Seite ${i+1}`);
d.innerHTML=`<div class="grossseite"><div class="kopf"><h3>Seite ${i+1} von ${bilder.length}</h3><button id="zu">Schließen</button></div><div class="lupe" tabindex="0"><img src="${bilder[i]}" alt="Druckseite ${i+1}"></div></div>`;
const l=d.querySelector('.lupe'),b=l.firstElementChild,mitte=()=>l.scrollTo(x*b.offsetWidth-l.clientWidth/2,y*b.offsetHeight-l.clientHeight/2);
d.querySelector('#zu').onclick=()=>d.close();d.onclose=()=>d.remove();document.body.append(d);d.showModal();b.decode().then(mitte,()=>{})}
if(DRUCKORT){leiste.onscroll=()=>{const i=Math.round(leiste.scrollLeft/weite());if(i!==nr&&i<bilder.length){nr=i;stelle()}};const sanft=matchMedia('(prefers-reduced-motion:reduce)').matches?'auto':'smooth';
an('#davor',()=>zu(nr-1,sanft));an('#danach',()=>zu(nr+1,sanft));an('#gross',()=>vergroessern(nr));window.ononline=window.onoffline=netz}
horchen();vorschau();rechnen()}
holen();{let neu=true;try{neu=!localStorage.getItem('einfuehrung')}catch(e){}neu?einfuehrung():start()}
if('serviceWorker'in navigator&&location.protocol!=='file:')navigator.serviceWorker.register('sw.js').catch(()=>{});
