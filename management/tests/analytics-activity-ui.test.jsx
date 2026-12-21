import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {ProjectActivity} from '../app/(owner)/analytics/analytics.jsx';
test('activity view presents page views and landing exposures separately',()=>{
 const d={channels:[{name:'public'},{name:'nothing'}],labels:{nothing:'Portfolio share : Nothing'},channelPages:{all:[{name:'index.html',views:2}]},channelExposures:{all:[{name:'tekken-8.html',views:1}]},recent:[{at:'2026-12-22T00:00:00Z',channel:'nothing',page:'tekken-8.html',kind:'landing_exposure',country:'GB',device:'desktop'}]};
 const html=renderToStaticMarkup(<ProjectActivity d={d} date={v=>v}/>);
 for(const text of ['TEKKEN 8','Portfolio share : Nothing','랜딩 노출','Landing / Home','페이지 조회'])assert(html.includes(text));
});
