begin;

set local lock_timeout = '5s';
lock table public.techniques in share row exclusive mode;

do $release$
declare
  cards constant jsonb := $cards$
[
  {
    "after_id": "master336-245",
    "next_id": "master336-246",
    "body": {
      "id": "technique-workplace-discretion",
      "persona_id": "組織でうまく立ち回れる人",
      "category": "work",
      "title": "職場では転職・お金・不満の話をしない",
      "essence": "雑談で渡した情報は、自分の手を離れて評価の材料になる。",
      "explanation": "休憩中に「転職も考えている」とこぼしただけで、聞いた人は退職の相談を受けたつもりになり、別の人には「もう辞めるらしい」と伝わることがある。まだ考え始めた段階でも、仕事を任せる側に先に話が届けば、今後の役割を決める材料にされかねない。誰に何を伝えるかは、考えがまとまり、相談や通知の目的がはっきりしたときに選ぶ。\nお金の話も、雑談で年収や貯蓄を伝えると、仕事ぶりとは関係のない比較が始まったり、飲み会で「余裕があるなら」と支払いを期待されたりすることがある。不満も、昼休みに同僚へこぼすうちに、出来事より「誰が誰に腹を立てているか」が広がりやすい。繰り返し話すほど、状況を変える相手との相談が後回しになることもある。\n相談する必要があるなら、相手と場を決めてから話す。転職は信頼できる相談先を選び、待遇は比較したい条件と質問を整理する。業務の不満は「いつ何が起きたか」「何に困っているか」「どう変えてほしいか」をまとめて伝える。話題ごとに目的と相手を選べば、雑談の勢いで渡す情報を減らしながら、必要な相談を進められる。",
      "importance": 3,
      "practices": [
        "近況を聞かれたら、決まっていない転職や個人的な金額をその場で話す必要があるか、一拍置いて考える。",
        "業務上の不満は、起きたこと・困っていること・望む対応を一つずつ書き、対応できる相手に相談する。"
      ],
      "cautions": [
        "待遇についての話し合いや、ハラスメント・安全上の問題の相談や報告まで控えなくてよい。目的に合う相手や窓口を使う。"
      ],
      "theory_ids": [
        "kb_447",
        "kb_111",
        "kb_402"
      ],
      "primary_theory_ids": [
        "kb_447",
        "kb_111"
      ],
      "tags": [
        "職場",
        "情報管理",
        "転職",
        "待遇",
        "相談"
      ],
      "access_tier": "complete",
      "editorial_stage": "publishable"
    }
  },
  {
    "after_id": "master336-109",
    "next_id": null,
    "body": {
      "id": "technique-keep-personal-resources-private",
      "persona_id": "人に振り回されない人",
      "category": "interpersonal",
      "title": "お金・人脈・日程はむやみに明かさない",
      "essence": "自分で使える資源も、周囲に知らせると相手の期待に組み込まれる。",
      "explanation": "貯蓄や収入を話すと、金額を比べられ、嫉妬を向けられたり、「余裕があるならおごって」と頼まれたりすることがある。貸し借りに発展すれば出費の可能性が生まれ、実際にお金を渡さなくても、断った負い目や「けちだと思われたくない」という気疲れが残る。支払いの相談なら、払える総額まで明かさず、今回の予算や負担の範囲を伝えれば足りる。\n職場、趣味、昔の友人など、複数のコミュニティを持つと、一つの集団に居場所や相談先を頼りきらずに済む。別の集まりの人脈を誇示すると、紹介や仲介を当てにされたり、外の人と比べられたと感じる人がいたりする。「この集まりに関心がないのか」「いつでも別の居場所に移れるのか」と警戒されることもある。紹介を頼まれたら、先に本人の意向を確かめる。\n予定が空いていると先に言うと、「なら手伝えるよね」と誘いや頼み事を断りづらくなる。空いている時間には、休むことも一人で過ごすことも含まれる。頼まれた内容を聞いてから、引き受けるかを自分で決める。「その日は引き受けられない」と答えれば、空き時間の使い道まで説明せずに済む。",
      "importance": 3,
      "practices": [
        "お金を聞かれたら今回の予算だけを伝え、知人の紹介は本人の了承を取ってから返事をする。",
        "「空いてる？」と聞かれたら先に用件を聞き、休息も含めて時間を使うか決めてから答える。"
      ],
      "cautions": [
        "共同生活の家計やチームの日程調整など、相手の判断にも必要な情報は合意した範囲で共有する。理由を作り話で補う必要はない。"
      ],
      "theory_ids": [
        "kb_447",
        "kb_092",
        "kb_566",
        "kb_081"
      ],
      "primary_theory_ids": [
        "kb_447",
        "kb_092"
      ],
      "tags": [
        "自己開示",
        "境界線",
        "お金",
        "人脈",
        "日程"
      ],
      "access_tier": "complete",
      "editorial_stage": "publishable"
    }
  }
]
$cards$::jsonb;
  entry jsonb;
  card public.techniques%rowtype;
  existing public.techniques%rowtype;
  anchor_order integer;
  next_order integer;
  following record;
