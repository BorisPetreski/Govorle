import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { answerCandidates, legacyAnswerCandidates } from './game.ts';
import { answerForDate } from './schedule.ts';

test('community migrations and permission boundaries', async t => {
  const db = new PGlite();
  try {
    await db.exec(`create role anon; create role authenticated;
      create schema auth;
      create table auth.users(id uuid primary key, raw_user_meta_data jsonb);
      create function auth.uid() returns uuid language sql stable as
      $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
      grant usage on schema auth to anon,authenticated;`);
    await db.exec(readFileSync('supabase/migrations/202612070001_accounts.sql','utf8'));
    await db.exec(readFileSync('supabase/migrations/202612070002_community.sql','utf8'));
    await db.exec(readFileSync('supabase/migrations/202612070003_expanded_answers.sql','utf8'));
    await t.test('expanded server pool and two cycles of scheduled answers match the client', async () => {
      const {rows:expanded}=await db.query<{word:string}>('select word from govorle_private.expanded_answer_pool order by position');
      assert.deepEqual(expanded.map(row=>row.word),answerCandidates);
      const {rows:legacy}=await db.query<{word:string}>('select word from govorle_private.answer_pool order by position');
      assert.deepEqual(legacy.map(row=>row.word),legacyAnswerCandidates);
      const {rows:scheduled}=await db.query<{day:string;word:string}>(`select (date '2026-12-07'+n)::text as day,
        govorle_private.answer_for_date(date '2026-12-07'+n) as word from generate_series(0,$1::integer) n`,[answerCandidates.length*2]);
      for(const row of scheduled) assert.equal(row.word,answerForDate(row.day),row.day);
    });
    const ids = ['11111111-1111-4111-8111-111111111111','22222222-2222-4222-8222-222222222222','33333333-3333-4333-8333-333333333333'];
    for (const [i,id] of ids.entries()) await db.query(`insert into auth.users values($1,$2::jsonb)`,[id,JSON.stringify({display_name:`Играч ${i+1}`})]);
    const {rows:[{day,answer}]} = await db.query<{day:string; answer:string}>(`select ((now() at time zone 'Europe/Skopje')::date)::text as day,
      govorle_private.answer_for_date((now() at time zone 'Europe/Skopje')::date) as answer`);
    const wrong = answer === 'мајка' ? 'книга' : 'мајка';
    async function asUser<T>(id: string, operation: () => Promise<T>): Promise<T> {
      await db.query(`select set_config('request.jwt.claim.sub',$1,false)`,[id]);
      await db.exec('set role authenticated');
      try { return await operation(); } finally { await db.exec('reset role'); }
    }
    const save = (id: string, guesses: string[]) => asUser(id, () => db.query('select public.save_game_progress($1::jsonb)',[JSON.stringify([{puzzle_date:day,guesses}])]));
    const leaders = () => db.query<{rank:number;points:number;is_me:boolean;display_name:string}>('select * from public.get_leaderboard($1)',['today']);
    await t.test('server scores wins and opt-out hides their scores', async () => {
      await save(ids[0],[answer]);
      assert.equal((await leaders()).rows.length,0);
      await asUser(ids[1], () => db.query('update public.profiles set leaderboard_visible=true where id=$1',[ids[1]]));
      await save(ids[1],[wrong,answer]);
      const {rows} = await leaders();
      assert.equal(rows.length,1); assert.equal(Number(rows[0].points),5);
      assert.equal(rows[0].display_name,'Играч 2');
    });
    await t.test('ranks use server points, preserve ties, and include current-user marker',async () => {
      await asUser(ids[0], () => db.query('update public.profiles set leaderboard_visible=true where id=$1',[ids[0]]));
      await asUser(ids[2], () => db.query('update public.profiles set leaderboard_visible=true where id=$1',[ids[2]]));
      await save(ids[2],[answer]);
      const {rows} = await asUser(ids[0],leaders);
      assert.deepEqual(rows.map(row=>Number(row.rank)),[1,1,3]);
      assert.deepEqual(rows.map(row=>Number(row.points)),[6,6,5]);
      assert.equal(rows.filter(row=>row.is_me).length,1);
      assert.equal(Object.keys(rows[0]).includes('user_id'),false);
    });
    await t.test('scores cannot be overwritten and guesses after a win are rejected',async () => {
      await save(ids[1],[answer]);
      const result = await db.query<{points:number}>('select points from govorle_private.ranked_results where user_id=$1',[ids[1]]);
      assert.equal(Number(result.rows[0].points),5);
      await assert.rejects(save(ids[1],[wrong,answer,wrong]),/already solved/);
    });
    await t.test('dictionary validation rejects made-up Cyrillic guesses',async () => {
      await assert.rejects(save(ids[0],['абвгд']),/dictionary/);
    });
    await t.test('users cannot read other profiles or write scores directly',async () => {
      await asUser(ids[0], async () => {
        assert.equal((await db.query('select * from public.profiles where id=$1',[ids[1]])).rows.length,0);
        assert.equal((await db.query('select * from public.game_progress where user_id=$1',[ids[1]])).rows.length,0);
        await assert.rejects(db.exec('select * from govorle_private.ranked_results'),/permission denied/);
        await assert.rejects(db.query('insert into public.game_progress(user_id,puzzle_date) values($1,$2)',[ids[0],day]),/permission denied/);
      });
    });
    await t.test('anonymous visitors see only opted-in aggregate scores',async () => {
      await db.exec("select set_config('request.jwt.claim.sub','',false); set role anon");
      try {
        assert.equal((await leaders()).rows.length,3);
        await assert.rejects(db.exec('select * from public.profiles'),/permission denied/);
        await assert.rejects(db.exec('select * from govorle_private.answer_pool'),/permission denied/);
        await assert.rejects(db.exec('select * from govorle_private.expanded_answer_pool'),/permission denied/);
        await assert.rejects(db.query('select govorle_private.answer_for_date($1)',[day]),/permission denied/);
        await assert.rejects(db.query('select public.save_game_progress($1::jsonb)',['[]']),/permission denied/);
      } finally {await db.exec('reset role');}
    });
    await t.test('opt-out removes a previously ranked user immediately',async () => {
      await asUser(ids[0], () => db.query('update public.profiles set leaderboard_visible=false where id=$1',[ids[0]]));
      assert.equal((await leaders()).rows.length,2);
    });
    await t.test('losses score zero points and do not count as wins',async () => {
      await db.query(`insert into auth.users values ('44444444-4444-4444-8444-444444444444','{"display_name":"Fourth"}')`);
      await db.exec(`update public.profiles set leaderboard_visible=true where id='44444444-4444-4444-8444-444444444444'`);
      await save('44444444-4444-4444-8444-444444444444',Array(6).fill(wrong));
      const {rows} = await db.query<{points:number;wins:number}>('select * from public.get_leaderboard($1)',['all']);
      assert.equal(Number(rows.at(-1)?.points),0); assert.equal(Number(rows.at(-1)?.wins),0);
    });
    await t.test('top fifty includes personal position outside that list',async () => {
      await db.exec(`insert into auth.users select md5(n::text)::uuid, '{}'::jsonb from generate_series(1,60) n;
        update public.profiles set leaderboard_visible=true where id in (select md5(n::text)::uuid from generate_series(1,60) n);`);
      await db.query(`insert into govorle_private.ranked_results(user_id,puzzle_date,attempts,won)
        select md5(n::text)::uuid,$1::date,1,true from generate_series(1,60) n`,[day]);
      const {rows} = await asUser(ids[1],leaders);
      assert.equal(rows.length,51);
      const own = rows.find(row=>row.is_me);
      assert.ok(own && Number(own.rank)>50);
      await db.exec("select set_config('request.jwt.claim.sub','',false); set role anon");
      try { assert.equal((await leaders()).rows.length,50); } finally { await db.exec('reset role'); }
    });
    await t.test('period filters exclude out-of-range and pre-launch scores',async () => {
      await db.query(`insert into govorle_private.ranked_results(user_id,puzzle_date,attempts,won)
        values($1,(now() at time zone 'Europe/Skopje')::date-14,1,true)`,[ids[1]]);
      for (const period of ['today','week','all']) {
        const {rows} = await asUser(ids[1], () => db.query<{points:number;is_me:boolean}>('select * from public.get_leaderboard($1)',[period]));
        const oldDay = new Date(Date.parse(day)-14*86400000).toISOString().slice(0,10);
        assert.equal(Number(rows.find(row=>row.is_me)?.points),period === 'all' && oldDay >= '2026-12-07' ? 11 : 5);
      }
    });
  } finally {await db.close();}
});
