PRAGMA journal_mode = WAL;
PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS creatives (
 id TEXT PRIMARY KEY, name TEXT NOT NULL, mime TEXT NOT NULL, width INTEGER NOT NULL, height INTEGER NOT NULL,
 bytes BLOB NOT NULL, created_at INTEGER NOT NULL,
 gender TEXT NOT NULL DEFAULT 'all', age_group TEXT NOT NULL DEFAULT 'all', device TEXT NOT NULL DEFAULT 'all'
);
CREATE TABLE IF NOT EXISTS publishers (
 id TEXT PRIMARY KEY, name TEXT NOT NULL, origin TEXT NOT NULL UNIQUE, region TEXT NOT NULL, category TEXT NOT NULL,
 enabled INTEGER NOT NULL DEFAULT 1, created_at INTEGER NOT NULL, audience_key TEXT
);
CREATE TABLE IF NOT EXISTS placements (
 id TEXT PRIMARY KEY, publisher_id TEXT NOT NULL REFERENCES publishers(id), name TEXT NOT NULL,
 width INTEGER NOT NULL, height INTEGER NOT NULL, enabled INTEGER NOT NULL DEFAULT 1, created_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS campaigns (
 id TEXT PRIMARY KEY, name TEXT NOT NULL, brand TEXT NOT NULL, creative_id TEXT NOT NULL REFERENCES creatives(id),
 placement_id TEXT NOT NULL REFERENCES placements(id), country TEXT NOT NULL DEFAULT 'all', ad_category TEXT NOT NULL DEFAULT 'all', interest_targets TEXT NOT NULL DEFAULT '[]', destination TEXT NOT NULL, status TEXT NOT NULL CHECK(status IN ('Draft','Active','Paused')),
 budget_milli INTEGER NOT NULL, cpm INTEGER NOT NULL, spent_milli INTEGER NOT NULL DEFAULT 0, reserved_milli INTEGER NOT NULL DEFAULT 0,
 impressions INTEGER NOT NULL DEFAULT 0, clicks INTEGER NOT NULL DEFAULT 0,
 starts_at INTEGER NOT NULL, ends_at INTEGER, last_served_at INTEGER NOT NULL DEFAULT 0, created_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS decisions (
 token TEXT PRIMARY KEY, campaign_id TEXT NOT NULL REFERENCES campaigns(id), placement_id TEXT NOT NULL REFERENCES placements(id),
 creative_id TEXT NOT NULL REFERENCES creatives(id), destination TEXT NOT NULL, cost_milli INTEGER NOT NULL,
 created_at INTEGER NOT NULL, expires_at INTEGER NOT NULL, state TEXT NOT NULL DEFAULT 'pending', impression_at INTEGER, click_at INTEGER
);
CREATE INDEX IF NOT EXISTS decisions_expiry ON decisions(state, expires_at);
CREATE INDEX IF NOT EXISTS decisions_impressions ON decisions(impression_at);
CREATE INDEX IF NOT EXISTS decisions_clicks ON decisions(click_at);
CREATE INDEX IF NOT EXISTS campaigns_placement ON campaigns(placement_id, status);
CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS sessions (token_hash TEXT PRIMARY KEY, expires_at INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS audience_profiles (
 publisher_id TEXT NOT NULL REFERENCES publishers(id), profile_hash TEXT NOT NULL,
 created_at INTEGER NOT NULL, expires_at INTEGER NOT NULL, notice TEXT NOT NULL,
 training INTEGER NOT NULL DEFAULT 0, gender TEXT NOT NULL DEFAULT 'all', age_group TEXT NOT NULL DEFAULT 'all',
 PRIMARY KEY(publisher_id,profile_hash)
);
CREATE TABLE IF NOT EXISTS audience_events (
 publisher_id TEXT NOT NULL, profile_hash TEXT NOT NULL, event_id TEXT NOT NULL,
 category TEXT NOT NULL, created_at INTEGER NOT NULL,
 PRIMARY KEY(publisher_id,profile_hash,event_id),
 FOREIGN KEY(publisher_id,profile_hash) REFERENCES audience_profiles(publisher_id,profile_hash) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS audience_profiles_expiry ON audience_profiles(expires_at);
CREATE INDEX IF NOT EXISTS audience_events_profile ON audience_events(publisher_id,profile_hash,created_at);
CREATE TABLE IF NOT EXISTS audience_revisions (publisher_id TEXT PRIMARY KEY, revision INTEGER NOT NULL DEFAULT 0);
CREATE TABLE IF NOT EXISTS audience_models (
 publisher_id TEXT PRIMARY KEY REFERENCES publishers(id), version TEXT NOT NULL, revision INTEGER NOT NULL,
 trained_at INTEGER NOT NULL, active INTEGER NOT NULL DEFAULT 0, bundle TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS audience_nonces (publisher_id TEXT NOT NULL, nonce TEXT NOT NULL, created_at INTEGER NOT NULL, PRIMARY KEY(publisher_id,nonce));
CREATE TABLE IF NOT EXISTS publisher_sdk (
 publisher_id TEXT PRIMARY KEY REFERENCES publishers(id), settings TEXT NOT NULL,
 revision INTEGER NOT NULL DEFAULT 1, notice_revision INTEGER NOT NULL DEFAULT 1, updated_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS audience_sources (
 publisher_id TEXT NOT NULL, profile_hash TEXT NOT NULL, source_key TEXT NOT NULL,
 last_seen_at INTEGER NOT NULL, expires_at INTEGER NOT NULL,
 PRIMARY KEY(publisher_id,profile_hash,source_key),
 FOREIGN KEY(publisher_id,profile_hash) REFERENCES audience_profiles(publisher_id,profile_hash) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS audience_sources_expiry ON audience_sources(expires_at);

CREATE TABLE IF NOT EXISTS identity_links (
 publisher_id TEXT NOT NULL, profile_hash TEXT NOT NULL, kind TEXT NOT NULL, value TEXT NOT NULL,
 advertiser TEXT NOT NULL, evidence TEXT NOT NULL, meta_permission INTEGER NOT NULL DEFAULT 0,
 google_permission INTEGER NOT NULL DEFAULT 0, advertiser_first_party INTEGER NOT NULL DEFAULT 0,
 created_at INTEGER NOT NULL, expires_at INTEGER NOT NULL,
 PRIMARY KEY(publisher_id,profile_hash,kind),
 FOREIGN KEY(publisher_id,profile_hash) REFERENCES audience_profiles(publisher_id,profile_hash) ON DELETE CASCADE
);
CREATE TABLE IF NOT EXISTS audience_destinations (
 publisher_id TEXT NOT NULL REFERENCES publishers(id), destination TEXT NOT NULL, account_id TEXT NOT NULL,
 advertiser TEXT NOT NULL, evidence TEXT NOT NULL, enabled INTEGER NOT NULL DEFAULT 0, updated_at INTEGER NOT NULL,
 terms_accepted INTEGER NOT NULL DEFAULT 0, PRIMARY KEY(publisher_id,destination)
);
CREATE TABLE IF NOT EXISTS audience_exposures (
 decision_token TEXT PRIMARY KEY REFERENCES decisions(token), created_at INTEGER NOT NULL,
 publisher_id TEXT NOT NULL, profile_hash TEXT NOT NULL,
 FOREIGN KEY(publisher_id,profile_hash) REFERENCES audience_profiles(publisher_id,profile_hash) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS audience_exposures_profile ON audience_exposures(publisher_id,profile_hash,created_at);
CREATE TABLE IF NOT EXISTS audience_export_audit (
 id TEXT PRIMARY KEY, publisher_id TEXT NOT NULL, destination TEXT NOT NULL,
 profile_count INTEGER NOT NULL, identifier_count INTEGER NOT NULL, created_at INTEGER NOT NULL, status TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS retarget_pools (
 id TEXT PRIMARY KEY, name TEXT NOT NULL, source_publisher_id TEXT NOT NULL REFERENCES publishers(id),
 days INTEGER NOT NULL CHECK(days IN (7,14,30,90)), country TEXT NOT NULL DEFAULT 'all', device TEXT NOT NULL DEFAULT 'all',
 enabled INTEGER NOT NULL DEFAULT 1, evidence TEXT NOT NULL, created_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS retarget_pool_destinations (
 pool_id TEXT NOT NULL REFERENCES retarget_pools(id) ON DELETE CASCADE,
 publisher_id TEXT NOT NULL REFERENCES publishers(id), PRIMARY KEY(pool_id,publisher_id)
);
CREATE TABLE IF NOT EXISTS campaign_audiences (
 campaign_id TEXT PRIMARY KEY REFERENCES campaigns(id), pool_id TEXT NOT NULL REFERENCES retarget_pools(id)
);
CREATE TABLE IF NOT EXISTS network_browsers (
 id_hash TEXT PRIMARY KEY, created_at INTEGER NOT NULL, expires_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS network_links (
 network_hash TEXT NOT NULL REFERENCES network_browsers(id_hash) ON DELETE CASCADE,
 publisher_id TEXT NOT NULL, profile_hash TEXT NOT NULL, notice TEXT NOT NULL, expires_at INTEGER NOT NULL,
 PRIMARY KEY(network_hash,publisher_id),
 FOREIGN KEY(publisher_id,profile_hash) REFERENCES audience_profiles(publisher_id,profile_hash) ON DELETE CASCADE
);
CREATE TABLE IF NOT EXISTS network_visits (
 network_hash TEXT NOT NULL, publisher_id TEXT NOT NULL, country TEXT NOT NULL, device TEXT NOT NULL,
 day INTEGER NOT NULL, last_seen_at INTEGER NOT NULL,
 PRIMARY KEY(network_hash,publisher_id,country,device,day),
 FOREIGN KEY(network_hash,publisher_id) REFERENCES network_links(network_hash,publisher_id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS network_visits_source ON network_visits(publisher_id,last_seen_at,country,device);
CREATE TABLE IF NOT EXISTS network_checks (
 token_hash TEXT PRIMARY KEY, network_hash TEXT NOT NULL REFERENCES network_browsers(id_hash) ON DELETE CASCADE,
 publisher_id TEXT NOT NULL, profile_hash TEXT NOT NULL, expires_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS network_matches (
 token_hash TEXT PRIMARY KEY, network_hash TEXT NOT NULL REFERENCES network_browsers(id_hash) ON DELETE CASCADE,
 publisher_id TEXT NOT NULL, expires_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS network_diagnostics (
 publisher_id TEXT PRIMARY KEY REFERENCES publishers(id), confirmed INTEGER NOT NULL DEFAULT 0,
 blocked INTEGER NOT NULL DEFAULT 0, updated_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS campaign_inventory (
 campaign_id TEXT PRIMARY KEY REFERENCES campaigns(id), scope TEXT NOT NULL DEFAULT 'single',
 include_ids TEXT NOT NULL DEFAULT '[]', exclude_ids TEXT NOT NULL DEFAULT '[]'
);
CREATE TABLE IF NOT EXISTS creative_engagements (
 decision_token TEXT NOT NULL REFERENCES decisions(token), event TEXT NOT NULL, created_at INTEGER NOT NULL,
 PRIMARY KEY(decision_token,event)
);

CREATE TABLE IF NOT EXISTS ad_requests (
 id TEXT PRIMARY KEY, placement_id TEXT NOT NULL REFERENCES placements(id), created_at INTEGER NOT NULL, filled INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS ad_requests_time ON ad_requests(created_at);
CREATE TABLE IF NOT EXISTS conversions (
 campaign_id TEXT NOT NULL REFERENCES campaigns(id), event_id TEXT NOT NULL,
 decision_token TEXT NOT NULL REFERENCES decisions(token), event TEXT NOT NULL,
 value_micros INTEGER NOT NULL DEFAULT 0, currency TEXT NOT NULL DEFAULT 'USD',
 created_at INTEGER NOT NULL, billed_milli INTEGER NOT NULL DEFAULT 0,
 PRIMARY KEY(campaign_id,event_id), UNIQUE(decision_token,event)
);
CREATE INDEX IF NOT EXISTS conversions_campaign ON conversions(campaign_id,created_at);
