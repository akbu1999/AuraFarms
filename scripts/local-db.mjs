import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
export function localDB(path=':memory:'){
  const db=new DatabaseSync(path);db.exec('PRAGMA journal_mode=WAL');
  if(!db.prepare("SELECT name FROM sqlite_master WHERE name='records'").get())db.exec(readFileSync(new URL('../drizzle/0000_farm.sql',import.meta.url),'utf8'));
  function prepare(sql,params=[]){
    const stmt=db.prepare(sql);
    return {bind:(...p)=>prepare(sql,p),first:()=>stmt.get(...params),all:()=>({results:stmt.all(...params)}),run:()=>({meta:{changes:stmt.run(...params).changes}}),execute:()=>stmt.columns().length?{results:stmt.all(...params)}:{meta:{changes:stmt.run(...params).changes}}};
  }
  return {prepare,batch(statements){db.exec('BEGIN IMMEDIATE');try{const results=statements.map(s=>s.execute());db.exec('COMMIT');return results;}catch(err){db.exec('ROLLBACK');throw err;}},close:()=>db.close()};
}
