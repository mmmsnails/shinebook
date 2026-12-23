const L=require('./logic.js'),A=require('assert').strict,D=A.deepEqual;
const j=o=>({id:'a',name:'A',status:'active',start:'2026-01-05',days:[],...o});
A(L.occurs(j({freq:'weekly',days:[1,3]}),'2026-01-07'));A(!L.occurs(j({freq:'weekly',days:[1,3]}),'2026-01-08'));
A(L.occurs(j({freq:'biweekly',days:[1]}),'2026-03-16'));A(!L.occurs(j({freq:'biweekly',days:[1]}),'2026-03-09')); // across DST
A(L.occurs(j({freq:'monthly',start:'2026-01-31'}),'2026-02-28'));A(!L.occurs(j({freq:'monthly',start:'2026-01-31'}),'2026-03-30'));
A(!L.occurs(j({freq:'weekly',status:'paused'}),'2026-01-12'));
let v={'a_2026-01-12':{jobId:'a',date:'2026-01-12',movedTo:'2026-01-14'},'a_2026-01-05':{jobId:'a',date:'2026-01-05',status:'done'}};
A.equal(L.visitsOn([j({freq:'weekly'})],v,'2026-01-12').length,0);A.equal(L.visitsOn([j({freq:'weekly'})],v,'2026-01-14')[0].id,'a_2026-01-12');
A.equal(L.visitsOn([j({freq:'weekly',status:'paused'})],v,'2026-01-05').length,1);
D(L.parseTable('a,b\n"x, ""y""\nz",2\n'),[['a','b'],['x, "y"\nz','2']]);
D(L.guessMap(['Customer Name','Job Name','Contact Name','Phone','Email','Street Address','City','State','Zip','Price','Frequency','Days','Start Date','Start Time','Notes']),['','name','contact','phone','email','address','city','state','zip','price','freq','days','start','time','notes']);
D(L.guessMap(['Customer','Email Address','Rate']),['name','email','price']);
A.equal(L.parseDate('3/9/26'),'2026-03-09');A.equal(L.parseDate('25/12/2026'),'2026-12-25');A.equal(L.parseDate('2/30/2026'),'');A.equal(L.parseDate('Jan 5, 2026'),'2026-01-05');
A.equal(L.parseTime('6:30 PM'),'18:30');A.equal(L.parseTime('12am'),'00:00');A.equal(L.parseTime('17:00'),'17:00');A.equal(L.parseTime('5'),'');
D(L.parseDays('Mon, Wed & Friday'),[1,3,5]);D(L.parseDays('MWF'),[1,3,5]);D(L.parseDays('T/Th'),[2,4]);D(L.parseDays('Monday - Friday'),[1,2,3,4,5]);D(L.parseDays('monthly'),[]);
for(const [a,b] of [['Bi-weekly','biweekly'],['every other week','biweekly'],['Once a month','monthly'],['once a week','weekly'],['One time','once'],['3x week','weekly'],['every 4 weeks','every4'],['daily','weekly']])A.equal(L.parseFreq(a).freq,b,a);
A.equal(L.parseFreq('daily').days.length,7);A.equal(L.parseFreq('5 days per week').days.length,5);
let t=L.toJob({name:'Oak',price:'$1,250.00/month',freq:'Mon, Thu',city:'Reno',state:'NV',zip:'89501',address:'1 A St'},'2026-12-23');
A.equal(t.price,1250);A.equal(t.billing,'month');D(t.days,[1,4]);A.equal(t.address,'1 A St, Reno, NV 89501');D(t.check,[]);
let p=L.price({areas:[{sqft:4000,rate:4000},{sqft:600,rate:600}],wage:20,payroll:10,supplies:5,overhead:15,margin:20,minimum:0,freq:'weekly',days:[1,3,5]});
A.equal(p.hours,2);A.equal(+p.cost.toFixed(2),52.8);A.equal(p.visit,66);A.equal(p.month,858);
A.equal(L.csv([['=1+1','a,b',-5]]),`'=1+1,"a,b",-5`);
A.equal(L.parseTable('My export\na,b\n1,2')[1].length,2);
const C=require('./catalog.js');
A.equal(Object.keys(C.BUILDINGS).length,26);
for(const [b,a] of Object.entries(C.BUILDINGS)){A.equal(a.reduce((t,x)=>t+x[1],0),100,b);for(const [k] of a)A(C.AREAS[k],b+' '+k);A(L.price({areas:C.areas('janitorial',b,10000),wage:20,margin:20,freq:'weekly',days:[1]}).hours>0)}
for(const s in C.SERVICES)for(const a of C.areas(s,'Office',1000)){A(a.tasks.length,s+a.type);A(a.rate>0)}
A.equal(L.price({areas:[{sqft:600,rate:600,fixtures:10}],wage:20,freq:'once'}).hours,.5);
p=L.price({areas:[{sqft:1000,rate:1000}],wage:20,margin:20,fixed:'40',freq:'once'});A.equal(p.visit,40);A.equal(p.suggested,25);A.equal(p.profit,20);
A.equal(L.avgWage([{wage:20,hours:3},{wage:16,hours:1}]),19);
const e=(a,b,w)=>({who:w,start:new Date(2026,0,a,8).toISOString(),stop:new Date(2026,0,a,8+b).toISOString()});
const ts=L.timesheet({x:{jobId:'a',log:[e(5,2,'Ana'),e(6,1,'Ben')]},y:{jobId:'a',log:[e(12,4,'Ana')]},z:{start:e(5,1).start,stop:e(5,1).stop}},[{name:'Ana',wage:'20'}],'2026-01-04');
const tk=L.ticket(j({freq:'weekly',days:[1],todos:[{id:1,t:'x',added:'2026-01-01',done:''},{id:2,t:'y',added:'2026-01-01',done:'2026-01-06'},{id:3,t:'z',added:'2026-01-20',done:''}]}),{'a_2026-01-05':{jobId:'a',date:'2026-01-05',status:'done'}},[{jobId:'a',date:'2026-01-08'},{jobId:'a',date:'2026-01-12'}],'2026-01-11');
D([tk.now.map(v=>v.date),tk.last.map(v=>v.rec.status),tk.todos.map(t=>t.id),tk.did.map(t=>t.id),tk.checks.length],[['2026-01-12'],['done'],[1],[2],1]);
// A task's frequency, the floor, difficulty and counted items all move the hours.
{const mk=()=>{const a=C.area('janitorial','Private offices');a.sqft=2800;return a},H=a=>L.areaHours(a,13,false),base=H(mk());A(base>1&&base<1.4,base);let a=mk();a.tasks.forEach(t=>t.f='week');A(H(a)<base*.5);a=mk();a.level='heavy';A(Math.abs(H(a)/base-1.25)<1e-9);a=mk();a.floor='All hard floor';C.refloor(a);A(H(a)!==base);A(!a.tasks.some(t=>/carpet/i.test(t.t)));a=mk();a.items[0].q=60;A(Math.abs(H(a)-base-.5)<1e-9);a=mk();a.tasks.push({t:'x',f:'visit',own:1,min:30});A(Math.abs(H(a)-base-.5)<1e-9);a=mk();a.f='week';A(H(a)<base*.45);
for(const [n,x] of Object.entries(C.AREAS)){const a=C.area('janitorial',n);a.sqft=1000;const h=L.areaHours(a,1,false);A(h>0&&isFinite(h),n);A(a.ref>0,n)}
const d={v:2,service:'janitorial',areas:[mk()],wage:20,payroll:10,supplies:5,overhead:15,margin:20,freq:'weekly',days:[1,3,5]};let q=L.price({...d,fixed:1000,fixedPer:'month'});A.equal(q.month,1000);A.equal(q.visit,76.92);A(Math.abs(q.profit-(1000/13-q.cost))<1e-9);q=L.price({...d,method:'rate',hourly:40,hoursFix:2});A.equal(q.visit,80);A.equal(q.rate,40);A.equal(L.price({...d,paper:130}).paper,10);
const jb={id:'j',status:'active',start:'2026-01-05',freq:'weekly',days:[1,3,5],areas:[{name:'Hall',tasks:[{t:'v',f:'visit'},{t:'two',f:'week2'},{t:'w',f:'week'},{t:'m',f:'month'},{t:'q',f:'quarter'}]}]},due=s=>L.dueTasks(jb,s).map(x=>x.slice(6)).join();D(['2026-01-05','2026-01-07','2026-01-09','2026-01-12','2026-02-02','2026-04-01','2026-04-03'].map(due),['v,two,w,m,q','v','v,two','v,two,w','v,two,w,m','v,m,q','v,two']);A.equal(L.dueTasks({...jb,freq:'once'},'2026-01-05').length,5);
D(L.groupTasks(['Hall: a','Hall: b','Note: c','d']),[{name:'Hall',tasks:[{t:'a',f:'visit'},{t:'b',f:'visit'}]},{name:'',tasks:[{t:'Note: c',f:'visit'},{t:'d',f:'visit'}]}]);D(L.flatTasks(L.groupTasks(['Hall: a','Hall: b','d'])),['Hall: a','Hall: b','d']);
D(L.jobAreas({areas:[{type:'Lobby',f:'week',sqft:10,tasks:[{t:'a',f:'visit'},{t:'b',f:'month'}],items:[{n:'Glass doors',q:2,m:1,f:'visit'},{n:'x',q:''}]}]}),[{name:'Lobby',sqft:10,tasks:[{t:'a',f:'week'},{t:'b',f:'month'},{t:'Clean glass doors (2)',f:'week'}]}]);}
A.equal(ts.length,3);A.equal(ts[0].pay,40);D(ts[0].days,[0,2,0,0,0,0,0]);
A.equal(L.score([{g:'pass'},{g:'fix'},{g:''}]),75);A.equal(L.score([{g:'5'},{g:'3'}]),80);A.equal(L.poor([{g:'5'},{g:'3'},{g:'fail'}]).length,2);
D(L.aging([{due:'2026-01-10',total:1},{due:'2025-12-31',total:2},{due:'2025-09-01',total:3}],'2026-01-10'),[1,2,0,0,3]);
A(Math.abs(L.meters({lat:40,lng:-100},{lat:40.001,lng:-100})-111)<2);
console.log('logic ok');

