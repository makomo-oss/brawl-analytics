-- Speed up match_participant_ids GIN rechecks for standard 3v3 rows (bit-for-bit identical output)
-- and optimize character_pair_stats to eliminate 4x CTE rescans, disk spills, and 8s PostgREST timeouts.

CREATE OR REPLACE FUNCTION public.match_participant_ids(p_hero text, p_allies text[], p_opponents text[])
 RETURNS text[]
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO ''
AS $function$
    SELECT CASE
        WHEN coalesce(array_length(p_allies, 1), 0) = 2
         AND coalesce(array_length(p_opponents, 1), 0) = 3 THEN
            ARRAY[
                translate(lower(trim(p_hero)), ' _-.&', ''),
                translate(lower(trim(p_allies[1])), ' _-.&', ''),
                translate(lower(trim(p_allies[2])), ' _-.&', ''),
                translate(lower(trim(p_opponents[1])), ' _-.&', ''),
                translate(lower(trim(p_opponents[2])), ' _-.&', ''),
                translate(lower(trim(p_opponents[3])), ' _-.&', '')
            ]
        ELSE
            ARRAY(
                SELECT translate(lower(trim(character)), ' _-.&', '')
                FROM unnest(ARRAY[p_hero] || coalesce(p_allies, '{}'::text[])
                            || coalesce(p_opponents, '{}'::text[])) character
            )
    END;
$function$;

REVOKE ALL ON FUNCTION public.match_participant_ids(text, text[], text[]) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.match_participant_ids(text, text[], text[]) TO service_role;

CREATE OR REPLACE FUNCTION public.character_pair_stats(
    p_character text,
    p_type text DEFAULT 'global'::text,
    p_mode text DEFAULT NULL::text,
    p_map text DEFAULT NULL::text,
    p_rank text DEFAULT 'all'::text
)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE
 SECURITY INVOKER
 SET search_path TO ''
 SET work_mem TO '48MB'
 SET statement_timeout TO '25s'
AS $function$
DECLARE
    pair_result jsonb;
    v_target_id text;
BEGIN
    v_target_id := coalesce(translate(lower(trim(p_character)), ' _-.&', ''), '');
    IF v_target_id = '' THEN
        RETURN '[]'::jsonb;
    END IF;

    EXECUTE $pair_query$
WITH target AS (
    SELECT $1::text AS id,
           CASE WHEN $5 IN ('mythic','legendary','masters') THEN $5 ELSE 'all' END AS cohort
), eligible_players AS MATERIALIZED (
    SELECT player_tag FROM public.players
    WHERE $2='gachi' AND name NOT LIKE 'Mock (Error:%'
      AND substring((unlocked_characters->>'ranked_rank') from '^[0-9]+$')::int BETWEEN 13 AND 15
      AND (SELECT cohort FROM target) IN ('all','mythic')
    UNION ALL
    SELECT player_tag FROM public.players
    WHERE $2='gachi' AND name NOT LIKE 'Mock (Error:%'
      AND substring((unlocked_characters->>'ranked_rank') from '^[0-9]+$')::int BETWEEN 16 AND 18
      AND (SELECT cohort FROM target) IN ('all','legendary')
    UNION ALL
    SELECT player_tag FROM public.players
    WHERE $2='gachi' AND name NOT LIKE 'Mock (Error:%'
      AND substring((unlocked_characters->>'ranked_rank') from '^[0-9]+$')::int BETWEEN 19 AND 100
      AND (SELECT cohort FROM target) IN ('all','masters')
), base AS (
    SELECT coalesce(nullif(m.battle_uid,''),m.match_id) AS game,
           lower(trim(m.hero_used)) AS hero,
           translate(lower(trim(m.hero_used)),' _-.&','') = t.id AS hero_is_target,
           m.allies, m.opponents,
           (m.result='victory')::int AS win,
           power(2.0,-least(age.days,30.0)/30.0-greatest(age.days-30.0,0.0)/7.0) AS weight,
           t.id AS target_id
    FROM target t
    CROSS JOIN public.match_raw_history m
    LEFT JOIN eligible_players p ON p.player_tag=m.player_tag
    CROSS JOIN LATERAL (
        SELECT greatest(0.0,extract(epoch from ((now() at time zone 'UTC')-m.match_at))/86400.0) AS days
    ) age
    WHERE m.match_at >= (now() at time zone 'UTC')-interval '60 days'
      AND m.result IN ('victory','defeat')
      AND m.mode IN ('brawlBall','gemGrab','hotZone','heist','bounty','knockout')
      AND m.match_type IN ('ranked','soloRanked','teamRanked')
      AND public.match_participant_ids(m.hero_used,m.allies,m.opponents) && ARRAY[$1::text]
      AND ($3 IS NULL OR m.mode=$3) AND ($4 IS NULL OR m.map_id=$4)
      AND ($2='global' OR (
          $2='gachi' AND m.match_type IN ('soloRanked','teamRanked')
          AND p.player_tag IS NOT NULL
      ))
), pairs AS (
    SELECT b.game, p.kind, p.a, p.b, p.win, b.weight
    FROM base b
    CROSS JOIN LATERAL (
        SELECT 'counter'::text AS kind, b.hero AS a, lower(trim(e)) AS b, b.win AS win
        FROM unnest(b.opponents) e
        WHERE b.hero_is_target
        UNION ALL
        SELECT 'counter'::text, lower(trim(e)), b.hero, 1 - b.win
        FROM unnest(b.opponents) e
        WHERE translate(lower(trim(e)), ' _-.&', '') = b.target_id
        UNION ALL
        SELECT 'synergy'::text, b.hero, lower(trim(e)), b.win
        FROM unnest(b.allies) e
        WHERE b.hero_is_target
        UNION ALL
        SELECT 'synergy'::text, lower(trim(e)), b.hero, b.win
        FROM unnest(b.allies) e
        WHERE translate(lower(trim(e)), ' _-.&', '') = b.target_id
    ) p
    WHERE p.a NOT IN ('','unknown','nan') AND p.b NOT IN ('','unknown','nan') AND p.a <> p.b
), unique_pairs AS (
    SELECT game, kind, a, b, win, max(weight) AS weight
    FROM pairs
    GROUP BY game, kind, a, b, win
), grouped AS (
    SELECT kind, a AS char_a, b AS char_b, count(*) AS match_count, sum(win) AS win_count,
           sum(weight)::float8 AS weighted_matches, sum(weight*win)::float8 AS weighted_wins
    FROM unique_pairs GROUP BY kind, a, b
)
SELECT coalesce(jsonb_agg(to_jsonb(grouped)),'[]'::jsonb) FROM grouped;
    $pair_query$ INTO pair_result USING v_target_id, p_type, p_mode, p_map, p_rank;
    RETURN pair_result;
END;
$function$;

REVOKE ALL ON FUNCTION public.character_pair_stats(text, text, text, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.character_pair_stats(text, text, text, text, text) TO service_role;
NOTIFY pgrst, 'reload schema';
