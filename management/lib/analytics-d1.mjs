// Server-only usage: callers must never pass credentials to the browser.
const keyNames=['ANALYTICS_D1_ACCOUNT_ID','ANALYTICS_D1_DATABASE_ID','ANALYTICS_D1_API_TOKEN'];
export function d1Config(env=process.env){
 const values=keyNames.map(k=>env[k]);if(values.every(v=>!v))return null;
 if(values.some(v=>!v))throw Error('Missing D1 storage credentials');
 const [account,database,token]=values;
 if(!/^[a-f0-9]{32}$/i.test(account)||!/^[a-f0-9-]{36}$/i.test(database))throw Error('Invalid D1 storage configuration');
 return {account,database,token};
}
const fail=(status)=>Object.assign(Error('D1 query failed'),{status});
export function createD1Store(config,fetcher=fetch){
 const url='https://api.cloudflare.com/client/v4/accounts/'+config.account+'/d1/database/'+config.database+'/query';
 async function query(sql,params=[]){
  const r=await fetcher(url,{method:'POST',headers:{Authorization:'Bearer '+config.token,'Content-Type':'application/json'},body:JSON.stringify({sql,params}),cache:'no-store',signal:AbortSignal.timeout(8000)});
  if(!r.ok)throw fail(r.status);
  const j=await r.json();if(!j.success||!Array.isArray(j.result)||!j.result[0]?.success)throw fail(503);
  return j.result[0].results||[];
 }
 return {
  async write(id,payload){await query('INSERT INTO analytics_events (id, payload) VALUES (?, ?)',[id,payload]);},
  async read({limit=10000,deadline=Date.now()+40000}={}){
   const rows=[];let cursor=null,partial=false;
   while(rows.length<limit){
    if(Date.now()>deadline){partial=true;break}
    const count=Math.min(500,limit-rows.length);
    const batch=await query('SELECT rowid AS seq, payload FROM analytics_events '+(cursor===null?'':'WHERE rowid < ? ')+'ORDER BY rowid DESC LIMIT ?',cursor===null?[count]:[cursor,count]);
    rows.push(...batch);if(batch.length<count)break;
    cursor=batch[batch.length-1].seq;if(!Number.isSafeInteger(cursor))throw fail(503);
   }
   if(rows.length===limit)partial=true;
   return {rows,partial};
  }
 };
}
