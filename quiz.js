// ManaBeat: question selection, answer grading, and question metadata.
// Classic script: loaded before app.js; classification helpers are provided by analysis.js.
function reviewDue(s,now=Date.now()){if(!s||!s.attempts)return false;const last=Date.parse(s.last);if(!Number.isFinite(last))return false;const days=s.lastCorrect===false?1:[1,3,7,14,30][Math.min(4,Math.max(0,(s.streak||1)-1))];return now-last>=days*86400000}

function selectQuestions(list,stats,now=Date.now(),random=Math.random,days=null,limit=20){limit=Math.max(1,Math.min(20,Math.floor(limit)||20));const pool=[...new Map(list.map(q=>[JSON.stringify([q.q,q.a]),q])).values()];const groups=[[],[],[],[]];for(const q of pool){const s=stats[JSON.stringify([q.q,q.a])];const age=s?Math.max(0,(now-Date.parse(s.last))/86400000):0;const group=!s||!s.attempts?0:s.lastCorrect===false||s.hits/s.attempts<0.6?1:(s.streak||0)>=3?3:2;const priority=s?(1-s.hits/s.attempts)*4+Math.min(s.misses,10)*0.15+Math.min(age||0,30)*0.12:0;groups[group].push({q,due:reviewDue(s,now),priority:priority+random()*0.5})}for(const g of groups)g.sort((a,b)=>Number(b.due)-Number(a.due)||b.priority-a.priority);const picked=[];const recent=pool.map(q=>stats[JSON.stringify([q.q,q.a])]).filter(s=>s&&s.attempts>0);const weakRate=recent.length?recent.filter(s=>s.lastCorrect===false||s.hits/s.attempts<0.6).length/recent.length:0;const allocation=days!==null&&days<=2?[3,12,3,2]:days!==null&&days<=7?[4,10,4,2]:recent.length<5?[6,8,4,2]:weakRate>=0.5?[4,12,2,2]:weakRate>=0.25?[5,10,3,2]:[8,6,4,2];const take=(g,n)=>{for(let j=0;j<n&&g.length&&picked.length<limit;j++)picked.push(g.shift().q)};const due=groups.flat().filter(x=>x.due).sort((a,b)=>b.priority-a.priority).slice(0,Math.ceil(limit*0.4));const reserved=new Set(due.map(x=>x.q));for(const x of due)picked.push(x.q);for(let i=0;i<groups.length;i++)groups[i]=groups[i].filter(x=>!reserved.has(x.q));const remaining=limit-picked.length;const targets=allocation.map(n=>Math.floor(n*remaining/20));allocation.forEach((n,i)=>take(groups[i],targets[i]));while(picked.length<Math.min(limit,pool.length)){const before=picked.length;for(const i of [1,0,2,3])take(groups[i],1);if(picked.length===before)break}for(let i=picked.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[picked[i],picked[j]]=[picked[j],picked[i]]}return picked}function weakQuestions(list,stats,wrong=[]){const keys=new Set(wrong.map(q=>JSON.stringify([q.q,q.a])));return [...new Map(list.map(q=>[JSON.stringify([q.q,q.a]),q])).entries()].filter(([k])=>{const s=stats[k];return keys.has(k)||!!(s&&s.attempts>0&&(s.lastCorrect===false||s.hits/s.attempts<0.6))}).map(([,q])=>q)}function examResults(questions,answers){return questions.map((q,j)=>({q,value:answers[j].value,format:answers[j].format,ok:gradeAnswer(answers[j].value,q,answers[j].format==='choice')}))}

function reviewQuestions(list){return [...new Map(list.map(q=>[JSON.stringify([q.q,q.a]),q])).values()].slice(0,20)}

