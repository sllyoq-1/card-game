(() => {
'use strict';
const $=id=>document.getElementById(id), $all=selector=>Array.from(document.querySelectorAll(selector));
const {Battle,roles,cards,stages}=Mist;
const world=$('world'),icon=MistMarks,screen=$('screen'),modal=$('modal');
const bridge=window.chrome?.webview, names=Object.keys(roles);
const here=Number(document.body.dataset.stage), params=location.hash.slice(1).split('.');
const chapters=[
 ['bell','沉钟的回声','第一封信是从退潮的石阶上捡来的。','若你听见第三声钟响，就挥两次剑。守钟人会让路，他记得我们小时候的暗号。','铜钟终于沉默了。钟腹里藏着第二封信，封蜡还带着火星。','the drowned bell','84e3e8','bell'],
 ['harbor','未熄的航灯','碎帆挂在桅杆上，港口空无一人。','我把小艇留在最南的栈桥。不要跟着火光走，那是船长的箭。海底还有一条路。','赤弦断成两截。你在船舱里找到一枚装着空气的琉璃瓶。','the burning quay','ffb673','anchor'],
 ['trench','深海的邮差','一只镶银的信筒拴在古老的珊瑚上。','别怕水底的黑暗。那条巨蟒每晚都会换一身鳞片，找到最亮的一枚，一击敲碎。','巨蟒蜕下的鳞甲沉入暗流。一片红叶逆流而上，带你穿过水面。','the hollow deep','52f4d4','wave'],
 ['shrine','无人应答','古寺门外落满红叶，信上没有署名。','我在殿中舍下了自己的名字，才换到最后一封信。别让那个人也取走你的。','禅师的面具碎了，背面刻着你熟悉的名字。山后升起一轮黑日。','the nameless shrine','ffb3d1','rune'],
 ['eclipse','寄给归人','你认出了笔迹。那是你自己的字。','这是我第五次驶入雾中。每次日蚀，龙王都会把这段旅途抹去。这一次，请替我寄出最后的信。','黑日从海面升起，第一缕晨光照进空信封。你写下归期，将五封信交给岸边的孩子。今夜，终于有人能回家。','the last eclipse','ff946b','sun']
];
const roman=['I','II','III','IV','V'],roleIcon=['shield','bow','moon'],roleTint=['7ee6d4','ffc177','c2a4ff'];
const artist=['远礁的守誓人','逆风的逐猎者','观星塔的引潮人'];
const read=key=>{try{return JSON.parse(localStorage.getItem(key))}catch{return null}};
const legacy=read('mist-v3')||{};
let profile=read('mist-v5')||{cleared:legacy.cleared,level:legacy.level};
const local=location.protocol==='file:';
if(local&&window.name.startsWith('mist5:')){
  try{profile=JSON.parse(window.name.slice(6))}catch{}
}
const goodLevel=n=>Number.isInteger(n)&&!!stages[n];
let level=here>=0?here:goodLevel(profile.level)?profile.level:0;
let role=names.includes(params[0])?params[0]:names.includes(profile.role)?profile.role:names[0];
let mode=(here>=0?params[1]:profile.mode)==='hard'?'hard':'normal';
const opts=Object.assign({still:matchMedia('(prefers-reduced-motion: reduce)').matches,low:false,audio:true},profile.settings);
const clear={};
for(let key of ['cleared','hard'])clear[key]=new Set((Array.isArray(profile[key])?profile[key]:[]).filter(goodLevel));
let pending=null;
try{if(profile.battle){pending=Battle.restore(profile.battle);if(pending.phase!=='player')pending=null}}catch{}
let game=null,page='',busy=false,moving=false,history=[];
const stage=()=>stages[level], mark=()=>clear[mode==='hard'?'hard':'cleared'];
const difficulty=()=>mode==='hard'?'风暴':'标准';
const delay=ms=>new Promise(r=>setTimeout(r,opts.still?10:ms));
const save=()=>{
  const raw=JSON.stringify({level,role,mode,cleared:[...clear.cleared],hard:[...clear.hard],settings:opts,battle:pending});
  if(local)window.name='mist5:'+raw;
  try{localStorage.setItem('mist-v5',raw)}
  catch{if(!profile.warned){notify('无法写入本地存档，进度只在当前窗口保留');profile.warned=true}}
};
function opt(){document.body.classList.toggle('still',!!opts.still)}
opt();
const theater=MistTheater(world,opts),sfx=MistFoley(opts);
const btn=(act,txt,c='',extra='')=>'<button class="'+c+'" data-act="'+act+'" '+extra+'>'+txt+'</button>';
const ib=(act,txt,sym=act)=>btn(act,icon(sym),'ib','title="'+txt+'" aria-label="'+txt+'"');
const go=(act,txt)=>btn(act,txt+icon('next'),'gold');
const flavor=()=>{document.body.style.setProperty('--tint','#'+chapters[level][6]);document.body.style.setProperty('--role','#'+roleTint[roles[role].art])};
const ruby=()=>'<span class="lozenge">✦</span>';
const garnish=()=>'<div class="line">'+ruby()+'</div>';
const nav=(name)=>'<header>'+btn('back',icon('back')+name,'back')+'<div>'+ib('rules','战斗手册','book')+ib('settings','设置','tune')+ib('full','全屏 F11','expand')+'</div></header>';
const modeButtons=()=>'<div class="modes">'+['标准','风暴'].map((name,i)=>btn('mode',name,mode===(i?'hard':'normal')?'on':'','data-i="'+i+'"')).join('')+'</div>';
function notify(txt,good=false){
  const n=document.createElement('div');n.className=good?'good':'';n.textContent=txt;
  $('notes').append(n);if($('notes').childElementCount>3)$('notes').firstChild.remove();
  setTimeout(()=>n.remove(),2650);
}
function draw(view,html,worldMode=view){
  page=view;document.body.className='view-'+view+(theater.valid?'':' no-gl')+(opts.still?' still':'');
  flavor();screen.innerHTML=html;screen.scrollTop=0;
  theater.show(worldMode,level,role);
  if(!theater.valid)screen.insertAdjacentHTML('beforeend','<small class="notice">3D 显示不可用，请启用硬件加速。仍可出牌。</small>');
  requestAnimationFrame(()=>{if(!moving)$('shutter').classList.add('off')});
}
function travel(name,fragment=''){
  if(moving)return;moving=true;save();
  $('shutter').innerHTML='<i>✦</i>'+(name==='index'?'雾岛来信':stage().name);
  $('shutter').classList.remove('off');
  setTimeout(()=>location.replace(name+'.html'+(fragment?'#'+fragment:'')),opts.still?10:300);
}
function voyage(resume=false){
  if(resume){role=pending.id;mode=pending.mode;level=pending.level}
  travel(chapters[level][0],role+'.'+mode+(resume?'.resume':''));
}
function home(){
  function item(a,label,small=''){return btn(a,'<i></i><span>'+label+(small?'<small>'+small+'</small>':'')+'</span>','item')}
  draw('home','<div class="topTools">'+ib('audio',opts.audio?'关闭声音':'打开声音',opts.audio?'sound':'mute')+ib('full','全屏 F11','expand')+'</div>'+
    '<section class="title"><div class="wordmark"><div class="sigil">'+icon('compass')+'</div><h1>雾岛来信<em>五境</em></h1><p>LETTERS FROM MIST ISLE</p></div>'+
    '<div class="mainmenu">'+(pending?item('resume','继续航程',pending.stage.name+' · 第 '+pending.turn+' 回合'):'')+
      item('map',pending?'选择航线':'启程')+item('book','卡牌图鉴')+item('settings','游戏设置')+(bridge?item('quit','退出游戏'):'')+'</div></section>'+
    '<footer><span>五 境 航 记　 /　V 1.0</span><span class="keyhelp">↑ ↓　选择　　 Enter　确认</span></footer>','home');
  bindList('.item',0);
}
function bindList(query,index){
  const list=$all(query);
  const set=i=>list.forEach((b,j)=>b.classList.toggle('picked',i===j));
  list.forEach((item,i)=>item.onpointerenter=()=>set(i));set(index);
}
function map(){
  const ch=chapters[level],s=stage();
  const route=stages.map((v,i)=>btn('selectStage','<i>'+(mark().has(i)?'✓':roman[i])+'</i><b>'+v.name+'</b><em>'+v.boss+'</em>','waypoint'+(i===level?' active':''),'data-i="'+i+'" aria-pressed="'+(level===i)+'"')).join('');
  draw('map',nav('主菜单')+'<div class="column mapCol"><div class="kicker">THE FIVE REALMS</div><h1>选择航线</h1><div class="waypoints">'+route+'</div>'+
    '<div class="row">'+modeButtons()+'<span>已通过　'+mark().size+' / 5</span></div></div>'+
    '<div class="info"><div class="kicker">'+ch[5]+'</div><h2>'+s.boss+'<small>'+icon('heart')+Mist.maxEnemy(level,mode)+'</small></h2><p>'+s.intro+'</p>'+go('crew','选择职业')+'</div>');
  save();
}
function crew(){
  const r=roles[role];
  draw('crew',nav('返回航线')+'<div class="column crewCol"><div class="kicker">'+roman[level]+'　 /　'+stage().name+'　 ·　'+difficulty()+'</div>'+
    '<div class="choices">'+names.map((id,i)=>btn('selectRole',icon(roleIcon[i])+'<small>'+roles[id].name.slice(-2)+'</small>',id===role?'active':'','data-i="'+i+'" aria-pressed="'+(id===role)+'"')).join('')+'</div>'+
    '<h1>'+r.name+'</h1><div class="row subtitle">'+artist[r.art]+'<span>'+icon('heart')+r.hp+'</span></div>'+
    '<div class="abilities"><h3>'+icon('star')+r.style+'<small>职业特性</small></h3><p>'+r.passive+'</p>'+
    '<h3>'+icon(roleIcon[r.art])+r.skill+'<small>主动技能 · 零消耗</small></h3><p>'+r.power+'</p></div>'+
    '<div class="row">'+go('embark','进入此境')+btn('book',icon('pile')+'查看牌组','link')+'</div></div>');
  save();
}
function intro(){
  const c=chapters[level];
  draw('intro',nav('返回航线')+'<div class="column chapter"><div class="kicker">第 '+roman[level]+' 封信　 /　'+c[1]+'</div><h1>'+stage().name+'</h1>'+
    '<div class="letter"><p>'+c[2]+'</p><p>「'+c[3]+'」</p></div><h3>'+icon(c[7])+stage().boss+'<small>'+stage().trait+'</small></h3><p>'+stage().intro+'</p>'+
    go('fight','迎战')+'<div class="subkey">'+roles[role].name+'　 /　'+difficulty()+'</div></div>','intro');
}
function showDialog(title,html,cl=''){
  clearPreview();
  modal.className=cl;
  modal.innerHTML='<div class="dhead"><h2 id="dialogTitle">'+title+'</h2>'+btn('close','×','times','aria-label="关闭"')+'</div><div class="inner">'+html+'</div>';
  if(!modal.open)modal.showModal();
  modal.scrollTop=0;modal.querySelector('.times').focus({preventScroll:true});
}
function settings(){
  const toggle=(key,name,note)=>btn('option','<span>'+name+'<small>'+note+'</small></span><i class="'+(opts[key]?'checked':'')+'"></i>','option','data-key="'+key+'" aria-pressed="'+!!opts[key]+'"');
  showDialog('游戏设置',toggle('audio','环境与音效','海浪、出牌、撞击与技能反馈')+toggle('low','节能渲染','限制帧率与场景分辨率')+toggle('still','减弱动态效果','关闭镜头晃动、待机动画，缩短出牌时间')+
    '<div class="dialogBtns">'+btn('full','切换全屏　F11','outline')+btn('rules','战斗手册','outline')+btn('license','组件许可','link')+'</div>');
}
function help(){
  const entries=[['五境航线','五关均可直接挑战，胜利后可前往下一境。每关恢复生命、重置牌组和任务。风暴模式提高首领生命和每击伤害。'],
    ['准备出牌','每回合补充 3 点能量，抽 5 张。护甲与削弱抵挡本次行动，结束回合后清空。剩余手牌进入弃牌堆，牌库耗尽时重洗。'],
    ['首领意图','右侧显示本次攻击、反制条件和下回合预告。悬停在牌、技能或结束回合按钮上，可预览此刻结算的结果。削弱对每击生效，最低 1 点。第 9 回合起每多一回合，首领每击再加 1。'],
    ['三封委托','每战可免费抽三次任务，不放回。从抽取后开始计数，完成自动领取。任务栏可打开看明细。'],
    ['职业技能','不消耗能量，每三回合冷却一次。卡面大字数值已经计入当前加成，条件说明无需二次相加。'],
    ...Object.values(roles).map(r=>[r.name,r.resource]),
    ['键盘操作','数字键 1–9 出牌，Q 抽任务，E 发动技能，空格结束回合，Esc 暂停或返回，F11 全屏。进度自动保存在本机。']];
  showDialog('战斗手册',entries.map(([k,x])=>'<p><b>'+k+'</b>　'+x+'</p>').join(''));
}
function book(filter=role) {
  const pool=[...new Set(roles[filter].deck)];
  showDialog('卡牌图鉴','<div class="tabs">'+names.map((id,i)=>btn('tab',roles[id].name,id===filter?'on':'','data-i="'+i+'"')).join('')+'</div>'+
    '<p>'+roles[filter].resource+'　牌组共 '+roles[filter].deck.length+' 张，含 10 种专属牌、4 种通用牌。</p><div class="catalog">'+
    pool.map(k=>face(k,null,null,roles[filter].deck.filter(i=>i===k).length)).join('')+'</div>','wide');
}
function face(key,uid,index,count=1){
  const c=cards[key],staticCard=uid===null,text=staticCard?Mist.describe(key):game.describe(key);
  const lines=text.split('\n').map((s,i,arr)=>'<span class="'+((c.scaling||c.spend)&&i===arr.length-1?'desc':'')+'">'+s.replace(/[+−]?\d+/g,'<b>$&</b>')+'</span>').join('');
  const symbol=['attack','guard','magic'].indexOf(c.kind);
  const kind=['攻击','防御','秘术'][symbol];
  const tag=staticCard?'div':'button';
  return '<'+tag+' class="card '+c.kind+(!staticCard&&game.energy<c.cost?' dim':'')+'" '+
    (staticCard?'':'data-act="card" data-uid="'+uid+'" aria-disabled="'+(game.energy<c.cost)+'" aria-label="'+c.name+'，'+c.cost+'能量，'+text.replaceAll('\n','，')+'"')+'>'+
    '<div class="inlay"></div><i class="cost"><b>'+c.cost+'</b></i><div class="cardArt"><i></i>'+icon(c.icon)+'</div><strong>'+c.name+'</strong>'+
    '<div class="lines">'+lines+'</div><span class="cardfoot">'+(c.owner==='all'?'通用':roles[c.owner].name.slice(-2))+' · '+kind+
    (staticCard?count>1?' ×'+count:'':index<9?'<kbd>'+(index+1)+'</kbd>':'')+'</span></'+tag+'>';
}
function pile(which){
  const stack=game[which],keys=[...new Set(stack.map(i=>i.key))].sort((a,b)=>cards[a].art-cards[b].art);
  showDialog((which==='deck'?'抽牌堆':'弃牌堆')+'　'+stack.length,stack.length?'<p>按牌型归类，不代表抽取顺序。以下为基础数值。</p><div class="catalog">'+keys.map(k=>face(k,null,null,stack.filter(c=>c.key===k).length)).join('')+'</div>':'<p>这里暂时没有牌。</p>','wide');
}
function pause(){
  showDialog('暂停航行','<p>'+stage().name+'　/　'+difficulty()+'　·　第 '+game.turn+' 回合</p><div class="dialogBtns">'+btn('close','继续战斗','gold')+btn('rules','战斗手册','outline')+btn('settings','设置','outline')+btn('saveQuit','保存并返回主菜单','outline')+'</div>');
}
function taskList(){
  showDialog('战斗任务　'+game.completed+' / 3',game.tasks.map(task=>'<p><b>'+task.title+'　'+(task.done?'✓ 已领取':task.progress+' / '+task.goal)+'</b><br>'+task.objective+'　·　'+task.reward+'</p>').join('')+
    '<p>剩余 '+game.remaining+' 次。免费抽取，完成自动生效。</p>'+(game.remaining?btn('accept','抽取任务','gold'):''));
}
function journal(){
  showDialog('航战记录','<p><b>'+stage().boss+'　·　'+stage().trait+'</b><br>'+stage().intro+'</p><p>'+game.role.resource+'</p>'+history.slice().reverse().map(x=>'<div class="entry">'+x+'</div>').join(''));
}
const log=txt=>{history.push('第 '+game.turn+' 回合　'+txt);if(history.length>65)history.shift();if($('trace'))$('trace').textContent=txt};
function begin(resume=false){
  game=resume?pending:new Battle(role,level,mode);
  history=[];pending=game;save();
  try{window.history.replaceState(null,'','#'+role+'.'+mode+'.resume')}catch{}
  draw('duel','<div class="combat">'+
    '<div class="hud left"><div class="badge">'+icon(roleIcon[game.role.art])+'</div><div class="hpbox"><h3>'+game.role.name+'<b id="life"></b></h3><div class="bar"><i id="hp"></i></div><div class="condition"><b id="block"></b><span id="status"></span></div></div></div>'+
    '<div class="combatNav">'+ib('pause','暂停 Esc','menu')+ib('journal','战斗记录','book')+'<div class="round"><small>'+roman[level]+' · '+stage().name+' · '+difficulty()+'</small><b id="turn"></b></div>'+ib('rules','玩法','compass')+ib('full','全屏 F11','expand')+'</div>'+
    '<div class="hud right"><div class="hpbox"><h3><b id="bossLife"></b>'+stage().boss+'</h3><div class="bar"><i id="bhp"></i></div><div class="condition"><span id="trait"></span></div></div><div class="badge">'+icon(chapters[level][7])+'</div></div>'+
    '<section class="mission"><div id="taskrow"></div><div id="contracts"></div></section>'+
    '<button class="intent" data-act="journal" id="intent"></button><div id="fx"></div><div id="preview" role="status"></div>'+
    '<div class="bottomShade"></div><div class="ribbon" id="trace" data-act="journal"></div>'+
    '<div class="controls"><button data-act="skill" id="skill"></button><div class="power"><div class="orb"><b id="energy"></b></div><div><small>能量</small><span id="gems"></span></div></div></div>'+
    '<div class="piles"><button data-act="deck">'+icon('pile')+' 抽牌堆 <b id="draw"></b></button><button data-act="discard">'+icon('discard')+' 弃牌堆 <b id="spent"></b></button></div>'+
    '<div class="hand" id="hand"></div><div class="finish"><span id="risk"></span>'+btn('end','结束回合 '+icon('next'),'gold','id="endTurn"')+'<small>空格　结束回合</small></div></div>');
  refresh(true);sfx('deal');log(resume?'从上次行动继续':game.stage.intro);
}
function tasksHUD(){
  const g=game;
  $('taskrow').innerHTML=btn(g.remaining?'task':'tasks',icon('letter')+(g.remaining?'抽取任务 <em>'+g.remaining+'/3</em> <kbd>Q</kbd>':'任务详情 '+g.completed+'/3'),'missionTop');
  $('contracts').innerHTML=g.tasks.map(t=>btn('tasks','<i style="width:'+100*t.progress/t.goal+'%"></i><span>'+t.title+'</span><b>'+(t.done?'✓':t.progress+'/'+t.goal)+'</b>','contract'+(t.done?' taken':''),'title="'+t.objective+'　'+t.reward+'"')).join('');
}
function refresh(deal=false){
  const g=game,f=g.forecast;
  const set=(id,v)=>$(id).textContent=v;
  set('life',g.hp+' / '+g.role.hp);set('bossLife',g.enemy+' / '+g.enemyMax);
  $('hp').style.width=100*g.hp/g.role.hp+'%';$('bhp').style.width=100*g.enemy/g.enemyMax+'%';
  $('block').innerHTML=icon('shield')+' '+g.block;
  set('status',g.statusText);set('trait',g.traitText+(g.weaken?' · 削弱 '+g.weaken:''));
  set('turn',g.phase==='player'?'第 '+g.turn+' 回合':g.phase==='next'?'首领行动':'战斗结束');
  set('draw',g.deck.length);set('spent',g.discard.length);set('energy',g.energy);
  $('gems').innerHTML=Array.from({length:Math.max(g.energy,g.maxEnergy)},(_,i)=>'<i class="'+(i<g.energy?'on':'')+'"></i>').join('');
  $('intent').innerHTML='<div>'+icon('sword')+f.name+'<b>'+f.attack+(f.hits>1?' × '+f.hits:'')+'</b></div><span>'+f.text+'</span><small>下回合　'+f.next+'</small>';
  $('intent').classList.toggle('danger',g.enraged||g.turn>8||f.total-g.block>=g.hp);
  const hit=Math.max(0,f.total-g.block);
  $('risk').innerHTML=g.phase!=='player'?'':hit?(hit>=g.hp?'致命伤害 ':'预计损失 ')+icon('heart')+' '+hit:'完全格挡';
  $('risk').className=hit?'hurt':'safe';
  $('skill').innerHTML=icon(roleIcon[g.role.art])+'<div><b>'+g.role.skill+'</b>'+(g.cooldown?' 冷却 '+g.cooldown:' <kbd>E</kbd>')+'<small>'+g.skillText+'</small></div>';
  $('skill').disabled=!!g.cooldown;$('endTurn').classList.toggle('ready',!g.hand.some(c=>cards[c.key].cost<=g.energy));
  tasksHUD();
  const hand=$('hand'),n=g.hand.length;
  hand.style.setProperty('--count',n);
  if(!n)hand.innerHTML='<span class="empty">手牌已空</span>';
  else hand.innerHTML=g.hand.map(({key,uid},i)=>face(key,uid,i)).join('');
  hand.classList.toggle('dealing',deal);
  hand.querySelectorAll('.card').forEach((c,i)=>{
    const pos=i-(n-1)*.5;
    c.style.setProperty('--offset',pos);
    c.style.setProperty('--tilt',pos*Math.min(3.2,15/n)+'deg');
    c.style.setProperty('--lift',(pos*pos)*Math.min(2,42/n/n)+'px');
    c.style.setProperty('--delay',i*40+'ms');
    c.style.zIndex=i+1;
  });
  theater.setFlags(g);
}
// Resolve a private copy through the same triggers as live play, including tasks
// and immediate phase changes. Never show the identities of future draws.
const previewTarget='#hand .card, #skill:not(:disabled), #endTurn';
function clearPreview(){
  const el=$('preview');if(el)el.replaceChildren();
}
function preview(button){
  if(!button||page!=='duel'||busy||moving||modal.open||game.phase!=='player')return;
  const box=$('preview'),trial=Battle.restore(JSON.stringify(game));
  const pass=button.id==='endTurn';
  const e=pass?null:button.id==='skill'?trial.skill():trial.play(+button.dataset.uid);
  if(!pass&&!e){box.textContent='能量不足';return}
  const effects=pass?[]:[e.damage&&'伤害 '+e.damage,e.blocked&&'鳞甲抵挡 '+e.blocked,
    trial.block>game.block&&'护甲 +'+(trial.block-game.block),trial.hp>game.hp&&'生命 +'+(trial.hp-game.hp),
    e.weaken&&'削弱 '+e.weaken,e.draw&&'抽牌 '+e.draw,e.rewards.length&&'完成任务'].filter(Boolean);
  let future='击败首领';
  if(trial.phase!=='won'){
    const hit=trial.endTurn();
    if(pass)effects.push('首领攻击 '+hit.attack,'格挡 '+hit.absorbed);
    const response=hit.counter?' · 反击 '+hit.counter:hit.drained?' · 吸血 '+hit.drained:'';
    future=trial.phase==='lost'?'回合结束将阵亡':trial.phase==='won'?'反击击败首领':
      (hit.lost?'回合结束损失 '+hit.lost+' 生命':'完全格挡')+response;
  }
  box.innerHTML='<b>'+(pass?'结束回合':e.name)+'</b>'+effects.join(' · ')+
    '<small class="'+(trial.hp<game.hp||trial.phase==='lost'?'warn':'')+'">'+future+'</small>';
}
for(const event of ['pointerover','focusin'])document.addEventListener(event,e=>{
  const button=e.target.closest(previewTarget);
  if(button&&!button.contains(e.relatedTarget))preview(button);
});
for(const event of ['pointerout','focusout'])document.addEventListener(event,e=>{
  const button=e.target.closest(previewTarget);
  if(button&&!button.contains(e.relatedTarget))clearPreview();
});
function bump(s,enemy=false,good=false,lane=0){
  if(!s)return;
  const e=document.createElement('b');e.className='float'+(good?' gain':'');e.style.left=enemy?'72%':'28%';
  e.style.top=37+lane*6+'%';e.textContent=s;$('fx').append(e);setTimeout(()=>e.remove(),960);
}
function prizes(e){
  for(let r of e?.rewards||[]){notify('✦ '+r.title+'　'+r.message,true);history.push(r.title+'　'+r.message)}
}
function task(){
  const t=game.takeTask();if(!t){taskList();return}
  sfx('deal');tasksHUD();save();log(t.title+'　'+t.objective+'，'+t.reward);
  preview(document.querySelector('#hand .card:hover, #skill:hover:not(:disabled), #endTurn:hover'));
  notify(t.objective+'　✦　'+t.reward);
}
function memorize(){
  pending=game.phase==='player'?game:null;
  if(game.phase==='won')mark().add(level);
  save();
}
function lock(v){
  busy=v;document.body.classList.toggle('acting',v);
  if(v)clearPreview();
}
async function play(uid){
  const c=uid!=null?game.hand.find(x=>x.uid===uid):null;
  if(uid!=null&&!c)return;
  if(c&&cards[c.key].cost>game.energy){notify('能量不足');return}
  if(!c&&game.cooldown)return;
  lock(true);
  const e=c?game.play(uid):game.skill();
  if(!e){lock(false);return}
  memorize();
  if(c)document.querySelector('[data-uid="'+uid+'"]')?.classList.add('sent');
  const attacks=!!(e.damage||e.blocked);
  theater.action(true,!attacks,attacks?'#'+roleTint[game.role.art]:0x86ffed);
  sfx(attacks?'hit':'cast');await delay(203);
  const report=[e.damage&&'伤害 '+e.damage,e.blocked&&'鳞甲吸收 '+e.blocked,e.block&&'护甲 +'+e.block,e.draw&&'抽牌 '+e.draw,e.weaken&&'削弱 '+e.weaken,e.heal&&'生命 +'+e.heal,...e.notes].filter(Boolean);
  log(e.name+'　·　'+(report.join('，')||'已生效'));
  if(attacks)bump(e.damage?'−'+e.damage:'格挡',true);
  if(e.block)bump('+'+e.block+' 护甲',false,true);
  if(e.heal)bump('+'+e.heal,false,true,1);
  refresh();prizes(e);
  if(game.phase==='won')return finish();
  await delay(94);lock(false);
}
async function end(){
  lock(true);
  const e=game.endTurn();
  theater.action(false,false,null,e);
  sfx('enemy');await delay(232);
  const summary=e.name+'　·　格挡 '+e.absorbed+'，损失 '+e.lost+' 生命'+(e.notes.length?'，'+e.notes.join('，'):'');
  log(summary);
  bump(e.lost?'−'+e.lost:'格挡',false,!e.lost);
  if(e.counter)bump('−'+e.counter,true);
  if(e.drained)bump('+'+e.drained,true,true);
  refresh();prizes(e);
  if(game.phase!=='next'){memorize();return finish()}
  await delay(540);
  const start=game.nextTurn();
  memorize();refresh(true);prizes(start);sfx('deal');lock(false);
}
async function finish(){
  await delay(920);
  const won=game.phase==='won',last=level===4,all=mark().size===5;
  const title=won?(all&&last?'五境归航':'此境已破'):'折戟雾中';
  $('notes').replaceChildren();
  lock(false);page='result';document.body.classList.add('result');
  if(won)sfx('win');
  screen.innerHTML='<div class="ending"><div class="kicker">'+stage().name+'　 /　'+game.role.name+'　 /　'+difficulty()+'</div><h1>'+title+'</h1>'+garnish()+
    '<p>'+(won?chapters[level][4]:stage().intro)+'</p><div class="tally">'+
    [['回合',game.turn],['出牌',game.played],['任务',game.completed+'/3'],[won?'剩余生命':'首领生命',won?game.hp:game.enemy]].map(([name,n])=>'<span>'+name+'<b>'+n+'</b></span>').join('')+'</div>'+
    '<div class="dialogBtns">'+(won&&!last?go('next','下一境'):'')+btn('retry',won?'重玩本关':'再次挑战',won&&!last?'outline':'gold')+btn('returnMap','航线','outline')+btn('journal','记录','link')+'</div></div>';
}
async function full(){
  if(bridge)return bridge.postMessage('toggle');
  try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}
  catch{notify('请使用窗口最大化按钮')}
}
async function license(){
  showDialog('组件许可','<p>Three.js　MIT License　© 2010–2023 three.js authors</p><pre id="legal"></pre>');
  const files=['vendor/THREE-LICENSE.txt',...(bridge?['desktop/sdk/LICENSE.txt','desktop/sdk/NOTICE.txt']:[])];
  const el=$('legal');
  try{el.textContent=(await Promise.all(files.map(x=>fetch(x).then(r=>r.text())))).join('\n\n')}
  catch{el.textContent='完整授权文本见游戏目录 vendor/THREE-LICENSE.txt'}
}
const actions={
  map,crew,book:()=>book(),settings,rules:help,license,full,home,pause,journal,tasks:taskList,
  quit:()=>showDialog('退出游戏','<p>当前战斗进度会自动保留。</p><div class="dialogBtns">'+btn('exit','退出','gold')+btn('close','取消','outline')+'</div>'),
  exit:()=>bridge?.postMessage('quit'),
  audio:()=>{opts.audio=!opts.audio;sfx();save();home()},
  option:b=>{let k=b.dataset.key;opts[k]=!opts[k];opt();sfx();theater.resize();save();settings()},
  tab:b=>book(names[+b.dataset.i]),close:()=>modal.close(),
  back:()=>{if(page==='map')home();else if(page==='crew')map();else if(page==='intro')travel('index','map')},
  selectStage:b=>{level=+b.dataset.i;map()},selectRole:b=>{role=names[+b.dataset.i];crew()},
  mode:b=>{mode=+b.dataset.i?'hard':'normal';map()},
  resume:()=>voyage(true),
  embark:()=>{if(pending)showDialog('开始新战斗','<p>迎战后会替换 '+pending.stage.name+' 第 '+pending.turn+' 回合的存档。</p><div class="dialogBtns">'+btn('replace','继续出发','gold')+btn('close','取消','outline')+'</div>');else voyage()},
  replace:()=>{modal.close();voyage()},fight:()=>begin(),retry:()=>begin(),
  next:()=>{++level;voyage()},returnMap:()=>travel('index','map'),saveQuit:()=>{modal.close();travel('index')},
  task,accept:()=>{modal.close();task()},skill:()=>play(null),card:b=>play(+b.dataset.uid),end,
  deck:()=>pile('deck'),discard:()=>pile('discard')
};
function act(a,b){
  if(busy||moving||!Object.hasOwn(actions,a))return;
  if(!['skill','card','end','task','accept','option','audio'].includes(a))sfx();
  actions[a](b);
}
document.addEventListener('click',e=>{
  if(e.target===modal){
    const r=modal.getBoundingClientRect();
    if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)modal.close();
  }
  const b=e.target.closest('[data-act]');if(b&&!b.disabled)act(b.dataset.act,b);
});
document.addEventListener('keydown',e=>{
  if(e.code==='Space'&&page==='duel'&&!modal.open)e.preventDefault();
  if(e.repeat||e.ctrlKey||e.metaKey||e.altKey||e.isComposing)return;
  if(e.key==='F11'){e.preventDefault();full();return}
  if(modal.open||moving||busy)return;
  if(e.key==='Escape'){
    e.preventDefault();
    if(page==='duel')act('pause');
    else if(page==='home'&&bridge)bridge.postMessage('exitFull');
    else if(page==='result')act('returnMap');
    else act('back');
    return;
  }
  const dir=['ArrowDown','ArrowRight'].includes(e.key)?1:['ArrowUp','ArrowLeft'].includes(e.key)?-1:0;
  if(dir){
    e.preventDefault();
    if(page==='home'){
      const list=$all('.item'),idx=list.indexOf(document.querySelector('.picked'));
      bindList('.item',(idx+dir+list.length)%list.length);
    }else if(page==='map'){level=(level+5+dir)%5;map()}
    else if(page==='crew'){role=names[(names.indexOf(role)+dir+3)%3];crew()}
    return;
  }
  if(e.key==='Enter'&&!e.target.closest('button')){
    const primary=document.querySelector(page==='home'?'.picked':'.gold');primary?.click();return;
  }
  if(page!=='duel')return;
  if(e.code==='Space'){e.preventDefault();act('end')}
  if(e.code==='KeyQ')act('task');
  if(e.code==='KeyE')act('skill');
  if(/^[1-9]$/.test(e.key)){
    const node=$all('#hand .card')[Number(e.key)-1];
    if(node)act('card',node);
  }
});
if(bridge)bridge.addEventListener('message',e=>{if(e.data==='fullscreen'||e.data==='windowed')theater.resize()});
if(here<0){if(params[0]==='map')map();else home()}
else if(params[2]==='resume'&&pending&&pending.level===level&&pending.id===role&&pending.mode===mode)begin(true);
else intro();
})();
