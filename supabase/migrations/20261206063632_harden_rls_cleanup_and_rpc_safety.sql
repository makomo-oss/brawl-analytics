-- Hardening migration for Issues #13, #14, and #15:
-- - Issue #14: Revoke public/anon/authenticated SELECT policy and grants on dynamic_synergies.
-- - Issue #13: Serialize cleanup_expired_match_history batches to prevent concurrent overlap/early exit.
-- - Issue #15: Fix player_auto_sync 10-subscription cap bypass, 50s dispatch timeout, UTC timestamp comparisons,
--              and pg_safeupdate / bounded-window safety in track_analytics_history_days.

SET LOCAL lock_timeout = '3s';
SET LOCAL statement_timeout = '30s';

-- 1. Issue #14: Lock down dynamic_synergies (missed in 20261202140152_enable_rls_initial_tables.sql)
ALTER TABLE public.dynamic_synergies ENABLE ROW LEVEL SECURITY;
ALTER POLICY "Allow public read access on dynamic_synergies" ON public.dynamic_synergies TO service_role USING (true);
REVOKE ALL ON public.dynamic_synergies FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.dynamic_synergies TO service_role;

-- 2. Issue #13: Serialize cleanup_expired_match_history to prevent concurrent DELETE collisions
CREATE OR REPLACE FUNCTION public.cleanup_expired_match_history(
    p_before timestamptz DEFAULT (now() - interval '60 days'),
    p_batch_size integer DEFAULT 5000
)
RETURNS integer
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
SET statement_timeout = '30s'
AS $$
DECLARE
    v_cutoff timestamp without time zone;
    v_limit integer;
    v_deleted integer := 0;
BEGIN
    IF p_before IS NULL THEN
        RAISE EXCEPTION 'p_before must not be null';
    END IF;
    -- Prevent pg_cron and manual/workflow cleanup from racing on the same oldest rows.
    PERFORM pg_advisory_xact_lock(806331003);
    v_cutoff := (p_before AT TIME ZONE 'UTC');
    v_limit := greatest(1, least(coalesce(p_batch_size, 5000), 10000));

    WITH target AS (
        SELECT match_id
        FROM public.match_raw_history
        WHERE match_at < v_cutoff
        ORDER BY match_at ASC, match_id ASC
        LIMIT v_limit
        FOR UPDATE SKIP LOCKED
    ),
    deleted AS (
        DELETE FROM public.match_raw_history m
        USING target t
        WHERE m.match_id = t.match_id
        RETURNING 1
    )
    SELECT count(*)::integer INTO v_deleted FROM deleted;

    RETURN v_deleted;
END;
$$;

