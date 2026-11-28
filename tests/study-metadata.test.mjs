import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const html=readFileSync(new URL('../src/ui/index.html',import.meta.url),'utf8');
test('first HTML exposes the real fallback before startup downloads and preloads heavy dependencies',()=>{
 assert.match(html,/<html[^>]*data-starting="true"/);assert.match(html,/id="startupFallback"[\s\S]*STUDY_SNAPSHOT/);
 for(const file of ['research-data.js','features.js','interface.js'])assert(html.includes('<link rel="preload" href="'+file+'" as="script">'));
 assert(html.includes('id="startupSlow" hidden'));assert(html.includes('server may be waking up'));
 assert.match(html,/<noscript>[\s\S]*body>\.app,body>aside\{display:none!important\}/);
});
test('favicon and social metadata describe the existing Render terminal without fabricated preview assets',()=>{
 assert(html.includes('<title>GATE EC Study Planner &amp; Research Lab</title>'));
 assert.match(html,/<link rel="icon" href="icon.svg" type="image\/svg\+xml">/);
 for(const name of ['og:type','og:url','og:title','og:description'])assert(html.includes('property="'+name+'"'));
 for(const name of ['twitter:card','twitter:title','twitter:description'])assert(html.includes('name="'+name+'"'));
 assert(html.includes('https://gate-ec-intel.onrender.com/'));assert(!html.includes('og:image'));
});
