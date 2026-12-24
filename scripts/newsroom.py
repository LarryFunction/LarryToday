"""Content-led topics, grounded tags and explainable morning selection."""
import re
from collections import Counter, defaultdict

TOPICS = [
 ('桌游', '社会与文化', r'\b(board ?games?|tabletop games?)\b|桌游|桌面游戏'),
 ('体育赛事', '社会与文化', r'\b(football|soccer|formula one|formula 1|grand prix|championship|olympics)\b|世界杯|奥运|足球|篮球|F1'),
 ('影视文化', '社会与文化', r'\b(cinema|film festival|movie|television|novel|museum|concert|music|theatre)\b|电影|电视剧|音乐|博物馆|文学'),
 ('社会生活', '社会与文化', r'\b(school|education|housing|homeless|workers|labour|labor|healthcare)\b|教育|住房|劳动者|养老|医疗服务'),
 ('人工智能', '科技与 AI', r'\b(ai|artificial intelligence|openai|anthropic|llm|chatgpt)\b|人工智能|大模型'),
 ('芯片产业', '科技与 AI', r'\b(semiconductor|chipmaker|nvidia|chip)\b|半导体|芯片'),
 ('网络安全', '科技与 AI', r'\b(cybersecurity|ransomware|data breach)\b|网络安全|数据泄露'),
 ('宏观经济', '经济与投资', r'\b(inflation|central bank|interest rates|gdp|recession)\b|通胀|央行|利率|经济增长|经济衰退'),
 ('金融市场', '经济与投资', r'\b(stock market|bond yields|oil prices|financial market)\b|股市|债券|油价|金融市场'),
 ('贸易政策', '经济与投资', r'\b(tariffs?|trade deal|trade war)\b|关税|贸易协定|贸易战'),
 ('气候变化', '环境与气候', r'\b(climate|carbon emissions|global warming)\b|气候|碳排放|全球变暖'),
 ('生态环境', '环境与气候', r'\b(biodiversity|renewable energy|deforestation|pollution)\b|生物多样性|可再生能源|污染'),
 ('航天探索', '科学与探索', r'\b(nasa|astronomy|spacecraft|galaxy|telescope)\b|航天|天文学|宇宙|望远镜'),
 ('医学研究', '科学与探索', r'\b(clinical trial|vaccine|cancer treatment)\b|临床试验|疫苗|癌症治疗'),
 ('选举政治', '国际政治', r'\b(election|ballot|parliament|presidential|midterms?)\b|选举|议会|投票'),
 ('外交与冲突', '国际政治', r'\b(ceasefire|military strike|invasion|peace talks|diplomacy|sanctions)\b|停火|军事打击|入侵|和谈|外交|制裁'),
]
FALLBACK={'国际政治':'国际事务','科技与 AI':'科技观察','经济与投资':'经济观察','科学与探索':'科学研究','环境与气候':'环境观察','社会与文化':'社会文化'}

def material(row):
    return ' '.join(str(row.get(k) or '') for k in ('title','title_zh','title_en')),' '.join(str(row.get(k) or '') for k in ('feed_excerpt','summary_zh'))

def infer_category(row):
    title,summary=material(row)
    hits=[(3*bool(re.search(pattern,title,re.I))+bool(re.search(pattern,summary,re.I)), -i,category) for i,(_,category,pattern) in enumerate(TOPICS)]
    score,_,category=max(hits)
    return category if score else row.get('category','社会与文化')

def article_tags(row):
    title,summary=material(row)
    existing=row.get('tags') if isinstance(row.get('tags'),list) else []
    tags=[t.strip() for t in existing if isinstance(t,str) and 0<len(t.strip())<=24]
    tags += [label for label,_,pattern in TOPICS if re.search(pattern,title+' '+summary,re.I)]
    tags=list(dict.fromkeys(tags))[:4]
    return tags or [FALLBACK.get(row.get('category'),'专题观察')]

