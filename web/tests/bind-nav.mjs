// grab-long-1 (Leon Playtest): kein Scrollsprung beim Belegen,
// Neu belegen mit einem Klick (ersetzt / Mehrfach ergaenzt, X
// nicht noetig), Tabellen-Navigation: runter/hoch nie aufs X,
// rechts Neu->Mehrfach->X, links X->Mehrfach und von
// Mehrfach/Neu links ebenfalls zum X.
import assert from 'node:assert'; import fs from 'node:fs';
const root=new URL('../',import.meta.url).pathname;
const menus=fs.readFileSync(root+'src/menus.js','utf8');
const css=fs.readFileSync(root+'styles.css','utf8');
const html=fs.readFileSync(root+'index.html','utf8');
const sw=fs.readFileSync(root+'sw.js','utf8');
let n=0; const ok=(c,m)=>{assert(c,m);n++;};

// Navigations-Uebergaenge echt ausfuehren (Funktion aus menus.js)
const BIND_ACTIONS=['Links','Rechts','Oben','Unten','Sprung',
  'Schnellangriff','Spezialangriff','Schild','Greifen','Sprint','Pause'];
const src=menus.match(/const NAV_TABLE_RE=[\s\S]*?\n}\nfunction navMove/)[0]
  .replace(/\nfunction navMove$/,'');
const navTableTarget=new Function('BIND_ACTIONS',
  src+';return navTableTarget;')(BIND_ACTIONS);
for(const a of BIND_ACTIONS){
  // rechts: Neu -> Mehrfach -> X -> Neu
  ok(navTableTarget('bind-'+a,'right')==='multi-'+a,'rechts bind->multi '+a);
  ok(navTableTarget('multi-'+a,'right')==='del-'+a,'rechts multi->X '+a);
  ok(navTableTarget('del-'+a,'right')==='bind-'+a,'rechts X->bind '+a);
  // links: X -> Mehrfach; Mehrfach/Neu links ebenfalls zum X
  ok(navTableTarget('del-'+a,'left')==='multi-'+a,'links X->multi '+a);
  ok(navTableTarget('multi-'+a,'left')==='del-'+a,'links multi->X '+a);
  ok(navTableTarget('bind-'+a,'left')==='del-'+a,'links bind->X '+a);
}
for(let i=0;i<BIND_ACTIONS.length;i++){
  const a=BIND_ACTIONS[i];
  for(const col of ['bind','multi','del']){
    const down=navTableTarget(col+'-'+a,'down');
    const up=navTableTarget(col+'-'+a,'up');
    ok(!down.startsWith('del-')&&!up.startsWith('del-'),
      'vertikal nie X '+col+' '+a);
    if(i<BIND_ACTIONS.length-1)
      ok(down===(col==='del'?'multi':col)+'-'+BIND_ACTIONS[i+1],
        'runter naechste Zeile '+col+' '+a);
    else ok(down==='','runter Tabellenrand '+col);
    if(i>0)
      ok(up===(col==='del'?'multi':col)+'-'+BIND_ACTIONS[i-1],
        'hoch vorherige Zeile '+col+' '+a);
    else ok(up==='','hoch Tabellenrand '+col);
  }
}
ok(menus.includes('Linear nie aufs X fallen'),'linear nie X');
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
  'spacer.style.height=(layoutTop.offsetHeight+',
  "el.focus?.({preventScroll:true})",'__snrNavSetFocus',
  'navEnsureVisible','no-row-anim','render(null,{animate:true})'])
  ok(menus.includes(frag),'scroll-erhalt '+frag);
ok(css.includes('.editor-layout-spacer')&&
   css.includes('.mapping-row.no-row-anim')&&
   css.includes('.multi-check.pad-focused'),'css scroll/fokus');
ok(!menus.includes("scrollIntoView?.({block:'nearest',behavior:'smooth'})"),
  'kein smooth scrollsprung');
ok(html.includes('nie aufs ✕')&&html.includes('springt beim'),
  'hilfe navigation');
ok(html.includes('grab-long-1')&&sw.includes('grab-long-1')&&
   sw.includes('src/menus.js?v=grab-long-1'),'cache grab-long-1');
console.log(`bind-nav ${n} ok`);
