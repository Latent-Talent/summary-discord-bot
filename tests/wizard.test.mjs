import test from 'node:test';
import assert from 'node:assert/strict';
import {topicSql,databaseCommands} from '../docs/generator.mjs';
const good={guild:'111111111111111111',channels:'222222222222222222,222222222222222222',output:'333333333333333333',name:"Developer's digest",subject:'Technical updates',include:'a\nb',exclude:'spam'};
test('topic is disabled, safely quoted and deduplicated',()=>{const sql=topicSql(good);assert.ok(sql.includes("Developer''s digest"));assert.ok(sql.includes("['")===false);assert.ok(sql.includes('["222222222222222222"]'));assert.ok(sql.includes('enabled=0'));});
test('reject malformed IDs and output overlap',()=>{assert.throws(()=>topicSql({...good,guild:'1;DROP TABLE topics'}));assert.throws(()=>topicSql({...good,output:'222222222222222222'}));});
test('reject empty subject',()=>assert.throws(()=>topicSql({...good,subject:' '})));
test('database UUID is validated before shell generation',()=>{assert.throws(()=>databaseCommands('$(echo unsafe)'));const id='a1234567-1111-2222-3333-444444444444';assert.ok(databaseCommands(id).includes(id));});
