-- ============================================================
-- СХЕМА БД ДЛЯ ТЕСТИРОВАНИЯ СТУДЕНТОВ
-- Ереванский филиал РЭУ им. Плеханова
-- ============================================================

-- Расширения
create extension if not exists "pgcrypto";

-- ============================================================
-- ТАБЛИЦЫ
-- ============================================================

-- Тесты
create table if not exists public.tests (
  id uuid primary key default gen_random_uuid(),
  teacher_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  description text,
  code text not null unique,
  is_open boolean not null default false,
  time_limit_minutes integer,           -- null = без таймера
  threshold_excellent numeric not null default 85,
  threshold_good numeric not null default 70,
  threshold_satisfactory numeric not null default 50,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_tests_teacher on public.tests(teacher_id);
create index if not exists idx_tests_code on public.tests(code);

-- Вопросы
create table if not exists public.questions (
  id uuid primary key default gen_random_uuid(),
  test_id uuid not null references public.tests(id) on delete cascade,
  type integer not null check (type between 1 and 6),
  difficulty integer not null default 1 check (difficulty between 1 and 3),
  order_index integer not null default 0,
  -- content_json: структура зависит от типа, но НИКОГДА не содержит правильных ответов
  -- type 1: { "text": "...", "options": ["A","B","C","D"] }
  -- type 2: { "text": "...", "options": ["A","B","C","D"], "mode": "partial"|"strict" }
  -- type 3: { "text": "..." }
  -- type 4: { "segments": [ {"type":"text","value":"привет"}, {"type":"blank","id":"b1"} ], "blank_count": 1 }
  -- type 5: { "words": ["Я","люблю","Москву"], "gap_count": 2 }
  -- type 6: { "text": "...", "equivalence": true|false }
  content_json jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_questions_test on public.questions(test_id, order_index);

-- Правильные ответы (отдельная таблица, студенту НЕДОСТУПНА)
create table if not exists public.question_answers (
  question_id uuid primary key references public.questions(id) on delete cascade,
  -- type 1: { "correct": 0 }
  -- type 2: { "correct": [0,2] }
  -- type 3: { "accepted": ["ответ1","ответ2"] }
  -- type 4: { "blanks": [ {"id":"b1","answer":"о"} ] }
  -- type 5: { "punctuation": [ {"gap":0,"mark":","}, {"gap":1,"mark":null} ] }
  -- type 6: { "latex": "\\frac{1}{2}" }
  correct_json jsonb not null
);

-- Попытки
create table if not exists public.attempts (
  id uuid primary key default gen_random_uuid(),
  test_id uuid not null references public.tests(id) on delete cascade,
  fio text not null,
  group_name text not null,
  score numeric not null default 0,
  max_score numeric not null default 0,
  percent numeric not null default 0,
  grade text not null default 'неудовлетворительно',
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  duration_seconds integer
);

create index if not exists idx_attempts_test on public.attempts(test_id);
create index if not exists idx_attempts_test_fio_group on public.attempts(test_id, fio, group_name);

-- Ответы студента (по одному на вопрос в рамках попытки)
create table if not exists public.attempt_answers (
  id uuid primary key default gen_random_uuid(),
  attempt_id uuid not null references public.attempts(id) on delete cascade,
  question_id uuid not null references public.questions(id) on delete cascade,
  student_answer_json jsonb not null default '{}'::jsonb,
  score numeric not null default 0,
  max_score numeric not null default 0,
  unique(attempt_id, question_id)
);

create index if not exists idx_attempt_answers_attempt on public.attempt_answers(attempt_id);

-- ============================================================
-- RLS
-- ============================================================

alter table public.tests enable row level security;
alter table public.questions enable row level security;
alter table public.question_answers enable row level security;
alter table public.attempts enable row level security;
alter table public.attempt_answers enable row level security;

-- ---------- tests ----------
-- Преподаватель видит только свои тесты
create policy "teacher_select_own_tests"
  on public.tests for select
  using (teacher_id = auth.uid());

create policy "teacher_insert_own_tests"
  on public.tests for insert
  with check (teacher_id = auth.uid());

create policy "teacher_update_own_tests"
  on public.tests for update
  using (teacher_id = auth.uid())
  with check (teacher_id = auth.uid());

create policy "teacher_delete_own_tests"
  on public.tests for delete
  using (teacher_id = auth.uid());

-- ---------- questions ----------
-- Преподаватель видит вопросы только своих тестов
create policy "teacher_select_own_questions"
  on public.questions for select
  using (
    exists (
      select 1 from public.tests t
      where t.id = questions.test_id and t.teacher_id = auth.uid()
    )
  );

create policy "teacher_insert_own_questions"
  on public.questions for insert
  with check (
    exists (
      select 1 from public.tests t
      where t.id = questions.test_id and t.teacher_id = auth.uid()
    )
  );

create policy "teacher_update_own_questions"
  on public.questions for update
  using (
    exists (
      select 1 from public.tests t
      where t.id = questions.test_id and t.teacher_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.tests t
      where t.id = questions.test_id and t.teacher_id = auth.uid()
    )
  );

create policy "teacher_delete_own_questions"
  on public.questions for delete
  using (
    exists (
      select 1 from public.tests t
      where t.id = questions.test_id and t.teacher_id = auth.uid()
    )
  );

-- ---------- question_answers ----------
-- НИ ОДНОЙ политики для select/insert/update/delete.
-- Доступ только через security definer RPC.
-- RLS включён, политик нет => всё запрещено для anon/authenticated.

-- ---------- attempts ----------
-- Преподаватель видит попытки только своих тестов
create policy "teacher_select_own_attempts"
  on public.attempts for select
  using (
    exists (
      select 1 from public.tests t
      where t.id = attempts.test_id and t.teacher_id = auth.uid()
    )
  );

-- Студент не имеет прямого доступа к attempts (только через RPC).
-- Преподаватель не может напрямую вставлять/менять попытки — только через RPC.

-- ---------- attempt_answers ----------
-- Преподаватель видит ответы только попыток своих тестов
create policy "teacher_select_own_attempt_answers"
  on public.attempt_answers for select
  using (
    exists (
      select 1 from public.attempts a
      join public.tests t on t.id = a.test_id
      where a.id = attempt_answers.attempt_id and t.teacher_id = auth.uid()
    )
  );

-- ============================================================
-- RPC-ФУНКЦИИ (security definer)
-- ============================================================

-- ------------------------------------------------------------
-- 1. start_attempt: студент вводит код, ФИО, группу.
--    Возвращает attempt_id и вопросы БЕЗ правильных ответов.
--    Проверяет: тест открыт, код существует, нет завершённой попытки
--    для пары (fio, group_name) в этом тесте.
-- ------------------------------------------------------------
create or replace function public.start_attempt(
  p_code text,
  p_fio text,
  p_group text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_test record;
  v_attempt_id uuid;
  v_existing uuid;
  v_questions jsonb;
  v_max_score numeric;
begin
  -- Найти тест по коду
  select * into v_test from public.tests where code = p_code;
  if not found then
    return jsonb_build_object('error', 'Тест с таким кодом не найден');
  end if;

  if not v_test.is_open then
    return jsonb_build_object('error', 'Тест закрыт преподавателем');
  end if;

  -- Проверить, нет ли уже завершённой попытки для этой пары
  select id into v_existing
  from public.attempts
  where test_id = v_test.id
    and fio = p_fio
    and group_name = p_group
    and finished_at is not null
  limit 1;

  if v_existing is not null then
    return jsonb_build_object('error', 'Вы уже проходили этот тест');
  end if;

  -- Если есть незавершённая попытка (черновик), вернуть её
  select id into v_existing
  from public.attempts
  where test_id = v_test.id
    and fio = p_fio
    and group_name = p_group
    and finished_at is null
  limit 1;

  if v_existing is not null then
    v_attempt_id := v_existing;
  else
    insert into public.attempts (test_id, fio, group_name, max_score)
    values (v_test.id, p_fio, p_group, 0)
    returning id into v_attempt_id;
  end if;

  -- Собрать вопросы без правильных ответов
  select coalesce(jsonb_agg(
    jsonb_build_object(
      'id', q.id,
      'type', q.type,
      'difficulty', q.difficulty,
      'order_index', q.order_index,
      'content', q.content_json
    ) order by q.order_index
  ), '[]'::jsonb)
  into v_questions
  from public.questions q
  where q.test_id = v_test.id;

  -- Посчитать max_score
  select coalesce(sum(
    case q.difficulty when 1 then 1 when 2 then 2 when 3 then 3 else 1 end
  ), 0)
  into v_max_score
  from public.questions q
  where q.test_id = v_test.id;

  update public.attempts set max_score = v_max_score where id = v_attempt_id;

  return jsonb_build_object(
    'attempt_id', v_attempt_id,
    'test_title', v_test.title,
    'time_limit_minutes', v_test.time_limit_minutes,
    'questions', v_questions,
    'max_score', v_max_score
  );
end;
$$;

-- ------------------------------------------------------------
-- 2. submit_attempt: студент отправляет все ответы.
--    Проверка и подсчёт ТОЛЬКО здесь, в Postgres.
--    Возвращает результат без правильных ответов.
-- ------------------------------------------------------------
create or replace function public.submit_attempt(
  p_attempt_id uuid,
  p_answers jsonb  -- { "question_id": { ...student answer... }, ... }
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_attempt record;
  v_test record;
  v_q record;
  v_ans jsonb;
  v_correct jsonb;
  v_score numeric;
  v_total_score numeric := 0;
  v_max_score numeric := 0;
  v_percent numeric;
  v_grade text;
  v_q_max numeric;
  v_student_val jsonb;
begin
  -- Получить попытку
  select * into v_attempt from public.attempts where id = p_attempt_id;
  if not found then
    return jsonb_build_object('error', 'Попытка не найдена');
  end if;

  if v_attempt.finished_at is not null then
    return jsonb_build_object('error', 'Попытка уже завершена');
  end if;

  select * into v_test from public.tests where id = v_attempt.test_id;

  -- Пройти по всем вопросам теста
  for v_q in
    select q.*, qa.correct_json
    from public.questions q
    join public.question_answers qa on qa.question_id = q.id
    where q.test_id = v_attempt.test_id
    order by q.order_index
  loop
    v_q_max := case v_q.difficulty when 1 then 1 when 2 then 2 when 3 then 3 else 1 end;
    v_max_score := v_max_score + v_q_max;

    v_ans := p_answers -> v_q.id::text;
    if v_ans is null then
      v_ans := '{}'::jsonb;
    end if;

    v_correct := v_q.correct_json;
    v_score := 0;

    -- ---------- Тип 1: один верный ----------
    if v_q.type = 1 then
      if (v_ans ->> 'selected')::int = (v_correct ->> 'correct')::int then
        v_score := v_q_max;
      end if;

    -- ---------- Тип 2: несколько верных ----------
    elsif v_q.type = 2 then
      declare
        v_selected int[];
        v_correct_arr int[];
        v_mode text;
        v_sel_correct int := 0;
        v_sel_wrong int := 0;
        v_total_correct int;
        v_total_wrong int;
      begin
        select coalesce(array_agg(value::int), '{}')
        into v_selected
        from jsonb_array_elements_text(coalesce(v_ans -> 'selected', '[]'::jsonb));

        select coalesce(array_agg(value::int), '{}')
        into v_correct_arr
        from jsonb_array_elements_text(coalesce(v_correct -> 'correct', '[]'::jsonb));

        v_mode := coalesce(v_q.content_json ->> 'mode', 'partial');
        v_total_correct := array_length(v_correct_arr, 1);
        if v_total_correct is null then v_total_correct := 0; end if;

        -- Посчитать выбранные верные и неверные
        foreach v_student_val in array v_selected loop
          if v_student_val = any(v_correct_arr) then
            v_sel_correct := v_sel_correct + 1;
          else
            v_sel_wrong := v_sel_wrong + 1;
          end if;
        end loop;

        if v_mode = 'strict' then
          -- Строгий: только полное совпадение
          if v_selected = v_correct_arr then
            v_score := v_q_max;
          end if;
        else
          -- Частичный: цена × max(0, верно/всего_верных − неверно/всего_неверных)
          declare
            v_total_options int;
            v_total_wrong int;
          begin
            v_total_options := jsonb_array_length(coalesce(v_q.content_json -> 'options', '[]'::jsonb));
            v_total_wrong := v_total_options - v_total_correct;

            if v_total_wrong > 0 then
              v_score := v_q_max * greatest(0,
                (v_sel_correct::numeric / v_total_correct) -
                (v_sel_wrong::numeric / v_total_wrong)
              );
            else
              v_score := v_q_max * (v_sel_correct::numeric / v_total_correct);
            end if;
          end;
        end if;
      end;

    -- ---------- Тип 3: ввод текста ----------
    elsif v_q.type = 3 then
      declare
        v_student_text text;
        v_accepted text[];
        v_ok boolean := false;
        v_acc text;
      begin
        v_student_text := lower(trim(coalesce(v_ans ->> 'text', '')));
        select coalesce(array_agg(value), '{}')
        into v_accepted
        from jsonb_array_elements_text(coalesce(v_correct -> 'accepted', '[]'::jsonb));

        foreach v_acc in array v_accepted loop
          if lower(trim(v_acc)) = v_student_text then
            v_ok := true;
          end if;
        end loop;

        if v_ok then
          v_score := v_q_max;
        end if;
      end;

    -- ---------- Тип 4: пропущенные буквы ----------
    elsif v_q.type = 4 then
      declare
        v_blanks jsonb;
        v_student_blanks jsonb;
        v_total int := 0;
        v_correct_count int := 0;
        v_blank jsonb;
        v_sb jsonb;
        v_sval text;
        v_aval text;
      begin
        v_blanks := coalesce(v_correct -> 'blanks', '[]'::jsonb);
        v_student_blanks := coalesce(v_ans -> 'blanks', '{}'::jsonb);
        v_total := jsonb_array_length(v_blanks);

        if v_total > 0 then
          for v_blank in select * from jsonb_array_elements(v_blanks) loop
            v_sb := v_student_blanks -> (v_blank ->> 'id');
            v_sval := lower(replace(coalesce(v_sb #>> '{}', ''), 'ё', 'е'));
            v_aval := lower(replace(coalesce(v_blank ->> 'answer', ''), 'ё', 'е'));
            if v_sval = v_aval then
              v_correct_count := v_correct_count + 1;
            end if;
          end loop;

          v_score := v_q_max * (v_correct_count::numeric / v_total);
        end if;
      end;

    -- ---------- Тип 5: знаки препинания ----------
    elsif v_q.type = 5 then
      declare
        v_punct jsonb;
        v_student_punct jsonb;
        v_needed int := 0;
        v_correct_marks int := 0;
        v_extra_marks int := 0;
        v_p jsonb;
        v_sp jsonb;
        v_smark text;
        v_amark text;
      begin
        v_punct := coalesce(v_correct -> 'punctuation', '[]'::jsonb);
        v_student_punct := coalesce(v_ans -> 'punctuation', '{}'::jsonb);

        for v_p in select * from jsonb_array_elements(v_punct) loop
          v_amark := v_p ->> 'mark';
          v_sp := v_student_punct -> (v_p ->> 'gap');
          v_smark := coalesce(v_sp #>> '{}', '');

          if v_amark is not null and v_amark <> '' then
            v_needed := v_needed + 1;
            if v_smark = v_amark then
              v_correct_marks := v_correct_marks + 1;
            end if;
          else
            -- Правильный ответ: пусто. Если студент поставил знак — лишний.
            if v_smark is not null and v_smark <> '' then
              v_extra_marks := v_extra_marks + 1;
            end if;
          end if;
        end loop;

        if v_needed > 0 then
          v_score := v_q_max * greatest(0,
            (v_correct_marks - v_extra_marks)::numeric / v_needed
          );
        end if;
      end;

    -- ---------- Тип 6: математика ----------
    elsif v_q.type = 6 then
      -- Проверка LaTeX: точное совпадение после нормализации.
      -- Эквивалентность (Compute Engine) выполняется на клиенте
      -- ПЕРЕД отправкой и передаётся флагом "equivalent": true.
      -- Здесь проверяем либо точное совпадение, либо флаг эквивалентности.
      declare
        v_student_latex text;
        v_correct_latex text;
        v_equiv boolean;
        v_norm_student text;
        v_norm_correct text;
      begin
        v_student_latex := coalesce(v_ans ->> 'latex', '');
        v_correct_latex := coalesce(v_correct ->> 'latex', '');
        v_equiv := coalesce((v_ans ->> 'equivalent')::boolean, false);

        -- Нормализация: убрать пробелы, \left, \right, \dfrac -> \frac
        v_norm_student := replace(replace(replace(
          replace(v_student_latex, ' ', ''),
          '\left', ''), '\right', ''), '\dfrac', '\frac');
        v_norm_correct := replace(replace(replace(
          replace(v_correct_latex, ' ', ''),
          '\left', ''), '\right', ''), '\dfrac', '\frac');

        if v_norm_student = v_norm_correct or v_equiv then
          v_score := v_q_max;
        end if;
      end;
    end if;

    -- Сохранить ответ студента
    insert into public.attempt_answers (attempt_id, question_id, student_answer_json, score, max_score)
    values (p_attempt_id, v_q.id, v_ans, v_score, v_q_max)
    on conflict (attempt_id, question_id)
    do update set student_answer_json = excluded.student_answer_json,
                  score = excluded.score,
                  max_score = excluded.max_score;

    v_total_score := v_total_score + v_score;
  end loop;

  -- Процент и оценка
  if v_max_score > 0 then
    v_percent := round((v_total_score / v_max_score) * 100, 2);
  else
    v_percent := 0;
  end if;

  if v_percent >= v_test.threshold_excellent then
    v_grade := 'отлично';
  elsif v_percent >= v_test.threshold_good then
    v_grade := 'хорошо';
  elsif v_percent >= v_test.threshold_satisfactory then
    v_grade := 'удовлетворительно';
  else
    v_grade := 'неудовлетворительно';
  end if;

  -- Завершить попытку
  update public.attempts
  set score = v_total_score,
      max_score = v_max_score,
      percent = v_percent,
      grade = v_grade,
      finished_at = now(),
      duration_seconds = extract(epoch from (now() - started_at))::int
  where id = p_attempt_id;

  return jsonb_build_object(
    'score', v_total_score,
    'max_score', v_max_score,
    'percent', v_percent,
    'grade', v_grade
  );
end;
$$;

-- ------------------------------------------------------------
-- 3. get_attempt_result: студент смотрит свой результат.
--    Без правильных ответов.
-- ------------------------------------------------------------
create or replace function public.get_attempt_result(p_attempt_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_attempt record;
  v_test record;
  v_summary jsonb;
begin
  select * into v_attempt from public.attempts where id = p_attempt_id;
  if not found then
    return jsonb_build_object('error', 'Попытка не найдена');
  end if;

  select * into v_test from public.tests where id = v_attempt.test_id;

  select coalesce(jsonb_agg(jsonb_build_object(
    'question_id', aa.question_id,
    'score', aa.score,
    'max_score', aa.max_score
  )), '[]'::jsonb)
  into v_summary
  from public.attempt_answers aa
  where aa.attempt_id = p_attempt_id;

  return jsonb_build_object(
    'test_title', v_test.title,
    'fio', v_attempt.fio,
    'group_name', v_attempt.group_name,
    'score', v_attempt.score,
    'max_score', v_attempt.max_score,
    'percent', v_attempt.percent,
    'grade', v_attempt.grade,
    'duration_seconds', v_attempt.duration_seconds,
    'finished_at', v_attempt.finished_at,
    'summary', v_summary
  );
end;
$$;

-- ------------------------------------------------------------
-- 4. get_attempt_details: преподаватель смотрит подробности попытки.
--    Включает правильные ответы (только для teacher_id = auth.uid()).
-- ------------------------------------------------------------
create or replace function public.get_attempt_details(p_attempt_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_attempt record;
  v_test record;
  v_details jsonb;
begin
  select * into v_attempt from public.attempts where id = p_attempt_id;
  if not found then
    return jsonb_build_object('error', 'Попытка не найдена');
  end if;

  select * into v_test from public.tests where id = v_attempt.test_id;
  if v_test.teacher_id <> auth.uid() then
    return jsonb_build_object('error', 'Нет доступа');
  end if;

  select coalesce(jsonb_agg(jsonb_build_object(
    'question_id', q.id,
    'type', q.type,
    'difficulty', q.difficulty,
    'order_index', q.order_index,
    'content', q.content_json,
    'correct', qa.correct_json,
    'student_answer', coalesce(aa.student_answer_json, '{}'::jsonb),
    'score', coalesce(aa.score, 0),
    'max_score', coalesce(aa.max_score,
      case q.difficulty when 1 then 1 when 2 then 2 when 3 then 3 else 1 end)
  ) order by q.order_index), '[]'::jsonb)
  into v_details
  from public.questions q
  join public.question_answers qa on qa.question_id = q.id
  left join public.attempt_answers aa
    on aa.question_id = q.id and aa.attempt_id = p_attempt_id
  where q.test_id = v_attempt.test_id;

  return jsonb_build_object(
    'attempt', jsonb_build_object(
      'id', v_attempt.id,
      'fio', v_attempt.fio,
      'group_name', v_attempt.group_name,
      'score', v_attempt.score,
      'max_score', v_attempt.max_score,
      'percent', v_attempt.percent,
      'grade', v_attempt.grade,
      'started_at', v_attempt.started_at,
      'finished_at', v_attempt.finished_at,
      'duration_seconds', v_attempt.duration_seconds
    ),
    'details', v_details
  );
end;
$$;

-- ------------------------------------------------------------
-- 5. generate_test_code: случайный 6-значный код (не уникальность — проверка в приложении)
-- ------------------------------------------------------------
create or replace function public.generate_test_code()
returns text
language sql
as $$
  select lpad((floor(random() * 1000000))::int::text, 6, '0');
$$;

-- ============================================================
-- ПРАВА НА ВЫПОЛНЕНИЕ RPC
-- ============================================================

grant execute on function public.start_attempt(text, text, text) to anon, authenticated;
grant execute on function public.submit_attempt(uuid, jsonb) to anon, authenticated;
grant execute on function public.get_attempt_result(uuid) to anon, authenticated;
grant execute on function public.get_attempt_details(uuid) to authenticated;
grant execute on function public.generate_test_code() to authenticated;

-- ============================================================
-- ДЕМО-ДАННЫЕ
-- ============================================================
-- ВАЖНО: выполнять ПОСЛЕ создания преподавателя teacher@test.com
-- в Supabase Dashboard -> Authentication -> Users.
-- Замени <TEACHER_UUID> на реальный UUID пользователя teacher@test.com.

-- Раскомментируй и подставь UUID:
/*
do $$
declare
  v_teacher uuid := '<TEACHER_UUID>';
  v_test_id uuid;
  v_q1 uuid; v_q2 uuid; v_q3 uuid; v_q4 uuid; v_q5 uuid; v_q6 uuid;
begin
  insert into public.tests (teacher_id, title, description, code, is_open, time_limit_minutes)
  values (v_teacher, 'Демо-тест (все типы вопросов)', 'Тест для проверки всех 6 типов', '123456', true, 30)
  returning id into v_test_id;

  -- Тип 1: один верный
  insert into public.questions (test_id, type, difficulty, order_index, content_json)
  values (v_test_id, 1, 1, 0, '{"text":"Столица Армении?","options":["Ереван","Гюмри","Ванадзор","Дилижан"]}'::jsonb)
  returning id into v_q1;
  insert into public.question_answers (question_id, correct_json)
  values (v_q1, '{"correct":0}'::jsonb);

  -- Тип 2: несколько верных (частичный режим)
  insert into public.questions (test_id, type, difficulty, order_index, content_json)
  values (v_test_id, 2, 2, 1, '{"text":"Выберите гласные буквы русского алфавита","options":["А","Б","У","К"],"mode":"partial"}'::jsonb)
  returning id into v_q2;
  insert into public.question_answers (question_id, correct_json)
  values (v_q2, '{"correct":[0,2]}'::jsonb);

  -- Тип 3: ввод текста
  insert into public.questions (test_id, type, difficulty, order_index, content_json)
  values (v_test_id, 3, 1, 2, '{"text":"Сколько дней в неделе? (число)"}'::jsonb)
  returning id into v_q3;
  insert into public.question_answers (question_id, correct_json)
  values (v_q3, '{"accepted":["7","семь"]}'::jsonb);

  -- Тип 4: пропущенные буквы
  insert into public.questions (test_id, type, difficulty, order_index, content_json)
  values (v_test_id, 4, 2, 3, '{"segments":[{"type":"text","value":"Прив"},{"type":"blank","id":"b1"},{"type":"text","value":"т, мир!"}],"blank_count":1}'::jsonb)
  returning id into v_q4;
  insert into public.question_answers (question_id, correct_json)
  values (v_q4, '{"blanks":[{"id":"b1","answer":"е"}]}'::jsonb);

  -- Тип 5: знаки препинания
  insert into public.questions (test_id, type, difficulty, order_index, content_json)
  values (v_test_id, 5, 3, 4, '{"words":["Я","люблю","Москву","и","Санкт-Петербург"],"gap_count":4}'::jsonb)
  returning id into v_q5;
  insert into public.question_answers (question_id, correct_json)
  values (v_q5, '{"punctuation":[{"gap":0,"mark":null},{"gap":1,"mark":null},{"gap":2,"mark":","},{"gap":3,"mark":null}]}'::jsonb);

  -- Тип 6: математика
  insert into public.questions (test_id, type, difficulty, order_index, content_json)
  values (v_test_id, 6, 2, 5, '{"text":"Чему равна половина единицы?","equivalence":true}'::jsonb)
  returning id into v_q6;
  insert into public.question_answers (question_id, correct_json)
  values (v_q6, '{"latex":"\\frac{1}{2}"}'::jsonb);
end $$;
*/