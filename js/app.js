const $=id=>document.getElementById(id),fmt=(x,n=2)=>x.toLocaleString('ru-RU',{minimumFractionDigits:n,maximumFractionDigits:n}),money=x=>fmt(x)+' ₽';
data.sort((a,b)=>a[0].localeCompare(b[0],'ru')).forEach(r=>$('region').add(new Option(r[0],r[0])));
const defaults={},names=['Экономный','Базовый','Затратный'],colors=['#168468','#3669bb','#cd6129'];
function field(box,id,label,val,min,max,step='any'){
 defaults[id]=val;
 $(box).insertAdjacentHTML('beforeend','<label>'+label+'<input id="'+id+'" type="number" value="'+val+'" min="'+min+'" max="'+max+'" step="'+step+'" required></label>')
}
field('basic','n','Количество, шт.',10,1,500,1);field('basic','hours','Часов в день',4,0,24);
field('basic','old','Накаливание, Вт',60,0,500);field('basic','led','LED, Вт',8,0,500);
field('more','po','Цена старой, ₽',40,0,100000);field('more','pl','Цена LED, ₽',150,0,100000);
field('more','ro','Ресурс старой, ч',1000,1,1000000,1);field('more','rl','Ресурс LED, ч',15000,1,1000000,1);
field('bridge','base','Цены в 2026 г., %',8,-99,500)
names.forEach((v,i)=>{$('scenario').insertAdjacentHTML('beforeend','<b class="key" style="--c:'+colors[i]+'">'+v+'</b>');field('scenario','p'+i,'Цены, %',4+i*4,-99,500);field('scenario','v'+i,'Объём, %',2*i-2,-99,500);$('legend').innerHTML+='<span class="key" style="--c:'+colors[i]+'">'+v+'</span>'})
function calculate(r,p){
 const [name,Y,T]=r,{n,hours,old,led,po,pl,ro,rl,base}=p,H=365*hours,A=n*H*old/1000,B=n*H*led/1000,K=n*pl,S=(A-B)*T,t=T*(1+base/100),rest=12*Y*(1+base/100)-A*t;
 if(rest<0)throw Error('Стоимость освещения превышает весь бюджет семьи. Проверьте мощность, число ламп и часы работы.');
 let net=-K;
 const rows=Array.from({length:5},(_,i)=>{
 const j=i+1,cost=t*(1+p.p1/100)**j,save=(A-B)*cost;
 function replace(life){return n*(Math.max(0,Math.ceil(j*H/life)-1)-Math.max(0,Math.ceil(i*H/life)-1))}
 const a=replace(ro),b=replace(rl),gain=save+a*po-b*pl;net+=gain;
 const pay=names.map((_,k)=>(rest*(1+p['v'+k]/100)**j+B*t)*(1+p['p'+k]/100)**j);
 return [2027+i,...pay,save,a,b,gain,net,cost]})
 return {A,B,S,K,net,months:S>0?12*K/S:null,rows}
}
function plot(id,rows,keys){
 const vals=rows.flatMap(r=>keys.map(k=>r[k])),bar=keys.length===1;
 let lo=Math.min(...vals),hi=Math.max(...vals);if(bar){lo=Math.min(lo,0);hi=Math.max(hi,0)}
 let pad=(hi-lo||1)*.12;hi+=pad;lo-=pad;
 const X=i=>126+126*i,Y=v=>220-188*(v-lo)/(hi-lo);
 let svg='<svg viewBox="0 0 690 266" role="img" aria-label="'+(bar?'Выгода по годам':'Прогноз расходов по трём сценариям')+'">';
 for(let i=0;i<5;i++){let val=lo+(hi-lo)*i/4,y=Y(val);svg+='<path d="M92 '+y+'H680" stroke="#dce6df"/><text x="86" y="'+(y+5)+'" text-anchor="end">'+fmt(val,0)+'</text>'}
 keys.forEach((k,j)=>{
 if(!bar)svg+='<polyline stroke="'+colors[j]+'" stroke-width="3" points="'+rows.map((r,i)=>X(i)+','+Y(r[k])).join(' ')+'" fill="none"/>'
 rows.forEach((r,i)=>{let x=X(i),y=Y(r[k]),v=r[k];svg+=bar?'<rect x="'+(x-32)+'" y="'+Math.min(y,Y(0))+'" width="64" height="'+Math.abs(y-Y(0))+'" rx="5" fill="'+(v<0?'#c86b45':'#168468')+'">':'<circle cx="'+x+'" cy="'+y+'" r="6" fill="'+colors[j]+'">';svg+='<title>'+r[0]+' · '+money(v)+'</title>'+(bar?'</rect><text x="'+x+'" y="'+(y+(v<0?18:-10))+'" text-anchor="middle">'+fmt(v,0)+'</text>':'</circle>');if(!j)svg+='<text x="'+x+'" y="255" text-anchor="middle">'+r[0]+'</text>'})
 })
 $(id).innerHTML=svg+'</svg>'
}
function table(id,head,rows,foot){
 let tr=(a,t='td')=>'<tr>'+a.map((v,i)=>'<'+t+'>'+(i&&typeof v==='number'?fmt(v):v)+'</'+t+'>').join('')+'</tr>';
 $(id).innerHTML='<div class="scroll"><table><thead>'+tr(head,'th')+'</thead><tbody>'+rows.map(v=>tr(v)).join('')+'</tbody>'+(foot?'<tfoot>'+tr(foot)+'</tfoot>':'')+'</table></div>'
}
let csv;
function render(){
 let r=data.find(r=>r[0]===$('region').value),p={};
 $('prices').innerHTML='Электричество — '+fmt(r[2],4)+' ₽/кВт·ч · Холодная вода — '+fmt(r[3],4)+' ₽/м³ · Горячая вода — '+fmt(r[4],4)+' ₽/м³ · Отопление — '+fmt(r[5],4)+' ₽/Гкал';
 try{
 for(let k in defaults){let el=$(k);if(!el.checkValidity()){if(el.closest('details'))el.closest('details').open=true;throw Error(el.labels[0].textContent+' — допустимые значения от '+el.min+' до '+el.max+(el.step==='1'?', только целые числа.':'.'))}p[k]=el.valueAsNumber}
 const {A,B,S,K,net,months,rows}=calculate(r,p);simulate(r,p,A,B);
 document.body.classList.remove('invalid');$('warning').hidden=true;$('report').disabled=false;
 $('metrics').innerHTML=[['Расходы семьи',money(r[1]),'в месяц · 2025 год'],['Срок окупаемости',months===null?'Нет экономии':fmt(months)+' мес.','по цене 2025 года'],['Эффект за 5 лет',money(net),'с учётом покупки и замен']].map(([a,b,c])=>'<div class="card">'+a+'<strong>'+b+'</strong><span>'+c+'</span></div>').join('')
 $('bulb').textContent='Расход за год снизится с '+fmt(A,1)+' до '+fmt(B,1)+' кВт·ч.';if(A<=B)$('bulb').textContent='За год со старыми лампами — '+fmt(A,1)+' кВт·ч, с LED — '+fmt(B,1)+' кВт·ч.'
 $('manual').textContent='В выбранном примере ('+fmt(A)+' − '+fmt(B)+') × '+fmt(r[2],4)+' ≈ '+money(S)+' в год.'+(months===null?' Срок по экономии электроэнергии не определяется.':' '+fmt(K)+' / '+fmt(S)+' × 12 ≈ '+fmt(months)+' мес.')
 plot('savings',rows,[8]);plot('lines',rows,[1,2,3])
 const total=k=>rows.reduce((s,r)=>s+r[k],0)
 $('explain').textContent='За пять лет разница в платежах за электричество составит '+money(total(4))+'. С учётом покупки LED за '+money(K)+' и замены ламп итог составит '+money(net)+'.'
 table('lt',['Год','Свет, ₽','Замен старых','Замен LED','Эффект, ₽','Накоплено, ₽'],rows.map(r=>[r[0],r[4],String(r[5]),String(r[6]),r[7],r[8]]))
 table('bt',['Год',...names],rows.map(r=>r.slice(0,4)),['5 лет',total(1),total(2),total(3)])
 $('result').textContent='В базовом сценарии за пять лет семья заплатит '+money(total(2))+' с LED и '+money(total(2)+total(4))+' со старыми лампами.'
 csv=[['Регион',r[0]],...Object.keys(p).map(k=>[/^[pv][012]$/.test(k)?names[+k[1]]:'Условия',$(k).labels[0].textContent,p[k]]),['Год',...names,'Экономия на свете','Замен старых','Замен LED','Выгода','Накоплено','Цена кВт·ч'],...rows].map(a=>a.map(v=>typeof v==='number'?String(+v.toFixed(5)).replace('.',','):v).join(';')).join('\r\n')
 }catch(e){document.body.classList.add('invalid');$('warning').hidden=false;$('warning').textContent=e.message;$('report').disabled=true}
}
function reset(){for(let k in defaults)$(k).value=defaults[k];$('region').value='Москва';render()}
$('reset').onclick=reset;document.oninput=render;$('region').onchange=render;
$('report').onclick=()=>{let a=document.createElement('a');a.href=URL.createObjectURL(new Blob(['\ufeff',csv],{type:'text/csv;charset=utf-8'}));a.download='ЖКУ_'+$('region').value+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)}
function simulate(r,p,A,B){
let state=2026,u=()=> (state=state*16807%2147483647)/2147483647,c=(12*r[1]-(A-B)*r[2])*(1+p.base/100)
let out=Array.from({length:1000},()=>{let g=1+p.p1/100+.02*Math.sqrt(-2*Math.log(u()))*Math.cos(2*Math.PI*u());return c*(g+g**2+g**3+g**4+g**5)})
$('outcome').textContent='Средняя сумма за 2027–2031 годы — '+money(out.reduce((x,y)=>x+y)/1000)
$('prob').textContent='Сумма превышает 1 млн рублей в '+out.filter(x=>x>1e6).length+' опытах из 1 000.'
let min=Math.min(...out),h=(Math.max(...out)-min)/8||1,counts=Array(8).fill(0)
out.forEach(x=>counts[Math.min(7,Math.floor((x-min)/h))]++)
$('bins').innerHTML=counts.map((v,i)=>'<div><span>'+fmt((min+i*h)/1000,0)+' – '+fmt((min+(i+1)*h)/1000,0)+'</span><i style="width:'+v/Math.max(...counts)*46+'%"></i>'+v+'</div>').join('')
$('pairEstimate').textContent=r[0]+'. По цене холодной воды оценка равна '+money(3065.79409474726+76.0521741289702*r[3])+' в месяц.'
$('estimate').textContent=r[0]+'. Множественная регрессия даёт '+money(coefs.reduce((s,b,i)=>s+b*(i?r[i+1]:1),0))+', фактические расходы — '+money(r[1])+'.'
}
const coefs=[1348.28573213424, 45.9274958247931, 76.3715630524073, -2.92401877523042, 0.755866681667772]
let labels=['Y','X₁','X₂','X₃','X₄'],sum=a=>a.reduce((x,y)=>x+y,0),avg=a=>sum(a)/a.length,xx=labels.map((_,j)=>data.map(r=>r[j+1])),ss=xx.map(x=>Math.sqrt(sum(x.map(v=>(v-avg(x))**2))/82)),corr=(i,j)=>sum(xx[i].map((x,k)=>(x-avg(xx[i]))*(xx[j][k]-avg(xx[j]))))/(82*ss[i]*ss[j])
table('raw',['Регион','Y, ₽/мес.','X₁, ₽/кВт·ч','X₂, ₽/м³','X₃, ₽/м³','X₄, ₽/Гкал'],data.map(r=>[r[0],...r.slice(1).map(x=>fmt(x,4))]))
table('stat',['Показатель',...labels],[['Среднее',...xx.map(avg)],['Станд. отклонение',...ss],['Минимум',...xx.map(x=>Math.min(...x))],['Максимум',...xx.map(x=>Math.max(...x))]])
table('matrix',['Показатель',...labels],labels.map((l,i)=>[l,...labels.map((_,j)=>fmt(corr(i,j),4))]))
table('reg',['Фактор','a','b','R²','F'],labels.slice(1).map((l,k)=>{let i=k+1,r=corr(0,i),b=r*ss[0]/ss[i];return [l,avg(xx[0])-b*avg(xx[i]),fmt(b,5),fmt(r*r,4),81*r*r/(1-r*r)]}))

