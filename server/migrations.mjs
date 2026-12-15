export const segmentMigrations=[
 ['decisions','product_destinations',"TEXT NOT NULL DEFAULT '[]'"],
 ['creatives','format',"TEXT NOT NULL DEFAULT 'image'"],
 ['creatives','payload',"TEXT NOT NULL DEFAULT '{}'"],
 ['creatives','version','INTEGER NOT NULL DEFAULT 1'],
 ['creatives','gender',"TEXT NOT NULL DEFAULT 'all'"],
 ['creatives','age_group',"TEXT NOT NULL DEFAULT 'all'"],
 ['creatives','device',"TEXT NOT NULL DEFAULT 'all'"],
 ['publishers','audience_key','TEXT'],
 ['campaigns','country',"TEXT NOT NULL DEFAULT 'all'"],
 ['campaigns','ad_category',"TEXT NOT NULL DEFAULT 'all'"],
 ['campaigns','interest_targets',"TEXT NOT NULL DEFAULT '[]'"],
 ['campaigns','source_target',"TEXT NOT NULL DEFAULT ''"],
 ['campaigns','currency',"TEXT NOT NULL DEFAULT 'MMK'"],
 ['campaigns','buying_type',"TEXT NOT NULL DEFAULT 'CPM'"],
 ['campaigns','tracking_json',"TEXT NOT NULL DEFAULT '{}'"],
 ['campaigns','conversion_key','TEXT'],
 ['decisions','currency',"TEXT NOT NULL DEFAULT 'MMK'"],
 ['decisions','buying_type',"TEXT NOT NULL DEFAULT 'CPM'"],
 ['decisions','tracking_json',"TEXT NOT NULL DEFAULT '{}'"],
 ['decisions','measurable','INTEGER NOT NULL DEFAULT 0'],
 ['decisions','viewable_at','INTEGER'],
 ['decisions','billed_at','INTEGER'],
 ['decisions','charged_milli','INTEGER NOT NULL DEFAULT 0']
];
export function migrateLocal(db){let ledger=false;for(const[table,column,type]of segmentMigrations){if(!db.prepare(`PRAGMA table_info(${table})`).all().some(c=>c.name===column)){db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${type}`);if(column==='charged_milli')ledger=true;}}if(ledger)db.exec("UPDATE decisions SET billed_at=impression_at,charged_milli=cost_milli WHERE state='counted' AND impression_at IS NOT NULL");}
export async function migrateRemote(client){let ledger=false;for(const table of ['creatives','publishers','campaigns','decisions']){const columns=(await client.execute(`PRAGMA table_info(${table})`)).rows;for(const[t,column,type]of segmentMigrations.filter(([t])=>t===table)){if(!columns.some(c=>c.name===column)){try{await client.execute(`ALTER TABLE ${t} ADD COLUMN ${column} ${type}`);if(column==='charged_milli')ledger=true;}catch(e){if(!/duplicate column name/i.test(e.message))throw e;}}}}if(ledger)await client.execute("UPDATE decisions SET billed_at=impression_at,charged_milli=cost_milli WHERE state='counted' AND impression_at IS NOT NULL AND buying_type='CPM' AND currency='MMK'");}
