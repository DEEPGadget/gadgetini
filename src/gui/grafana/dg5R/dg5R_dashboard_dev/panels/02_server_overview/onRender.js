const m={};
const nicMap={};
function medianOf(a){const s=a.slice().sort((x,y)=>x-y);const mid=Math.floor(s.length/2);return s.length%2?s[mid]:(s[mid-1]+s[mid])/2;}
function medianLast(vals,n){if(!vals||!vals.length)return undefined;const s=vals.slice(-n).filter(v=>v!==null&&v!==undefined);if(!s.length)return undefined;return medianOf(s);}
function maxLast(vals,n){if(!vals||!vals.length)return undefined;const s=vals.slice(-n).filter(v=>v!==null&&v!==undefined);if(!s.length)return undefined;return Math.max(...s);}
function minLast(vals,n){if(!vals||!vals.length)return undefined;const s=vals.slice(-n).filter(v=>v!==null&&v!==undefined);if(!s.length)return undefined;return Math.min(...s);}
data.series.forEach(s=>{
  if(!s.fields||s.fields.length<2)return;
  const f=s.fields[1];
  const labels=f.labels||{};
  const component=labels.component||'';
  const metric=labels.metric||'';
  const extra=labels.extra||'';
  const vals=f.values;
  if(vals&&vals.length>0){
    let val;
    if(component==='cooling'||component==='environment'){
      if(metric==='leak_detected') val=maxLast(vals,10);
      else if(metric==='level_full') val=minLast(vals,10);
      else val=medianLast(vals,10);
    } else {
      val=vals[vals.length-1];
    }
    if(component==='network'&&metric==='link_status'){nicMap[extra]=val;}
    else m[component+'_'+metric]=val;
  }
});

function fmt(v,u,d){return v!==undefined&&v!==null?v.toFixed(d!==undefined?d:1)+u:'-';}
function el(id){return htmlNode.querySelector('#'+id);}
function setV(id,text,cls){
  const e=el(id); if(!e)return;
  e.textContent=text;
  e.className='vl '+(cls||'normal');
}

function evalInlet(v){if(v===undefined)return'normal';if(v>45||v<18)return'critical';if(v>40||v<22)return'warning';return'normal';}
function evalOutlet(v){if(v===undefined)return'normal';if(v>65||v<18)return'critical';if(v>60||v<22)return'warning';return'normal';}
function evalDelta(v){if(v===undefined)return'normal';if(v>20)return'critical';if(v>15)return'warning';return'normal';}
function evalFlow(v){if(v===undefined)return'normal';if(v<3)return'critical';if(v<5)return'warning';return'normal';}
function evalChasT(v){if(v===undefined)return'normal';if(v>40)return'critical';if(v>35)return'warning';return'normal';}
function evalChasH(v){if(v===undefined)return'normal';if(v>80||v<10)return'critical';if(v>60)return'warning';return'normal';}
function evalGpuT(v){if(v===undefined)return'normal';if(v>90)return'critical';if(v>75)return'warning';return'normal';}
function evalCpuT(v){if(v===undefined)return'normal';if(v>95)return'critical';if(v>85)return'warning';return'normal';}
function evalIbTemp(v){if(v===undefined)return'normal';if(v>115)return'critical';if(v>105)return'warning';return'normal';}
function evalMemAvail(total,avail){if(!total||!avail)return'normal';const p=avail/total*100;if(p<10)return'critical';if(p<20)return'warning';return'normal';}

const sts=[];
const i1=m['cooling_inlet1_temp'],i2=m['cooling_inlet2_temp'];
const o1=m['cooling_outlet1_temp'],o2=m['cooling_outlet2_temp'];
const d1=m['cooling_delta_t1'],d2=m['cooling_delta_t2'];
const fl=m['cooling_coolant_flow'];
const lv=m['cooling_level_full'],lk=m['cooling_leak_detected'];
const ct=m['environment_air_temp'],ch=m['environment_air_humidity'];

let s;
s=evalInlet(i1);sts.push(s);setV('v-inlet1',fmt(i1,'\u00b0C'),s);
s=evalOutlet(o1);sts.push(s);setV('v-outlet1',fmt(o1,'\u00b0C'),s);
s=evalDelta(d1);sts.push(s);setV('v-dt1',fmt(d1,'\u00b0C'),s);
s=evalInlet(i2);sts.push(s);setV('v-inlet2',fmt(i2,'\u00b0C'),s);
s=evalOutlet(o2);sts.push(s);setV('v-outlet2',fmt(o2,'\u00b0C'),s);
s=evalDelta(d2);sts.push(s);setV('v-dt2',fmt(d2,'\u00b0C'),s);
s=evalFlow(fl);sts.push(s);setV('v-flow',fmt(fl,' L/min'),s);
s=lv<0.5?'warning':'normal';sts.push(s);setV('v-level',lv>=0.5?'HIGH':'MIDDLE',s);
s=lk>=0.5?'critical':'normal';sts.push(s);setV('v-leak',lk>=0.5?'LEAKED':'NORMAL',s);
s=evalChasT(ct);sts.push(s);setV('v-ctemp',fmt(ct,'\u00b0C'),s);
s=evalChasH(ch);sts.push(s);setV('v-chumid',fmt(ch,'%'),s);