IMPACT=[
 (9,'重大公共安全',r'\b(earthquake|tsunami|pandemic|state of emergency|mass shooting)\b|地震|海啸|大流行|紧急状态|重大伤亡'),
 (8,'战争与外交进展',r'\b(ceasefire|peace deal|invasion|military strike|nuclear|war)\b|停火|和平协议|入侵|战争|核武'),
 (8,'选举与权力变化',r'\b(election|midterms?|president.{0,25}(resign|oust)|coup)\b|选举|政变|总统.{0,8}辞职'),
 (7,'经济政策与系统影响',r'\b(central bank|interest rate|tariff|recession|bank collapse|oil prices)\b|央行|利率|关税|经济衰退|银行倒闭|油价'),
 (7,'公共政策变化',r'\b(supreme court|legislation|law takes effect|nationwide ban|mass layoffs)\b|最高法院|法律生效|全国.{0,8}禁令|大规模裁员'),
 (6,'科技与健康进展',r'\b(clinical trial|vaccine approval|data breach|new.{0,20}(ai model|chip))\b|临床试验|疫苗获批|数据泄露|新一代.{0,8}(模型|芯片)'),
]
STOP=set('the and for with from that this after over says news new into will have been about their more than how why what are was its can could would world'.split())

def terms(row):
    title,_=material(row)
    words=set(re.findall(r'[a-z]{3,}',title.lower()))-STOP
    for run in re.findall(r'[\u4e00-\u9fff]+',title):
        words.update(run[i:i+2] for i in range(len(run)-1))
    return words

def related(a,b):
    shared=a&b
    return len(shared)>=3 and len(shared)/max(1,min(len(a),len(b)))>=.5

# These affect the brief only. The event list retains its own section ordering.
GLOBAL_IMPACT = [
    (10, '国际安全', r'停火|和平协议|核武|导弹袭击|军事同盟|防务条约|战争升级|封锁海峡|\b(ceasefire|peace deal|nuclear weapons?|missile attack|defence pact|blockade)\b'),
    (9, '外交谈判', r'和谈|三方会谈|三方谈判|恢复谈判|断交|恢复邦交|制裁|\b(peace talks|trilateral talks|sanctions|sever ties)\b'),
    (9, '全球经贸', r'贸易协议|贸易战|出口管制|关税|供应链中断|降息|加息|主权违约|\b(trade deal|export controls|tariffs?|rate cut|sovereign default)\b'),
    (8, '公共卫生', r'疫情暴发|疫情蔓延|全球卫生紧急|埃博拉|\b(outbreak|epidemic|ebola)\b'),
    (8, '气候与能源', r'气候协定|减排协议|石油禁运|能源危机|油田.{0,8}袭击|\b(climate accord|oil embargo|energy crisis)\b'),
    (7, '制度与科技', r'反垄断|数据隐私|芯片禁令|人工智能法|全球.{0,8}(故障|中断)|\b(antitrust|global outage|ai act)\b'),
    (6, '社会动向', r'大规模抗议|全国罢工|骚乱|\b(mass protests?|general strike|riots?)\b'),
]
PROGRESS = re.compile(r'达成|签署|通过|获批|宣布|生效|判决|裁定|被判|重启|同意恢复|辞职|升级|实施|\b(signs?|approved?|approves|resigns?|verdict|agrees?|resumes?)\b',re.I)


def match_social_accounts(rows,posts,bounds):
    """Retain only a per-headline count for the issue, including when translation is resumed."""
    from scripts.editorial import timestamp
    start,end=timestamp(bounds['start']),timestamp(bounds['end'])
    originals=[(p['author_id'],terms(p)) for p in posts if p.get('author_id') and
               not p.get('referenced_tweets') and (t:=timestamp(p.get('published_at'))) and start<=t<end]
    if not originals:return
    for row in rows:
        words=terms(row)
        count=len({account for account,headline in originals if related(words,headline)})
        if count:row['x_account_count']=count


def recent_context(day, previous, posts):
    """Use the current issue's voices and the two preceding calendar days, never future editions."""
    from datetime import date
    history=[]
    voices=list(posts)
    for edition in previous:
        age=(date.fromisoformat(day)-date.fromisoformat(edition['date'])).days
        if 1<=age<=2:
            history.extend((age,r) for r in edition.get('articles',[]) if r.get('section')!='背景阅读')
            voices.extend(edition.get('social_posts',[]))
    # The archive also includes newsletters. Only original account posts count here.
    return history,[p for p in voices if p.get('author_id') and not p.get('referenced_tweets')]


def source_family(r):
    return r.get('upstream_agency') or r.get('publisher_family') or r['source_id']


def different_countries(a,b):
    first=set((a.get('geography') or {}).get('countries',[]))
    second=set((b.get('geography') or {}).get('countries',[]))
    return bool(first and second and first.isdisjoint(second))


