import json
import unittest
from unittest.mock import patch
from scripts.editorial import classify,events
from scripts.newsroom import article_tags,select_briefing
from scripts.ai_news import Client

class NewsroomTests(unittest.TestCase):
    def row(self,id,title,source='one',**kw):
        r={'id':id,'title':title,'category':'国际政治','source_id':source,'url':'https://example.com/world/'+id,'published_at':'2026-11-03T01:00:00Z'}
        r.update(kw);return classify(r)

    def test_board_game_is_culture_without_inventing_country(self):
        r=self.row('game','This legendary board game could take decades to complete')
        self.assertEqual(r['category'],'社会与文化')
        self.assertEqual(r['geography']['code'],'CULTURE')
        self.assertIn('桌游',r['tags'])

    def test_tags_exist_and_preserve_valid_editorial_tags(self):
        r=self.row('a','New OpenAI model',tags=['模型评测','模型评测'])
        self.assertIn('模型评测',r['tags'])
        self.assertIn('人工智能',r['tags'])
        self.assertEqual(len(r['tags']),len(set(r['tags'])))
        self.assertTrue(article_tags(self.row('b','Unclassified report')))

    def test_major_event_beats_routine_research_and_games(self):
        rows=[self.row('a','New paper on language models',source_kind='research',research_status='preprint'),self.row('b','Legendary board game challenge'),self.row('c','Earthquake forces state of emergency')]
        picks=select_briefing(rows,events(rows,[]),1)
        self.assertEqual(picks[0][0]['id'],'c')
        self.assertEqual(picks[0][1]['social_heat'],'unavailable')

    def test_wire_reprints_are_not_independent_attention(self):
        rows=[self.row('a','Central bank announces interest rate cut','one',upstream_agency='wire'),self.row('b','Central bank announces interest rate cut','two',upstream_agency='wire')]
        picks=select_briefing(rows,events(rows,[]))
        self.assertTrue(all(reason['independent_sources']==1 for _,reason in picks))

    def test_ai_morning_requires_known_id_and_literal_evidence(self):
        from scripts.ai_news import choose_morning
        from unittest.mock import Mock
        rows=[self.row('a','Earthquake forces state of emergency')]
        client=Mock()
        client.chat.return_value={'picks':[{'id':'invented','reason':'重要','evidence':'Earthquake'}, {'id':'a','reason':'影响公共安全','evidence':'not in the evidence'}]}
        self.assertEqual(choose_morning(client,rows),0)
        client.chat.return_value={'picks':[{'id':'a','reason':'影响公共安全','evidence':'Earthquake'}]}
        self.assertEqual(choose_morning(client,rows),1)
        self.assertEqual(rows[0]['editorial_pick']['basis'],'ai_shortlist')

    def test_budget_estimate_is_bounded_and_monotonic(self):
        from scripts.budget_model import estimate
        self.assertLess(estimate(200),estimate(1000))
        self.assertEqual(estimate(1036),430000)

    def test_simple_deepseek_request_disables_thinking(self):
        c=Client({'BASE_URL':'https://example.com','BASE_KEY_1':'x','BASE_KEY_2':'y','BASE_KEY_3':'z','AI_MODEL':'deepseek-flash'})
        response={'choices':[{'finish_reason':'stop','message':{'content':'{}'}}]}
        with patch.object(c,'request',return_value=response) as request:
            c.chat(0,'translate',[])
        self.assertEqual(request.call_args.args[2]['thinking'],{'type':'disabled'})
        c.model='other-provider'
        with patch.object(c,'request',return_value=response) as request:c.chat(0,'translate',[])
        self.assertNotIn('thinking',request.call_args.args[2])

    def test_recent_attention_counts_original_accounts_and_only_two_prior_days(self):
        from scripts.newsroom import recent_context
        title='Pacific port workers halt container shipping'
        rows=[self.row('quiet','Unrelated local news'),self.row('lead',title)]
        def post(id,author):
            return {'id':id,'author_id':author,'title':title}
        previous=[{'date':'2026-11-01','articles':[self.row('past',title,'wire')],
                   'social_posts':[post('old','alice')]},
                  {'date':'2026-10-31','articles':[self.row('stale',title,'other')],
                   'social_posts':[post('too-old','charlie')]},
                  {'date':'2026-11-04','articles':[],'social_posts':[post('future','dave')]}]
        context=recent_context('2026-11-03',previous,[
            post('again','alice'),post('today','bob'),
            dict(post('quote','eve'),referenced_tweets=[{'type':'quoted'}]),
            {'id':'blog','title':title,'source_id':'newsletter'}])
        lead,reason=select_briefing(rows,events(rows,[]),1,context)[0]
        self.assertEqual(lead['id'],'lead')
        self.assertEqual(reason['recent_days'],2)
        self.assertEqual(reason['social_heat'],2)
        self.assertEqual(reason['independent_sources'],1)

    def test_brief_has_three_distinct_events_and_preserves_nonlead_ai_choice(self):
        from scripts.newsroom import morning_brief
        rows=[self.row('a','Local concert'),self.row('b','New cinema'),
              self.row('c','Missile attack hits capital'),self.row('d','Central bank cuts interest rate'),
              self.row('e','Oil exports halted'),self.row('f','New policy on oil shipments',
                 editorial_pick={'basis':'ai_shortlist','order':0,'reason':'影响跨境运输'})]
        groups=[{'id':r['id'],'lead_id':r['id'],'article_ids':[r['id']]} for r in rows[:-1]]
        groups[-1]['article_ids'].append('f')
        picks=morning_brief(rows,groups)
        self.assertEqual(picks,morning_brief(rows,list(reversed(groups))))
        self.assertEqual({p['event_id'] for p in picks},{'c','d','e'})
        self.assertEqual(picks[0]['selection']['reason'],'影响跨境运输')

    def test_morning_failure_uses_one_daily_reservation_and_no_retry(self):
        from tempfile import TemporaryDirectory
        from pathlib import Path
        from scripts.ai_news import BudgetExceeded
        with TemporaryDirectory() as tmp:
            config={'BASE_URL':'https://example.com','BASE_KEY_1':'x','BASE_KEY_2':'y','BASE_KEY_3':'z',
                    'AI_DAILY_LEDGER':str(Path(tmp)/'budget.json')}
            client=Client(config)
            with patch.object(client.opener,'open',side_effect=TimeoutError) as network:
                with self.assertRaises(RuntimeError):client.chat(2,'test',[],700,morning=True)
                self.assertEqual(network.call_count,1)
                self.assertLessEqual(client.used_bound,12000)
                self.assertGreater(client.used_bound,0)
            again=Client(config)
            with patch.object(again.opener,'open') as network:
                with self.assertRaises(BudgetExceeded):again.chat(2,'test',[],700,morning=True)
                network.assert_not_called()

    def test_morning_respects_headroom_and_per_request_cap(self):
        from scripts.ai_news import BudgetExceeded
        client=Client({'BASE_URL':'https://example.com','BASE_KEY_1':'x','BASE_KEY_2':'y','BASE_KEY_3':'z'})
        with patch.object(client.opener,'open') as network:
            with self.assertRaises(BudgetExceeded):client.chat(2,'test',['x'*12000],700,morning=True)
            client.used_bound=client.budget-21000
            with self.assertRaises(BudgetExceeded):client.chat(2,'test',[],700,morning=True)
            self.assertFalse(client.morning_attempted)
            network.assert_not_called()

    def test_morning_cache_validates_and_limits_batch(self):
        from scripts.ai_news import choose_morning
        from tempfile import TemporaryDirectory
        from pathlib import Path
        rows=[self.row(str(i),title,summary_zh='正文'*100) for i,title in enumerate([
            'Missile attack hits capital','Earthquake in major city','Central bank cuts interest rate',
            'New election results published','Peace talks resume','World oil prices surge'])]
        client=Client({'BASE_URL':'https://example.com','BASE_KEY_1':'x','BASE_KEY_2':'y','BASE_KEY_3':'z'})
        def reply(request,**kwargs):
            payload=json.loads(request.data)
            candidates=json.loads(payload['messages'][1]['content'])
            self.assertLessEqual(len(request.data)+2048+payload['max_tokens'],12000)
            self.assertLessEqual(len(candidates),16)
            result={'picks':[{'id':p['id'],'reason':'影响多国','evidence':p['title']} for p in candidates]}
            from unittest.mock import MagicMock
            response=MagicMock()
            response.__enter__.return_value.read.return_value=json.dumps({
                'usage':{'prompt_tokens':80,'completion_tokens':60},
                'choices':[{'finish_reason':'stop','message':{'content':json.dumps(result)}}]}).encode()
            return response
        with TemporaryDirectory() as tmp,patch.object(client.opener,'open',side_effect=reply) as network:
            for _ in range(2):
                self.assertEqual(choose_morning(client,rows,cache_dir=Path(tmp)),3)
            self.assertEqual(network.call_count,1)
            self.assertEqual(client.usage['stages']['morning']['calls'],1)
            self.assertEqual(client.used_bound,140)
