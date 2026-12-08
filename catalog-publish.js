const catalogEndpoint=document.querySelector('meta[name="catalogcraft-visits"]')?.content.replace(/\/$/,'')+'/catalog';
let publicCatalog=null;
let publicCatalogLoading=true;

async function refreshPublicCatalog(){
  try{
    const result=await fetch(catalogEndpoint,{cache:'no-store',credentials:'omit',signal:AbortSignal.timeout(8000)});
    if(!result.ok)throw new Error('The published catalog could not be loaded.');
    const data=await result.json();
    publicCatalog=data?.snapshot??null;
    return true;
  }catch{
    return false;
  }finally{
    publicCatalogLoading=false;
    if(['store','cart','checkout','order','wishlist'].includes(route()[0]))render();
  }
}
function showCatalogPublisher(){
  const products=state.products.filter(p=>p.status==='active');
  const pages=Object.fromEntries(products.filter(p=>Object.hasOwn(state.pages,p.id)).map(p=>[p.id,state.pages[p.id]]));
  dialog.innerHTML=`<form id="catalog-publish"><h2>Publish catalog</h2><p>${products.length?products.length+' active product(s) will replace the current public catalog. Drafts stay in this browser.':'Publishing now will leave your public catalog empty.'}</p><div class="fields"><label>Owner access key<input type="password" name="ownerKey" required autocomplete="off"></label></div><p role="status"></p><div class="actions">${button('Cancel','close')}<button class="btn primary" type="submit">Publish catalog</button></div></form>`;
  const form=dialog.querySelector('form');
  const status=form.querySelector('[role=status]');
  form.addEventListener('submit',async event=>{
    event.preventDefault();
    const submit=form.querySelector('[type=submit]');
    const key=form.elements.ownerKey.value;
    form.elements.ownerKey.value='';
    submit.disabled=true;
    status.textContent='Publishing…';
    try{
      const result=await fetch(catalogEndpoint,{
        method:'PUT',
        headers:{Authorization:'Bearer '+key,'Content-Type':'application/json'},
        body:JSON.stringify({products,pages}),
        credentials:'omit',
        signal:AbortSignal.timeout(20000),
      });
      if(!result.ok)throw new Error(result.status===401?'Incorrect owner key.':result.status===413?'Catalog is too large. Use smaller image uploads or HTTPS image URLs.':'The catalog could not be published.');
      if(!await refreshPublicCatalog()){
        status.textContent='Catalog saved. The public storefront could not be rechecked.';
        return;
      }
      if(dialog.open&&form.isConnected)dialog.close();
      notice('Catalog published for all storefront visitors.');
    }catch(error){
      status.textContent=error.message||'The catalog could not be published.';
    }finally{
      submit.disabled=false;
    }
  });
  dialog.showModal();
}
document.addEventListener('DOMContentLoaded',refreshPublicCatalog,{once:true});