const folds={"Белгородская область": 5, "Брянская область": 4, "Владимирская область": 2, "Воронежская область": 1, "Ивановская область": 5, "Калужская область": 2, "Костромская область": 3, "Курская область": 3, "Липецкая область": 2, "Московская область": 1, "Орловская область": 2, "Рязанская область": 4, "Смоленская область": 1, "Тамбовская область": 5, "Тверская область": 2, "Тульская область": 1, "Ярославская область": 1, "Москва": 1, "Республика Карелия": 2, "Республика Коми": 1, "Архангельская область": 4, "Ненецкий автономный округ": 4, "Вологодская область": 2, "Калининградская область": 5, "Ленинградская область": 5, "Мурманская область": 1, "Новгородская область": 5, "Псковская область": 4, "Санкт-Петербург": 3, "Республика Башкортостан": 2, "Республика Марий Эл": 3, "Республика Мордовия": 2, "Республика Татарстан": 3, "Удмуртская Республика": 1, "Чувашская Республика": 5, "Пермский край": 1, "Кировская область": 5, "Нижегородская область": 2, "Оренбургская область": 1, "Пензенская область": 2, "Самарская область": 5, "Саратовская область": 3, "Ульяновская область": 5, "Курганская область": 1, "Свердловская область": 2, "Тюменская область": 3, "Ханты-Мансийский автономный округ — Югра": 2, "Ямало-Ненецкий автономный округ": 1, "Челябинская область": 3, "Республика Дагестан": 5, "Кабардино-Балкарская Республика": 5, "Карачаево-Черкесская Республика": 4, "Республика Северная Осетия — Алания": 3, "Ставропольский край": 5, "Республика Адыгея": 4, "Республика Калмыкия": 2, "Республика Крым": 4, "Краснодарский край": 3, "Астраханская область": 4, "Волгоградская область": 4, "Ростовская область": 1, "Севастополь": 1, "Республика Алтай": 1, "Республика Тыва": 5, "Республика Хакасия": 4, "Алтайский край": 3, "Красноярский край": 2, "Иркутская область": 3, "Кемеровская область": 3, "Новосибирская область": 3, "Омская область": 3, "Томская область": 5, "Республика Бурятия": 2, "Республика Саха (Якутия)": 4, "Забайкальский край": 3, "Камчатский край": 4, "Приморский край": 1, "Хабаровский край": 5, "Амурская область": 3, "Магаданская область": 4, "Сахалинская область": 2, "Еврейская автономная область": 4, "Чукотский автономный округ": 4}
// Нормальные уравнения для центрированных переменных, выбор ведущей строки.
function fit(rows,keys){
 const ys=rows.map(r=>r[1]),mean=avg(ys),mu=keys.map(k=>avg(rows.map(r=>r[k])))
 const x=rows.map(r=>keys.map((k,j)=>r[k]-mu[j])),count=keys.length
 const mat=keys.map((_,j)=>[...keys.map((_,k)=>sum(x.map(z=>z[j]*z[k]))),sum(x.map((z,i)=>z[j]*(ys[i]-mean)))])
 for(let j=0;j<count;j++){
  let pivot=j
  for(let k=j+1;k<count;k++)if(Math.abs(mat[k][j])>Math.abs(mat[pivot][j]))pivot=k
  const old=mat[j];mat[j]=mat[pivot];mat[pivot]=old
  const d=mat[j][j];mat[j]=mat[j].map(v=>v/d)
  for(let i=0;i<count;i++)if(i!==j){let m=mat[i][j];mat[i]=mat[i].map((v,k)=>v-m*mat[j][k])}
 }
 const b=mat.map(row=>row[count]),predict=r=>mean+sum(keys.map((k,j)=>b[j]*(r[k]-mu[j])))
 return {predict,b,r2:1-sum(rows.map(r=>(r[1]-predict(r))**2))/sum(ys.map(y=>(y-mean)**2))}
}
const tests=[[3],[2,3,4,5]].map(keys=>{
 const fits=[1,2,3,4,5].map(i=>fit(data.filter(r=>folds[r[0]]!==i),keys))
 const pred=data.map(r=>fits[folds[r[0]]-1].predict(r)),err=pred.map((p,i)=>p-data[i][1])
 return {pred,mae:avg(err.map(Math.abs)),r2:1-sum(err.map(v=>v*v))/sum(xx[0].map(y=>(y-avg(xx[0]))**2)),train:fit(data,keys).r2}
})
table('cv',['Факторы','R² по выборке','R² проверки','MAE проверки, ₽'],tests.map((o,i)=>[i?'Все четыре':'Только X₂',fmt(o.train,4),fmt(o.r2,4),o.mae]))
$('compare').textContent='При этом разбиении ошибка уравнения с X₂ меньше на '+money(tests[1].mae-tests[0].mae)+'. Проверялись различия регионов за 2025 год. Точность прогноза будущих лет пока неизвестна.'
table('held',['Регион','Группа','Факт, ₽','По X₂, ₽','Все цены, ₽'],data.map((r,i)=>[r[0],String(folds[r[0]]),r[1],...tests.map(o=>o.pred[i])]))
const sensitivity=[data,data.filter(r=>!['Москва','Санкт-Петербург'].includes(r[0]))].map(rows=>{
 const model=fit(rows,[2,3,4,5]),center=k=>{let m=avg(rows.map(r=>r[k]));return rows.map(r=>r[k]-m)},y=center(1)
 return [String(rows.length),...[2,3,4,5].map(k=>{let x=center(k);return fmt(sum(x.map((v,i)=>v*y[i]))/Math.sqrt(sum(x.map(v=>v*v))*sum(y.map(v=>v*v))),4)}),fmt(model.r2,4),model.b[0]]
})
table('robust',['Регионов','r₁','r₂','r₃','r₄','R²','Наклон X₁'],sensitivity)
reset()