begin
  for entry in select value from jsonb_array_elements(cards) loop
    card := jsonb_populate_record(null::public.techniques, entry->'body');

    if not exists (
      select 1 from public.personas
      where name = card.persona_id and category = card.category
        and status = 'published' and access_tier = card.access_tier
    ) or exists (
      select 1 from jsonb_array_elements_text(card.theory_ids) as link(id)
      where not exists (select 1 from public.theories where id = link.id and status = 'published')
    ) then
      raise exception 'Persona or related theory is unavailable for %', card.id;
    end if;

    if exists (select 1 from public.technique_id_aliases where card.id in (old_id, current_id))
       or exists (select 1 from public.techniques
                  where persona_id = card.persona_id and title = card.title and id <> card.id) then
      raise exception 'The new technique conflicts with an existing identity: %', card.id;
    end if;

    select display_order into strict anchor_order from public.techniques
      where id = entry->>'after_id' and persona_id = card.persona_id
        and status = 'published' and access_tier = card.access_tier;
    next_order := anchor_order + 1;

    select * into existing from public.techniques where id = card.id;
    if found then
      if existing.status = 'published' and existing.display_order = next_order
         and (select jsonb_object_agg(key, value) from jsonb_each(to_jsonb(existing))
              where (entry->'body') ? key) = entry->'body' then
        continue;
      end if;
      raise exception 'The new technique already exists with different content or placement: %', card.id;
    end if;

    if entry->>'next_id' is null then
      if exists (select 1 from public.techniques
                 where persona_id = card.persona_id and status = 'published' and display_order >= next_order) then
        raise exception 'The append anchor is no longer last for %', card.persona_id;
      end if;
    elsif not exists (
      select 1 from public.techniques where id = entry->>'next_id' and persona_id = card.persona_id
        and status = 'published' and display_order = next_order
    ) then
      raise exception 'The insertion anchors are no longer consecutive for %', card.persona_id;
    end if;

    -- Move the last card first to preserve the unique published positions.
    for following in
      select id, display_order from public.techniques
      where persona_id = card.persona_id and status = 'published' and display_order >= next_order
      order by display_order desc
    loop
      update public.techniques set display_order = following.display_order + 1, updated_at = now()
      where id = following.id;
    end loop;

    insert into public.techniques (
      id, persona_id, category, title, essence, explanation, importance, practices, cautions,
      theory_ids, primary_theory_ids, tags, access_tier, editorial_stage, status, display_order
    ) values (
      card.id, card.persona_id, card.category, card.title, card.essence, card.explanation, card.importance,
      card.practices, card.cautions, card.theory_ids, card.primary_theory_ids, card.tags, card.access_tier,
      card.editorial_stage, 'published', next_order
    );
  end loop;
end $release$;