REVOKE ALL ON FUNCTION public.cleanup_expired_match_history(timestamptz, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.cleanup_expired_match_history(timestamptz, integer) TO service_role;

-- 3. Issue #15: Fix 10-subscription cap bypass on re-enabling a disabled subscription
CREATE OR REPLACE FUNCTION public.set_player_auto_sync(p_tag text, p_token_hash text, p_enabled boolean)
RETURNS void
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
    was_active boolean;
BEGIN
    -- Serialize registration capacity and setting changes, including multiple browsers.
    PERFORM pg_advisory_xact_lock(806331002);
    IF NOT EXISTS (SELECT 1 FROM public.players WHERE player_tag = p_tag) THEN
        RAISE EXCEPTION 'player_not_found';
    END IF;
    IF NOT p_enabled AND NOT EXISTS (
        SELECT 1 FROM public.player_auto_sync_subscriptions
        WHERE player_tag = p_tag AND token_hash = p_token_hash
    ) THEN
        RETURN;
    END IF;
    IF p_enabled
       AND NOT EXISTS (
           SELECT 1 FROM public.player_auto_sync_subscriptions
           WHERE player_tag = p_tag AND token_hash = p_token_hash AND enabled
       )
       AND (SELECT count(*) FROM public.player_auto_sync_subscriptions WHERE player_tag = p_tag AND enabled) >= 10
    THEN
        RAISE EXCEPTION 'auto_sync_capacity';
    END IF;
    SELECT EXISTS (
        SELECT 1 FROM public.player_auto_sync_subscriptions WHERE player_tag = p_tag AND enabled
    ) INTO was_active;
    IF p_enabled AND NOT was_active
       AND (SELECT count(DISTINCT player_tag) FROM public.player_auto_sync_subscriptions WHERE enabled) >= 100
    THEN
        RAISE EXCEPTION 'auto_sync_capacity';
    END IF;
    INSERT INTO public.player_auto_sync_queue(player_tag) VALUES (p_tag) ON CONFLICT DO NOTHING;
    PERFORM 1 FROM public.player_auto_sync_queue WHERE player_tag = p_tag FOR UPDATE;
    INSERT INTO public.player_auto_sync_subscriptions(player_tag, token_hash, enabled)
        VALUES (p_tag, p_token_hash, p_enabled)
        ON CONFLICT (player_tag, token_hash) DO UPDATE SET enabled = excluded.enabled, updated_at = now();
    IF p_enabled AND NOT was_active THEN
        UPDATE public.player_auto_sync_queue
        SET next_sync_at = now(), interval_minutes = 5,
            idle_runs = 0, error_runs = 0, last_error = NULL, lease_token = NULL, lease_until = NULL
        WHERE player_tag = p_tag;
    ELSIF NOT EXISTS (
        SELECT 1 FROM public.player_auto_sync_subscriptions WHERE player_tag = p_tag AND enabled
    ) THEN
        UPDATE public.player_auto_sync_queue
        SET lease_token = NULL, lease_until = NULL
        WHERE player_tag = p_tag;
    END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.set_player_auto_sync(text, text, boolean) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.set_player_auto_sync(text, text, boolean) TO service_role;

-- 4. Issue #15: Use explicit UTC timestamp comparisons in finish_player_auto_sync
CREATE OR REPLACE FUNCTION public.finish_player_auto_sync(p_tag text, p_lease uuid, p_records jsonb, p_state jsonb)
RETURNS boolean
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
    v_now_utc timestamp without time zone := (now() AT TIME ZONE 'UTC');
BEGIN
    PERFORM 1 FROM public.player_auto_sync_queue WHERE player_tag = p_tag AND lease_token = p_lease FOR UPDATE;
    IF NOT FOUND OR NOT EXISTS (
        SELECT 1 FROM public.player_auto_sync_subscriptions WHERE player_tag = p_tag AND enabled
    ) THEN
        RETURN false;
    END IF;
    INSERT INTO public.match_raw_history(
        match_id, battle_uid, player_tag, match_at, match_type, mode, map_id, result, hero_used, allies, opponents
    )
    SELECT r.match_id, r.battle_uid, p_tag, r.match_at, r.match_type, r.mode, r.map_id, r.result, r.hero_used, r.allies, r.opponents
    FROM jsonb_to_recordset(p_records) AS r(
        match_id text, battle_uid text, match_at timestamp, match_type text,
        mode text, map_id text, result text, hero_used text, allies text[], opponents text[]
    )
    WHERE r.match_at >= v_now_utc - interval '60 days' AND r.match_at <= v_now_utc
    ON CONFLICT (match_id) DO NOTHING;

    UPDATE public.player_auto_sync_queue
    SET next_sync_at = (p_state->>'next_sync_at')::timestamptz,
        interval_minutes = (p_state->>'interval_minutes')::integer,
        idle_runs = coalesce((p_state->>'idle_runs')::integer, idle_runs),
        error_runs = (p_state->>'error_runs')::integer,
        last_sync_at = coalesce((p_state->>'last_sync_at')::timestamptz, last_sync_at),
        last_observed_at = coalesce((p_state->>'last_observed_at')::timestamptz, last_observed_at),
        last_new_matches = coalesce((p_state->>'last_new_matches')::integer, last_new_matches),
        gap_detected_at = coalesce((p_state->>'gap_detected_at')::timestamptz, gap_detected_at),
        last_error = p_state->>'last_error',
        lease_token = NULL,
        lease_until = NULL
    WHERE player_tag = p_tag;
    RETURN true;
END;
$$;

REVOKE ALL ON FUNCTION public.finish_player_auto_sync(text, uuid, jsonb, jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.finish_player_auto_sync(text, uuid, jsonb, jsonb) TO service_role;

-- 5. Issue #15: Keep dispatch_player_auto_sync timeout under 1-minute cron interval (50s)
CREATE OR REPLACE FUNCTION public.dispatch_player_auto_sync()
RETURNS bigint
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
    endpoint text;
    secret text;
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM public.player_auto_sync_queue q
        WHERE q.next_sync_at <= now() AND (q.lease_until IS NULL OR q.lease_until < now())
          AND EXISTS (
              SELECT 1 FROM public.player_auto_sync_subscriptions s
              WHERE s.player_tag = q.player_tag AND s.enabled
          )
    ) THEN
        RETURN NULL;
    END IF;
    SELECT decrypted_secret INTO endpoint FROM vault.decrypted_secrets WHERE name = 'brawl_auto_sync_url';
    SELECT decrypted_secret INTO secret FROM vault.decrypted_secrets WHERE name = 'brawl_auto_sync_secret';
    IF endpoint IS NULL OR secret IS NULL THEN
        RETURN NULL;
    END IF;
    RETURN net.http_post(
        url := endpoint,
        headers := jsonb_build_object('Content-Type', 'application/json', 'auto-sync-secret', secret),
        body := '{}'::jsonb,
        timeout_milliseconds := 50000
    );
END;
$$;

REVOKE ALL ON FUNCTION public.dispatch_player_auto_sync() FROM PUBLIC, anon, authenticated, service_role;

-- 6. Issue #15: Explicit UTC timestamp comparisons and O->0 normalization in crawler seed RPCs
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
    v_cutoff timestamp without time zone := (now() AT TIME ZONE 'UTC') - interval '1 day';
    v_anchors text[];
    v_missing integer;
    v_fallback text[];
BEGIN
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
    v_cutoff timestamp without time zone := (now() AT TIME ZONE 'UTC') - interval '6 hours';
    v_excluded text[];
    v_tags text[];
BEGIN
    SELECT coalesce(array_agg(replace(upper(replace(trim(t), '#', '')), 'O', '0')), '{}'::text[])
    INTO v_excluded
    FROM unnest(coalesce(p_excluded, '{}'::text[])) AS t
    WHERE t IS NOT NULL AND trim(t) <> '';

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

    RETURN coalesce(v_tags, '{}'::text[]);
END;
$$;

REVOKE ALL ON FUNCTION public.select_crawler_elite_refresh_tags(text[], integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.select_crawler_elite_refresh_tags(text[], integer) TO service_role;

-- 7. Issue #15: Fix pg_safeupdate compatibility on TRUNCATE, avoid re-inserting expired DELETE days,
--    and deduplicate the UPDATE FULL JOIN into a single CTE scan.
CREATE OR REPLACE FUNCTION public.track_analytics_history_days()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
    v_window_start timestamp without time zone := (now() AT TIME ZONE 'UTC') - interval '65 days';
BEGIN
    IF TG_OP = 'INSERT' THEN
        INSERT INTO public.analytics_history_days(match_day)
        SELECT DISTINCT match_at::date FROM new_rows ORDER BY 1
        ON CONFLICT (match_day) DO UPDATE SET revision = gen_random_uuid();
    ELSIF TG_OP = 'DELETE' THEN
        -- Only invalidate days within the active analytics window so 60-day cleanup does not
        -- continuously re-insert expired historical dates into analytics_history_days.
        INSERT INTO public.analytics_history_days(match_day)
        SELECT DISTINCT match_at::date
        FROM old_rows
        WHERE match_at >= v_window_start
        ORDER BY 1
        ON CONFLICT (match_day) DO UPDATE SET revision = gen_random_uuid();
    ELSIF TG_OP = 'UPDATE' THEN
        WITH diff AS (
            SELECT o.match_at::date AS old_day, n.match_at::date AS new_day
            FROM old_rows o FULL JOIN new_rows n USING (match_id)
            WHERE o.match_id IS NULL OR n.match_id IS NULL OR
              (to_jsonb(o) - 'collected_at') IS DISTINCT FROM (to_jsonb(n) - 'collected_at')
        )
        INSERT INTO public.analytics_history_days(match_day)
        SELECT DISTINCT match_day FROM (
            SELECT old_day AS match_day FROM diff
            UNION
            SELECT new_day AS match_day FROM diff
        ) changed
        WHERE match_day IS NOT NULL
        ORDER BY match_day
        ON CONFLICT (match_day) DO UPDATE SET revision = gen_random_uuid();
    ELSIF TG_OP = 'TRUNCATE' THEN
        UPDATE public.analytics_history_days
        SET revision = gen_random_uuid()
        WHERE match_day IS NOT NULL;
    END IF;
    RETURN NULL;
END;
$$;

REVOKE ALL ON FUNCTION public.track_analytics_history_days() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.track_analytics_history_days() TO service_role;

NOTIFY pgrst, 'reload schema';