function strictAnswer(a,b){return a.trim().normalize('NFC')===b.trim().normalize('NFC')}function mathQuestion(q){return q.subject==='数学'&&q.mode==='written'&&!trueFalseQuestion(q)}
function mathAnswerKey(value){
  const superscripts='⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻';
  let t=String(value).trim().replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻]+/g,m=>'^'+Array.from(m,c=>'0123456789+-'[superscripts.indexOf(c)]).join('')).normalize('NFKC');
  t=t.replace(/[−–]/g,'-').replace(/[×·⋅]/g,'*').replace(/÷/g,'/').replace(/\*\*/g,'^').replace(/\\?sqrt(?=\s*[\d(])/gi,'√').replace(/\s*([+\-*/^=√()±,<>≤≥])\s*/g,'$1');
  return t.replace(/√\((\d+(?:\.\d+)?)\)(?![\d.])/g,'√$1');
}
function exactRational(text){
  const t=text.replace(/⁄/g,'/');
  if(t.length>100)return null;
  const frac=t.match(/^([+-]?\d+)\/([+-]?\d+)$/);
  if(frac){const n=BigInt(frac[1]),d=BigInt(frac[2]);return d===0n?null:[n,d]}
  const dec=t.match(/^([+-]?)(?:(\d+)(?:\.(\d*))?|\.(\d+))$/);
  if(!dec)return null;
  const tail=dec[3]??dec[4]??'';
  const numerator=BigInt((dec[2]||'0')+tail)*(dec[1]==='-'?-1n:1n);
  return [numerator,10n**BigInt(tail.length)];
}
function gradeMathValue(input,q){
  const a=mathAnswerKey(input),b=mathAnswerKey(q.a);
  if(!a||!b)return false;
  if(a===b)return true;
  if(!q.q.endsWith('（同じ値なら表記自由）'))return false;
  if(/約分|既約|通分|有効数字|四捨五入|切り上げ|切り捨て|小数第|小数点以下|分数で|小数で|整数で|帯分数で|仮分数で|百分率で|割合で|単位を/.test(q.q))return false;
  const x=exactRational(a),y=exactRational(b);
  return !!(x&&y&&x[0]*y[1]===y[0]*x[1]);
}
function mathImportItem(x){
  if(!x||typeof x!=='object')return x;
  if(x.subject==='数学'&&x.mode==='written'&&typeof x.a==='number'&&Number.isFinite(x.a))return {...x,a:String(x.a)};
  return x;
}


