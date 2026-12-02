-- Enable Row Level Security and revoke public/anon/authenticated privileges
-- on the six initial tables created in 00_initial_schema.sql.
-- All application reads/writes go through the FastAPI backend using service_role.

ALTER TABLE public.players ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.players FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.players TO service_role;

ALTER TABLE public.match_raw_history ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.match_raw_history FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.match_raw_history TO service_role;

ALTER TABLE public.macro_map_stats ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.macro_map_stats FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.macro_map_stats TO service_role;

ALTER TABLE public.dynamic_counters ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.dynamic_counters FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.dynamic_counters TO service_role;

ALTER TABLE public.player_map_stats ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.player_map_stats FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.player_map_stats TO service_role;

ALTER TABLE public.season_booster_characters ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.season_booster_characters FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.season_booster_characters TO service_role;
