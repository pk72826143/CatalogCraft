const app = document.querySelector('#app');
const dialog = document.querySelector('#dialog');
const money = value => new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR'}).format(value);
const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const themes = {
  Grove:{surface:'#f6f7ec',text:'#19362b',accent:'#28533e',font:'system-ui',radius:'8',layout:'left'},
  Gallery:{surface:'#fff4eb',text:'#392937',accent:'#782e57',font:'Georgia',radius:'2',layout:'right'},
  Midnight:{surface:'#16232e',text:'#f0f6fa',accent:'#9cead1',font:'system-ui',radius:'20',layout:'left'}
};
const samples = [
  ['pouch','Field Notes Pouch','Accessories','MF-101',699,24,'active','A compact canvas pouch for cables, pens and daily essentials.','◈'],
  ['tote','Weekender Tote','Bags','MF-102',1299,12,'active','A roomy everyday tote with structured handles and an easy-access inner pocket.','▣'],
  ['notebook','Grid Notebook','Stationery','MF-103',449,0,'draft','A lay-flat notebook with a subtle dot grid.','▤']
].map(([id,name,category,sku,price,stock,status,description,icon])=>({id,name,category,sku,price,stock,status,description,icon,image:''}));
const initial = {products:samples,pages:{},cart:{},theme:{name:'Grove',store:'CatalogCraft',announcement:'Everyday goods for work and travel',...themes.Grove}};
const storageKey='merchroom-v1';
let state;
try {state=JSON.parse(localStorage.getItem(storageKey)) ?? structuredClone(initial);} catch {state=structuredClone(initial);}
if(!state.theme.storeNameCustomized&&state.theme.store==='Northline Supply')state.theme.store='CatalogCraft';
let themePreviewPage='home';
let search='', filter='all', category='', device='desktop', themeDraft, pageDraft, editingId, timer;
const uid=()=>globalThis.crypto?.randomUUID?.() ?? Date.now().toString(36)+Math.random().toString(36).slice(2);
function save(next){
  try {localStorage.setItem(storageKey,JSON.stringify(next));state=next;return true;}
  catch {notice('Changes could not be saved. Browser storage may be full or unavailable.');return false;}
}
function notice(message){
  const toast=document.querySelector('#toast');
  toast.textContent=message;toast.style.display='block';clearTimeout(timer);
  timer=setTimeout(()=>toast.style.display='none',3500);
}
const route=()=>location.hash.slice(1).split('/');
const go=path=>{if(location.hash==='#'+path) render(); else location.hash=path;};
const menus=[['dashboard','▦','Dashboard'],['products','▤','Product catalog'],['theme','◈','Theme editor'],['builder','▥','Page builder']];
const button=(label,action,style='',attrs='')=>`<button type="button" class="btn ${style}" data-action="${action}" ${attrs}>${label}</button>`;
const link=(label,path,style='')=>`<a class="btn ${style}" href="#${path}">${label}</a>`;
const title=(heading,description,actions='')=>`<div class="header"><div><h1>${heading}</h1><p>${description}</p></div><div class="actions">${actions}</div></div>`;
const field=(name,label,value,type='text',attrs='')=>`<label>${label}<input name="${name}" type="${type}" value="${esc(value)}" ${attrs}></label>`;
const area=(name,label,value)=>`<label>${label}<textarea name="${name}">${esc(value)}</textarea></label>`;
const option=(value,label,selected)=>`<option value="${esc(value)}" ${value===selected?'selected':''}>${esc(label)}</option>`;
function media(p,style='store-image'){
  const allowed=/^(https:\/\/|data:image\/(?:png|jpeg|webp|gif);base64,)/i.test(p.image);
  return `<div class="${style}" aria-hidden="true">${allowed?`<img src="${esc(p.image)}" alt="">`:esc(p.icon||'◇')}</div>`;
}
function frame(view,html){
  const label=menus.find(item=>item[0]===view)?.[2] ?? 'Dashboard';
  return `<div class="shell"><aside class="side"><a class="brand" href="#dashboard"><span class="mark">C</span>CatalogCraft</a><nav aria-label="Workspace"><small>WORKSPACE</small>${menus.map(([id,icon,name])=>`<a class="nav ${view===id?'selected':''}" ${view===id?'aria-current="page"':''} href="#${id}"><span class="glyph" aria-hidden="true">${icon}</span>${name}</a>`).join('')}</nav><div class="profile"><span class="avatar">PK</span><div><strong>Praveen Kumar</strong><small>Ecommerce portfolio</small></div></div></aside><main class="main"><div class="top"><strong>${label}</strong>${link('View storefront','store')}</div><div class="wrap">${html}</div></main></div>`;
}
function table(products){
  if(!products.length)return '<p class="empty">No products match this view.</p>';
  return `<div class="tablewrap"><table><thead><tr><th>Product</th><th>Status</th><th>Category</th><th>SKU</th><th>Inventory</th><th>Availability</th><th>Price</th><th>Actions</th></tr></thead><tbody>${products.map(p=>`<tr><td><span class="productcell">${media(p,'thumb')}${esc(p.name)}</span></td><td><span class="tag ${p.status}">${p.status==='active'?'Active':'Draft'}</span></td><td>${esc(p.category||'—')}</td><td>${esc(p.sku||'—')}</td><td>${p.stock}</td><td><span class="tag ${availableStock(p)>0?'active':''}">${availableStock(p)>0?'In stock':'Out of stock'}</span></td><td>${money(p.price)}</td><td>${button('Edit','edit','plain',`data-id="${p.id}" aria-label="Edit ${esc(p.name)}"`)}${link('Build page','builder/'+p.id,'plain')}${p.stock>0||p.outOfStock?button(p.outOfStock?'Restore stock':'Mark out of stock','toggle-stock','plain',`data-id="${p.id}"`):''}</td></tr>`).join('')}</tbody></table></div>`;
}
function dashboard(){
  const active=state.products.filter(p=>p.status==='active').length;
  return `<section class="hero"><div class="art" aria-hidden="true"></div><div><small>ECOMMERCE PORTFOLIO</small><h1>CatalogCraft</h1><p>Manage a product catalog, customize a theme, and build product pages for your demo storefront.</p><div class="actions" style="justify-content:flex-start">${button('Add product','add','lime')}${link('Open product catalog','products')}</div></div></section>
  <div class="stats">${[['Catalog products',state.products.length],['Active listings',active],['Draft listings',state.products.length-active]].map(([name,count])=>`<div class="stat"><span>${name}</span><b>${count}</b></div>`).join('')}</div>
  <section class="panel"><div class="panelhead"><h2>Product listings</h2>${link('View catalog','products')}</div>${table(state.products.slice(0,4))}</section>
  <div class="quick"><a href="#products"><h3>Manage the catalog</h3><p>Edit categories, prices and stock.</p></a><a href="#theme"><h3>Customize the theme</h3><p>Preview colors, typography and layout.</p></a><a href="#builder"><h3>Build a product page</h3><p>Add FAQs, details and callouts.</p></a></div>`;
}
const starterCategories=['Accessories','Bags','Beauty & Personal Care','Clothing','Electronics','Food & Beverages','Footwear','Health & Wellness','Home & Living','Jewelry','Sports & Outdoors','Stationery','Toys & Games','Other'];
const customCategory='__add_custom_category_option_which_cannot_match_a_saved_category__';
const categories=()=>[...new Set(state.products.map(p=>p.category).filter(Boolean))].sort();
function listings(){
  const query=search.trim().toLowerCase();
  return table(state.products.filter(p=>(filter==='all'||p.status===filter||(filter==='out-of-stock'&&availableStock(p)===0))&&(!category||p.category===category)&&[p.name,p.sku,p.category].some(value=>value.toLowerCase().includes(query))));
}
function catalog(){
  return title('Product catalog','Create listings, organize products by category, and manage inventory.',button('Publish catalog','publish-catalog')+button('Add product','add','primary'))+
  `<section class="panel"><div class="toolbar"><input type="search" id="search" aria-label="Search products" placeholder="Search product, SKU or category" value="${esc(search)}"><div class="actions"><select id="filter" aria-label="Filter listings">${[['all','All statuses'],['active','Active'],['draft','Draft'],['out-of-stock','Out of stock']].map(([v,l])=>option(v,l,filter)).join('')}</select><select id="category" aria-label="Category">${option('','All categories',category)}${categories().map(c=>option(c,c,category)).join('')}</select></div></div><div id="listings">${listings()}</div></section>`;
}
function productForm(id){
  const existing=state.products.find(p=>p.id===id);
  const product=existing ? shopInfo(existing) : {name:'',category:'',sku:'',price:'',stock:0,status:'draft',description:'',image:''};
  const choices=[...new Set([...starterCategories,...categories()])].sort();
  dialog.innerHTML=`<form id="product-form"><h2>${id?'Edit product':'Add product'}</h2><div class="fields">
  ${field('name','Product name',product.name,'text','required maxlength="110"')}
  <div class="two"><label>Category<select name="category">${option('','Select category',product.category)}${choices.map(c=>option(c,c,product.category)).join('')}${option(customCategory,'Add custom category…')}</select></label>${field('sku','SKU',product.sku,'text','maxlength="50"')}</div>
  <div class="two">${field('price','Price (₹)',product.price,'number','required min="0" max="999999999" step="0.01"')}${field('stock','Stock',product.stock,'number','required min="0" max="999999999" step="1"')}</div>
  <label style="display:flex;align-items:center"><input style="width:auto" type="checkbox" name="outOfStock" ${product.outOfStock?'checked':''}> Mark out of stock</label>
  <div id="custom-category-field" hidden>${field('customCategory','Custom category','','text','maxlength="60" disabled')}</div>
  ${area('description','Description',product.description)}
  ${field('brand','Brand',product.brand||'','text','maxlength="60"')}
  ${field('comparePrice','Original price (₹)',product.comparePrice||'','number','min="0" max="999999999" step="0.01"')}
  ${field('colors','Colors (comma separated)',product.colors?.join(', ')||'','text','maxlength="160"')}
  ${field('packs','Pack sizes (comma separated)',product.packs?.join(', ')||'','text','maxlength="100"')}
  ${area('gallery','Additional HTTPS image URLs (one per line)',product.gallery?.join('\n')||'')}
  ${area('highlights','Product highlights (one per line)',product.highlights?.join('\n')||'')}
  ${field('image','HTTPS image URL',product.image.startsWith('data:')?'':product.image,'url','placeholder="https://" pattern="https://.+"')}
  <label>Or upload an image (up to 1 MB)<input name="upload" type="file" accept="image/png,image/jpeg,image/webp,image/gif"></label>
  ${product.image?`<label style="display:flex;align-items:center"><input style="width:auto" type="checkbox" name="removeImage"> Remove existing image</label>`:''}
  <label>Status<select name="status">${option('draft','Draft',product.status)}${option('active','Active',product.status)}</select></label></div>
  <div class="actions">${id?button('Delete product','delete','danger',`data-id="${id}"`):''}${button('Cancel','close')}<button class="btn primary" type="submit">Save product</button></div></form>`;
  dialog.showModal();
  const productFormElement=dialog.querySelector('#product-form');
  const categorySelect=productFormElement.elements.category;
  const customInput=productFormElement.elements.customCategory;
  const customField=productFormElement.querySelector('#custom-category-field');
  categorySelect.onchange=()=>{
    const addingCustom=categorySelect.value===customCategory;
    customField.hidden=!addingCustom;
    customInput.disabled=!addingCustom;
    customInput.required=addingCustom;
    if(addingCustom)customInput.focus();
  };
  productFormElement.onsubmit=async event=>{
    event.preventDefault();
    const form=event.currentTarget;
    const data=new FormData(form);
    const upload=data.get('upload');
    const values=Object.fromEntries(['name','category','sku','description','status'].map(key=>[key,data.get(key).trim()]));
    if(values.category===customCategory){
      values.category=data.get('customCategory').trim();
      if(!values.category){notice('Enter a custom category.');return;}
    }
    if(!values.name){notice('Enter a product name.');return;}
    if(values.sku&&state.products.some(p=>p.id!==id&&p.sku.toLowerCase()===values.sku.toLowerCase())){notice('That SKU already exists.');return;}
    const split=(key,separator)=>[...new Set(data.get(key).split(separator).map(value=>value.trim()).filter(Boolean))].slice(0,8);
    const gallery=split('gallery','\n');
    if(gallery.some(url=>!/^https:\/\/[^\s]+$/i.test(url))){notice('Enter HTTPS URLs for gallery images.');return;}
    Object.assign(values,{brand:data.get('brand').trim(),comparePrice:Number(data.get('comparePrice')),colors:split('colors',','),packs:split('packs',','),gallery,highlights:split('highlights','\n')});
    let image=data.get('image') || (!data.has('removeImage') && product.image.startsWith('data:') ? product.image : '');
    if(data.has('removeImage')&&image===product.image)image='';
    const submit=form.querySelector('[type=submit]');
    submit.disabled=true;
    try{
      if(upload.size){
        if(upload.size>1024*1024 || !/^image\/(png|jpeg|webp|gif)$/.test(upload.type)){notice('Choose a PNG, JPEG, WebP or GIF no larger than 1 MB.');return;}
        image=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=reject;reader.readAsDataURL(upload);});
      }
      if(!dialog.open||!form.isConnected)return;
      const next={...product,...values,id:id||uid(),image,price:Number(data.get('price')),stock:Number(data.get('stock')),outOfStock:data.has('outOfStock')};
      const products=id?state.products.map(p=>p.id===id?next:p):[next,...state.products];
      if(save({...state,products})){dialog.close();go('products');notice('Product saved.');}
    }catch{notice('The image could not be read.');}
    finally{submit.disabled=false;}
  };
}
const defaultPage=()=>[{type:'details',title:'Product details',body:'See the product description for materials and use.'}];
const sectionTypes={details:'Text section',faq:'FAQ',callout:'Callout'};
const luminance=hex=>{
  const [r,g,b]=hex.slice(1).match(/../g).map(pair=>{const c=parseInt(pair,16)/255;return c<=.04045?c/12.92:((c+.055)/1.055)**2.4;});
  return .2126*r+.7152*g+.0722*b;
};
function storefront(p,theme,sections,preview=false){
  return shopStore(p,theme,sections,preview);
}
function deviceButtons(){
  return ['desktop','mobile'].map(width=>button(width==='desktop'?'Desktop':'Mobile','device',device===width?'primary':'',`data-id="${width}" aria-pressed="${device===width}"`)).join('');
}
function previewMarkup(p,theme,sections){return `<div id="preview" class="preview ${device}">${storefront(p,theme,sections,true)}</div>`;}
function themePreviewProduct(){
  if(themePreviewPage==='product')return state.products.find(p=>p.status==='active')??state.products[0];
}
function themeEditor(){
  return title('Theme editor','Customize the storefront and preview the result at desktop or mobile width.',`<label>Preview <select id="theme-preview-page">${option('home','Storefront home',themePreviewPage)}${option('product','Product page',themePreviewPage)}</select></label>`+deviceButtons()+'<button class="btn lime" type="submit" form="theme-form">Apply theme</button>')+
  `<div class="editor"><form id="theme-form" class="panel controls fields"><label>Theme preset<select name="preset">${Object.keys(themes).map(k=>option(k,k,themeDraft.name)).join('')}</select></label>
  ${field('store','Store name',themeDraft.store,'text','required maxlength="60"')}${field('announcement','Announcement bar',themeDraft.announcement,'text','maxlength="120"')}
  <div class="two">${field('surface','Background',themeDraft.surface,'color')}${field('text','Text color',themeDraft.text,'color')}</div>
  ${field('accent','Accent color',themeDraft.accent,'color')}
  <label>Typography<select name="font">${option('system-ui','Sans serif',themeDraft.font)}${option('Georgia','Serif',themeDraft.font)}${option('monospace','Monospace',themeDraft.font)}</select></label>
  <label>Product layout<select name="layout">${option('left','Image on left',themeDraft.layout)}${option('right','Image on right',themeDraft.layout)}</select></label>
  ${field('radius','Button radius (px)',themeDraft.radius,'number','required min="0" max="32"')}</form>
  ${previewMarkup(themePreviewProduct(),themeDraft,[])}</div>`;
}
function builder(p){
  if(!p)return title('Product page builder','Add a product to start building its page.',button('Add product','add','primary'));
  return title('Product page builder','Add and reorder content sections, then save your product page.',deviceButtons()+button('Save page','page-save','lime'))+
  `<div class="editor"><div class="panel controls"><div class="fields"><label>Product<select id="page-product">${state.products.map(item=>option(item.id,item.name,p.id)).join('')}</select></label></div><h2 style="margin-top:17px">Page sections</h2>
  ${pageDraft.map((section,index)=>`<details class="section-control" data-index="${index}" open><summary>${sectionTypes[section.type]}</summary><div class="fields">${field('title','Heading',section.title,'text','maxlength="100"')}${area('body','Content',section.body)}</div><div class="actions">
  ${button('Move up','move','',`data-step="-1" ${index===0?'disabled':''}`)}${button('Move down','move','',`data-step="1" ${index===pageDraft.length-1?'disabled':''}`)}${button('Remove','remove','danger')}</div></details>`).join('')}
  <div class="fields"><label>Section type<select id="section-type">${Object.entries(sectionTypes).map(([key,label])=>option(key,label)).join('')}</select></label>${button('Add section','add-section')}</div></div>${previewMarkup(p,state.theme,pageDraft)}</div>`;
}
function render(){
  const [view,id]=route();
  const product=state.products.find(p=>p.id===id);
  if(view!=='theme')themeDraft=null;
  if(['store','cart','checkout','order','wishlist'].includes(view)){
    app.innerHTML=shopPage(view,id,product);
    return;
  }
  if(view==='theme'){
    themeDraft??={...state.theme};
    app.innerHTML=frame(view,themeEditor());
    return;
  }
  if(view==='builder'){
    const current=product??state.products[0];
    if(editingId!==current?.id||!pageDraft){
      editingId=current?.id;
      pageDraft=structuredClone(state.pages[editingId]??defaultPage());
    }
    app.innerHTML=frame(view,builder(current));
    return;
  }
  editingId=null;pageDraft=null;
  app.innerHTML=view==='products'?frame(view,catalog()):frame('dashboard',dashboard());
}
function updatePreview(){
  const preview=document.querySelector('#preview');
  if(!preview)return;
  if(route()[0]==='theme')preview.innerHTML=storefront(themePreviewProduct(),themeDraft,[],true);
  else preview.innerHTML=storefront(state.products.find(p=>p.id===editingId),state.theme,pageDraft,true);
}
app.addEventListener('input',event=>{
  const {target:t}=event;
  if(t.id==='search'){search=t.value;document.querySelector('#listings').innerHTML=listings();}
  if(t.form?.id==='theme-form'&&t.name!=='preset'){
    if(t.name==='radius'&&!t.validity.valid)return;
    themeDraft[t.name]=t.value;updatePreview();
  }
  const block=t.closest('.section-control');
  if(block&&t.name){pageDraft[Number(block.dataset.index)][t.name]=t.value;updatePreview();}
});
app.addEventListener('change',event=>{
  const t=event.target;
  if(t.id==='filter'||t.id==='category'){
    if(t.id==='filter')filter=t.value;
    else category=t.value;
    document.querySelector('#listings').innerHTML=listings();
  }
  if(t.id==='theme-preview-page'){
    themePreviewPage=t.value;updatePreview();return;
  }
  if(t.form?.id==='theme-form'&&t.name!=='preset'){
    if(t.validity.valid){themeDraft[t.name]=t.value;updatePreview();}
    return;
  }
  if(t.id==='page-product')go('builder/'+t.value);
  if(t.form?.id==='theme-form'&&t.name==='preset'){
    themeDraft={...themeDraft,...themes[t.value],name:t.value};render();
  }
});
app.addEventListener('submit',event=>{
  event.preventDefault();
  const form=event.target;
  if(form.id!=='theme-form'||!form.reportValidity())return;
  const data=new FormData(form);
  const store=data.get('store').trim();
  if(!store){notice('Enter a store name.');return;}
  const theme={...themeDraft,...Object.fromEntries(data),name:data.get('preset'),store,storeNameCustomized:true};
  delete theme.preset;
  if(save({...state,theme})){
    themeDraft={...theme};
    form.elements.store.value=store;
    updatePreview();
    notice('Theme applied to the storefront.');
  }
});
document.addEventListener('click',event=>{
  const b=event.target.closest('button[data-action]');
  if(!b)return;
  const {action,id,step}=b.dataset;
  switch(action){
    case 'add': productForm();break;
    case 'publish-catalog': showCatalogPublisher();break;
    case 'edit': productForm(id);break;
    case 'close': dialog.close();break;
    case 'delete':{
      const p=state.products.find(item=>item.id===id);
      if(!p||!confirm(`Delete "${p.name}" and its saved page?`))break;
      const pages={...state.pages}, cartItems={...state.cart};
      delete pages[id];delete cartItems[id];
      if(save({...state,products:state.products.filter(item=>item.id!==id),pages,cart:cartItems})){
        if(!categories().includes(category))category='';
        dialog.close();render();notice('Product deleted.');
      }
      break;
    }
    case 'toggle-stock':{
      const product=state.products.find(p=>p.id===id);
      if(!product)break;
      const outOfStock=!product.outOfStock;
      const products=state.products.map(p=>p.id===id?{...p,outOfStock}:p);
      if(save({...state,products})){
        render();
        notice(outOfStock?'Product marked out of stock.':product.stock?'Product is available again.':'Stock override cleared. Add inventory to make this product available.');
      }
      break;
    }
    case 'device': device=id;render();break;
    case 'add-section':{
      const type=document.querySelector('#section-type').value;
      pageDraft.push({type,title:type==='faq'?'Frequently asked question':type==='callout'?'Good to know':'Product details',body:''});
      render();break;
    }
    case 'remove':
    case 'move':{
      const index=Number(b.closest('.section-control').dataset.index);
      if(action==='remove')pageDraft.splice(index,1);
      else{
        const target=index+Number(step);
        if(target<0||target>=pageDraft.length)break;
        [pageDraft[index],pageDraft[target]]=[pageDraft[target],pageDraft[index]];
      }
      render();break;
    }
    case 'page-save':
      if(save({...state,pages:{...state.pages,[editingId]:structuredClone(pageDraft)}}))notice('Product page saved.');
      break;

  }
});
window.addEventListener('hashchange',()=>{if(dialog.open)dialog.close();render();window.scrollTo(0,0);});
render();
