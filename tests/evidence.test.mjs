import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parseBom, parseAuditBom, demoObservedBom} from '../src/lib/bomproof.ts';
const component = evidence => parseBom({bomFormat:'CycloneDX',components:[{name:'openssl',version:'3.0.0',evidence}]},'observed')[0];
test('CycloneDX 1.6 identity arrays and occurrence paths are retained',()=>{
 const record=component({identity:[{field:'version',methods:[{technique:'binary-analysis',confidence:0,value:'3.0.0'}]}],occurrences:[{location:'/usr/lib/libssl.so.3'}]});
 assert.ok(record.evidence.includes('binary-analysis'));
 assert.ok(record.evidence.includes('Scanner confidence: 0'));
 assert.deepEqual(record.files,['/usr/lib/libssl.so.3']);
});
test('CycloneDX 1.5 single identity objects are retained',()=>{
 const record=component({identity:{field:'version',concludedValue:'3.0.0',methods:[{technique:'manifest-analysis',confidence:1,value:'3.0.0'}]}});
 assert.ok(record.evidence.includes('manifest-analysis'));
 assert.ok(record.evidence.includes('Concluded value: 3.0.0'));
});
test('Scanner-specific evidence arrays remain supported',()=>{
 const records=parseBom(demoObservedBom,'observed');
 assert.ok(records[0].evidence.includes('binary-analysis'));
});
test('Evidence is not truncated after the first identity',()=>{
 const record=component({identity:[{field:'name',methods:[{technique:'binary-analysis',confidence:1,value:'openssl'}]},{field:'version',methods:[{technique:'manifest-analysis',confidence:1,value:'3.0.0'}]}],occurrences:[{location:'/usr/lib/libssl.so.3'}]});
 assert.ok(record.evidence.includes('manifest-analysis'));
 assert.ok(record.evidence.includes('Found at: /usr/lib/libssl.so.3'));
});
test('Absent or malformed evidence does not crash parsing',()=>{
 for(const evidence of [null,undefined,42,'unknown',{},[null]]) {
  const record=component(evidence);assert.deepEqual(record.evidence,[]);assert.deepEqual(record.files,[]);
 }
});
import {classifyFindings} from '../src/lib/bomproof.ts';
const classify=(declared,observed)=>classifyFindings(parseBom({bomFormat:'CycloneDX',components:declared},'declared'),parseBom({bomFormat:'CycloneDX',components:observed},'observed'));
test('Conflicting PURL ecosystems never fall back to equal display names',()=>{
 const rows=classify([{name:'core',version:'1',purl:'pkg:npm/core@1'}],[{name:'core',version:'1',purl:'pkg:pypi/core@1'}]);
 assert.equal(rows.some(row=>row.kind==='matched'),false);
 assert.equal(rows[0].kind,'needs-review');
 assert.match(rows[0].detail,/contradictory package identifiers/);
});
test('Unknown versions produce a review state, not a verified match',()=>{
 const rows=classify([{name:'openssl',version:'3.0.0'}],[{name:'openssl'}]);
 assert.equal(rows[0].kind,'needs-review');
});
test('Name and version equality without a shared structured identifier stays under review',()=>{
 const rows=classify([{name:'openssl',version:'3.0.0'}],[{name:'openssl',version:'3.0.0'}]);
 assert.equal(rows[0].kind,'needs-review');
 assert.match(rows[0].detail,/no shared PURL, hash, or CPE/);
});
test('A shared PURL and exact version can be reported as matched',()=>{
 const rows=classify([{name:'OpenSSL',version:'3.0.0',purl:'pkg:generic/openssl@3.0.0'}],[{name:'openssl',version:'3.0.0',purl:'pkg:generic/openssl@3.0.0'}]);
 assert.equal(rows[0].kind,'matched');
});
test('Punctuation differences do not create a name identity match',()=>{
 const rows=classify([{name:'a-b',version:'1'}],[{name:'ab',version:'1'}]);
 assert.equal(rows.some(row=>row.kind==='matched'),false);
});
test('Ambiguous duplicate declarations require review',()=>{
 const rows=classify([{name:'openssl',version:'3.0.0'},{name:'openssl',version:'3.0.0'}],[{name:'openssl',version:'3.0.0'}]);
 assert.equal(rows[0].kind,'needs-review');
 assert.match(rows[0].detail,/multiple candidate records/);
 assert.equal(rows[0].candidates.length,2);
 assert.deepEqual(rows[0].candidates.map(candidate=>candidate.source),['declared','declared']);
});
test('Different component families cannot match by name',()=>{
 const rows=classify([{name:'edge-model',type:'library',version:'1'}],[{name:'edge-model',type:'machine-learning-model',version:'1'}]);
 assert.equal(rows.some(row=>row.kind==='matched'),false);
});
test('Duplicate candidate graphs abstain instead of choosing an input-order winner',()=>{
 const declared=[{name:'openssl',version:'3.0.0'},{name:'openssl',version:'3.0.0'}];
 const observed=[{name:'openssl',version:'3.0.0'},{name:'openssl',version:'3.0.0'}];
 for (const [left,right] of [[declared,observed],[[...declared].reverse(),[...observed].reverse()]]) {
  const rows=classify(left,right);
  assert.equal(rows.some(row=>row.kind==='matched'),false);
  assert.equal(rows.filter(row=>row.kind==='needs-review').length,2);
 }
});
test('Matching CycloneDX component hashes provide identity when names differ',()=>{
 const rows=classify(
  [{name:'vendor-name',version:'1.0',hashes:[{alg:'SHA-256',content:'abc123'}]}],
  [{name:'scanner-alias',version:'1.0',hashes:[{alg:'SHA-256',content:'abc123'}]}],
 );
 assert.equal(rows[0].kind,'matched');
});
test('File-only CycloneDX records stay visible to inventory parsing but are excluded from BOM audit',()=>{
 const input={bomFormat:'CycloneDX',components:[{type:'file',name:'/usr/bin/app'},{type:'application',name:'app',version:'1.0'}]};
 assert.equal(parseBom(input,'observed').length,2);
 const audit=parseAuditBom(input,'observed');
 assert.equal(audit.records.length,1);
 assert.equal(audit.excludedFileRecords,1);
});
