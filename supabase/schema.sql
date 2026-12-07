-- Spiriteler · מעבדת הסיפור
-- להריץ פעם אחת ב-SQL Editor של Supabase. בטוח להריץ שוב.
--
-- עיקרון האבטחה (כמו ב-Art Swipe):
-- הדפדפן יכול רק להוסיף שורות. הוא לא יכול לקרוא, לשנות או למחוק.
-- הדשבורד קורא דרך פונקציה אחת (spiriteler_data) שמחזירה נתונים
-- בלי מזהים, בלי שנת לידה מדויקת ובלי מגדר ברמת משתתף.
-- הטקסט שהמשתתפים כותבים לא נשלח בכלל, ולכן אין לו טבלה.

create table if not exists public.participants (
  id uuid primary key,
  created_at timestamptz not null default now(),
  gender text not null check (gender in ('female', 'male', 'other', 'na')),
  birth_year int not null check (birth_year between 1920 and 2015),
  journaling text not null check (journaling in ('never', 'sometimes', 'often')),
  openness smallint not null check (openness between 1 and 5),
  visual_thinker smallint not null check (visual_thinker between 1 and 5),
  device text check (device in ('mobile', 'desktop')),
  screen_w int, screen_h int,
  language text, timezone text,
  cover_ms int, opening_skipped boolean, consent_ms int, profile_ms int,
  is_test boolean not null default false
);

create table if not exists public.intros (
  id bigserial primary key,
  participant_id uuid not null references public.participants (id) on delete cascade,
  created_at timestamptz not null default now(),
  mode text, video_available boolean, played boolean,
  watched_ms int, video_ms int, skipped boolean, time_on_screen_ms int
);

create table if not exists public.characters (
  id bigserial primary key,
  participant_id uuid not null references public.participants (id) on delete cascade,
  created_at timestamptz not null default now(),
  figure text, object text, companion text,
  figure_changes int, object_changes int, companion_changes int,
  figure_ms int, object_ms int, companion_ms int,
  need text, need_changes int, total_ms int
);

create table if not exists public.seeds (
  id bigserial primary key,
  participant_id uuid not null references public.participants (id) on delete cascade,
  created_at timestamptz not null default now(),
  topic text check (topic in ('moment', 'object', 'place', 'learned', 'dream')),
  intensity text check (intensity in ('light', 'deep')),
  first_choice_ms int, decide_ms int, topic_changes int, intensity_changes int
);

create table if not exists public.imagery (
  id bigserial primary key,
  participant_id uuid not null references public.participants (id) on delete cascade,
  created_at timestamptz not null default now(),
  image text not null,
  selected boolean not null,
  select_order smallint check (select_order between 1 and 3),
  dwell_ms int, toggles int
);

create table if not exists public.imagery_summary (
  id bigserial primary key,
  participant_id uuid not null references public.participants (id) on delete cascade,
  created_at timestamptz not null default now(),
  free_word text check (char_length(free_word) <= 24),
  deselects int, total_ms int
);

create table if not exists public.answers (
  id bigserial primary key,
  participant_id uuid not null references public.participants (id) on delete cascade,
  created_at timestamptz not null default now(),
  q_index smallint not null check (q_index between 1 and 4),
  kind text check (kind in ('chips', 'write')),
  choices text, choice_changes int,
  visits int, ms_to_first_key int, total_ms int,
  chars_typed int, chars_deleted int, idle_pauses int,
  final_len int, word_count int, skipped boolean
);

create table if not exists public.closings (
  id bigserial primary key,
  participant_id uuid not null references public.participants (id) on delete cascade,
  created_at timestamptz not null default now(),
  ease smallint check (ease between 1 and 5),
  shared smallint check (shared between 1 and 5),
  feeling text, rating_changes int, closing_ms int, session_ms int
);

create table if not exists public.meanings (
  id bigserial primary key,
  participant_id uuid not null references public.participants (id) on delete cascade,
  created_at timestamptz not null default now(),
  image text, meaning text check (char_length(meaning) <= 24), is_custom boolean, meaning_changes int, ms_to_choice int
);

create table if not exists public.reflections (
  id bigserial primary key,
  participant_id uuid not null references public.participants (id) on delete cascade,
  created_at timestamptz not null default now(),
  continuation text, continuation_changes int,
  built text, built_changes int, note_len int, total_ms int
);

create table if not exists public.navigation (
  id bigserial primary key,
  participant_id uuid not null references public.participants (id) on delete cascade,
  created_at timestamptz not null default now(),
  from_step text, to_step text, at_ms int
);

create table if not exists public.cards (
  id bigserial primary key,
  participant_id uuid not null references public.participants (id) on delete cascade,
  created_at timestamptz not null default now(),
  action text, ms_after_end int
);

create table if not exists public.transitions (
  id bigserial primary key,
  participant_id uuid not null references public.participants (id) on delete cascade,
  created_at timestamptz not null default now(),
  before_step text, dwell_ms int
);

create table if not exists public.pauses (
  id bigserial primary key,
  participant_id uuid not null references public.participants (id) on delete cascade,
  created_at timestamptz not null default now(),
  screen text, at_ms int, duration_ms int
);

