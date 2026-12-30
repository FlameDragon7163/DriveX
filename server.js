// DriveX server: owns player identity and validated positions.
const http=require('http'),fs=require('fs'),path=require('path'),{WebSocketServer}=require('ws');
const MAX=64,CARS=10,RANGE=600,HZ=15,players=new Map();let nextId=1;
const web=http.createServer((q,r)=>{if(q.url.split('?')[0]!=='/'){r.writeHead(404);return r.end();}
 r.writeHead(200,{'content-type':'text/html; charset=utf-8'});fs.createReadStream(path.join(__dirname,'DriveX.html')).pipe(r);});
const wss=new WebSocketServer({server:web,maxPayload:512});
wss.on('connection',ws=>{
 if(players.size>=MAX)return ws.close(1013,'full');
 const id=nextId++,P={ws,s:null,at:0,n:0,name:'',car:0};players.set(id,P);ws.send(JSON.stringify({t:'hi',id}));
 ws.on('error',()=>{});ws.on('close',()=>players.delete(id));
 ws.on('message',d=>{
  if(++P.n>40)return;                       // rate limit per second
  let m;try{m=JSON.parse(d)}catch{return}
  if(m?.t==='away'){P.s=null;return}
  if(m?.t==='join'){
   P.name=String(m.name??'').replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2066-\u2069]/g,'').trim().slice(0,16);
   P.car=Number.isInteger(m.car)&&m.car>=0&&m.car<CARS?m.car:0;return}
  const s=m?.s;if(!Array.isArray(s)||s.length!==6||!s.every(Number.isFinite))return;
  const [x,y,z]=s,now=Date.now();
  if(y<-1||y>20)return;
  if(!P.s){if(Math.hypot(x-3.5,z)>30)return ws.send(JSON.stringify({t:'fix',p:[3.5,0,0]}));}
  else if(Math.hypot(x-P.s[0],z-P.s[2])>90*Math.min((now-P.at)/1000,1)+8)
   return ws.send(JSON.stringify({t:'fix',p:P.s.slice(0,3)}));
  P.s=s;P.at=now;
 });
});
setInterval(()=>{for(const p of players.values())p.n=0},1000);
setInterval(()=>{for(const [id,me] of players){if(!me.s||me.ws.bufferedAmount>65536)continue;const near=[];
 for(const [k,o] of players)if(k!==id&&o.s&&Math.hypot(o.s[0]-me.s[0],o.s[2]-me.s[2])<RANGE)near.push([k,...o.s,o.name,o.car]);
 me.ws.send(JSON.stringify({t:'w',near,total:players.size}));}},1000/HZ);
web.listen(process.env.PORT||8080,()=>console.log('DriveX: http://localhost:'+(process.env.PORT||8080)));
