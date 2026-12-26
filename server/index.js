import express from 'express';
import {existsSync} from 'node:fs';
import {resolve} from 'node:path';
import {createApp} from './app.js';
import {mysqlRepository,memoryRepository} from './repository.js';
const url=process.env.MYSQL_URL;
const demo=!url;
if(!demo && (!process.env.ADMIN_PASSWORD || process.env.ADMIN_PASSWORD.length<12))throw new Error('Set ADMIN_PASSWORD with at least 12 characters for MySQL mode');
const app=createApp({repository:url?mysqlRepository(url):memoryRepository(),password:process.env.ADMIN_PASSWORD||'demo1234',demo});
const dist=resolve('dist');
if(existsSync(dist)){app.use(express.static(dist));app.get('/',(_,res)=>res.sendFile(resolve(dist,'index.html')));}
const port=Number(process.env.PORT||3001);
app.listen(port,'127.0.0.1',()=>console.log('School ERP: http://localhost:'+port+' ('+(demo?'demo':'MySQL')+')'));