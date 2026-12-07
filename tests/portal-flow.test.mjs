import {test,after} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {createRequire} from 'node:module';
import ts from 'typescript';
const root=fs.mkdtempSync(path.join(os.tmpdir(),'waterguard-portal-'));
const require=createRequire(import.meta.url);
fs.symlinkSync(path.resolve('node_modules'),path.join(root,'node_modules'),'dir');
const files=[...['portal-auth','portal-storage','demo-reports','user-auth','robot-protocol','telemetry-storage','supabase','portal-profiles','portal-google'].map(n=>[n,`lib/${n}.ts`]),...['session','reports','visit','stats','telemetry'].map(n=>[n,`app/api/portal/${n}/route.ts`]),...['start','callback'].map(n=>['google-'+n,`app/api/portal/google/${n}/route.ts`])];
for(const [name,file] of files){const source=fs.readFileSync(file,'utf8').replaceAll('@/lib/','./');fs.writeFileSync(path.join(root,name+'.js'),ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText)}
const {NextRequest}=require('next/server');
const session=require(path.join(root,'session.js')),reports=require(path.join(root,'reports.js')),visit=require(path.join(root,'visit.js')),stats=require(path.join(root,'stats.js')),telemetry=require(path.join(root,'telemetry.js')),storage=require(path.join(root,'telemetry-storage.js'));
after(()=>fs.rmSync(root,{recursive:true,force:true}));
const visitor='11111111-1111-4111-8111-111111111111';
function request(route,method='GET',body,cookie=''){
 return new NextRequest('https://site.example/api/portal/'+route,{method,headers:{'content-type':'application/json',host:'site.example',origin:'https://site.example',cookie},...(body===undefined?{}:{body:JSON.stringify(body)})});
}
test('portal roles, persistent complaints, unique counters and live relay enforce the complete access flow',async()=>{
 const previous={fetch:globalThis.fetch,token:process.env.BLOB_READ_WRITE_TOKEN,secret:process.env.PORTAL_SESSION_SECRET,code:process.env.WATERGUARD_ADMIN_CODE};
 process.env.BLOB_READ_WRITE_TOKEN='vercel_blob_rw_teststore_testsecret';process.env.PORTAL_SESSION_SECRET='test-only-portal-session-secret';process.env.WATERGUARD_ADMIN_CODE='test-only-operator-code';
 const blobs=new Map();
 globalThis.fetch=async(input,options={})=>{
  const url=new URL(input);assert.equal(options.headers.authorization,'Bearer '+process.env.BLOB_READ_WRITE_TOKEN);
  if(url.origin==='https://vercel.com'){
   const pathname=url.searchParams.get('pathname');
   if(options.method==='PUT'){
    assert.equal(options.headers['x-vercel-blob-access'],'private');
    if(options.headers['x-allow-overwrite']==='0'&&blobs.has(pathname))return Response.json({error:{message:'This blob already exists'}},{status:409});
    blobs.set(pathname,JSON.parse(options.body));return Response.json({pathname});
   }
   return Response.json({blobs:[...blobs.keys()].filter(p=>p.startsWith(url.searchParams.get('prefix'))).map(pathname=>({pathname})),hasMore:false});
  }
  assert.equal(url.origin,'https://teststore.private.blob.vercel-storage.com');assert.equal(url.searchParams.get('cache'),'0');
  const value=blobs.get(decodeURIComponent(url.pathname.slice(1)));return value?Response.json(value):new Response(null,{status:404});
 };
 const cookieFor=response=>response.cookies.get('waterguard_session').value;
 const login=async(body,v=visitor)=>session.POST(request('session','POST',body,`waterguard_visitor=${v}`));
 try{
  assert.equal((await reports.GET(request('reports'))).status,401);
  assert.equal((await login({role:'admin',code:'wrong'})).status,401);
  const admin=await login({role:'admin',code:'test-only-operator-code'});assert.equal(admin.status,200);const adminCookie='waterguard_session='+cookieFor(admin);
  const jury=await login({role:'jury'});assert.equal(jury.status,200);const juryCookie='waterguard_session='+cookieFor(jury);
  const user=await login({role:'user',action:'register',email:'flow@example.test',password:'test-only-password'});assert.equal(user.status,200);const userCookie='waterguard_session='+cookieFor(user);
  assert.equal((await login({role:'user',action:'register',email:'flow@example.test',password:'test-only-password'})).status,409);
  assert.equal((await login({role:'user',action:'login',email:'flow@example.test',password:'incorrect'})).status,401);
  assert.equal((await login({role:'user',action:'login',email:'flow@example.test',password:'test-only-password'})).status,200);
  const reportBody={category:'floating_litter',description:'Floating plastic bottles beside the bridge.',location:'Ishim, test-only location',observedAt:new Date().toISOString()};
  assert.equal((await reports.POST(request('reports','POST',reportBody,juryCookie))).status,401);
  const sent=await reports.POST(request('reports','POST',reportBody,userCookie));assert.equal(sent.status,201);const {id}=await sent.json();
  const own=await (await reports.GET(request('reports','GET',undefined,userCookie))).json();assert.equal(own.reports.length,1);assert.equal(own.reports[0].id,id);
  const other=await login({role:'user',action:'register',email:'other@example.test',password:'test-only-password'},'22222222-2222-4222-8222-222222222222');const otherCookie='waterguard_session='+cookieFor(other);
  assert.equal((await (await reports.GET(request('reports','GET',undefined,otherCookie))).json()).reports.length,0);
  const all=await (await reports.GET(request('reports','GET',undefined,adminCookie))).json();assert.equal(all.reports.length,31);assert.equal(all.reports.filter(r=>r.demo).length,30);assert.ok(all.reports.every(r=>!('userId' in r)));
  const juryReports=await (await reports.GET(request('reports','GET',undefined,juryCookie))).json();assert.equal(juryReports.reports.length,30);assert.ok(juryReports.reports.every(r=>r.demo));
  assert.equal((await reports.PATCH(request('reports','PATCH',{id,status:'resolved'},userCookie))).status,403);
  assert.equal((await reports.PATCH(request('reports','PATCH',{id,status:'resolved'},adminCookie))).status,200);
  assert.equal((await (await reports.GET(request('reports','GET',undefined,userCookie))).json()).reports[0].status,'resolved');
  await visit.POST(request('visit','POST',undefined,`waterguard_visitor=${visitor}`));
  const counts=await (await stats.GET()).json();assert.deepEqual(counts.entries,{user:2,admin:1,jury:1});assert.equal(counts.visitors,2);assert.equal(counts.accounts,2);assert.equal(counts.reports,1);
  const packet={robotId:'rc-01',bootId:'real-device-test-fixture',seq:2,ph:7.1};
  assert.equal((await telemetry.POST(request('telemetry','POST',packet,userCookie))).status,403);
  assert.equal((await telemetry.POST(request('telemetry','POST',{...packet,ph:99},adminCookie))).status,400);
  assert.equal((await telemetry.POST(request('telemetry','POST',packet,adminCookie))).status,201);
  assert.deepEqual((await storage.latestTelemetry()).payload,packet);
  const tampered=adminCookie.slice(0,-1)+(adminCookie.endsWith('0')?'1':'0');assert.equal((await reports.PATCH(request('reports','PATCH',{id,status:'received'},tampered))).status,403);
  const logout=await session.DELETE();assert.match(logout.headers.get('set-cookie'),/Max-Age=0/);
 }finally{globalThis.fetch=previous.fetch;for(const [key,value] of [['BLOB_READ_WRITE_TOKEN',previous.token],['PORTAL_SESSION_SECRET',previous.secret],['WATERGUARD_ADMIN_CODE',previous.code]]){if(value===undefined)delete process.env[key];else process.env[key]=value}}
});