// Crew copies: nothing private leaks, names match exactly, and crew time reads as part of the visit.
{const A=require('assert').strict,L=require('./logic.js'),j={id:'j',name:'N',price:9,billing:'visit',own:'secret',terms:5,po:'x',goal:1,email:'e',contact:'Pat',phone:'1',alarm:'44',crew:'Ana, Bob',futureField:1,files:[{id:'a',name:'a',parts:[]},{id:'b',name:'b',parts:[],crew:true}],todos:[{id:'1',t:'x',done:''},{id:'2',t:'y',done:'2026-01-01'}]};
const c=L.crewJob(j,{});for(const k of['price','billing','own','terms','po','goal','email','futureField'])A(!(k in c),k);A.equal(c.files.length,1);A.equal(c.todos.length,1);A.equal(c.alarm,'44');const n=L.crewJob({...j,entry:'k'},{alarm:'no',contact:'no',entry:'no',files:'no'});A(!('entry' in n)&&!('files' in n));A.deepEqual(L.crewParts({...j,entry:'k'}),{alarm:{alarm:'44'},entry:{entry:'k'},contact:{contact:'Pat',phone:'1'},files:{files:c.files}});A.deepEqual(L.crewParts({}),{});A.equal(L.roleOf(['team','files','entry','alarm'],''),'cleaner');A.equal(L.roleOf([],'all'),'custom');A(!('alarm' in n)&&!('phone' in n)&&!('contact' in n));
const v={jobId:'j',date:'2026-01-05',price:50,billing:'visit',note:'mine',log:[{who:'Bob',start:'2026-01-05T10:00:00Z',stop:'2026-01-05T11:00:00Z',dist:4}],clock:{p1:{e1:{who:'Old',start:'2026-01-05T09:00:00Z',stop:'2026-01-05T11:00:00Z'}}},crewNotes:{p1:{who:'Old',text:'hi'}}},w=L.crewVisit(v);for(const k of['price','billing','note'])A(!(k in w),k);A(!('dist' in w.log[0]));
L.crewNames.p1='Ana';A.equal(L.worked(v),3);A.deepEqual(L.entries(v).map(e=>e.who),['Bob','Ana']);const s=L.splitLog(L.entries(v));A.equal(s.log.length,1);A.equal(s.clock.p1.e1.start,'2026-01-05T09:00:00Z');A.deepEqual(L.notes(v),['mine','Ana: hi']);delete L.crewNames.p1;
A(L.assigned(j,'ana'));A(L.assigned({crew:'Bob and Ana'},'Ana'));A(!L.assigned({crew:'Anabel'},'Ana'));A(!L.assigned({crew:''},''));A(L.same({a:[1,{b:2}]},{a:[1,{b:2}]}));A(!L.same({a:1},{a:1,b:2}));console.log('crew logic ok')}
{const A=require('assert').strict,L=require('./logic.js'),j={id:'j',name:'N',pin:'1234',pinAt:'z',address:'secret st',freq:'weekly',days:[1],start:'2026-01-01',time:'09:00'};
A.deepEqual(L.crewLine(j,false,true),{id:'j',name:'N',lock:'z'});A(!JSON.stringify(L.crewLine(j,true,true)).match(/1234|secret/));A(!('pin' in L.crewJob(j)));A(!('pinAt' in L.crewJob(j)));A(L.goodPin('0123')&&!L.goodPin('123')&&!L.goodPin('12a4')&&!L.goodPin(''));console.log('pin logic ok')}