do $release$
declare
  payload constant jsonb := $card$
{
  "id": "technique-impression-personal-space",
  "persona_id": "印象がいい人",
  "category": "interpersonal",
  "title": "身体の距離は心の距離に合わせる",
  "essence": "パーソナルスペースの侵害は相手への脅威になる。",
  "explanation": "初対面の人が笑顔で話しかけてきても、顔が近くて思わず一歩下がったことはないだろうか。パーソナルスペースは、人が身体の周りに保ちたい空間のこと。親しみを込めて近づいても、相手がまだその距離を心地よいと感じていなければ、言葉を受け取る前に身構えることがある。\n快適な距離は相手との関係や近づく方向で変わる。初対面の立ち話では、真正面に詰め寄るより、相手から見える斜め前に立つほうが圧迫感を抑えやすい。同じ距離でも、横並びで資料を見るときと、背後から急にのぞき込まれるときでは感じ方が違う。カフェで席が選べるなら、いきなり真横に座らず、テーブル越しの斜め向かいを選ぶと、互いに姿勢や視線を調整しやすい。\n親しい間柄では近くても落ち着くことが増えるが、相手やその日の状況によっても変わる。話している途中で相手が椅子を引いたら、その分を詰め直さず、広がった間隔で話を続ける。話しやすい位置を相手が選べると、その余裕が「この人とは落ち着いて話せる」という印象につながる。",
  "importance": 3,
  "practices": [
    "初対面では相手に見える斜め前で足を止め、席が選べるなら斜め向かいを選ぶ。",
    "会話中に相手が身を引いたら、その分を詰めず、声が届きにくければ「聞こえますか？」と確かめる。"
  ],
  "cautions": [
    "距離の好みには個人差や場面差がある。相手が離れた理由を拒絶と決めつけず、隣に座る必要があるときは一声かける。"
  ],
  "theory_ids": [
    "personal-space",
    "kb_434"
  ],
  "primary_theory_ids": [
    "personal-space"
  ],
  "tags": [
    "パーソナルスペース",
    "第一印象",
    "対人距離",
    "非言語"
  ],
  "access_tier": "free",
  "editorial_stage": "publishable"
}
$card$::jsonb;
  card_id constant text := payload->>'id';
  persona_name constant text := payload->>'persona_id';
  existing public.techniques%rowtype;
  posture_order integer;
  gaze_order integer;
  following record;
begin
  if not exists (
    select 1 from public.personas
    where name = persona_name and category = 'interpersonal'
      and status = 'published' and access_tier = 'free'
  ) or (select count(*) from public.theories
        where id in ('personal-space', 'kb_434') and status = 'published') <> 2 then
    raise exception 'The impression persona or related theories are no longer available';
  end if;

  if exists (select 1 from public.technique_id_aliases where card_id in (old_id, current_id))
     or exists (select 1 from public.techniques
                where persona_id = persona_name and title = payload->>'title' and id <> card_id) then
    raise exception 'The new technique conflicts with an existing identity';
  end if;

  select display_order into strict posture_order from public.techniques
    where id = 'master336-002' and persona_id = persona_name and status = 'published';
  select display_order into strict gaze_order from public.techniques
    where id = 'master336-453' and persona_id = persona_name and status = 'published';

  select * into existing from public.techniques where id = card_id;
  if found then
    if (select jsonb_object_agg(key, value) from jsonb_each(to_jsonb(existing)) where payload ? key)
       is distinct from payload then
      raise exception 'The new technique was edited after review';
    end if;
    if existing.status = 'published' and existing.display_order = posture_order + 1
       and gaze_order = existing.display_order + 1 then
      return;
    end if;
    if existing.status <> 'draft' then
      raise exception 'The new technique has an unexpected publication state';
    end if;
  end if;

  if gaze_order is distinct from posture_order + 1 then
    raise exception 'The posture and gaze cards are no longer consecutive';
  end if;

  -- Shift from the end so each destination is free in the unique order index.
  for following in
    select id, display_order from public.techniques
    where persona_id = persona_name and status = 'published' and display_order >= gaze_order
    order by display_order desc
  loop
    update public.techniques set display_order = following.display_order + 1, updated_at = now()
    where id = following.id;
  end loop;

  if existing.id is null then
    insert into public.techniques (
      id, persona_id, category, title, essence, explanation, importance, practices, cautions,
      theory_ids, primary_theory_ids, tags, access_tier, editorial_stage, status, display_order
    )
    select c.id, c.persona_id, c.category, c.title, c.essence, c.explanation, c.importance, c.practices,
      c.cautions, c.theory_ids, c.primary_theory_ids, c.tags, c.access_tier, c.editorial_stage, 'published', gaze_order
    from jsonb_populate_record(null::public.techniques, payload) as c;
  else
    update public.techniques
    set status = 'published', display_order = gaze_order, draft_display_order = null, updated_at = now()
    where id = card_id;
  end if;
end $release$;

commit;
