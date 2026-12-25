const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..'),read=f=>fs.readFileSync(path.join(root,f),'utf8'),home='https://browseros-gourab.pages.dev/';
test('homepage identity, social metadata and verification describe the genuine browser Linux app',()=>{
 const h=read('site/index.html');
 assert.match(h,/<title>BrowserOS \| Run Linux in Your Browser<\/title>/);
 assert.ok(h.includes('<link rel="canonical" href="'+home+'">'));
 assert.ok(h.includes('<meta property="og:url" content="'+home+'">'));
 assert.ok(h.includes('<meta property="og:image" content="'+home+'social-preview.jpg">'));
 assert.match(h,/<meta name="twitter:card" content="summary_large_image">/);
 assert.match(h,/<meta name="google-site-verification" content="[A-Za-z0-9_-]+">/);
 const data=JSON.parse(h.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
 assert.equal(data['@type'],'WebApplication');assert.equal(data.url,home);assert.equal(data.isAccessibleForFree,true);
 assert.equal(data.publisher.name,'Gourab Dandapat');
});
test('only canonical public root is in sitemap and robots advertises it without blocking scripts/styles',()=>{
 const robots=read('site/robots.txt'),sitemap=read('site/sitemap.xml');
 assert.ok(robots.includes('Sitemap: '+home+'sitemap.xml'));
 assert.doesNotMatch(robots,/Disallow: \/vendor\//);
 assert.deepEqual([...sitemap.matchAll(/<loc>(.*?)<\/loc>/g)].map(m=>m[1]),[home]);
 assert.match(sitemap,/<urlset xmlns="http:\/\/www.sitemaps.org\/schemas\/sitemap\/0.9">/);
 assert(fs.statSync(path.join(root,'site/social-preview.jpg')).size<300000);
});
