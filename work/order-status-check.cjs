const fs=require('fs'),path=require('path'),vm=require('vm'),assert=require('node:assert/strict'),babel=require('@babel/core');
const code=babel.transformSync(fs.readFileSync(path.resolve(__dirname,'../hooks/useOrderStatus.js'),'utf8'),{babelrc:false,configFile:false,plugins:['@babel/plugin-transform-modules-commonjs']}).code;
const flush=async()=>{for(let i=0;i<20;i++)await Promise.resolve();};
let active,plan=null;const channels=[],timers=new Set();
const React={
 useState(initial){const h=active,i=h.cursor++;if(!h.slots[i])h.slots[i]={value:typeof initial==='function'?initial():initial};return[h.slots[i].value,value=>{h.slots[i].value=typeof value==='function'?value(h.slots[i].value):value;}];},
 useRef(initial){const h=active,i=h.cursor++;if(!h.slots[i])h.slots[i]={value:{current:initial}};return h.slots[i].value;},
 useEffect(callback,deps){const h=active,i=h.cursor++,old=h.slots[i];if(!old||!deps.every((v,n)=>Object.is(v,old.deps[n])))h.effects.push(()=>{old?.cleanup?.();h.slots[i]={deps,cleanup:callback()};});},
};
let cancelPlan;
const cancellations = [];
const supabase={from(){return{select(){return this;},eq(){return this;},async single(){if(plan){const p=plan;plan=null;return p;}return{data:{status:'new',order_number:42}};}};},rpc(name,params){cancellations.push([name,params.p_order_id]);return cancelPlan;},channel(name){const ch={name,on(_event,_filter,cb){this.cb=cb;return this;},subscribe(cb){this.status=cb;return this;}};channels.push(ch);return ch;},removeChannel(ch){ch.removed=true;}};
const AppState={currentState:'active',addEventListener(_event,cb){return{remove(){}};}};
const modules={react:React,'react-native':{AppState},'../lib/supabaseClient':{supabase}};
const mod={exports:{}};vm.runInNewContext(code,{module:mod,exports:mod.exports,require:n=>modules[n],setInterval(cb){timers.add(cb);return cb;},clearInterval(cb){timers.delete(cb);}});
function harness(id){const h={slots:[],cursor:0,effects:[],id,finished:0};h.render=()=>{active=h;h.cursor=0;h.effects=[];h.result=mod.exports.default(h.id,{initialStatus:'new',onFinished:()=>h.finished++});h.effects.forEach(fn=>fn());return h.result;};h.stop=()=>h.slots.forEach(s=>s.cleanup?.());return h;}
(async()=>{
 let resolveSlow;plan=new Promise(resolve=>{resolveSlow=resolve;});
 const a=harness('one');a.render();const b=harness('one');b.render();await flush();
 assert.equal(channels.length,2);assert.notEqual(channels[0].name,channels[1].name);
 channels[0].cb({new:{status:'ready',order_number:42}});
 resolveSlow({data:{status:'new',order_number:42}});await flush();assert.equal(a.render().status,'ready');
 channels[0].cb({new:{status:'completed',order_number:42}});assert.equal(a.render().status,'completed');assert.equal(a.finished,1);
 [...timers][0]();await flush();assert.equal(a.render().status,'completed');assert.equal(a.finished,1);
 a.id='two';assert.equal(a.render().status,'new');await flush();assert.equal(a.render().orderId,'two');assert(channels[0].removed);
 a.stop();b.stop();assert.equal(timers.size,0);assert(channels.every(ch=>ch.removed));
 plan=Promise.resolve({data:{status:'preparing',order_number:43,total:100,bonus_redeemed:20,pickup_at:'2026-10-29T05:00:00Z'}});
 const c=harness('three');c.render();await flush();
 assert.equal(c.render().details.total,100);assert.equal(c.render().details.bonus_redeemed,20);assert.equal(c.render().refreshing,false);
 assert.equal(typeof c.render().lastUpdatedAt,'number');
 plan=Promise.resolve({error:new Error('offline')});await c.render().refresh();await flush();
 assert.equal(c.render().error.message,'offline');assert.equal(c.render().status,'preparing');assert.equal(c.render().details.total,100);assert.equal(c.render().refreshing,false);
 plan=Promise.resolve({data:{status:'ready',order_number:43,total:100,bonus_redeemed:20}});await c.render().refresh();await flush();
 assert.equal(c.render().error,null);assert.equal(c.render().status,'ready');
 plan=Promise.resolve({error:new Error('channel offline')});channels.at(-1).status('CHANNEL_ERROR');await flush();
 assert.equal(c.render().error.message,'channel offline');assert.equal(c.render().status,'ready');
 c.stop();assert.equal(timers.size,0);assert(channels.every(ch=>ch.removed));
 modules['../lib/supabaseClient'].pollingOnly=true;
 const previousChannels=channels.length;
 const vps=harness('polled');vps.render();await flush();
 assert.equal(channels.length,previousChannels);
 plan=Promise.resolve({data:{status:'preparing',order_number:42}});
 [...timers][0]();await flush();assert.equal(vps.render().status,'preparing');
 vps.stop();assert.equal(timers.size,0);

 const owner = harness('cancel-unpaid');
 owner.render(); await flush();
 let finishCancel; cancelPlan = new Promise(resolve => { finishCancel = resolve; });
 const request = owner.render().cancelOrder();
 assert.equal(owner.render().cancelling, true);
 void owner.render().cancelOrder();
 assert.deepEqual(cancellations, [['cancel_my_pickup_order', 'cancel-unpaid']]);
 let delayedRead; plan = new Promise(resolve => { delayedRead = resolve; });
 const read = owner.render().refresh();
 finishCancel({ data: { status: 'cancelled', order_number: 42 } });
 await request;
 delayedRead({ data: { status: 'new', order_number: 42 } }); await read;
 assert.equal(owner.render().status, 'cancelled'); assert.equal(owner.finished, 1);
 assert.equal(owner.render().cancelling, false);

 const accepted = harness('accepted-by-staff');
 accepted.render(); await flush();
 cancelPlan = Promise.resolve({ error: new Error('ORDER_NOT_CANCELLABLE') });
 plan = Promise.resolve({ data: { status: 'accepted', order_number: 43 } });
 await accepted.render().cancelOrder(); await flush();
 assert.equal(accepted.render().status, 'accepted');
 assert.equal(accepted.render().cancelError.message, 'ORDER_NOT_CANCELLABLE');
 assert.equal(accepted.finished, 0);

 let finishOldCancel; cancelPlan = new Promise(resolve => { finishOldCancel = resolve; });
 const previousRequest = accepted.render().cancelOrder();
 accepted.id = 'different-order'; accepted.render(); await flush();
 finishOldCancel({ data: { status: 'cancelled', order_number: 43 } }); await previousRequest;
 assert.equal(accepted.render().status, 'new');
 assert.equal(accepted.finished, 0);
 owner.stop(); accepted.stop();
 console.log('PASS: unique channels for the same order, late GET cannot overwrite realtime, terminal status cannot reopen, new order resets state, channels/timers are cleaned');
 console.log('PASS: server order details, explicit retry, preserved offline status, recovered errors and channel failure');
 console.log('PASS: cancellation is single-flight, refreshes staff races and ignores responses for another order');
})().catch(error=>{console.error(error);process.exitCode=1;});
