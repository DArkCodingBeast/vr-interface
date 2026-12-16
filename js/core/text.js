// Conversion LaTeX / Markdown -> texte lisible, lecture des exports Harness Learning
/* Lecture d'un export Harness Learning (.md) et conversion LaTeX -> texte Unicode */
const TEXSYM={le:'≤',leq:'≤',ge:'≥',geq:'≥',lambda:'λ',Lambda:'Λ',cdot:'·',infty:'∞',int:'∫',iint:'∬',mid:'|',sim:'~',pi:'π',Phi:'Φ',phi:'φ',varphi:'φ',times:'×',approx:'≈',
 sum:'Σ',prod:'Π',to:'→',bigcap:'⋂',cap:'∩',bigcup:'⋃',cup:'∪',neq:'≠',ne:'≠',mapsto:'↦',iff:'⇔',Longrightarrow:'⟹',Rightarrow:'⇒',implies:'⇒',sigma:'σ',Sigma:'Σ',mu:'μ',
 alpha:'α',beta:'β',theta:'θ',Theta:'Θ',gamma:'γ',Gamma:'Γ',delta:'δ',Delta:'Δ',epsilon:'ε',varepsilon:'ε',rho:'ρ',tau:'τ',xi:'ξ',eta:'η',nu:'ν',kappa:'κ',omega:'ω',Omega:'Ω',
 partial:'∂',dots:'…',ldots:'…',cdots:'⋯',in:'∈',notin:'∉',ell:'ℓ',prime:'′',forall:'∀',exists:'∃',emptyset:'∅',varnothing:'∅',subset:'⊂',subseteq:'⊆',setminus:'∖',pm:'±',
 rvert:'|',lvert:'|',vert:'|',Vert:'‖',langle:'⟨',rangle:'⟩',infty:'∞',perp:'⊥',equiv:'≡',propto:'∝',ll:'≪',gg:'≫',leftarrow:'←',rightarrow:'→',uparrow:'↑',downarrow:'↓',
 quad:'  ',qquad:'   ',',':' ',';':' ',':':' ','!':'',' ':' ',ln:'ln',log:'log',exp:'exp',min:'min',max:'max',det:'det',sup:'sup',inf:'inf',lim:'lim',limsup:'limsup',liminf:'liminf',
 Var:'Var',Cov:'Cov',sin:'sin',cos:'cos',tan:'tan',P:'P',E:'E',star:'*',ast:'*',circ:'∘',bullet:'•',neg:'¬',land:'∧',lor:'∨',top:'ᵀ',intercal:'ᵀ',checkmark:'✓','{':'{','}':'}','%':'%','&':'&','_':'_','#':'#','$':'$'};
