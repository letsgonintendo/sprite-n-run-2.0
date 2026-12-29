// Chat mit /t-KI-Stimme (Leon online-30): T oeffnet in
// Lobby/Hintergrund-Lobby/Online-Spiel, normaler Text ist
// Chat, /t <Text> spricht die Geraete-KI-Stimme bei allen.
import assert from 'node:assert';
import { readFileSync } from 'node:fs';
import { parseChatInput, sanitizeChatText, chatAvailable,
  appendChatMessage, CHAT_MAX_MESSAGES, visibleChatFeed,
  chatFeedOpacity, CHAT_FEED_MAX_LINES, CHAT_FEED_TTL_MS }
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

// Feed online-30: max 6 Zeilen, 5 s, Fade, offen = kein Feed
const now=100000;
const feedMsgs=Array.from({length:9},(_,i)=>
  ({text:String(i),at:now-1000+i}));
const feed=visibleChatFeed(feedMsgs,now,false);
ok(feed.length===CHAT_FEED_MAX_LINES&&feed[0].text==='3'&&
   feed.at(-1).text==='8','Feed max 6, neueste unten');
ok(visibleChatFeed(feedMsgs,now,true).length===0,
  'Chat offen kein Feed');
ok(visibleChatFeed([{text:'alt',at:now-CHAT_FEED_TTL_MS}],now)
  .length===0,'Feed Zeile nach 5 s weg');
ok(visibleChatFeed([{text:'neu',at:now-100}],now).length===1,
  'Feed frische Zeile da');
ok(chatFeedOpacity({at:now-100},now)===1&&
   chatFeedOpacity({at:now-4750},now)===0.5&&
   chatFeedOpacity({at:now-5000},now)===0,'Feed Fade letzte 0,5 s');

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
ok(menus.includes('chatKeyBound(e.code)')&&menus.includes('openChat()'),
  'Belegte Chat-Taste (Standard T) oeffnet Chat');
ok(menus.includes("e.code==='Escape'")&&
   menus.includes("!$('chatInput')?.value"),
  'Esc/T leer schliesst Chat');
ok(menus.includes("type:'chat'")&&menus.includes("case 'chat':"),
  'Normaler Chat senden/empfangen');
ok(menus.includes("parsed.kind==='tts'")&&
   menus.includes('sendDeviceTts(parsed.text)'),
  '/t sendet Geraete-KI-Stimme');
ok(menus.includes("who:name+' (KI-Stimme)'"),
  '/t spricht auch beim Sender, klar markiert');
ok(menus.includes("(KI-Stimme)':'')+"),
  'KI-Stimme im Chat markiert');
ok(menus.includes("'chat-open'")&&menus.includes("'chat-send'")&&
   menus.includes("'chat-receive'")&&menus.includes("'chat-tts'"),
  'Chat-Sounds open/send/receive/tts');
ok(menus.includes('updateChatAvailability()')&&
   menus.includes('chatIsAvailable'),
  'Chat nur Lobby/Spiel verfuegbar');
ok(basic.includes('window.__snrChatOpen'),
  'Tippen loest keine Spiel-Inputs aus');
ok(html.includes('id="chatFeed"')&&css.includes('.chat-feed')&&
   css.includes('background:rgba(0,0,0,.72)')&&
   css.includes('border-radius:20px'),
  'Feed unten links + transparenter schwarzer Kasten rund');
ok(menus.includes('renderChatFeed()')&&
   menus.includes("$('chatFeed')?.addEventListener('click'"),
  'Feed rendern + per Touch antippen');
ok(menus.includes('closeChat(false,true)')&&
   menus.includes('Nach dem Abschicken fadet der Chat aus'),
  'Nach Senden fadet Chat aus');
ok(basic.includes("getElementById('chatToggle')")&&
   basic.includes('pause.x+pause.w+8'),
  'Kleines T direkt rechts neben Pause');
ok(menus.includes("'Chat'")&&menus.includes("Chat:['KeyT']")&&
   menus.includes('Chat:[8]')&&basic.includes('Chat:[8]')&&
   menus.includes('bindings.pad[pl]?.Chat'),
  'Chat in Knopfbelegung Tastatur + Controller');
ok(menus.includes('transcript:true')&&
   menus.includes("type:'transcript'")&&
   menus.includes("case 'transcript':")&&
   menus.includes('keine Spracherkennung'),
  'Mikrofon-Transkript eigen+fremd im Chat, ehrlich ohne SR');
ok(basic.includes("{ id:'chat', label:'Chat' }")&&
   menus.includes('applyChatHud()')&&
   menus.includes('hud-preview-chat')===false&&
   css.includes('.hud-preview-chat'),
  'Chat in HUD-Konfiguration verschiebbar');
ok(html.includes('id="chatClose"')&&html.includes('title="Chat schließen"')&&
   css.includes('.chat-panel.chat-fading')&&
   css.includes('transition:opacity .35s ease')&&
   menus.includes('chatCloseTimer=setTimeout')&&
   menus.includes('kein 5-Sekunden-Timer wie beim Feed'),
  'Offener Chat bleibt, X sichtbar, Fade nur X/Esc/T/Senden');
ok(html.includes('online-30')&&sw.includes('online-30')&&
   sw.includes('src/chat.js?v=online-30'),'Cache-Bust online-30');
ok(!menus.includes('synthesizeGerman')&&
   !menus.includes('live-tts.js')&&!menus.includes('ki-voice.js')&&
   menus.includes('enqueueDeviceTts')&&
   menus.includes("type:'tts',id,text")&&
   menus.includes("engine:'device'"),
  '/t nur Text, Geraete-Stimme lokal, kein Formant/Audio-Kanal');
ok(menus.includes("ack('blocked')")&&
   menus.includes('KI-Stimme anhören')&&
   !menus.includes('Ersatzton abgespielt'),
  'Blockiert: ehrlicher Status + Anhoeren, kein Ersatzton');
console.log(`chat-tts tests ${n} ok`);
