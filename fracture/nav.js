(() => {
  const current=document.body.dataset.page;
  const pages={index:"首页",lab:"模拟台",experiment:"实验对照",method:"方法"};
  const inProject=id=>Object.hasOwn(pages,id)||id==="validation";
  const query=new URLSearchParams(location.search);
  const ref=query.get("from"), prior=inProject(ref)&&ref!==current?ref:null;
  const projectUrl=(id,source)=>id+".html?lang="+atlasLang+(source?"&from="+source:"");
  const research="../research.html?lang="+atlasLang;
  const mast=document.querySelector("#mast");
  const nav=Object.entries(pages).map(([id,name])=>'<a href="'+projectUrl(id,current)+'"'+(id===current?' aria-current="page"':'')+'>'+atlasT(name)+'</a>').join("");
  const previous=prior?projectUrl(prior):current==="index"?research:projectUrl(current==="validation"?"method":"index");
  const label=current==="index"&&!prior?"研究与作品":"返回";
  const switches=["en","zh"].map(lang=>'<button type="button" data-language="'+lang+'" aria-pressed="'+(lang===atlasLang)+'">'+(lang==="en"?"EN":"中文")+'</button>').join("");
  mast.innerHTML='<div class="mast-in"><a class="brand" href="../index.html?lang='+atlasLang+'" aria-label="Qinghui Xiong">Q<span>X</span></a><nav aria-label="'+atlasT("项目导航")+'">'+nav+'</nav><div class="mast-actions"><a class="back" aria-label="'+atlasT("返回上一页")+'" href="'+previous+'">← <span class="back-word">'+atlasT(label)+'</span></a><div class="language-switch" role="group" aria-label="Language">'+switches+'</div></div></div>';
  for(const a of document.querySelectorAll('main a[href$=".html"],footer a[href$=".html"]')){
    const id=a.getAttribute("href").slice(0,-5);if(inProject(id))a.href=projectUrl(id,current);
  }
  for(const b of mast.querySelectorAll("[data-language]")){
    b.addEventListener("click",()=>{
      if(b.dataset.language===atlasLang)return;
      const url=new URL(location.href);url.searchParams.set("lang",b.dataset.language);location.replace(url);
    });
  }
  if (document.referrer) {
    const from = new URL(document.referrer);
    const expected = new URL(previous, location.href);
    if (from.origin === expected.origin && from.pathname === expected.pathname && from.searchParams.get("lang") === atlasLang) {
      mast.querySelector(".back").addEventListener("click", event => {
        if (event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey && history.length > 1) {
          event.preventDefault();
          history.back();
        }
      });
    }
  }
})();