const DROP=new Set(['left','right','big','Big','bigg','Bigg','bigl','bigr','Bigl','Bigr','displaystyle','textstyle','limits','nolimits','middle']);
const ARG1=new Set(['text','mathrm','mathbf','mathit','mathsf','textbf','textit','operatorname','boldsymbol','mathcal','emph','mbox','hbox','textrm']);
const SUP={'0':'⁰','1':'¹','2':'²','3':'³','4':'⁴','5':'⁵','6':'⁶','7':'⁷','8':'⁸','9':'⁹','+':'⁺','-':'⁻','=':'⁼','(':'⁽',')':'⁾','n':'ⁿ','i':'ⁱ','k':'ᵏ','c':'ᶜ','T':'ᵀ','x':'ˣ','y':'ʸ','m':'ᵐ','j':'ʲ','t':'ᵗ','*':'*','′':'′'};
const SUB={'0':'₀','1':'₁','2':'₂','3':'₃','4':'₄','5':'₅','6':'₆','7':'₇','8':'₈','9':'₉','+':'₊','-':'₋','=':'₌','(':'₍',')':'₎','i':'ᵢ','j':'ⱼ','k':'ₖ','n':'ₙ','m':'ₘ','x':'ₓ','a':'ₐ','e':'ₑ','o':'ₒ','r':'ᵣ','u':'ᵤ','v':'ᵥ','t':'ₜ','s':'ₛ','p':'ₚ','l':'ₗ','h':'ₕ'};
const BB={R:'ℝ',N:'ℕ',Z:'ℤ',Q:'ℚ',C:'ℂ',E:'𝔼',P:'ℙ'};
function tex(src){
  let i=0;const s=src;
  function group(){ // lit {..} ou un seul jeton
    while(s[i]===' ')i++;
    if(s[i]==='{'){i++;const out=seq('}');i++;return out}
    if(s[i]==='\\'){return cmd()}
    return s[i++]||'';
  }
  function cmd(){i++;let name='';if(/[a-zA-Z]/.test(s[i]||'')){while(/[a-zA-Z]/.test(s[i]||''))name+=s[i++]}else name=s[i++]||'';
    if(DROP.has(name))return '';
    if(ARG1.has(name))return group();
    if(name==='frac'||name==='tfrac'||name==='dfrac'||name==='cfrac'){const a=group(),b=group();return paren(a)+'/'+paren(b)}
    if(name==='binom'||name==='tbinom'||name==='dbinom'){const a=group(),b=group();return `C(${a},${b})`}
    if(name==='sqrt'){if(s[i]==='['){const j=s.indexOf(']',i);i=j+1}const a=group();return '√'+(a.length>1?'('+a+')':a)}
    if(name==='overline'||name==='bar'){const a=group();return a+'\u0304'}
    if(name==='hat'||name==='widehat'){const a=group();return a+'\u0302'}
    if(name==='tilde'||name==='widetilde'){const a=group();return a+'\u0303'}
    if(name==='vec'){return group()}
    if(name==='mathbb'){const a=group();return BB[a]||a}
    if(name==='underbrace'||name==='overbrace'){const a=group();while(s[i]===' ')i++;if(s[i]==='_'||s[i]==='^'){i++;const b=group();return a+' ['+b+']'}return a}
    if(name==='begin'||name==='end'){group();return name==='end'?' ]':'[ '}
    if(name==='\\')return ' ; ';
    if(name==='not'){return '¬'}
    return TEXSYM[name]!==undefined?TEXSYM[name]:name;
  }
  function script(map,mark){const a=group();const all=[...a].every(c=>map[c]);return all&&a?[...a].map(c=>map[c]).join(''):mark+(a.length>1?'('+a+')':a)}
  function seq(end){let out='';while(i<s.length&&s[i]!==end){const c=s[i];
    if(c==='\\')out+=cmd();else if(c==='{'){i++;out+=seq('}');i++}
    else if(c==='^'){i++;out+=script(SUP,'^')}else if(c==='_'){i++;out+=script(SUB,'_')}
    else if(c==='&'){i++;out+=' '}else if(c==='~'){i++;out+=' '}else{out+=c;i++}}
    return out}
  return seq(undefined).replace(/[ \t]+/g,' ').trim();
}
function paren(a){return /^[\w\u0370-\u03ff′.]+$/.test(a)||/^[\d.]+$/.test(a)?a:'('+a+')'}
/* Markdown + maths -> texte lisible sur une texture */
function md2txt(md){
  let t=String(md||'');
  t=t.replace(/\$\$([\s\S]+?)\$\$/g,(m,x)=>'\n   '+tex(x)+'\n');
  t=t.replace(/\$([^$\n]+?)\$/g,(m,x)=>tex(x));
  t=t.replace(/^> ?\[!(\w+)\]\s*$/gm,(m,k)=>k==='IMPORTANT'?'★ À retenir':'');
  t=t.replace(/^>\s?/gm,'');
  t=t.replace(/^\|?\s*:?-{2,}.*$/gm,'');
  t=t.replace(/^\|(.*)\|\s*$/gm,(m,x)=>x.split('|').map(c=>c.trim()).filter(Boolean).join('  ·  '));
  t=t.replace(/^#{1,6}\s*/gm,'▸ ');
  t=t.replace(/\*\*([^*]+)\*\*/g,'$1').replace(/(^|[^*])\*([^*\n]+)\*/g,'$1$2').replace(/`([^`]+)`/g,'$1');
  t=t.replace(/^\s*[-*]\s+/gm,'•  ').replace(/^---+$/gm,'');
  return t.replace(/\n{3,}/g,'\n\n').trim();
}
/* Blocs ### Type · date */
function harnessBlocks(md){
  const re=/^### ([A-Za-zÀ-ÿ]+) · ([0-9T:+\-]+)\s*$/gm;const heads=[];let m;
  while(m=re.exec(md))heads.push({type:m[1],at:m[2],start:m.index,body:m.index+m[0].length});
  return heads.map((h,k)=>({type:h.type,at:h.at,text:md.slice(h.body,k+1<heads.length?heads[k+1].start:md.length).trim()}));
}
function harnessQuestions(blocks){
  const out=[];
  for(const b of blocks){ if(b.type!=='Probe'&&b.type!=='Quiz')continue;
    const q=(b.text.match(/\*\*Q:\*\*\s*([\s\S]*?)\n\s*\*\*Options:\*\*/)||[])[1];if(!q)continue;
    const opts=[...b.text.matchAll(/^- ([A-H])\.\s+(.*)$/gm)].map(m=>m[2]);
    const choices=opts.map(o=>md2txt(o.replace(/\*\((chosen|correct)\)\*\s*/g,'')));
    const answer=opts.findIndex(o=>o.includes('*(correct)*'));if(answer<0||choices.length<2)continue;
    const exp=(b.text.match(/\*\*Explanation:\*\*\s*([\s\S]*)$/)||[])[1]||'';
    const missed=/answered incorrectly|did not know/.test(b.text);
    out.push({type:'mcq',q:md2txt(q),choices,answer,why:md2txt(exp),missed,src:b.type,at:b.at});
  }
  return out;
}
function harnessTeaching(blocks){ // blocs Teacher avec un titre ## : la matière du cours
  return blocks.filter(b=>b.type==='Teacher'&&/^## /m.test(b.text)&&b.text.length>400).map(b=>{
    const title=(b.text.match(/^## (.*)$/m)||[])[1]||'Leçon';
    return {title:md2txt(title),text:b.text,at:b.at};
  });
}


export { tex, md2txt, harnessBlocks, harnessQuestions, harnessTeaching };