const gpuTs=[],gpuPs=[],gpuMs=[],gpuCs=[];
Object.keys(m).forEach(k=>{
  if(k.match(/^(?:gpu|npu)\d+_temperature$/))gpuTs.push(m[k]);
  if(k.match(/^(?:gpu|npu)\d+_power_current$/))gpuPs.push(m[k]);
  if(k.match(/^(?:gpu|npu)\d+_memory_available$/))gpuMs.push(m[k]);
});
function avg(a){return a.length?a.reduce((s,v)=>s+v,0)/a.length:undefined;}
const gaT=avg(gpuTs),gaP=avg(gpuPs),gaM=avg(gpuMs),gaC=avg(gpuCs);
s=evalGpuT(gaT);sts.push(s);setV('v-gpu-temp',fmt(gaT,'\u00b0C'),s);
setV('v-gpu-pwr',fmt(gaP,'W'),'normal');
setV('v-gpu-mem',fmt(gaM,'%'),'normal');

const cpuTs=[],cpuPs=[];
Object.keys(m).forEach(k=>{
  if(k.match(/^cpu\d+_temperature$/))cpuTs.push(m[k]);
  if(k.match(/^cpu\d+_power$/))cpuPs.push(m[k]);
});
const caT=avg(cpuTs),caP=avg(cpuPs),cuU=m['cpu_usage_total'];
s=evalCpuT(caT);sts.push(s);setV('v-cpu-temp',fmt(caT,'\u00b0C'),s);
setV('v-cpu-pwr',fmt(caP,'W'),'normal');
setV('v-cpu-util',fmt(cuU,'%'),'normal');

const mT=m['memory_total'],mA=m['memory_available'];
s=evalMemAvail(mT,mA);sts.push(s);setV('v-mem-avail',mT&&mA?((mA/mT*100).toFixed(1)+'%'):'-',s);

const hostEl=el('v-host');
if(hostEl){
  const hv=m['system_host_online'];
  if(hv===undefined||hv===null){hostEl.className='host-badge off';hostEl.innerHTML='<span class="dot">●</span> HOST -';}
  else if(hv>=0.5){hostEl.className='host-badge on';hostEl.innerHTML='<span class="dot">●</span> HOST ON';}
  else{hostEl.className='host-badge off';hostEl.innerHTML='<span class="dot">●</span> HOST OFF';}
}

const ctrlEl=el('v-ctrl');
if(ctrlEl){
  const cv=m['control_board_comm_online'];
  if(cv===undefined||cv===null){ctrlEl.className='host-badge off';ctrlEl.innerHTML='<span class="dot">●</span> CTRL -';}
  else if(cv>=0.5){ctrlEl.className='host-badge on';ctrlEl.innerHTML='<span class="dot">●</span> CTRL ON';}
  else{ctrlEl.className='host-badge off';ctrlEl.innerHTML='<span class="dot">●</span> CTRL OFF';sts.push('critical');}
}

const ibT=m['ib_temperature'];
const ibEl=el('v-ib-temp');
if(ibEl){
  if(ibT===undefined||ibT===null){ibEl.className='vl na';ibEl.textContent='-';}
  else{
    const st=evalIbTemp(ibT);sts.push(st);
    ibEl.className='vl '+st;
    ibEl.textContent=ibT.toFixed(1)+'\u00b0C';
  }
}

const nicsEl=el('v-nics');
if(nicsEl){
  const nics=Object.keys(nicMap).sort();
  if(!nics.length){nicsEl.innerHTML='-';}
  else{
    let html='';
    let anyDown=false;
    nics.forEach(nic=>{
      const v=nicMap[nic];
      const st=v===1?'normal':'normal';
      if(v!==1)anyDown=true;
      html+='<div class="mr"><span class="lb">'+nic+'</span><span class="vl '+st+'">'+(v===1?'UP':'DOWN')+'</span></div>';
    });
    nicsEl.innerHTML=html;
    sts.push(anyDown?'normal':'normal');
  }
}

let worst='normal';
sts.forEach(v=>{if(v==='critical')worst='critical';else if(v==='warning'&&worst!=='critical')worst='warning';});
const ov=el('ov');if(ov)ov.className='overview '+worst;
const sb=el('sb');if(sb)sb.className='status-bar '+worst;
const stEl=el('st');if(stEl)stEl.textContent=worst==='critical'?'Critical':worst==='warning'?'Warning':'Normal';