// English answers: tolerate presentation differences without correcting spelling.
function englishQuestion(q){
 if(q.mode==='handwriting')return false;
 if(q.subject==='英語')return true;
 if(q.subject&&q.subject!=='未分類')return false;
 return /英語|英単語|英文|スペル|綴り|和訳|日本語訳|英訳|訳しなさい|訳せ/.test(q.q)||/^[A-Za-z][A-Za-z0-9\s.,!?'"’\-]*$/.test(q.a.trim());
}
function englishAnswerKey(value){
 let s=String(value).normalize('NFKC').toLowerCase().replace(/\s+/g,'');
 // Ignore optional commas, but do not turn distinct numeric lists into a single number.
 s=s.replace(/[,、]/g,(c,i,t)=>/\d/.test(t[i-1]||'')&&/\d/.test(t[i+1]||'')?',':'');
 // Convert single Japanese numerals only when standalone or used with familiar counters.
 const digits='〇一二三四五六七八九';
 const digit=c=>c==='零'?'0':String(digits.indexOf(c));
 s=s.replace(/^[〇零一二三四五六七八九]$/,digit);
 s=s.replace(/[〇零一二三四五六七八九](?=人|つ|個|本|枚|匹|冊|台|回|度|番|日|月|年|時|分|秒|週間|週|時間|歳|才|円|ドル|点|階|種類|組|倍|位|歩|杯|食|泊|件|問|ページ)/g,(c,i,t)=>/[〇零一二三四五六七八九十百千万億]/.test(t[i-1]||'')?c:digit(c));
 return s;
}

function scienceAnswerKey(value){return value.normalize('NFC').replace(/\s+/g,'').replace(/[A-ZＡ-Ｚａ-ｚ]/g,c=>{const n=c.charCodeAt(0);return String.fromCharCode(n>=0xff21?(n>=0xff41?n-0xff41+97:n-0xff21+97):n+32)})}function trueFalseMark(value){if(typeof value!=='string')return null;const s=value.trim().replace(/\uFE0F/g,'');if(/^[○〇◯⭕]$/.test(s))return '○';if(/^[×✕✖✗✘❌]$/.test(s))return '×';return null}function trueFalseQuestion(q){return !!trueFalseMark(q.a)&&(!Array.isArray(q.options)||q.options.length===0||(q.options.length===2&&new Set(q.options.map(trueFalseMark)).size===2&&q.options.every(x=>trueFalseMark(x))))}function gradeAnswer(v,q,strict=false){if(trueFalseQuestion(q))return trueFalseMark(v)===trueFalseMark(q.a);if(mathQuestion(q))return gradeMathValue(v,q);if(q.subject==='理科'){const a=scienceAnswerKey(v),b=scienceAnswerKey(q.a);return a!==''&&a===b;}if(englishQuestion(q)){const a=englishAnswerKey(v),b=englishAnswerKey(q.a);return a!==''&&a===b;}if(strict||q.mode==='written'||q.mode==='handwriting'||/漢字で|書き取り|漢字に|スペル|英語で|英単語|綴り/.test(q.q)||/^[A-Za-z]+(?:[ '-][A-Za-z]+)*$/.test(q.a)||/[鬱鑑璽璧曖彙慄憂遡謄繭轄藩攘薩摩綱吉慶喜]/.test(q.a))return strictAnswer(v,q.a);const norm=s=>s.trim().normalize('NFKC').replace(/\s+/g,'');if(norm(v)===norm(q.a))return true;const meal=s=>{const m=norm(s).match(/^(?:1日|一日)?([1-9一二三四五六七八九])食$/);return m?('一二三四五六七八九'.includes(m[1])?'一二三四五六七八九'.indexOf(m[1])+1:Number(m[1])):null};return /食事|何食|食べ|食べる/.test(q.q)&&meal(v)!==null&&meal(v)===meal(q.a)} function answerDiff(a,b){const x=Array.from(a.normalize('NFC')),y=Array.from(b.normalize('NFC'));let p=0,s=0;while(p<x.length&&p<y.length&&x[p]===y[p])p++;while(s<x.length-p&&s<y.length-p&&x[x.length-1-s]===y[y.length-1-s])s++;return [x.slice(0,p).join(''),x.slice(p,x.length-s).join(''),x.slice(x.length-s).join('')]}function optionKey(s){return s.trim().normalize('NFKC').replace(/\s+/g,'')}function validChoice(x){if(trueFalseQuestion(x))return Array.isArray(x.options)&&x.options.length===2;if(!Array.isArray(x.options)||x.options.length!==4||!x.options.every(s=>typeof s==='string'&&s.trim()&&s.length<=300))return false;const options=x.options.map(s=>s.trim());return new Set(options.map(optionKey)).size===4&&options.includes(x.a.trim())&&options.filter(v=>gradeAnswer(v,{...x,mode:'choice'})).length===1}function explanationOf(x){return typeof x.explanation==='string'?x.explanation.trim().slice(0,400):''}

function questionMeta(x){const explanation=explanationOf(x);const cls={...classification(x),...(explanation?{explanation}:{})};const mode=x.mode;const key=s=>s.trim().normalize('NFKC');if(trueFalseQuestion(x))return {...cls,mode:'written'};if(mode==='choice'&&validChoice(x)){const options=x.options.map(s=>s.trim());if(new Set(options.map(key)).size===4&&options.includes(x.a.trim()))return {...cls,mode,options,...(x.practiceKanji===true&&/[一-龯々]/.test(x.a)&&/^[一-龯々ヶぁ-んァ-ヶー]{2,12}$/.test(x.a.trim())?{practiceKanji:true}:{})}}if(mode==='handwriting'||mode==='written')return {...cls,mode};return cls}function adaptiveWriting(q,s){return questionMeta(q).practiceKanji===true&&((s?.choiceStreak||0)>=2||(s?.writingHits||0)>0)&&s?.lastWritingCorrect!==false}function choiceOptions(q,pool,random=Math.random){if(trueFalseQuestion(q))return ['○','×'];const meta=questionMeta(q);if(meta.mode==='written'||meta.mode==='handwriting')return [];if(meta.mode==='choice'){const options=meta.options.slice();for(let j=options.length-1;j>0;j--){const k=Math.floor(random()*(j+1));[options[j],options[k]]=[options[k],options[j]]}return options}if(/漢字で|書き取り|漢字に|スペル|英語で|英単語|綴り/.test(q.q)||/^[A-Za-z]+(?:[ '-][A-Za-z]+)*$/.test(q.a)||/[鬱鑑璽璧曖彙慄憂遡謄繭轄藩攘薩摩綱吉慶喜]/.test(q.a))return [];const m=q.a.match(/^(.*?)([0-9０-９]+)([^0-9０-９]*)$/);let other=[];if(m){const n=Number(m[2].normalize('NFKC'));if(Number.isSafeInteger(n)&&n>=0){other=[n-1,n+1,n+2,n-2].filter(x=>x>=0).map(x=>m[1]+x+m[3]);}}else{other=pool.filter(x=>x.q!==q.q&&x.a!==q.a&&/^[一-龯ぁ-んァ-ヶー]+$/.test(x.a)&&Math.abs(x.a.length-q.a.length)<=3).map(x=>x.a)}const options=[q.a,...new Map(other.filter(x=>optionKey(x)!==optionKey(q.a)&&!gradeAnswer(x,q)).map(x=>[optionKey(x),x])).values()].slice(0,4);if(options.length!==4)return [];for(let j=options.length-1;j>0;j--){const k=Math.floor(random()*(j+1));[options[j],options[k]]=[options[k],options[j]]}return options}function sameQuestion(a,b){return a.q===b.q&&a.a===b.a}