test('Google PKCE creates a regular portal session and Supabase stores named profiles', async () => {
  const names = [
    'BLOB_READ_WRITE_TOKEN', 'PORTAL_SESSION_SECRET', 'SUPABASE_URL', 'SUPABASE_PUBLISHABLE_KEY',
    'SUPABASE_SECRET_KEY', 'SUPABASE_GOOGLE_AUTH_ENABLED', 'WATERGUARD_SITE_URL',
    'WATERGUARD_ADMIN_CODE', 'ADMIN_PASSWORD',
  ];
  const previous = names.map(name => process.env[name]);
  const originalFetch = globalThis.fetch;
  Object.assign(process.env, {
    BLOB_READ_WRITE_TOKEN: 'vercel_blob_rw_teststore_testsecret',
    PORTAL_SESSION_SECRET: 'test-only-signing-secret',
    SUPABASE_URL: 'https://db.example',
    SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_test',
    SUPABASE_SECRET_KEY: 'sb_secret_test',
    SUPABASE_GOOGLE_AUTH_ENABLED: 'true',
    WATERGUARD_SITE_URL: 'https://site.example',
  });
  delete process.env.WATERGUARD_ADMIN_CODE;
  delete process.env.ADMIN_PASSWORD;

  const start = require(path.join(root, 'google-start.js'));
  const callback = require(path.join(root, 'google-callback.js'));
  const authId = '977f0b39-29ca-4abc-87c0-5cadccf504d0';
  const passwordEmail = 'password@example.test';
  const legacyEmail = 'legacy@example.test';
  const legacyId = '5fafeeec-428f-48b5-99aa-17298f79139b';
  const legacyPassword = 'test-existing-password';
  const legacySalt = 'existing-account-salt';
  const portalAuth = require(path.join(root, 'portal-auth.js'));
  const legacy = {
    id: legacyId, email: legacyEmail, salt: legacySalt,
    hash: await portalAuth.hashPortalPassword(legacyPassword, legacySalt), createdAt: Date.now(),
  };
  const legacyPath = `waterguard/accounts/${await portalAuth.digest(legacyEmail)}.json`;
  const profiles = [];
  let expectedVerifier, exchanges = 0;
  globalThis.fetch = async (input, options = {}) => {
    const url = new URL(input);
    const headers = new Headers(options.headers);
    if (url.origin === 'https://vercel.com') {
      if (options.method === 'PUT') return Response.json({});
      const prefix = url.searchParams.get('prefix');
      return Response.json({blobs: legacyPath.startsWith(prefix) ? [{pathname:legacyPath}] : [], hasMore:false});
    }
    if (url.origin === 'https://teststore.private.blob.vercel-storage.com') {
      return url.pathname === '/' + legacyPath ? Response.json(legacy) : new Response(null, {status:404});
    }
    assert.equal(url.origin, 'https://db.example');
    if (url.pathname === '/auth/v1/token') {
      exchanges++;
      assert.equal(url.searchParams.get('grant_type'), 'pkce');
      assert.equal(headers.get('apikey'), 'sb_publishable_test');
      const { auth_code, code_verifier } = JSON.parse(options.body);
      if (auth_code !== 'code-from-supabase' || code_verifier !== expectedVerifier) return new Response(null, { status: 400 });
      return Response.json({
        user: { id: authId, email: passwordEmail, user_metadata: { full_name: '  Ерасыл  Ержанулы  ' } },
      });
    }
    assert.equal(url.pathname, '/rest/v1/waterguard_profiles');
    assert.equal(headers.get('apikey'), 'sb_secret_test');
    assert.equal(headers.get('authorization'), null);
    if (options.method === 'HEAD') {
      return new Response(null, {headers:{'Content-Range':`0-0/${profiles.filter(row => !row.legacy_account).length}`}});
    }
    if (options.method === 'POST') {
      const profile = JSON.parse(options.body);
      profiles.push(profile);
      return profile.provider === 'google' ? new Response(null, {status:201}) : Response.json([profile], {status:201});
    }
    return Response.json(profiles.filter(row => row.provider === 'password' && `eq.${row.email}` === url.searchParams.get('email')));
  };

  try {
    assert.equal((await start.POST(new NextRequest('https://site.example/api/portal/google/start', {
      method: 'POST', headers: { origin: 'https://elsewhere.example' },
    }))).status, 403);
    const redirect = await start.POST(request('google/start', 'POST'));
    const destination = new URL(redirect.headers.get('location'));
    assert.equal(destination.origin + destination.pathname, 'https://db.example/auth/v1/authorize');
    assert.equal(destination.searchParams.get('provider'), 'google');
    assert.equal(destination.searchParams.get('redirect_to'), 'https://site.example/api/portal/google/callback');
    expectedVerifier = redirect.cookies.get('waterguard_google_pkce').value;
    const challenge = Buffer.from(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(expectedVerifier))).toString('base64url');
    assert.equal(destination.searchParams.get('code_challenge'), challenge);
    assert.match(redirect.headers.get('set-cookie'), /HttpOnly/);

    const target = 'google/callback?code=code-from-supabase';
    assert.equal((await callback.GET(request(target))).headers.get('location'), '/login?google=failed');
    assert.equal(exchanges, 0);
    const badVerifier = 'waterguard_google_pkce=' + '0'.repeat(64);
    assert.equal((await callback.GET(request(target, 'GET', undefined, badVerifier))).headers.get('location'), '/login?google=failed');
    assert.equal(profiles.length, 0);
    const signedIn = await callback.GET(request(target, 'GET', undefined, 'waterguard_google_pkce=' + expectedVerifier));
    assert.equal(signedIn.headers.get('location'), 'https://site.example/dashboard');
    assert.equal(signedIn.cookies.get('waterguard_google_pkce').maxAge, 0);
    const cookie = 'waterguard_session=' + signedIn.cookies.get('waterguard_session').value;
    const current = await (await session.GET(request('session', 'GET', undefined, cookie))).json();
    assert.deepEqual(current, { session: { role: 'user', email: passwordEmail, displayName: 'Ерасыл Ержанулы' }, googleSignIn: true });
    assert.deepEqual(profiles[0], { id: authId, provider: 'google', email: passwordEmail, display_name: 'Ерасыл Ержанулы' });

    const body = { role: 'user', action: 'register', email: passwordEmail, password: 'user-only-password', displayName: 'Айдар' };
    assert.equal((await session.POST(request('session', 'POST', body))).status, 200);
    assert.equal(profiles[1].display_name, 'Айдар');
    assert.notEqual(profiles[1].id, authId);
    assert.equal((await session.POST(request('session', 'POST', body))).status, 409);
    assert.equal((await session.POST(request('session', 'POST', { ...body, action: 'login' }))).status, 200);
    assert.equal((await session.POST(request('session', 'POST', { ...body, action: 'login', email: legacyEmail, password: legacyPassword }))).status, 200);
    assert.equal(profiles[2].id, legacyId);
    assert.equal(profiles[2].legacy_account, true);
    assert.equal((await (await stats.GET()).json()).accounts, 3);
    assert.equal((await session.POST(request('session', 'POST', {role:'admin', code:'123'}))).status, 503);
  } finally {
    globalThis.fetch = originalFetch;
    for (const [i, name] of names.entries()) {
      if (previous[i] === undefined) delete process.env[name];
      else process.env[name] = previous[i];
    }
  }
});