-- אם הטבלאות כבר נוצרו בגרסה קודמת: מוסיפים את העמודות החדשות
alter table public.participants add column if not exists opening_skipped boolean;
alter table public.intros add column if not exists mode text;
alter table public.meanings add column if not exists is_custom boolean;
alter table public.seeds drop constraint if exists seeds_topic_check;
alter table public.seeds add constraint seeds_topic_check check (topic in ('moment', 'object', 'place', 'learned', 'dream'));

-- הרשאות: הוספה בלבד
do $$
declare t text;
begin
  foreach t in array array['participants','intros','characters','seeds','imagery','imagery_summary','answers','closings','pauses','transitions','meanings','reflections','cards','navigation'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists "insert only" on public.%I', t);
    execute format('create policy "insert only" on public.%I for insert to anon, authenticated with check (true)', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant insert on public.%I to anon, authenticated', t);
  end loop;
end $$;
grant usage, select on all sequences in schema public to anon, authenticated;

-- הנתונים לדשבורד: כל משתתף מקבל מספר (n) במקום מזהה.
-- משתתפי בדיקה (is_test) לא נכללים.
create or replace function public.spiriteler_data()
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  with p as (
    select id, row_number() over (order by created_at) as n, birth_year, journaling,
           openness, visual_thinker, device
    from participants where not is_test
  )
  select jsonb_build_object(
    'participants', coalesce((select jsonb_agg(jsonb_build_object(
        'n', n,
        'age_group', case
          when extract(year from now()) - birth_year < 25 then 'עד 24'
          when extract(year from now()) - birth_year < 35 then '25–34'
          when extract(year from now()) - birth_year < 45 then '35–44'
          else '45+' end,
        'journaling', journaling, 'openness', openness,
        'visual_thinker', visual_thinker, 'device', device) order by n) from p), '[]'::jsonb),
    'genders', coalesce((select jsonb_agg(jsonb_build_object('gender', gender, 'count', c))
        from (select gender, count(*) c from participants where not is_test group by gender) g), '[]'::jsonb),
    'intros', coalesce((select jsonb_agg((to_jsonb(t) - 'id' - 'participant_id' - 'created_at') || jsonb_build_object('n', p.n) order by t.id) from intros t join p on p.id = t.participant_id), '[]'::jsonb),
    'characters', coalesce((select jsonb_agg((to_jsonb(t) - 'id' - 'participant_id' - 'created_at') || jsonb_build_object('n', p.n) order by t.id) from characters t join p on p.id = t.participant_id), '[]'::jsonb),
    'seeds', coalesce((select jsonb_agg((to_jsonb(t) - 'id' - 'participant_id' - 'created_at') || jsonb_build_object('n', p.n) order by t.id) from seeds t join p on p.id = t.participant_id), '[]'::jsonb),
    'imagery', coalesce((select jsonb_agg((to_jsonb(t) - 'id' - 'participant_id' - 'created_at') || jsonb_build_object('n', p.n) order by t.id) from imagery t join p on p.id = t.participant_id), '[]'::jsonb),
    'imagery_summary', coalesce((select jsonb_agg((to_jsonb(t) - 'id' - 'participant_id' - 'created_at') || jsonb_build_object('n', p.n) order by t.id) from imagery_summary t join p on p.id = t.participant_id), '[]'::jsonb),
    'answers', coalesce((select jsonb_agg((to_jsonb(t) - 'id' - 'participant_id' - 'created_at') || jsonb_build_object('n', p.n) order by t.id) from answers t join p on p.id = t.participant_id), '[]'::jsonb),
    'closings', coalesce((select jsonb_agg((to_jsonb(t) - 'id' - 'participant_id' - 'created_at') || jsonb_build_object('n', p.n) order by t.id) from closings t join p on p.id = t.participant_id), '[]'::jsonb),
    'pauses', coalesce((select jsonb_agg((to_jsonb(t) - 'id' - 'participant_id' - 'created_at') || jsonb_build_object('n', p.n) order by t.id) from pauses t join p on p.id = t.participant_id), '[]'::jsonb),
    'meanings', coalesce((select jsonb_agg((to_jsonb(t) - 'id' - 'participant_id' - 'created_at') || jsonb_build_object('n', p.n) order by t.id) from meanings t join p on p.id = t.participant_id), '[]'::jsonb),
    'reflections', coalesce((select jsonb_agg((to_jsonb(t) - 'id' - 'participant_id' - 'created_at') || jsonb_build_object('n', p.n) order by t.id) from reflections t join p on p.id = t.participant_id), '[]'::jsonb),
    'navigation', coalesce((select jsonb_agg((to_jsonb(t) - 'id' - 'participant_id' - 'created_at') || jsonb_build_object('n', p.n) order by t.id) from navigation t join p on p.id = t.participant_id), '[]'::jsonb),
    'cards', coalesce((select jsonb_agg((to_jsonb(t) - 'id' - 'participant_id' - 'created_at') || jsonb_build_object('n', p.n) order by t.id) from cards t join p on p.id = t.participant_id), '[]'::jsonb),
    'transitions', coalesce((select jsonb_agg((to_jsonb(t) - 'id' - 'participant_id' - 'created_at') || jsonb_build_object('n', p.n) order by t.id) from transitions t join p on p.id = t.participant_id), '[]'::jsonb)
  );
$$;

revoke all on function public.spiriteler_data() from public;
grant execute on function public.spiriteler_data() to anon, authenticated;

notify pgrst, 'reload schema';
