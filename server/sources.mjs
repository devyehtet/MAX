import {check} from './validation.mjs';
export const validSource = value => typeof value === 'string' && /^[a-z][a-z0-9_-]{0,63}$/.test(value);
export function sourceRules(value = []) {
 check(Array.isArray(value) && value.length <= 20, 'Use up to 20 campaign sources.');
 const keys = new Set();
 return value.map(r => {
  check(r && validSource(r.key) && !keys.has(r.key), 'Source keys must be unique lowercase slugs, up to 64 characters.');
  check(typeof r.name === 'string' && r.name.trim().length > 0 && r.name.length <= 100, 'Source name must be 1 to 100 characters.');
  check(Number.isInteger(r.days) && r.days >= 1 && r.days <= 30, 'Source retention must be 1 to 30 days.');
  keys.add(r.key); return {key:r.key, name:r.name.trim(), days:r.days};
 });
}
export function sourceTarget(value = '', settings) {
 check(value === '' || validSource(value), 'Choose a valid campaign source.');
 check(!value || (settings?.urlSourceEnabled || settings?.sourceCollectionEnabled && settings.collectionEnabled) && (settings.sourceRules || []).some(r => r.key === value), 'Enable URL source matching or consented collection and choose a source registered for this placement publisher.');
 return value;
}

// Public URL labels are request context, not authenticated audience membership.
// Only one exact, publisher-registered label is accepted; nothing is persisted.
export function requestSource(params, settings) {
 if (!settings?.urlSourceEnabled) return [];
 const values = params.getAll('reach_source');
 if (values.length !== 1 || !validSource(values[0])) return [];
 return (settings.sourceRules || []).some(r => r.key === values[0]) ? [values[0]] : [];
}
