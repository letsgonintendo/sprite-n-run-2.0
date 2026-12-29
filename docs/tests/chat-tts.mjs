// Chat mit /t-KI-Stimme (Leon online-27): T oeffnet in
// Lobby/Hintergrund-Lobby/Online-Spiel, normaler Text ist
// Chat, /t <Text> spricht die Geraete-KI-Stimme bei allen.
import assert from 'node:assert';
import { readFileSync } from 'node:fs';
import { parseChatInput, sanitizeChatText, chatAvailable,
  appendChatMessage, CHAT_MAX_MESSAGES }
  from '../src/chat.js';
let n=0; const ok=(c,m)=>{assert(c,m);n++;};

ok(parseChatInput('Hallo zusammen').kind==='chat','normaler Chat');
ok(parseChatInput('Hallo zusammen').text==='Hallo zusammen',
  'Chat-Text erhalten');
ok(parseChatInput('/t Hallo zusammen').kind==='tts','/t = KI-Stimme');
ok(parseChatInput('/t Hallo zusammen').text==='Hallo zusammen',
  '/t Text ohne Befehl');
ok(parseChatInput('/T  Rede weiter mit mir').kind==='tts',
  '/T gross + Leerzeichen');
ok(parseChatInput('/t').kind==='error','/t ohne Text Fehler');
ok(parseChatInput('/test').kind==='chat','/test bleibt Chat');
ok(parseChatInput('   ').kind==='empty','leer');
ok(sanitizeChatText('a\n\t b').length===3,'Whitespace normalisiert');
ok(sanitizeChatText('x'.repeat(400)).length===240,'Chat gedeckelt');

ok(!chatAvailable({}),'ohne Session kein Chat');
ok(chatAvailable({hasSession:true,state:'waiting'}),
  'Lobby wartend Chat');
ok(chatAvailable({hasSession:true,state:'connecting'}),
  'Lobby verbindend Chat');
ok(chatAvailable({hasSession:true,state:'connected'}),
  'Lobby connected Chat');
ok(chatAvailable({hasSession:true,state:'connected',inMatch:true}),
  'Online-Spiel Chat');
ok(!chatAvailable({hasSession:true,state:'idle'}),
  'idle kein Chat');
let msgs=[];
for(let i=0;i<CHAT_MAX_MESSAGES+5;i++)
  msgs=appendChatMessage(msgs,{text:String(i)});
ok(msgs.length===CHAT_MAX_MESSAGES&&msgs[0].text==='5',
  'Chat-Verlauf gedeckelt');

const menus=readFileSync(new URL('../src/menus.js',import.meta.url),'utf8');
const basic=readFileSync(new URL('../src/basic.js',import.meta.url),'utf8');
const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
const css=readFileSync(new URL('../styles.css',import.meta.url),'utf8');
const sw=readFileSync(new URL('../sw.js',import.meta.url),'utf8');
ok(html.includes('id="chatToggle"')&&html.includes('id="chatPanel"')&&
   html.includes('id="chatInput"')&&html.includes('/t Text'),
  'Chat-Overlay + Touch-Knopf + /t-Hinweis');
ok(css.includes('.chat-panel')&&css.includes('.chat-toggle')&&
   css.includes('@media (min-width:1024px)'),
  'Chat Desktop/iPhone Layout');
ok(menus.includes("e.code!=='KeyT'")&&menus.includes('openChat()'),
  'T oeffnet Chat');
ok(menus.includes("e.code==='Escape'")&&
   menus.includes("!$('chatInput')?.value"),
  'Esc/T leer schliesst Chat');
ok(menus.includes("type:'chat'")&&menus.includes("case 'chat':"),
  'Normaler Chat senden/empfangen');
ok(menus.includes("parsed.kind==='tts'")&&
   menus.includes('sendLiveTts(parsed.text)'),
  '/t sendet Geraete-KI-Stimme');
ok(menus.includes("who:name+' (KI-Stimme)'"),
  '/t spricht auch beim Sender, klar markiert');
ok(menus.includes("(KI-Stimme)':'')+': '"),
  'KI-Stimme im Chat markiert');
ok(menus.includes("'chat-open'")&&menus.includes("'chat-send'")&&
   menus.includes("'chat-receive'")&&menus.includes("'chat-tts'"),
  'Chat-Sounds open/send/receive/tts');
ok(menus.includes('updateChatAvailability()')&&
   menus.includes('chatIsAvailable'),
  'Chat nur Lobby/Spiel verfuegbar');
ok(basic.includes('window.__snrChatOpen'),
  'Tippen loest keine Spiel-Inputs aus');
ok(html.includes('online-27')&&sw.includes('online-27')&&
   sw.includes('src/chat.js?v=online-27'),'Cache-Bust online-27');
console.log(`chat-tts tests ${n} ok`);