def select_briefing(rows, events, limit=3, context=((),())):
    """Rank concrete events independently of feed order. Similarity affects attention, never grouping."""
    history,posts=context
    by_id={r['id']:r for r in rows}
    words={i:terms(r) for i,r in by_id.items()}
    # Inverted index keeps comparisons local even on high-volume days.
    index=defaultdict(list)
    for age,row in [(0,r) for r in rows]+list(history)+[(-1,p) for p in posts]:
        ts=terms(row) if age else words[row['id']]
        entry=(age,row,ts)
        for word in ts:
            index[word].append(entry)

    candidates=[]
    for event in events:
        lead=by_id.get(event['lead_id'])
        if not lead:continue
        members=[by_id[i] for i in event['article_ids'] if i in by_id]
        current={source_family(r) for r in members}
        past=set()
        authors=set()
        # Counts across headlines or days may refer to the same account. Never add them.
        peak=max((r.get('x_account_count',0) for r in members),default=0)
        days=set()
        seen=set()
        for r in members:
            ts=words[r['id']]
            for word in ts:
                for age,other,other_terms in index[word]:
                    key=(r['id'],age,other['id'])
                    if key in seen:continue
                    seen.add(key)
                    if not related(ts,other_terms) or different_countries(r,other):continue
                    if age<0:authors.add(other['author_id'])
                    elif age:
                        days.add(age)
                        peak=max(peak,other.get('x_account_count',0))
                        past.add(source_family(other))
                    else:current.add(source_family(other))

        title,_=material(lead)
        score,label=max(((w,label) for w,label,pattern in IMPACT+GLOBAL_IMPACT
                         if re.search(pattern,title,re.I)),default=(1,'本期观察'))
        if PROGRESS.search(title):score+=2
        if lead.get('content_type') in ('评测','评论','观点','消费推荐') or lead.get('research_status')=='preprint':score-=6
        if re.search(r'\b(board ?game|puzzle|horoscope|quiz|shopping|bounty|anniversary|retrospective|war remnants|world war)\b|桌游|谜题|星座|优惠|漏洞赏金|战争遗留|战争爆炸物|二战|回顾|周年|纪念',title,re.I):score-=8
        # Distinct sources matter more than repetition. Cap each channel separately.
        score+=min(10,2*(len(current)-1))+min(4,len(days)+len(past-current))
        attention=max(peak,len(authors))
        score+=min(10,2*attention)
        picks=[r.get('editorial_pick') or {} for r in members]
        pick=min((p for p in picks if p.get('basis')=='ai_shortlist' and
                  type(p.get('order')) is int and 0<=p['order']<3),key=lambda p:p['order'],default={})
        if pick:score+=14-2*pick['order']
        reason={'impact':label,'independent_sources':len(current),'recent_days':1+len(days),
                'social_heat':attention or 'unavailable','basis':'ai_shortlist' if pick else 'local'}
        if pick:reason['reason']=pick.get('reason')
        candidates.append((lead,reason,score,[words[r['id']] for r in members]))

    selected=[]
    publishers=Counter()
    impacts=Counter()
    regions=[]
    while candidates and len(selected)<limit:
        def adjusted(item):
            row,reason,score,_=item
            countries=set((row.get('geography') or {}).get('countries',[]))
            overlap=any(len(countries&other)>=2 and len(countries&other)>=.6*len(countries|other) for other in regions)
            return (score-5*overlap-publishers[source_family(row)]-impacts[reason['impact']]*1.5,
                    row.get('published_at') or '',row['id'])
        winner=max(candidates,key=adjusted)
        row,reason,_,signatures=winner
        selected.append((row,reason))
        regions.append(set((row.get('geography') or {}).get('countries',[])))
        publishers[source_family(row)]+=1
        impacts[reason['impact']]+=1
        candidates=[item for item in candidates if item is not winner and
                    (different_countries(row,item[0]) or
                     not any(a and (a==b or related(a,b)) for a in signatures for b in item[3]))]
    return selected


def morning_brief(rows,events,context=((),())):
    by_lead={e['lead_id']:e for e in events}
    result=[]
    for row,reason in select_briefing(rows,events,context=context):
        event=by_lead[row['id']]
        result.append({'event_id':event['id'],'article_id':row['id'],'category':row['category'],
                       'title':event.get('title') or row.get('title_zh') or row['title'],
                       'summary':row.get('summary_zh') or row.get('summary') or row.get('feed_excerpt') or '',
                       'selection':reason})
    return result
