let currentPage=1, pageSignature='', renderVersion=0, readingMode='events', trackingOnly=false, dossierRequest=0;
const dossierCache=new Map(), storyReports=new Map();
const PAGE_SIZE=30;
const $ = s => document.querySelector(s);
const categories = ['全部','国际政治','科技与 AI','经济与投资','科学与探索','环境与气候','社会与文化'];
const mapping = {international:'国际政治',regional:'国际政治',diplomacy:'国际政治',technology:'科技与 AI',ai:'科技与 AI',economy:'经济与投资',macro:'经济与投资',disclosure:'经济与投资',science:'科学与探索',climate:'环境与气候',society:'社会与文化'};
let health=[],socialStatus={},socialPosts=[],focusOnly=false,savedArticles={};
try{savedArticles=JSON.parse(localStorage.getItem('larrytoday-saved-articles')||'{}');}catch{}
let edition = {articles:[]}, sources = [], category = '全部', savedOnly = false, directory = false, saved = new Set();
try { saved = new Set(JSON.parse(localStorage.getItem('larrytoday-saved') || '[]')); } catch {}
const esc = v => String(v ?? '').replace(/[&<>"']/g, c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const safe = u => {try {const v=new URL(u); return ['http:','https:'].includes(v.protocol)?esc(v.href):'#';}catch{return '#';}};
let indexedRows=null, articleIndex=new Map(), sourceIndex=new Map();
function indexRows(){if(indexedRows!==edition.articles){indexedRows=edition.articles;articleIndex=new Map(indexedRows.map(a=>[a.id,a]));sourceIndex=new Map(indexedRows.map(a=>[a.source_id,a.source_name||a.source_id]));}}
function rowById(id){indexRows();return articleIndex.get(id);}
const name = id => {indexRows();return sourceIndex.get(id)||sources.find(s=>s.id===id)?.name||id;};
const date = v => v ? new Date(v).toLocaleString('zh-CN',{timeZone:'Asia/Shanghai',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hour12:false}) : '发布时间未提供';
const link = a => `<a href="${safe(a.url)}" target="_blank" rel="noopener noreferrer">${esc(a.title_zh||a.title)}</a>`;
const kicker = a => `<div class="kicker theme-${themes[a.category]?.[0]||'world'}">${esc(a.category)}</div>`;
const themes = {
  '全部': ['world','A WORLD IN MOTION','地球上的每一天','从纷繁的新闻中，寻找世界的脉络。'],
  '国际政治': ['politics','ACROSS THE BORDERS','疆界之外，世界之内','观察地缘格局，也看见格局中的人。'],
  '科技与 AI': ['technology','THE NEXT POSSIBILITY','计算未来的可能','在技术的加速中，理解改变的方向。'],
  '经济与投资': ['economy','THE SHAPE OF VALUE','理解价值的流向','透过数据与市场，阅读经济的温度。'],
  '科学与探索': ['science','BEYOND THE KNOWN','向未知，再进一步','让证据引路，让好奇心继续远行。'],
  '环境与气候': ['climate','ONE SHARED PLANET','同一颗星球','关注地球的变化，与我们生活的联系。'],
  '社会与文化': ['culture','THE HUMAN MOSAIC','看见万种生活','在不同的声音中，理解人的丰富。']
};
// Each section uses the same printing grid, with a different second plate.
function posterGraphic(theme) {
  const plates = {
    world: '<circle cx="410" cy="94" r="109"/>',
    politics: '<path d="M243 -22H482L360 232Z"/><circle cx="466" cy="85" r="63"/>',
    technology: '<path d="M334 0H480V50H527V172H334Z"/><path fill="url(#halftone)" d="M498 0H547V120H498Z"/>',
    economy: '<path d="M330 135V40H373V135H390V10H433V135H450V-20H493V135Z"/>',
    science: '<circle cx="459" cy="68" r="63"/><circle cx="555" cy="110" r="15"/><circle cx="530" cy="176" r="29"/>',
    climate: '<path d="M340 187A175 175 0 0 1 515 12V187Z"/><path fill="url(#hatch)" d="M365 187A175 175 0 0 1 540 12V187Z"/>',
    culture: '<path d="M423 -76L560 60L423 196L287 60Z"/>'
  };
  return `<svg class="print" viewBox="0 0 720 300" aria-hidden="true">
    <path fill="url(#paper-grid)" d="M113 0H647V300H113Z"/>
    <circle cx="252" cy="202" r="106" fill="url(#halftone)" opacity=".74"/>
    <g fill="none" stroke="currentColor" stroke-width=".8">
      <circle cx="360" cy="156" r="159"/><circle cx="360" cy="156" r="180" stroke-dasharray="2 5"/>
      <path d="M48 300L609 -4M120 130H646M311 -5L411 306"/>
    </g>
    <g class="sun" fill="var(--accent)">${plates[theme]}</g>
    <g class="beam">
      <path d="M-25 328L580 -18H687L82 328Z" fill="var(--accent)"/>
      <path d="M127 320L679 -2H699L147 320Z" fill="currentColor"/>
    </g>
    <g transform="translate(360 154)">
      <use class="globe" href="#earth" transform="rotate(-16) scale(.523)"/>
      <g transform="rotate(-27)">
        <path d="M-114 -27C-337 -14 -172 66 112 45S312 -45 113 -50" stroke="currentColor" stroke-width="1.6" fill="none"/>
        <circle class="satellite" cx="197" cy="28" r="8" fill="currentColor"/>
        <circle cx="-204" cy="3" r="5" fill="currentColor"/>
      </g>
    </g>
    <path class="stripe" d="M112 312L444 119L464 119L132 312Z" fill="var(--accent)"/>
    <path d="M211 300L534 110" stroke="var(--accent)" stroke-width="1.5"/>
    <path d="M70 279L210 199L217 211L77 291Z" fill="currentColor"/>
    <circle cx="209" cy="59" r="15" fill="currentColor"/>
    <circle cx="567" cy="232" r="33" fill="url(#hatch)"/>
    <use href="#cross" x="118" y="130"/><use href="#cross" x="634" y="130"/>
    <use href="#cross" x="270" y="252"/>
  </svg>`;
}

function editionArt(){
  const [theme,caption,title,description]=themes[category];
  const valid=/^\d{4}-\d{2}-\d{2}$/.test(edition.date||'');
  const d=valid?new Date(edition.date+'T12:00:00+08:00'):null;
  const month=d?d.toLocaleDateString('en-US',{month:'short',timeZone:'Asia/Shanghai'}).toUpperCase():'—';
  const day=valid?edition.date.slice(8):'—';
  const year=valid?edition.date.slice(0,4):'待刊';
  const weekday=d?d.toLocaleDateString('en-US',{weekday:'long',timeZone:'Asia/Shanghai'}).toUpperCase():'COMING SOON';
  return `<section class="edition-art theme-${theme}" aria-label="${esc(category)} · ${esc(edition.date||'待刊')} 日报视觉">
    ${posterGraphic(theme)}
    <div class="art-copy">
      <div class="eyebrow">${caption}</div>
      <h1>${title}</h1>
      <p>${description}</p>
    </div>
    <div class="date-poster" aria-hidden="true">
      <div class="poster-month">${month}<span>${year}</span></div>
      <svg class="date-type" viewBox="0 0 200 160" focusable="false">
        <title class="poster-day">${day}</title>
        <g transform="rotate(-30 100 80)">
          <ellipse class="date-orbit" cx="100" cy="80" rx="113" ry="50" pathLength="1"/>
          <circle class="date-point" cx="213" cy="80" r="5.5"/>
        </g>
        ${valid?`<text class="date-tens" x="54" y="122">${day[0]}</text>
        <text class="date-units" x="145" y="153">${day[1]}</text>`:'<text x="100" y="118">—</text>'}
      </svg>
      <div class="poster-weekday">${weekday}</div>
    </div>
  </section>`;
}
function comparisonPanel(a){
  const groups=a._event?.comparison?[a._event.comparison]:(edition.comparisons||[]).filter(g=>g.article_ids.includes(a.id));
  return groups.map(g=>`<details class="comparison"><summary>${esc(g.comparison_type||'多源视角')} <span>${esc(g.title_zh)} ↗</span></summary><div class="comparison-body"><p class="comparison-common">${esc(g.common_ground)}</p>${g.differences.map(d=>{const source=rowById(d.article_id);return source?`<div class="source-perspective"><a href="${safe(source.url)}" target="_blank" rel="noopener noreferrer">${esc(name(source.source_id))} ↗</a><p>${esc(d.focus)}</p></div>`:'';}).join('')}</div></details>`).join('');
}
function geoMark(a){
  const topic={ '国际政治':['Affairs','国际事务'], '科技与 AI':['Tech','科技与智能'], '经济与投资':['Markets','经济与市场'], '科学与探索':['Research','科学研究'], '环境与气候':['Climate','环境与气候'], '社会与文化':['Culture','社会与文化'] };
  let g=a.geography;
  if(!g||g.kind==='unknown'){
    const [code,label]=topic[a.category]||['Topics','专题观察'];
    g={code,label,kind:'topic'};
  }
  if(g.code==='RESEARCH')g={...g,kind:'topic',label:'科学研究'};
  const isCountry=['single','pair'].includes(g.kind);
  const display=isCountry?g.code:String(g.code).toLowerCase().replace(/^[a-z]/,c=>c.toUpperCase());
  const codes=String(display).split(/\s*\/\s*/);
  const labelMarkup=String(g.label).split(' / ').map(label=>`<span>${esc(label)}</span>`).join('<i aria-hidden="true"> / </i>');
  const meaning={single:'单国 · 单圆',pair:'双国 · 双圆交叠',multi:'多国 · 多圆交叠',scope:'区域范围 · 经纬网格',topic:'主题归属 · 菱形'}[g.kind]||'主题归属';
  return `<aside class="geo-mark geo-${esc(g.kind)} ${!isCountry?'geo-word geo-wide':''} ${codes.join('').length>6?'geo-long':''}" aria-label="${g.kind==='topic'?'主题':'报道地域'}：${esc(g.label)}" title="${esc(meaning)}"><div class="geo-composition" aria-hidden="true"><i class="geo-orbit"></i><i class="geo-bar"></i><i class="geo-axis"></i></div><b class="geo-code">${codes.map(c=>`<span>${esc(c)}</span>`).join('')}</b><div class="geo-label">${labelMarkup}</div></aside>`;
}
function eventCard(a,i){
  const e=a._event, members=e.article_ids.map(id=>rowById(id)).filter(Boolean);
  const sourceNames=[...new Set(members.map(r=>name(r.source_id)))];
  const summary=a.summary_zh||a.summary||a.feed_excerpt||a._search||'';
  const developing=e.reporting_days>1;
  const title=esc(e.title||a.title_zh||a.title);
  const story=esc(e.story_id);
  return `<article class="news-row event-card theme-${themes[a.category]?.[0]||'world'}" id="${esc(e.id)}">
    <div class="event-rail">
      <span class="event-number">${String(i+1).padStart(2,'0')}</span>
      ${kicker(a)}
      ${developing?`<span class="event-state">追踪 ${e.reporting_days} 期进展</span>`:''}
    </div>
    <div class="row-story">
      <h3><button class="story-title" data-story="${story}" aria-haspopup="dialog">${title}</button></h3>
      <p class="news-summary">${esc(summary)}</p>
      <div class="event-actions">
        <button class="story-open" data-story="${story}" aria-label="阅读事件：${title}" aria-haspopup="dialog">阅读事件 <span aria-hidden="true">→</span></button>
        <span>${e.article_ids.length} 篇报道${sourceNames.length>1?' · '+sourceNames.length+' 家媒体':''}</span>
      </div>
    </div>
    ${geoMark(e.geography?{...a,geography:e.geography}:a)}
  </article>`;
}
function articleRow(a,i){
  if(readingMode==='events'&&a._event?.story_id)return eventCard(a,i);
  const bilingual=a.title_zh&&(a.title_en||a.title)!==a.title_zh?`<div class="english-title" lang="en">${esc(a.title_en||a.title)}</div>`:'';
  const summary=a.summary_zh||a.summary||a.feed_excerpt||a._search;
  const kind=a.research_status==='preprint'?'预印本':a.content_type;
  const typeTag=kind&&kind!=='新闻'?`<span class="type-tag">${esc(kind)}</span>`:'';
  const geography=readingMode==='events'&&a._event?.geography;
  return `<article class="news-row theme-${themes[a.category]?.[0]||'world'}" id="${esc(a._event?.id||'event-'+a.id)}">
    <div class="row-index">
      <span>${String(i+1).padStart(2,'0')}</span>
      ${kicker(a)}
      <div class="row-source">${esc(name(a.source_id))}</div>
      <time>${date(a.published_at)}</time>
    </div>
    <div class="row-story">
      <h3>${link(a)}</h3>${bilingual}
      ${summary?`<p class="news-summary">${esc(summary)}</p>`:''}
      <div class="tags">
        ${a.id?`<button class="report-save" data-save="${esc(a.id)}">${saved.has(a.id)?'已收藏':'收藏报道'}</button>`:''}
        ${typeTag}${(a.tags||[]).slice(0,3).map(t=>`<span class="reading-tag">${esc(t)}</span>`).join('')}
      </div>
      ${eventSources(a)}${comparisonPanel(a)}
    </div>
    ${geoMark(geography?{...a,geography}:a)}
  </article>`;
}
function locateEvent(row){
  if(!row)return;
  row.scrollIntoView({block:'start',behavior:'instant'});
  row.querySelector?.('h3 button,h3 a')?.focus({preventScroll:true});
  if(typeof matchMedia==='function'&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
    row.animate?.([{backgroundColor:'var(--tint)'},{backgroundColor:'transparent'}],{duration:1250});
  }
}
function readerTransition(){const node=$('#news-view');if(typeof matchMedia==='function'&&!matchMedia('(prefers-reduced-motion: reduce)').matches)node.animate?.([{opacity:.55,transform:'translateY(5px)'},{opacity:1,transform:'translateY(0)'}],{duration:180,easing:'ease-out'});}
let toastTimer;
function notify(t){clearTimeout(toastTimer);$('#toast').textContent=t;$('#toast').style.display='block';toastTimer=setTimeout(()=>$('#toast').style.display='none',2200);}
function matches(a,q){
  if(!q)return true;
  const members=a._event?.article_ids.map(id=>rowById(id)).filter(Boolean)||[a];
  return members.some(r=>`${r.title} ${r.title_zh||''} ${r.title_en||''} ${r.summary_zh||r.summary||r._search||''} ${(r.tags||[]).join(' ')} ${name(r.source_id)}`.toLowerCase().includes(q));
}
function sourceReports(ids){return ids.map(id=>{const r=rowById(id);return r?`<div class="event-source"><b>${esc(name(r.source_id))}</b><time>${date(r.published_at)}</time><p>${link(r)}</p><p class="source-excerpt">${esc(r.summary_zh||r.summary||r._search||'')}</p><button class="report-save" data-save="${esc(r.id)}">${saved.has(r.id)?'已收藏':'收藏报道'}</button></div>`:'';}).join('');}
function eventSources(a){
  const ids=a._event?.article_ids||[];
  if(!ids.length)return '';
  return `<details class="event-sources" data-reports="${esc(JSON.stringify(ids))}"><summary>本期报道 · ${ids.length} 篇 · ${new Set(ids.map(id=>rowById(id)?.source_id)).size} 家来源　展开 ↗</summary><div class="source-contents"></div></details>`;
}
document.addEventListener('toggle',e=>{const node=e.target;if(!node.matches?.('details[data-reports]')||!node.open)return;const slot=node.querySelector('.source-contents');if(!slot.innerHTML)slot.innerHTML=sourceReports(JSON.parse(node.dataset.reports));},true);
function topicLinks(event){return (event.topics||[]).length?`<div class="topic-trail"><span>专题</span>${event.topics.map(t=>`<button data-topic="${esc(t.id)}">${esc(t.title)} ↗</button>`).join('')}</div>`:'';}
function eventGuide(e,summary){
  if(!e.guide||e.editorial_section!=='今日主线')return `<p class="news-summary">${esc(summary)}</p>`;
  const g=e.guide, different=g.origin.article_id!==g.latest.article_id;
  return `<div class="event-guide">${different?`<div><span>事件来由</span><p>${esc(g.origin.text)}</p><a href="${safe(g.origin.url)}" target="_blank" rel="noopener noreferrer">${esc(g.origin.source)} ↗</a></div>`:''}<div><span>${different?'本期进展':'发生了什么'}</span><p>${esc(g.latest.text)}</p></div><div class="guide-importance"><span>关注理由</span><p>${esc(g.importance)}</p></div></div>`;
}
function claimsPanel(event,reports=[]){
  const seen=new Set(), extracted=[];
  for(const r of reports){for(const text of (r.summary_zh||r.feed_excerpt||'').split(/(?<=[。！？])|(?<=\.)\s+/)){if(!seen.has(text)&&/表示|声称|指控|否认|反驳|承认|称|\b(says?|claims?|denies|denied|alleges?)\b/i.test(text)){seen.add(text);extracted.push({text,url:r.url,source:r.source_name||name(r.source_id),kind:/否认|反驳|\b(denies|denied|rejects)\b/i.test(text)?'回应与否认':'报道中的说法'});}}}
  const claims=event?.guide?.claims||extracted.slice(0,4);
  if(!claims.length)return '';
  return `<section class="claims-panel"><div class="evidence-heading"><span>说法与核对</span><h3>谁在说什么</h3></div>${claims.map(c=>`<article><span>${esc(c.kind)}</span><blockquote>${esc(c.text)}</blockquote><a href="${safe(c.url)}" target="_blank" rel="noopener noreferrer">据 ${esc(c.source)} ↗</a></article>`).join('')}<p class="evidence-note">待核对：这些说法是否有独立证据支持？不同来源是否引用同一当事方？</p></section>`;
}
document.addEventListener('click',async e=>{const b=e.target.closest('[data-topic]');if(!b)return;try{await ensureFull();}catch{notify('专题索引暂未加载，请重试');return;}const topic=(edition.topics||[]).find(t=>t.id===b.dataset.topic);if(!topic)return;const ids=new Set(topic.event_ids);showDialog(`<section class="topic-dossier"><span class="eyebrow">THE BIGGER PICTURE</span><h2>${esc(topic.title)}</h2><p>同一主题下的独立事件，各自保留进展与报道。</p>${(edition.events||[]).filter(v=>ids.has(v.id)).map(v=>`<article><span>${esc(v.editorial_section||'本期事件')} · ${v.reporting_days} 期追踪</span><h3><button data-story="${esc(v.story_id)}">${esc(v.title)} ↗</button></h3><p>${esc(v.guide?.latest?.text||rowById(v.lead_id)?._search||rowById(v.lead_id)?.summary_zh||'')}</p></article>`).join('')}</section>`);});
// Plates reference local SVGs only. Match a concrete subject before the broad desk.
const briefPlates=[
  ['security','politics','冲突与安全',/战争|战火|空袭|导弹|核武|袭击|军事|入侵|战场|\b(war|missiles?|attack|invasion)\b/i],
  ['trade','technology','贸易与制裁',/制裁|贸易|关税|供应链|航运|进出口|禁运|出口管制|\b(tariffs?|trade|sanctions|shipping)\b/i],
  ['law','economy','法律与监管',/法院|判决|裁定|被判|起诉|赔偿|罚款|诉讼|反垄断|立法|\b(court|lawsuit|verdict|fined)\b/i],
  ['vote','politics','选举与政局',/选举|投票|竞选|大选|政变|\b(elections?|ballot|vote|coup)\b/i],
  ['health','climate','公共卫生',/疫情|疫苗|病毒|埃博拉|医疗|临床|流行病|\b(health|outbreak|vaccine|pandemic)\b/i],
  ['climate','climate','环境与气候',/气候|地震|洪水|台风|碳排放|山火|\b(climate|earthquake|wildfire)\b/i],
  ['diplomacy','politics','国际外交',/停火|谈判|会谈|外交|峰会|和谈|\b(diplomacy|summit|talks|ceasefire)\b/i],
  ['culture','culture','社会与文化',/抗议|罢工|示威|骚乱|\b(protests?|riots?)\b/i],
  ['tech','technology','科技与 AI',/人工智能|芯片|半导体|大模型|网络安全|\b(ai|chip|cybersecurity)\b/i],
  ['economy','economy','经济与投资',/油价|股市|利率|通胀|央行|降息|加息|\b(inflation|stocks?|central bank)\b/i],
  ['science','science','科学与探索',/航天|太空|卫星|探测器|\b(nasa|spacecraft|satellite)\b/i]
];
function briefPlate(b){
  return briefPlates.find(p=>p[3].test(b.title)) ||
    briefPlates.find(p=>p[1]===themes[b.category]?.[0] && p[2]===b.category) ||
    ['diplomacy','politics',b.category||'国际政治'];
}
function dailyBriefs(){
  const seen=new Set();
  return (edition.briefing||[]).filter(b=>{
    if(!b.event_id||seen.has(b.event_id))return false;
    seen.add(b.event_id);
    return true;
  }).slice(0,3);
}
function morning(){
  const items=dailyBriefs().filter(b=>category==='全部'||b.category===category||
    edition.events?.find(e=>e.id===b.event_id)?.categories?.includes(category));
  if(!items.length)return '';
  const item=(b,i)=>{
    const [plate,theme,topic]=briefPlate(b);
    const s=b.selection||{};
    const signal=s.independent_sources>1?`${s.independent_sources} 家来源关注`:
      s.social_heat>1?`${s.social_heat} 个账号讨论`:s.recent_days>1?`近 3 天 · ${s.recent_days} 期报道`:'';
    const deck=s.reason||b.summary;
    return `<li class="morning-card theme-${theme}">
      <a href="#${esc(b.event_id)}">
        <div class="morning-art" aria-hidden="true">
          <svg width="360" height="144" viewBox="0 0 360 144" preserveAspectRatio="xMidYMid slice">
            <path d="M0 0H360V144H0Z" fill="url(#paper-grid)" opacity=".38"/>
            <use href="#brief-${plate}"/>
            <use href="#cross" x="339" y="19"/>
          </svg>
          <span>0${i+1}</span>
        </div>
        <div class="morning-copy">
          <div class="morning-meta"><b>${esc(topic)}</b>${signal?`<small>${esc(signal)}</small>`:''}<span class="morning-arrow" aria-hidden="true">↘</span></div>
          <h3>${esc(b.title)}</h3>
          ${deck&&deck!==b.title?`<p>${esc(deck)}</p>`:''}
        </div>
      </a>
    </li>`;
  };
  return `<section class="morning" aria-label="晨读提要">
    <div class="morning-heading"><h2>晨读提要</h2><span lang="en">MORNING BRIEF</span></div>
    <ol class="morning-grid">${items.map(item).join('')}</ol>
  </section>`;
}

function supplements(q){
  const rows=(edition.background_events||[]).map(e=>({...rowById(e.lead_id),_event:e})).filter(a=>(category==='全部'||a.category===category)&&matches(a,q));
  let html=rows.length?`<details class="background-reading"><summary>背景阅读 · ${rows.length} 条 <small>早于本期窗口，帮助理解持续议题</small></summary>${rows.map(articleRow).join('')}</details>`:'';
  if(category==='科技与 AI'){
    const cutoff=edition.window?Date.parse(edition.window.end):Date.now();
    const posts=(edition.social_posts||[]).filter(p=>Date.parse(p.published_at)<cutoff&&Date.parse(p.published_at)>=cutoff-86400000&&matches(p,q));
    html+=`<section class="voices"><h2>业界声音 <span>VOICES & IDEAS</span></h2>${posts.length?posts.map(articleRow).join(''):`<p>本期暂无符合时间窗口的作者通讯或社交平台发言。${socialStatus.configured?'可在服务端观察名单配置账号。':'X 尚未配置访问凭证；不会以转述冒充原始发言。'}</p>`}</section>`;
  }
  return html;
}
function sourceState(id){
  const feeds=health.filter(h=>h.source_id===id);
  if(!feeds.length)return '<p class="source-state">目录收录 · 尚未接入</p>';
  const states={available:'可用',empty:'订阅可用 · 本轮暂无更新',unavailable:'暂不可用',stale:'订阅已过时',date_only:'仅日期，无精确时间',disabled:'未启用'};
  const count=(edition.articles||[]).filter(a=>a.source_id===id&&a.section!=='背景阅读').length;
  return `<p class="source-state">${feeds.map(f=>esc(states[f.state]||f.state)).filter((v,i,a)=>a.indexOf(v)===i).join(' / ')} · 本期 ${count} 篇</p><p class="ai-note">最近成功：${date(feeds.map(f=>f.last_success).filter(Boolean).sort().pop())}</p>`;
}
function healthSummary(){
  const available=health.filter(h=>h.state==='available');
  const regions=edition.coverage?.regions||{};
  return `<div class="health-summary"><p>${health.length} 个配置入口 · ${new Set(available.map(h=>h.source_id)).size} 家来源有可用精确日期订阅 · ${health.filter(h=>h.state==='stale').length} 个过时入口</p><p>本期来源地区：${Object.entries(regions).map(([r,n])=>esc(r)+' '+n).join(' / ')||'旧版暂无统计'}</p><p class="ai-note">统计反映接入与收录，不代表独立性或事实核验。X：${socialStatus.configured?'已配置凭证':'未配置凭证'}。</p></div>`;
}
function persistSaved(){localStorage.setItem('larrytoday-saved-articles',JSON.stringify(savedArticles));}
function rememberSaved(){for(const a of edition.articles){if(saved.has(a.id)&&!savedArticles[a.id]&&(!a._chunk||a._loaded))savedArticles[a.id]={...a,_editionDate:edition.date};}try{persistSaved();}catch{}}
async function hydrateSaved(){
  if([...saved].every(id=>savedArticles[id]))return;
  try{const days=await get('api/archive.json');for(const day of days){const n=await get('api/editions/'+day+'.json');for(const a of n.articles){if(saved.has(a.id)&&!savedArticles[a.id]&&(!a._chunk||a._loaded))savedArticles[a.id]={...a,_editionDate:day};}if([...saved].every(id=>savedArticles[id]))break;}persistSaved();}catch{notify('部分旧收藏暂未恢复，可打开对应原刊恢复。');}
}
function resetEdition(){currentPage=1;pageSignature='';directory=false;savedOnly=false;focusOnly=false;category='全部';$('#search').value='';updateEditionLabel();render();}
async function revisionDialog(day){const history=await get('api/revisions/'+day+'.json');showDialog(`<h2>${esc(day)} · 版本记录</h2><p>初版与每次修订分别保存，可随时查阅当时内容。</p>${history.map(h=>`<button class="archive-day" data-rev="${h.revision}" data-date="${day}">${h.revision===1?'初版':'修订 '+h.revision} · ${date(h.published_at)}<br>${esc(h.note)}</button>`).join('')}`);}
$('#focus-button').onclick=()=>{focusOnly=!focusOnly;render();};
$('#latest-button').onclick=async()=>{try{edition=await latestEdition();latestKey=null;resetEdition();}catch{notify('无法读取最新一期');}};
$('#revision-button').onclick=async()=>{try{await revisionDialog(edition.date);}catch{notify('版本记录暂不可用');}};
const chunkRequests=new WeakMap();
async function loadRows(ids, snapshot=edition){
  if(!chunkRequests.has(snapshot))chunkRequests.set(snapshot,new Map());
  const requests=chunkRequests.get(snapshot);
  const paths=[...new Set(snapshot.articles.filter(a=>ids.has(a.id)&&a._chunk&&!a._loaded).map(a=>a._chunk))];
  await Promise.all(paths.map(async path=>{
    if(!requests.has(path))requests.set(path,get(path).catch(error=>{requests.delete(path);throw error;}));
    const rows=await requests.get(path);
    if(!Array.isArray(rows))throw Error('正文块格式错误');
    const byId=new Map(rows.map(a=>[a.id,a]));
    if(snapshot.articles.some(a=>a._chunk===path&&!byId.has(a.id)))throw Error('日报版本已变化，请刷新');
    for(const a of snapshot.articles){if(a._chunk===path&&byId.has(a.id))Object.assign(a,byId.get(a.id),{_loaded:true});}
  }));
}
async function latestEdition(){try{return await get('api/bootstrap.json');}catch{try{return await get('api/reader.json');}catch{return decorateEdition(await get('api/news.json'));}}}
const indexRequests=new WeakMap();
async function ensureFull(snapshot=edition){
  if(!snapshot.partial)return snapshot;
  if(!indexRequests.has(snapshot))indexRequests.set(snapshot,get(snapshot._full_index).then(full=>{if(full.date!==snapshot.date||(full.revision||1)!==(snapshot.revision||1))throw Error('刊期不匹配');if(edition===snapshot)edition=full;return full;}).catch(error=>{indexRequests.delete(snapshot);throw error;}));
  return indexRequests.get(snapshot);
}
async function decorateEdition(value){try{const view=await get('api/event-days/'+value.date+'.json');if((value.revision||1)===(view.revision||1))Object.assign(value,view);}catch{}return value;}
let lastBrief;
async function render(jumpId=null){
  const version=++renderVersion;
  if(edition.partial&&(category!=='全部'||savedOnly||focusOnly||trackingOnly||readingMode!=='events'||$('#search').value.trim()||currentPage>1)){try{await ensureFull();}catch{notify('完整索引暂未加载，请稍后重试');return;}if(version!==renderVersion)return;}
  const signature=JSON.stringify([edition.date,edition.revision,category,savedOnly,focusOnly,directory,readingMode,trackingOnly,$('#search').value]);
  if(signature!==pageSignature){currentPage=1;pageSignature=signature;}
  const nav=$('#categories');
  for(const button of nav.children||[])button.setAttribute('aria-pressed',button.dataset.category===category);
  $('#news-view').hidden=directory;
  $('#sources-view').hidden=!directory;
  const hero=$('#hero');
  hero.hidden=directory;
  $('.cover').hidden=directory;
  const posterKey=JSON.stringify([edition.date,category]);
  if(!directory && hero.dataset.poster!==posterKey){
    hero.innerHTML=editionArt();
    hero.dataset.poster=posterKey;
  }
  $('#sources-button').textContent=directory?'返回日报':'信息源目录';
  $('#reader-menu').open=false;
  const q=$('#search').value.trim().toLowerCase();
  $('#saved-button').setAttribute('aria-pressed',savedOnly);
  $('#article-mode').setAttribute('aria-pressed',readingMode==='articles'&&!savedOnly&&!directory);
  $('#search-clear').hidden=!q;
  $('#reset-filters').hidden=!(q||category!=='全部'||focusOnly);
  $('#focus-button').hidden=directory||savedOnly||readingMode!=='events'||trackingOnly;
  $('#search').placeholder=directory?'搜索信息源名称或地区':'搜索事件、关键词或媒体';
  $('#event-mode').setAttribute('aria-pressed',readingMode==='events'&&!trackingOnly&&!savedOnly&&!directory);$('#tracking-mode').setAttribute('aria-pressed',readingMode==='events'&&trackingOnly&&!savedOnly&&!directory);
  if(directory){
    const filtered=sources.filter(s=>(category==='全部'||(mapping[s.category]||s.category)===category)&&`${s.name} ${s.usage_notes} ${s.coverage_regions.join(' ')}`.toLowerCase().includes(q));
    $('#result-count').textContent=`${filtered.length} 个来源 / 目录共 ${sources.length} 个`;
    $('#source-health-summary').innerHTML=healthSummary();
    $('#source-list').innerHTML=filtered.map(s=>`<article class="source"><small>${esc(mapping[s.category]||s.category||'核验与发现')} / ${esc(s.languages.join(' · '))}</small><h3><a href="${safe(s.url)}" target="_blank" rel="noopener noreferrer">${esc(s.name)} ↗</a></h3><p>${esc(s.usage_notes)}</p><p>${esc(s.coverage_regions.join(' / '))}</p>${sourceState(s.id)}</article>`).join('')||'<p>没有匹配的信息源。</p>';
    return;
  }
  rememberSaved();
  const all=readingMode==='events'&&edition.events?edition.events.map(e=>({...rowById(e.lead_id),_event:e})):edition.articles.filter(a=>a.section!=='背景阅读');
  const pool=savedOnly?Object.values(savedArticles).filter(a=>saved.has(a.id)):all;
  const featured=new Set(dailyBriefs().map(b=>b.article_id));
  const filtered=pool.filter(a=>(category==='全部'||a.category===category||a._event?.categories?.includes(category))&&(!focusOnly||savedOnly||featured.has(a.id)||a._event?.article_ids.some(id=>featured.has(id)))&&(!trackingOnly||readingMode==='articles'||savedOnly||(a._event?.reporting_days||0)>1)&&matches(a,q));
  $('#result-count').textContent=`${edition.partial?edition.event_total:filtered.length} ${savedOnly?'条收藏':readingMode==='events'?'条事件':'篇报道'}${q?' · 搜索“'+$('#search').value.trim()+'”':''}`;
  const showMorning=!q&&!savedOnly&&readingMode==='events'&&!trackingOnly;
  const brief=showMorning?morning():'';
  if(lastBrief!==brief){
    $('#morning').innerHTML=brief;
    lastBrief=brief;
  }
  $('#focus-button').setAttribute('aria-pressed',focusOnly);
  $('#report-index-note').hidden=readingMode!=='articles'||savedOnly;
  $('#list-heading').textContent=savedOnly?'收藏报道':readingMode==='articles'?'逐篇报道':trackingOnly?'持续追踪':'今日事件';
  $('#list-caption').textContent=savedOnly?'BOOKMARKS':readingMode==='articles'?'REPORTS':trackingOnly?'FOLLOW-UP':'DAILY EVENTS';
  const pages=Math.max(1,Math.ceil((edition.partial?edition.event_total:filtered.length)/PAGE_SIZE));
  currentPage=Math.max(1,Math.min(currentPage,pages));
  $('#result-count').textContent+=` · 第 ${currentPage} / ${pages} 页`;
  const start=(currentPage-1)*PAGE_SIZE;
  const visible=filtered.slice(start,start+PAGE_SIZE);
  const ids=new Set(visible.map(a=>a.id));

  $('#articles').setAttribute('aria-busy','true');
  $('#articles').innerHTML=visible.map((a,i)=>(readingMode==='events'&&!savedOnly&&a._event?.editorial_section&&(i===0||visible[i-1]._event?.editorial_section!==a._event.editorial_section)?`<div class="editorial-divider"><span>${esc(a._event.editorial_section)}</span><i></i></div>`:'')+articleRow(a,start+i)).join('');
  if(typeof jumpId==='string')locateEvent(document.getElementById(jumpId));
  if(readingMode!=='events'||!edition.events?.every(e=>e.story_id)){
  try{await loadRows(ids);}catch{if(version===renderVersion){$('#articles').insertAdjacentHTML('beforeend','<p role="alert">部分正文暂未加载，仍可阅读标题和摘要。</p><button data-retry>重新加载</button>');$('#articles').setAttribute('aria-busy','false');}return;}
  if(version!==renderVersion)return;
  $('#articles').setAttribute('aria-busy','false');
  $('#articles').innerHTML=visible.map((a,i)=>articleRow({...a,...(!savedOnly?rowById(a.id):{})},start+i)).join('');
  }
  $('#articles').setAttribute('aria-busy','false');
  let pagination=$('#pagination');
  if(!pagination){pagination=document.createElement('nav');pagination.id='pagination';pagination.setAttribute('aria-label','新闻分页');$('#articles').after(pagination);}
  pagination.innerHTML=`<span>共 ${edition.partial?edition.event_total:filtered.length} 条 · 第 ${currentPage} / ${pages} 页</span><div><button data-page="${currentPage-1}" ${currentPage===1?'disabled':''}>← 上一页</button><label>跳至 <input id="page-number" type="number" min="1" max="${pages}" value="${currentPage}" aria-label="页码"></label><button data-jump="${pages}">前往</button><button data-page="${currentPage+1}" ${currentPage===pages?'disabled':''}>下一页 →</button></div>`;
  $('#supplements').innerHTML=!savedOnly&&!focusOnly?supplements(q):'';
  if(readingMode==='articles'&&!savedOnly&&!focusOnly){
    const backgroundIds=new Set((edition.background_events||[]).filter(e=>category==='全部'||e.category===category).flatMap(e=>e.article_ids));
    loadRows(backgroundIds).then(()=>{if(version===renderVersion)$('#supplements').innerHTML=supplements(q);}).catch(()=>{});
  }
  $('#empty').hidden=filtered.length>0;
  $('#empty').textContent=savedOnly?'此分类下暂无收藏。收藏会在此浏览器保留原刊快照，可跨日期阅读。':'本期没有符合条件的事件。可查看下方背景阅读，或切换分类和关键词。';

}
async function get(url){const r=await fetch(url,{cache:/api\/(chunks|readers)\//.test(url)?'force-cache':'no-cache'});if(!r.ok)throw Error('读取失败');return r.json();}
function showDialog(html){$('#reader-menu').open=false;$('#dialog-content').innerHTML=html;if(!$('#dialog').open)$('#dialog').showModal();$('#dialog').scrollTop=0;}
let latestKey;
function updateEditionLabel(){
  const key=edition.date+'-'+(edition.revision||1);
  if(!latestKey)latestKey=key;
  $('#latest-button').hidden=key===latestKey;
  const day=edition.date?new Date(edition.date+'T12:00:00+08:00'):null;
  const label=day?day.toLocaleDateString('zh-CN',{timeZone:'Asia/Shanghai',year:'numeric',month:'long',day:'numeric',weekday:'long'}).replace('星期','  星期'):'等待首版';
  $('#edition').textContent=label+(edition.revision>1?' · 修订 '+edition.revision:'');
}
$('#categories').innerHTML=categories.map(c=>`<button data-category="${c}" aria-pressed="${c===category}">${c}</button>`).join('');
$('#categories').addEventListener('click',e=>{const b=e.target.closest('[data-category]');if(b){category=b.dataset.category;render().then(()=>readerTransition());}});
let searchTimer;$('#search').addEventListener('input',()=>{clearTimeout(searchTimer);searchTimer=setTimeout(()=>render(),120);});
document.addEventListener('click',e=>{const b=e.target.closest('[data-tag]');if(b){$('#search').value=b.dataset.tag;render();}});
$('#saved-button').onclick=async()=>{savedOnly=!savedOnly;directory=false;category='全部';focusOnly=false;render();if(savedOnly){await hydrateSaved();render();}};
$('#sources-button').onclick=async()=>{directory=!directory;savedOnly=false;render();if(directory){try{await loadAuxiliary();if(directory)render();}catch{notify('信息源目录暂未加载，请稍后重试');}}};
document.addEventListener('click',async e=>{const b=e.target.closest('[data-save]');if(!b)return;const id=b.dataset.save;if(saved.has(id)){saved.delete(id);delete savedArticles[id];}else{try{await loadRows(new Set([id]));}catch{notify('报道暂未加载，请稍后再收藏');return;}saved.add(id);const row=rowById(id)||(edition.social_posts||[]).find(a=>a.id===id)||storyReports.get(id);if(row)savedArticles[id]={...row,_editionDate:edition.date};}try{localStorage.setItem('larrytoday-saved',JSON.stringify([...saved]));persistSaved();notify('收藏已更新 · 原刊快照保存在此浏览器');b.textContent=saved.has(id)?'已收藏':'收藏报道';}catch{notify('浏览器未允许保存，收藏仅本次有效');}render();});

$('#close-dialog').onclick=()=>$('#dialog').close();
$('#help-button').onclick=()=>showDialog('<h2>从事件出发，读懂来龙去脉。</h2><p>今日事件汇集本期进展，持续追踪收录已有跨期报道的事件。点击“阅读事件”查看摘要与报道时间线，展开背景与延伸阅读、各方说法与原始材料了解更多。</p><p>“逐篇报道”按篇查阅各家来源；顶部搜索和版面按钮可筛选本期内容。收藏保存在当前浏览器中。</p><p>原始材料包括机构声明、文件或研究。材料由谁发布、说了什么，与其说法是否成立，是不同的问题。</p>');
$('#archive-button').onclick=async()=>{try{const days=await get('api/archive.json');showDialog(`<h2>往期日报</h2><p>选择日期阅读该期日报。修订说明与各次版本可在“更多 → 本期版本记录”中查看。</p>${days.map(d=>`<button class="archive-day" data-day="${esc(d)}">${esc(d)} <span>阅读本期 ↗</span></button>`).join('')||'<p>尚无已发布日报。</p>'}`);}catch{notify('暂时无法读取往期日报');}};
$('#dialog-content').addEventListener('click',async e=>{const day=e.target.closest('[data-day]');const rev=e.target.closest('[data-rev]');try{if(day){edition=await decorateEdition(await get('api/editions/'+day.dataset.day+'.json'));resetEdition();$('#dialog').close();}if(rev){edition=await decorateEdition(await get('api/revisions/'+rev.dataset.date+'/'+rev.dataset.rev+'.json'));resetEdition();$('#dialog').close();}}catch{notify('该期版本暂时不可用');}});

function expandSearch(open){
  $('#mobile-search').setAttribute('aria-expanded',open);
  if(open)$('#search').focus();
  else $('#mobile-search').focus();
}
$('#mobile-search').onclick=()=>expandSearch($('#mobile-search').getAttribute('aria-expanded')!=='true');
document.addEventListener('keydown',event=>{
  if(event.key==='Escape' && !$('#dialog').open && $('#mobile-search').offsetWidth && $('#mobile-search').getAttribute('aria-expanded')==='true'){
    expandSearch(false);
    return;
  }
  if(event.key!=='/'||event.ctrlKey||event.metaKey||event.altKey||$('#dialog').open||event.target.matches('input,textarea,[contenteditable]'))return;
  event.preventDefault();
  if($('#mobile-search').offsetWidth)expandSearch(true);
  else $('#search').focus();
});
document.addEventListener('scroll',()=>{
  $('.back-top').hidden=window.scrollY<window.innerHeight*.7;
},{passive:true});
latestEdition().then(n=>{edition=n;updateEditionLabel();render();ensureFull(n).catch(()=>{});loadAuxiliary().then(()=>{if(directory)render();else if(!savedOnly&&!focusOnly)$('#supplements').innerHTML=supplements($('#search').value.trim().toLowerCase());}).catch(()=>{});}).catch(()=>{$('#result-count').textContent='日报加载失败，请刷新重试。';$('#empty').hidden=false;$('#empty').textContent='暂时无法连接新闻服务。';});
let auxiliaryPromise;
function loadAuxiliary(){return auxiliaryPromise||(auxiliaryPromise=Promise.all([get('api/sources.json'),get('api/source-health.json').catch(()=>[]),get('api/social-status.json').catch(()=>({})),get('api/social-posts.json').catch(()=>[])]).then(([s,h,ss,sp])=>{sources=s.sources;health=h;socialStatus=ss;socialPosts=sp;}).catch(error=>{auxiliaryPromise=null;throw error;}));}


document.addEventListener('click',async e=>{
  const retry=e.target.closest('[data-retry]');if(retry){render();return;}
  const page=e.target.closest('[data-page]'),jump=e.target.closest('[data-jump]');
  if(page||jump){currentPage=page?Number(page.dataset.page):Math.max(1,Math.min(Number(jump.dataset.jump),Math.trunc(Number($('#page-number').value))||1));await render();$('#articles').scrollIntoView({block:'start'});return;}
  const morningLink=e.target.closest('#morning a[href^="#"]');
  if(morningLink){e.preventDefault();const switched=readingMode!=='events'||trackingOnly;readingMode='events';trackingOnly=false;const id=morningLink.getAttribute('href').slice(1);const existing=document.getElementById(id);if(existing&&!switched){locateEvent(existing);return;}try{await ensureFull();}catch{notify('该事件索引暂未加载，请重试');return;}const events=(edition.events||[]).filter(a=>category==='全部'||a.category===category||a.categories?.includes(category));const at=events.findIndex(a=>a.id===id);if(at<0)return;focusOnly=false;currentPage=Math.floor(at/PAGE_SIZE)+1;pageSignature=JSON.stringify([edition.date,edition.revision,category,savedOnly,focusOnly,directory,readingMode,trackingOnly,$('#search').value]);await render(id);}
});

function enterEvents(tracking=false){readingMode='events';trackingOnly=tracking;savedOnly=false;directory=false;focusOnly=false;render().then(()=>readerTransition());}
$('#event-mode').onclick=()=>enterEvents();
$('#return-events').onclick=()=>enterEvents();
$('#tracking-mode').onclick=()=>enterEvents(true);
$('#article-mode').onclick=()=>{readingMode='articles';trackingOnly=false;savedOnly=false;directory=false;focusOnly=false;render().then(()=>readerTransition());};
async function loadEvidence(story,asOf,request){
  const slot=$('#story-evidence');
  try{
    const data=await get('api/evidence/'+asOf+'.json');
    if(request!==dossierRequest||!$('#dialog').open)return;
    const ids=new Set(story.timeline.filter(p=>p.date<=asOf).flatMap(p=>p.reports.map(r=>r.id)));
    const bundles=(data.events||[]).filter(e=>e.article_ids.some(id=>ids.has(id)));
    const unique=new Map();for(const bundle of bundles)for(const item of bundle.materials||[])unique.set(item.url,item);
    const materials=[...unique.values()];
    if(!bundles.length){slot.innerHTML='';return;}
    slot.innerHTML=`<section class="source-evidence"><div class="evidence-heading"><span>溯源手记</span><h3>回到原始材料</h3></div>${materials.length?materials.map(m=>`<article><span class="material-kind">${esc(m.kind||'机构原始材料')}</span><h4><a href="${safe(m.url)}" target="_blank" rel="noopener noreferrer">${esc(m.title)} ↗</a></h4><p>${esc(m.publisher)} · ${esc(m.status==='retrieved'?'页面已读取':'已收录来源')}</p>${m.excerpt?`<blockquote>${esc(m.excerpt)}</blockquote>`:''}</article>`).join(''):bundles.some(b=>b.status==='retrieval_unavailable')?'<p>本次溯源连接暂不可用，尚不能判断是否存在相关原始材料。</p>':'<p>本次检索尚未找到足够相关的原始材料。</p>'}<p class="evidence-note">机构声明代表发布方立场；页面可访问不等于其中说法已获独立证实。</p></section>`;
  }catch{if(request===dossierRequest)slot.innerHTML='';}
}
let backgroundRequest;
function wikiSearch(query){return 'https://zh.wikipedia.org/w/index.php?search='+encodeURIComponent(query);}
function backgroundPanel(story,asOf,catalog={items:[],countries:{}}){
  const timeline=(story.timeline||[]).filter(p=>p.date<=asOf).slice().sort((a,b)=>b.date.localeCompare(a.date));
  const reports=timeline.flatMap(p=>p.reports), latest=reports[0];
  if(!latest)return '';
  const text=reports.slice(0,12).map(r=>[r.title_zh,r.title,r.title_en].filter(Boolean).join(' ')).join(' ');
  const groups=new Set(), cards=[];
  for(const item of catalog.items||[]){
    if(item.group&&groups.has(item.group))continue;
    if(item.country&&!reports.some(r=>r.geography?.countries?.includes(item.country)))continue;
    const research=item.research&&reports.some(r=>r.research_status==='preprint'||/^https:\/\/(?:www\.)?arxiv\.org\//.test(r.url||''));
    if(!research&&!new RegExp(item.pattern,'i').test(text))continue;
    if(item.group)groups.add(item.group);
    cards.push(item);if(cards.length===3)break;
  }
  const countries=[...new Set(reports.slice(0,12).flatMap(r=>r.geography?.countries||[]))].filter(c=>catalog.countries?.[c]).slice(0,3);
  const earlier=timeline.filter(p=>p.date<asOf).slice(-1)[0];
  const origin=earlier?.reports?.slice(-1)[0];
  const external=(label,url,kind)=>`<a href="${safe(url)}" target="_blank" rel="noopener noreferrer"><span>${esc(kind)}</span>${esc(label)} ↗</a>`;
  const countryLinks=countries.map(code=>{const country=catalog.countries[code],profile=catalog.country_profiles?.[code];return `<div><h4>${esc(country)}</h4>${profile?`<p>${esc(profile.body)}</p>`:''}<div class="background-links">${external(country+'：概况与历史',profile?.url||wikiSearch(country),profile?'维基百科 · 英文':'百科检索')}${/选举|大选|\b(elections?|midterms?)\b/i.test(text)?external(country+'：选举制度与历史',wikiSearch(country+' 选举'),'百科检索'):''}</div></div>`;}).join('');
  const keyword=(latest.tags||[]).find(t=>!['国际事务','科技观察','经济观察','科学研究','环境观察','社会文化','专题观察'].includes(t));
  const query=keyword||latest.title_zh||latest.title||story.title;
  return `<section class="event-background"><div class="background-heading"><span class="background-symbol" aria-hidden="true">↳</span><div><span class="eyebrow">BEFORE THE HEADLINE</span><h3>读懂这件事</h3><p>背景 · 制度 · 来路</p></div></div>${origin?`<article class="background-origin"><span>本报较早的记录 · ${esc(earlier.date)}</span><h4>${esc(origin.title_zh||origin.title)}</h4><p>${esc(origin.summary_zh||origin.feed_excerpt||'')}</p>${external(origin.source_name||name(origin.source_id),origin.url,'此前报道')}</article>`:''}${cards.map(c=>`<article class="background-card"><h4>${esc(c.title)}</h4><p>${esc(c.body)}</p><div class="background-links">${c.links.map(l=>external(l.label,l.url,l.kind)).join('')}</div></article>`).join('')}${countryLinks?`<details class="background-countries"><summary>认识报道中的国家 <span>${countries.map(c=>esc(catalog.countries[c])).join(' / ')} ＋</span></summary>${countryLinks}</details>`:''}<div class="background-further"><span>${cards.length?'继续了解':'从这里了解背景'}</span><p>${cards.length?'可结合基础介绍与本期报道，分别了解长期背景和最新进展。':'尚无匹配的专题背景简介。可先检索相关概念，再结合来源报道阅读；检索入口不代表已找到对应词条。'}</p>${external(query,wikiSearch(query),'百科检索')}</div><p class="background-date">基础资料整理：${esc(catalog.reviewed_at||'待更新')} · 外部页面可能持续修订</p></section>`;
}
async function loadBackground(story,asOf,request){
  const slot=$('#story-background');
  if(!backgroundRequest)backgroundRequest=get('api/background-context.json').catch(error=>{backgroundRequest=null;throw error;});
  let catalog;
  try{catalog=await backgroundRequest;}catch{catalog={items:[],countries:{}};}
  if(request!==dossierRequest||!$('#dialog').open)return;
  slot.innerHTML=backgroundPanel(story,asOf,catalog);
}
async function openStory(id){
  if(!/^story-[a-f0-9]{16}$/.test(id))return;
  const request=++dossierRequest, asOf=edition.date;
  showDialog('<div class="dossier-loading">正在翻阅事件档案…</div>');
  try{
    const local=(edition.events||[]).find(e=>e.story_id===id);
    let story;
    if(local?.total_reports===1&&!local.relation_count){
      const sourceEdition=edition;
      await loadRows(new Set(local.article_ids),sourceEdition);
      story={id,title:local.title,first_seen:local.first_seen,timeline:[{date:sourceEdition.date,reports:sourceEdition.articles.filter(r=>local.article_ids.includes(r.id))}],relations:[]};
    }else{
      if(!dossierCache.has(id))dossierCache.set(id,get('api/events/'+id+'.json').catch(error=>{dossierCache.delete(id);throw error;}));
      story=await dossierCache.get(id);
    }
    if(request!==dossierRequest||!$('#dialog').open)return;
    const timeline=story.timeline.filter(p=>p.date<=asOf);
    const reports=timeline.flatMap(p=>p.reports);
    for(const r of reports)storyReports.set(r.id,r);
    const latest=timeline[0]?.reports[0];
    const related=(story.relations||[]).filter(r=>r.date<=asOf);
    const report=r=>`<div class="dossier-report"><div class="dossier-source"><span>${esc(r.source_name||name(r.source_id))}</span><time>${date(r.published_at)}</time></div><h4>${link(r)}</h4>${r.title_zh&&r.title!==r.title_zh?`<p class="dossier-original">${esc(r.title)}</p>`:''}<p>${esc(r.summary_zh||r.feed_excerpt||'')}</p><button class="report-save" data-save="${esc(r.id)}">${saved.has(r.id)?'已收藏':'收藏报道'}</button></div>`;
    $('#dialog-content').innerHTML=`<section class="event-dossier theme-${themes[latest?.category]?.[0]||'world'}"><div class="dossier-heading"><span class="eyebrow">THE DEVELOPING STORY</span><h2>${esc(local?.title||story.title)}</h2><div class="dossier-stats"><span><b>${timeline.length}</b> 期追踪</span><span><b>${reports.length}</b> 篇报道</span><span>${esc(story.first_seen)}${story.first_seen!==(timeline[0]?.date||asOf)?' — '+esc(timeline[0]?.date||asOf):''}</span></div></div><p class="dossier-lead">${esc(latest?.summary_zh||latest?.feed_excerpt||'')}</p>${local?topicLinks(local):''}<details class="dossier-disclosure"><summary>背景与延伸阅读 <span>＋</span></summary><div id="story-background"><p class="background-loading">正在翻阅背景资料…</p></div></details><details class="dossier-disclosure"><summary>各方说法与原始材料 <span>＋</span></summary>${claimsPanel(local,reports)}<div id="story-evidence"></div></details><h3 class="timeline-title">报道与时间线</h3><p class="dossier-caption">按刊期整理各来源报道，保留不同说法与报道时间。</p><div class="event-timeline">${timeline.map((p,i)=>`<details class="timeline-day" ${i===0?'open':''}><summary><time>${esc(p.date)}</time><span>${p.reports.length} 篇报道</span><b>＋</b></summary>${p.reports.map(report).join('')}</details>`).join('')}</div>${related.length?`<section class="event-connections"><h3>事件之间</h3>${related.map(r=>`<article><button data-story="${esc(r.target)}">${esc(r.title)} ↗</button><p class="connection-label">报道中的关联线索</p><blockquote>${esc(r.evidence)}</blockquote><a href="${safe(r.url)}" target="_blank" rel="noopener noreferrer">${esc(r.source_name)} · ${esc(r.date)} ↗</a></article>`).join('')}</section>`:''}</section>`;
    loadBackground(story,asOf,request);
    loadEvidence(story,asOf,request);
  }catch{if(request===dossierRequest&&$('#dialog').open)$('#dialog-content').innerHTML=`<h2>事件档案暂未加载</h2><p>可返回日报，在“逐篇报道”中查阅各家来源。</p><button data-story="${esc(id)}">重新读取档案</button>`;}
}
document.addEventListener('click',e=>{const button=e.target.closest('[data-story]');if(button)openStory(button.dataset.story);});

$('#search-form').addEventListener('submit',async event=>{event.preventDefault();clearTimeout(searchTimer);await render();$(directory?'#source-list':'#articles').scrollIntoView({block:'start',behavior:'instant'});readerTransition();});
$('#search-clear').onclick=()=>{$('#search').value='';render();$('#search').focus();};
$('#reset-filters').onclick=()=>{category='全部';focusOnly=false;$('#search').value='';render().then(()=>readerTransition());};
document.addEventListener('click',event=>{const menu=$('#reader-menu');if(menu.open&&!event.target.closest('#reader-menu'))menu.open=false;});
document.addEventListener('keydown',event=>{if(event.key==='Escape')$('#reader-menu').open=false;});
