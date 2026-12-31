// bind-center (Leon 2026-12-29): Controller-Belegung Tabelle
// bewegt sich, Zeile im Zentrum unterer Haelfte, kein Ueberlappen
// mit Controller-Anzeige oben; Maus/Touch/Tastatur unveraendert.
// online-130 (Leon Funktionsmodell 2026-12-27): oben/unten zur
// darueber/darunter liegenden Funktion (Belegen runter =
// Mehrfach, Mehrfach runter = Belegen naechste Aktion), vom X
// oben/unten zum naechsten X, links/rechts X<->Mehrfach bzw.
// Belegen/Mehrfach->X, Spieler 1-4/Fertig nur links/rechts und
// runter zum ersten Belegungs-Knopf. Regression aus bind-nav-1:
// kein Scrollsprung, Neu belegen ein Klick ersetzt/ergaenzt.
import assert from 'node:assert'; import fs from 'node:fs';
const root=new URL('../',import.meta.url).pathname;
const menus=fs.readFileSync(root+'src/menus.js','utf8');
const css=fs.readFileSync(root+'styles.css','utf8');
const html=fs.readFileSync(root+'index.html','utf8');
const sw=fs.readFileSync(root+'sw.js','utf8');
const basic=fs.readFileSync(root+'src/basic.js','utf8');
let n=0; const ok=(c,m)=>{assert(c,m);n++;};

// Navigationsgraph echt ausfuehren (Funktion aus menus.js)
const BIND_ACTIONS=['Links','Rechts','Oben','Unten','Sprung',
  'Schnellangriff','Spezialangriff','Schild','Greifen','Sprint','Pause'];
const src=menus.match(/const NAV_TABLE_RE=[\s\S]*?\n}\nconst keyboardPlayer=[\s\S]*?\nfunction navMove/)[0]
  .replace(/\nfunction navMove$/,'');
const navEditorTarget=new Function('BIND_ACTIONS',
  src+';return navEditorTarget;')(BIND_ACTIONS);
const T=(key,dir,back='player-2')=>navEditorTarget(key,dir,back);

for(let i=0;i<BIND_ACTIONS.length;i++){
  const a=BIND_ACTIONS[i];
  // horizontal: X links/rechts -> Mehrfach daneben;
  // Belegen/Mehrfach links/rechts -> X derselben Belegung
  for(const dir of ['left','right']){
    ok(T('del-'+a,dir)==='multi-'+a,dir+' X->multi '+a);
    ok(T('bind-'+a,dir)==='del-'+a,dir+' bind->X '+a);
    ok(T('multi-'+a,dir)==='del-'+a,dir+' multi->X '+a);
  }
  // vertikal Funktion darunter/darueber
  ok(T('bind-'+a,'down')==='multi-'+a,'bind runter=multi '+a);
  ok(T('multi-'+a,'up')==='bind-'+a,'multi hoch=bind '+a);
  if(i<BIND_ACTIONS.length-1){
    ok(T('multi-'+a,'down')==='bind-'+BIND_ACTIONS[i+1],
      'multi runter=bind naechste '+a);
    ok(T('del-'+a,'down')==='del-'+BIND_ACTIONS[i+1],
      'X runter=naechstes X '+a);
  }else{
    ok(T('multi-'+a,'down')==='player-2',
      'multi letzte runter=Spielerzeile');
    ok(T('del-'+a,'down')==='player-2','X letzte runter=Spielerzeile');
    ok(T('multi-'+a,'down','editorDone')==='editorDone',
      'multi letzte runter=Fertig wenn zuletzt dort');
    ok(T('del-'+a,'down','kaputt')==='player-0',
      'X letzte runter=Spieler 1 Fallback');
  }
  if(i>0){
    ok(T('bind-'+a,'up')==='multi-'+BIND_ACTIONS[i-1],
      'bind hoch=multi vorherige '+a);
    ok(T('del-'+a,'up')==='del-'+BIND_ACTIONS[i-1],
      'X hoch=vorheriges X '+a);
  }else{
    ok(T('bind-'+a,'up')==='player-2','bind erste hoch=Spielerzeile');
    ok(T('del-'+a,'up')==='player-2','X erste hoch=Spielerzeile');
    ok(T('bind-'+a,'up','editorDone')==='editorDone',
      'bind erste hoch=Fertig wenn zuletzt dort');
  }
}
// Spieler-Zeile: nur links/rechts (Wrap), hoch bleibt,
// runter von jedem Punkt zum ersten Belegungs-Knopf
const ROW=['player-0','player-1','player-2','player-3','editorDone'];
for(let i=0;i<ROW.length;i++){
  ok(T(ROW[i],'down')==='bind-'+BIND_ACTIONS[0],
    'runter '+ROW[i]+' -> erster Belegungs-Knopf');
  ok(T(ROW[i],'up')===ROW[i],'hoch bleibt '+ROW[i]);
  ok(T(ROW[i],'right')===ROW[(i+1)%ROW.length],
    'rechts '+ROW[i]);
  ok(T(ROW[i],'left')===ROW[(i-1+ROW.length)%ROW.length],
    'links '+ROW[i]);
}
ok(T('edSprintToggle','down')===null,'ausserhalb Graph: linear');
ok(menus.includes('data-focus-key="player-${i-1}"'),
  'spieler-tabs stabiler fokus-key');
