-- Persist crawler 404 players as not_found and add highest_ranked_rank fallback for season resets.
SET LOCAL lock_timeout = '3s';
SET LOCAL statement_timeout = '30s';

CREATE INDEX IF NOT EXISTS idx_players_crawler_verified_highest_elite_updated
    ON public.players (updated_at, player_tag)
    WHERE (unlocked_characters->>'profile_status') = 'verified'
      AND substring((unlocked_characters->>'highest_ranked_rank') FROM '^[0-9]+$')::int >= 13;

ANALYZE public.players;

CREATE OR REPLACE FUNCTION public.mark_crawler_players_not_found(
    p_tags text[] DEFAULT '{}'
)
RETURNS integer
LANGUAGE plpgsql
VOLATILE
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
    v_tags text[];
    v_updated integer := 0;
BEGIN
    SELECT coalesce(array_agg(DISTINCT replace(upper(replace(trim(t), '#', '')), 'O', '0')), '{}'::text[])
    INTO v_tags
    FROM unnest(coalesce(p_tags, '{}'::text[])) AS t
    WHERE t IS NOT NULL AND trim(t) <> '';

    IF coalesce(array_length(v_tags, 1), 0) = 0 THEN
        RETURN 0;
    END IF;

    UPDATE public.players
    SET unlocked_characters = jsonb_set(
            coalesce(unlocked_characters, '{}'::jsonb),
            '{profile_status}',
            '"not_found"'::jsonb,
            true
        ),
        updated_at = now()
    WHERE player_tag = ANY(v_tags)
      AND coalesce(unlocked_characters->>'profile_status', '') <> 'not_found';

    GET DIAGNOSTICS v_updated = ROW_COUNT;
    RETURN v_updated;
END;
$$;

REVOKE ALL ON FUNCTION public.mark_crawler_players_not_found(text[]) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.mark_crawler_players_not_found(text[]) TO service_role;

CREATE OR REPLACE FUNCTION public.select_crawler_anchor_tags(
    p_limit integer DEFAULT 10
)
RETURNS text[]
LANGUAGE plpgsql
VOLATILE
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
    v_limit integer := greatest(1, least(coalesce(p_limit, 10), 100));
    v_cutoff timestamptz := now() - interval '1 day';
    v_anchors text[];
    v_missing integer;
    v_fallback text[];
BEGIN
    -- 1. Prefer recently verified current Elite+ players.
    SELECT coalesce(array_agg(tag), '{}'::text[])
    INTO v_anchors
    FROM (
        SELECT replace(upper(replace(trim(player_tag), '#', '')), 'O', '0') AS tag
        FROM public.players
        WHERE (unlocked_characters->>'profile_status') = 'verified'
          AND substring((unlocked_characters->>'ranked_rank') FROM '^[0-9]+$')::int >= 13
          AND updated_at >= v_cutoff
          AND player_tag IS NOT NULL
          AND trim(player_tag) <> ''
        ORDER BY random()
        LIMIT v_limit
    ) fresh;

    -- 2. Season-reset bridge: fall back to verified players with highest_ranked_rank >= 13.
    v_missing := v_limit - coalesce(array_length(v_anchors, 1), 0);
    IF v_missing > 0 THEN
        SELECT coalesce(array_agg(tag), '{}'::text[])
        INTO v_fallback
        FROM (
            SELECT replace(upper(replace(trim(player_tag), '#', '')), 'O', '0') AS tag
            FROM public.players
            WHERE (unlocked_characters->>'profile_status') = 'verified'
              AND substring((unlocked_characters->>'highest_ranked_rank') FROM '^[0-9]+$')::int >= 13
              AND player_tag IS NOT NULL
              AND trim(player_tag) <> ''
              AND replace(upper(replace(trim(player_tag), '#', '')), 'O', '0') <> ALL(v_anchors)
            ORDER BY random()
            LIMIT v_missing
        ) season_bridge;

        v_anchors := v_anchors || v_fallback;
    END IF;

    -- 3. Final fallback: any verified player.
    v_missing := v_limit - coalesce(array_length(v_anchors, 1), 0);
    IF v_missing > 0 THEN
        SELECT coalesce(array_agg(tag), '{}'::text[])
        INTO v_fallback
        FROM (
            SELECT replace(upper(replace(trim(player_tag), '#', '')), 'O', '0') AS tag
            FROM public.players
            WHERE (unlocked_characters->>'profile_status') = 'verified'
              AND player_tag IS NOT NULL
              AND trim(player_tag) <> ''
              AND replace(upper(replace(trim(player_tag), '#', '')), 'O', '0') <> ALL(v_anchors)
            ORDER BY random()
            LIMIT v_missing
        ) others;

        v_anchors := v_anchors || v_fallback;
    END IF;

    RETURN coalesce(v_anchors, '{}'::text[]);
