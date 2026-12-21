import test from 'node:test';
import assert from 'node:assert/strict';
import {normalizeCountry,summarize} from '../lib/analytics.mjs';
test('country normalization and old records',()=>{assert.equal(normalizeCountry(' kr '),'KR');assert.equal(normalizeCountry('US'),'US');for(const value of [null,'XX','ZZ','123','KR,US',''])assert.equal(normalizeCountry(value),'unknown');const at='2026-12-15T00:00:00Z';const events=[{at,channel:'public',visitor:'a',page:'index.html',country:'KR'},{at,channel:'public',visitor:'a',page:'info.html',country:'KR'},{at,channel:'share',visitor:'b',page:'index.html',country:'US'},{at,channel:'share',visitor:'c',page:'info.html'}];const result=summarize(events);assert.equal(result.total,4);assert.equal(result.countries.find(x=>x.name==='KR').views,2);assert.equal(result.countries.find(x=>x.name==='KR').visitors,1);assert.equal(result.channelCountries.share.find(x=>x.name==='unknown').views,1);assert.equal(result.channelCountries.share.find(x=>x.name==='US').visitors,1)});
import {validAnalyticsEvent,validProjectKey,summarizeActivity,seal,unseal} from '../lib/analytics.mjs';
test('page views remain separate from landing exposures and share labels can filter both',()=>{
 const events=[
  {at:'2026-12-21T12:00:00Z',channel:'public',visitor:'a',page:'index.html',country:'KR',device:'mobile'},
  {at:'2026-12-21T12:00:03Z',channel:'public',visitor:'a',page:'index.html',kind:'landing_exposure',project:'tekken-8.html',country:'KR',device:'mobile'},
  {at:'2026-12-21T12:01:00Z',channel:'public',visitor:'a',page:'tekken-8.html',country:'KR',device:'mobile'},
  {at:'2026-12-21T12:02:00Z',channel:'a'.repeat(64),visitor:'b',page:'index.html',kind:'landing_exposure',project:'lookbook_photography.html#2025',country:'GB',device:'desktop'}
 ];
 assert(events.every(validAnalyticsEvent));assert(!validProjectKey('https://example.com'));assert(!validAnalyticsEvent({...events[1],page:'info.html'}));
 const s=summarize(events),a=summarizeActivity(events);
 assert.equal(s.total,2);assert.equal(s.visitors,1);assert.equal(s.countries[0].views,2);
 assert.equal(a.channelPages.public.find(x=>x.name==='tekken-8.html').views,1);
 assert.equal(a.channelExposures.public[0].name,'tekken-8.html');
 assert.equal(a.channelExposures['a'.repeat(64)][0].name,'lookbook_photography.html#2025');
 assert.equal(a.recent[0].kind,'landing_exposure');assert.equal(a.recentByChannel.public.length,3);assert(!('visitor' in a.recent[0]));
 process.env.AUTH_SECRET='test-only-secret';assert.deepEqual(unseal(seal(events.slice(1,2))),events.slice(1,2));
});