ok(menus.includes('navPlayerRowKey'),'spielerzeile gemerkt');
ok(menus.includes("const stickDir=")&&menus.includes('stickDz'),
  'stick dominante achse + deadzone');

// Neu belegen: ein Klick, kein Doppel-Tap, ersetzt/ergaenzt
ok(menus.includes("if(!el.matches('.cat-bar')) return;"),
  'kein doppel-tap auf belegung');
ok(!menus.includes("matches('.cat-bar,.mapping-bind')"),
  'mapping-bind nicht doppel-tap');
ok(menus.includes('Neu belegen: ${action}')&&
   menus.includes('„Neu belegen“ einmal antippen'),
  'neu belegen beschriftet');
ok(menus.includes('map[action]=[input]'),'ohne mehrfach ersetzt');
ok(menus.includes('else if(!map[action].includes(input)) map[action].push(input)'),
  'mit mehrfach kommt dazu');
ok(menus.includes("btn.addEventListener('click',()=>startCapture(action,btn))"),
  'klick startet capture sofort');
ok(!menus.includes('del.disabled'),'X immer fokussierbar');
ok(menus.includes("del.classList.toggle('is-empty'"),'X leer blass');

// Kein Scrollsprung: Scroll+Fokus erhalten, Overlay-Platzhalter,
// Zeilen-Animation nur beim Oeffnen, minimal nachscrollen
for(const frag of ['keepScroll','scrollTop=panel.scrollTop',
  'panel.scrollTop=scrollTop','editorLayoutSpacer',
  'document.body.append(captureShield,layoutTop)',
  "el.focus?.({preventScroll:true})",'__snrNavSetFocus',
  'navEnsureVisible','no-row-anim','render(null,{animate:true})'])
  ok(menus.includes(frag),'scroll-erhalt '+frag);
ok(css.includes('.editor-layout-spacer')&&
   css.includes('.mapping-row.no-row-anim')&&
   css.includes('.multi-check.pad-focused'),'css scroll/fokus');
ok(!menus.includes("scrollIntoView?.({block:'nearest',behavior:'smooth'})"),
  'kein smooth scrollsprung');
ok(html.includes('darunter/darüber liegenden Funktion')&&
   html.includes('nur')&&html.includes('ersten Belegungs-Knopf')&&
   html.includes('springt beim'),'hilfe navigation');
// Start-Druck verbrauchen (Leon): Start Game mit Start-Knopf
// startet nur, pausiert nicht sofort; Halten pausiert nicht,
// erst frischer zweiter Druck. Resume ebenso kein Doppel-Toggle.
for(const frag of ['const screenBefore=screen;',
  'const enteredGame=!!screenBefore&&!screen&&!editorOpen();',
  '!capturing&&!enteredGame&&!screen',
  '__snrConsumedPauseKey'])
  ok(menus.includes(frag),'start-druck verbraucht '+frag);
ok(basic.includes('if (e.repeat) return;')&&
   basic.includes('__snrConsumedPauseKey===e.code'),
  'tastatur pause nur frisch, enter verbraucht');
ok(html.includes('online-179')&&sw.includes('online-179')&&
   sw.includes('src/menus.js?v=online-179'),'cache online-165');

// Zentrierung echt ausfuehren: Ziel = Mitte unterer Haelfte,
// Overlay-Unterkante schiebt den verfuegbaren Bereich nach unten
const centerSrc=menus.match(/function padBindTargetCenter[\s\S]*?\n}\nfunction centerPadBindRow/)[0]
  .replace(/\nfunction centerPadBindRow$/,'');
const padBindTargetCenter=new Function(centerSrc+
  ';return padBindTargetCenter;')();
ok(padBindTargetCenter(800,0)===600,'zentrum untere haelfte 800->600');
ok(padBindTargetCenter(390,0)===292.5,'landscape 390->292.5');
ok(padBindTargetCenter(800,420)===610,'overlay unten 420 -> zentrum 610');
ok(padBindTargetCenter(800,300)===600,'overlay in oberer haelfte: 600');
for(const frag of ['pad-bind-center','pad-bind-centering',
  'centerPadBindRow(panel,row)','pad-bind-spacer',
  "panel.dataset.bindKind=kind",
  "kind==='pad'&&focusKey&&/^(bind|multi|del)-/"])
  ok(menus.includes(frag),'zentrierung '+frag);
ok(css.includes('.pad-bind-spacer')&&
   css.includes('#editorPanel.pad-bind-centering .editor-card'),
  'css spacer/padding zentrierung');
// Nur Controller: Tastatur-Editor bekommt die Klasse nicht
ok(menus.includes("panel.classList.toggle('pad-bind-center',kind==='pad')"),
  'nur controller zentriert, tastatur/maus nicht');
console.log(`bind-nav ${n} ok`);
