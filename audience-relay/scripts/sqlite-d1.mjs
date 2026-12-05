import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
export function sqliteD1(filename=":memory:",migrate=true){
 const db=new DatabaseSync(filename);db.exec("PRAGMA foreign_keys=ON; PRAGMA busy_timeout=5000;");
 if(migrate&&!db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='rooms'").get())db.exec(readFileSync(new URL("../drizzle/0000_relay.sql",import.meta.url),"utf8").replace(/^\uFEFF/,""));
 function statement(sql,params=[]){const stmt=db.prepare(sql);return {bind(...args){return statement(sql,args);},async first(column){const row=stmt.get(...params)||null;return column&&row?row[column]:row;},async all(){return {success:true,results:stmt.all(...params)};},async run(){const result=stmt.run(...params);return {success:true,meta:{changes:Number(result.changes),last_row_id:Number(result.lastInsertRowid)}};},_run(){const result=stmt.run(...params);return {success:true,meta:{changes:Number(result.changes)}};}};}
 return {prepare:statement,async batch(statements){db.exec("BEGIN IMMEDIATE");try{const results=statements.map(s=>s._run());db.exec("COMMIT");return results;}catch(error){db.exec("ROLLBACK");throw error;}},close(){db.close();},raw:db};
}