END;
$$;

REVOKE ALL ON FUNCTION public.select_crawler_anchor_tags(integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.select_crawler_anchor_tags(integer) TO service_role;

CREATE OR REPLACE FUNCTION public.select_crawler_elite_refresh_tags(
    p_excluded text[] DEFAULT '{}',
    p_limit integer DEFAULT 50
)
RETURNS text[]
LANGUAGE plpgsql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
    v_limit integer := greatest(1, least(coalesce(p_limit, 50), 200));
    v_cutoff timestamptz := now() - interval '6 hours';
    v_excluded text[];
    v_tags text[];
    v_missing integer;
    v_fallback text[];
BEGIN
    SELECT coalesce(array_agg(replace(upper(replace(trim(t), '#', '')), 'O', '0')), '{}'::text[])
    INTO v_excluded
    FROM unnest(coalesce(p_excluded, '{}'::text[])) AS t
    WHERE t IS NOT NULL AND trim(t) <> '';

    -- 1. Rotate oldest current Elite+ profiles first.
    SELECT coalesce(array_agg(tag ORDER BY updated_at ASC, tag ASC), '{}'::text[])
    INTO v_tags
    FROM (
        SELECT updated_at, replace(upper(replace(trim(player_tag), '#', '')), 'O', '0') AS tag
        FROM public.players
        WHERE (unlocked_characters->>'profile_status') = 'verified'
          AND substring((unlocked_characters->>'ranked_rank') FROM '^[0-9]+$')::int >= 13
          AND updated_at < v_cutoff
          AND player_tag IS NOT NULL
          AND trim(player_tag) <> ''
          AND replace(upper(replace(trim(player_tag), '#', '')), 'O', '0') <> ALL(v_excluded)
        ORDER BY updated_at ASC, player_tag ASC
        LIMIT v_limit
    ) candidates;

    -- 2. Season-reset bridge: fill remaining slots from verified highest_ranked_rank >= 13.
    v_missing := v_limit - coalesce(array_length(v_tags, 1), 0);
    IF v_missing > 0 THEN
        SELECT coalesce(array_agg(tag ORDER BY updated_at ASC, tag ASC), '{}'::text[])
        INTO v_fallback
        FROM (
            SELECT updated_at, replace(upper(replace(trim(player_tag), '#', '')), 'O', '0') AS tag
            FROM public.players
            WHERE (unlocked_characters->>'profile_status') = 'verified'
              AND substring((unlocked_characters->>'highest_ranked_rank') FROM '^[0-9]+$')::int >= 13
              AND updated_at < v_cutoff
              AND player_tag IS NOT NULL
              AND trim(player_tag) <> ''
              AND replace(upper(replace(trim(player_tag), '#', '')), 'O', '0') <> ALL(v_excluded || v_tags)
            ORDER BY updated_at ASC, player_tag ASC
            LIMIT v_missing
        ) season_candidates;

        v_tags := v_tags || v_fallback;
    END IF;

    RETURN coalesce(v_tags, '{}'::text[]);
END;
$$;

REVOKE ALL ON FUNCTION public.select_crawler_elite_refresh_tags(text[], integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.select_crawler_elite_refresh_tags(text[], integer) TO service_role;

NOTIFY pgrst, 'reload schema';
