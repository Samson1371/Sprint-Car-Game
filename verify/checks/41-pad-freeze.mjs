// A controller whose B goes down and up on the clock, frozen page or not, like a real one. B is pressed at set times after a quality change..
// node 41-pad-freeze.mjs --clone=<dir>   HEAVY: needs the machine. Information for AC-0.3.
const {args,withGame,sleep,openPage,until}=await import('./lib.mjs')
const o=args(),HOLDS=[130,300,1000],AT=[-400,20,150,350,600,1500],sum={}
const PADS=`(()=>{const w=window.__w={from:Infinity,to:Infinity,reads:0};window.__l=[];const make=()=>{const n=performance.now(),d=n>=w.from&&n<w.to;if(d)w.reads++;return[{id:'clock',index:0,connected:true,mapping:'standard',timestamp:n,axes:[0,0,0,0],buttons:Array.from({length:17},(_,i)=>({pressed:i===1&&d,touched:i===1&&d,value:i===1&&d?1:0}))},null,null,null]};navigator.getGamepads=make;(function f(){window.__l.push(performance.now());requestAnimationFrame(f)})()})()`
await withGame(o,async({url,browser})=>{
 const {page,close}=await openPage(browser,url,{probe:false,init:[PADS]});await sleep(2500);let high=false
 for(const hold of HOLDS)for(const at of AT){high=!high
  await page.evaluate(()=>window.__game.goto('settings'));await until(page,{screen:'settings'});await sleep(200)
  await page.evaluate(([q,hold,at])=>new Promise(done=>{const w=window.__w,now=performance.now();w.reads=0;const set=now+Math.max(0,-at)+20;w.from=set+at;w.to=w.from+hold;w.set=set;setTimeout(()=>{window.__game.setSettings({quality:q});w.set=performance.now();done()},set-now)}),[high?'high':'low',hold,at])
  await sleep(2500)
  const r=await page.evaluate(()=>{const w=window.__w,l=window.__l,gap=l.slice(1).map((x,i)=>[Math.round(x-l[i]),Math.round(l[i]-w.set)]).filter(x=>x[1]>-500).sort((a,b)=>b[0]-a[0])[0];return{screen:window.__game.state.screen,reads:w.reads,B:[Math.round(w.from-w.set),Math.round(w.to-w.set)],freeze:[gap[1],gap[1]+gap[0]]}})
  const inside=r.B[0]>r.freeze[0]&&r.B[1]<r.freeze[1],k=`${hold} ms, ${inside?'all inside the freeze':'reaching outside it'}`;(sum[k]??=[0,0])[0]++;if(r.screen==='menu')sum[k][1]++
  console.log(high?'high':'low ',hold,JSON.stringify(r),r.screen==='menu'?'':'LOST')}
 await close()});for(const [k,[n,ok]] of Object.entries(sum))console.log(`${k}: ${ok} of ${n} presses worked`)
