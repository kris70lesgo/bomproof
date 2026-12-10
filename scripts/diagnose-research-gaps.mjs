// Deliberately small diagnostic cases, not a real-world accuracy benchmark.
// Run with Node 22.18+ (native TypeScript stripping).
import {parseBom,classifyFindings} from '../src/lib/bomproof.ts';
const bom = components => ({bomFormat:'CycloneDX',specVersion:'1.6',components});
const compare=(left,right)=>classifyFindings(parseBom(bom(left),'declared'),parseBom(bom(right),'observed'));
const evidence=parseBom(bom([{name:'openssl',type:'library',version:'3.0.0',evidence:{identity:[{field:'version',methods:[{technique:'binary-analysis',confidence:1,value:'3.0.0'}]}],occurrences:[{location:'/usr/lib/libssl.so.3'}]}}]),'observed')[0];
const probes=[
 {name:'standard-evidence',pass:evidence.files.includes('/usr/lib/libssl.so.3') && evidence.evidence.includes('binary-analysis'),expected:'Retain standard CycloneDX evidence and locations.'},
 {name:'conflicting-package-identities',pass:!compare([{name:'core',version:'1',purl:'pkg:npm/core@1'}],[{name:'core',version:'1',purl:'pkg:pypi/core@1'}]).some(f=>f.kind==='matched'),expected:'Do not verify different package ecosystems by display name.'},
 {name:'unknown-version',pass:!compare([{name:'openssl',version:'3.0.0'}],[{name:'openssl'}]).some(f=>f.kind==='matched'),expected:'Do not count an unknown version as full verification.'},
 {name:'name-normalization-collision',pass:!compare([{name:'a-b',version:'1'}],[{name:'ab',version:'1'}]).some(f=>f.kind==='matched'),expected:'Do not automatically verify punctuation-colliding names.'},
];
console.log(JSON.stringify({purpose:'Diagnostic regression probes only; not representative research metrics.',passed:probes.filter(p=>p.pass).length,total:probes.length,probes},null,2));
