import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parseBom, demoObservedBom} from '../src/lib/bomproof.ts';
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
