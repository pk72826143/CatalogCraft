let shopQuery='', shopCategory='', shopSort='featured', quickPurchase=null, receipt=null, productSelection=null;
const shopSample={
  pouch:{brand:'Northline Supply',comparePrice:899,colors:['Forest','Charcoal'],packs:['1'],highlights:['Compact canvas construction','Suitable for cords and stationery']},
  tote:{brand:'Northline Supply',comparePrice:1699,colors:['Olive','Natural'],packs:['1'],highlights:['Structured carry handles','Inner pocket for smaller essentials']}
};
const shopInfo=p=>({...shopSample[p.id],...p});
const availableStock=p=>p.outOfStock?0:p.stock;
const catalogProducts=(preview=false)=>preview?state.products:(publicCatalog?.products??state.products);
const shopProducts=(preview=false)=>catalogProducts(preview).filter(p=>p.status==='active').map(p=>({
  ...p,stock:Math.max(0,availableStock(p)-(publicCatalog&&!preview?(state.demoPurchased?.[p.id]??0):0)),
}));
const shopAsset=(p,url,angle=0)=>url?`<img src="${esc(url)}" alt="${esc(p.name)}">`:`<div class="shop-illustration ${esc(p.id==='tote'?'tote':p.id==='pouch'?'pouch':'generic')} angle-${angle}"><span aria-hidden="true">${esc(p.icon||'◇')}</span></div>`;
const shopImages=p=>[p.image,...(p.gallery||[])].filter(url=>/^(https:\/\/|data:image\/(png|jpeg|webp|gif);base64,)/i.test(url));
const shopCart=()=>Object.entries(state.shopCart??Object.fromEntries(Object.entries(state.cart).map(([id,qty])=>[id,{id,qty,color:'',pack:''}]))).map(([key,line])=>({...line,key}));
function shopAvailable(lines){
  const remaining=new Map(shopProducts().map(p=>[p.id,p.stock]));
  return lines.flatMap(line=>{
    const p=shopProducts().find(p=>p.id===line.id);
    const qty=Math.min(line.qty,remaining.get(line.id)??0);
    if(!p||qty<1)return [];
    remaining.set(line.id,remaining.get(line.id)-qty);
    return [{...line,p,qty}];
  });
}
const shopCount=()=>shopAvailable(shopCart()).reduce((sum,line)=>sum+line.qty,0);
const shopPrice=p=>`<div class="shop-price"><strong>${money(p.price)}</strong>${p.comparePrice>p.price?`<del>${money(p.comparePrice)}</del><span>${Math.round(100*(1-p.price/p.comparePrice))}% off</span>`:''}</div>`;
function shopHeader(theme,preview){
  return `<header class="shop-header"><a class="shop-brand" href="#store">${esc(theme.store)}</a>${preview?'':`<form id="shop-search" role="search"><input name="query" type="search" aria-label="Search storefront" placeholder="Search products, brands, categories" value="${esc(shopQuery)}"><button class="shop-button" type="submit">Search</button></form><div class="shop-links"><a href="#wishlist">Saved</a><a href="#cart">Cart <span>${shopCount()}</span></a></div>`}</header>`;
}
function shopStore(p,theme,sections,preview){
  const css=`--surface:${theme.surface};--text:${theme.text};--accent:${theme.accent};--onaccent:${luminance(theme.accent)>.179?'#000':'#fff'};--radius:${theme.radius}px;--storefont:${theme.font}`;
  let content;
  if(p)content=shopProduct({...shopInfo(p),stock:availableStock(p)},theme,sections,preview);
  else content=`<div class="shop-content"><section class="shop-banner"><div><h1>Everyday essentials</h1><p>Bags, accessories, and goods for work and travel.</p></div><div class="shop-banner-art" aria-hidden="true"></div></section><div class="shop-results-head"><h2>Shop the catalog</h2><div class="actions"><select id="shop-category" aria-label="Filter by category" ${preview?'disabled':''}>${option('','All categories',shopCategory)}${[...new Set(shopProducts(preview).map(p=>p.category).filter(Boolean))].sort().map(c=>option(c,c,shopCategory)).join('')}</select><select id="shop-sort" aria-label="Sort products" ${preview?'disabled':''}>${option('featured','Featured',shopSort)}${option('low','Price: low to high',shopSort)}${option('high','Price: high to low',shopSort)}</select></div></div><div id="shop-results">${shopResults(preview)}</div></div>`;
  return shopShell(theme,css,content,preview);
}
function shopShell(theme,css,content,preview=false){
  return `<article class="store shop" style="${esc(css)}">${theme.announcement?`<div class="announcement">${esc(theme.announcement)}</div>`:''}${shopHeader(theme,preview)}${content}</article>`;
}
const shopCard=(p,preview=false)=>`<${preview?'div':'a'} class="shop-card" ${preview?'':`href="#store/${p.id}"`}><div class="shop-card-image">${shopAsset(p,shopImages(p)[0])}</div><div class="shop-card-copy"><small>${esc(p.category||p.brand||'')}</small><h3>${esc(p.name)}</h3>${shopPrice(p)}${p.stock?'':'<small>Out of stock</small>'}</div></${preview?'div':'a'}>`;
function shopResults(preview=false){
  const words=(preview?'':shopQuery).toLowerCase().trim().split(/\s+/).filter(Boolean);
  const products=shopProducts(preview).map(shopInfo).filter(p=>(preview||!shopCategory||p.category===shopCategory)&&words.every(word=>[p.name,p.category,p.brand,p.description,p.sku].join(' ').toLowerCase().includes(word)));
  if(shopSort!=='featured')products.sort((a,b)=>shopSort==='low'?a.price-b.price:b.price-a.price);
  return `<p class="shop-count">${products.length} ${products.length===1?'product':'products'}${!preview&&shopQuery?` for “${esc(shopQuery)}”`:''}</p>${products.length?`<div class="shop-grid">${products.map(p=>shopCard(p,preview)).join('')}</div>`:'<p class="shop-box">No products match your search.</p>'}`;
}
function shopProduct(p,theme,sections,preview){
  const media=shopImages(p);
  const selection=preview?null:productSelection;
  const imageCount=Math.max(media.length,media.length?1:(shopSample[p.id]?2:1));
  const active=selection?.image??0;
  const saved=(state.wishlist??[]).includes(p.id);
  const variants=(key,label,values)=>values?.length?`<label class="shop-field">${label}<select data-product-option="${key}" ${preview?'disabled':''}>${values.map(value=>option(value,value,selection?.[key]??values[0])).join('')}</select></label>`:'';
  return `<div class="shop-content"><nav class="shop-crumb" aria-label="Breadcrumb"><a href="#store">Store</a><span>/</span>${p.category?`<button class="shop-text" data-shop="category" data-value="${esc(p.category)}" ${preview?'disabled':''}>${esc(p.category)}</button><span>/</span>`:''}<span>${esc(p.name)}</span></nav>
  <div class="shop-product ${theme.layout==='right'?'gallery-right':''}"><div class="shop-gallery"><button class="shop-photo" data-shop="zoom" aria-label="Enlarge product image" ${preview?'disabled':''}>${shopAsset(p,media[active],active)}</button>${imageCount>1?`<div class="shop-thumbs">${Array.from({length:imageCount},(_,i)=>`<button data-shop="image" data-value="${i}" aria-label="View image ${i+1}" aria-pressed="${active===i}" ${preview?'disabled':''}>${shopAsset(p,media[i],i)}</button>`).join('')}</div>`:''}</div>
  <section class="shop-info"><div class="shop-kicker">${esc(p.brand||p.category||'')}</div><h1>${esc(p.name)}</h1>${shopPrice(p)}<p class="shop-stock">${p.stock>0?`In stock · ${p.stock} available`:'Out of stock'}</p><p class="shop-description">${esc(p.description)}</p>
  <div class="shop-variants">${variants('color','Color',p.colors)}${variants('pack','Pack size',p.packs)}${p.stock?`<label class="shop-field">Quantity<input data-product-option="qty" type="number" min="1" max="${p.stock}" step="1" value="${selection?.qty??1}" ${preview?'disabled':''}></label>`:''}</div>
  <div class="shop-cta"><button class="shop-button secondary" data-shop="add" ${preview||!p.stock?'disabled':''}>Add to cart</button><button class="shop-button" data-shop="buy" ${preview||!p.stock?'disabled':''}>Buy now</button></div>
  ${preview?'':`<div class="shop-tools"><button class="shop-text" data-shop="save" aria-pressed="${saved}">${saved?'Remove from saved':'Save product'}</button><button class="shop-text" data-shop="share">Copy product link</button></div><form id="shop-delivery" class="shop-delivery"><label for="shop-pin">Check demo delivery</label><div><input id="shop-pin" name="pin" inputmode="numeric" pattern="[1-9][0-9]{5}" maxlength="6" placeholder="6-digit PIN code" required value="${esc(selection?.pin||'')}"><button class="shop-button secondary" type="submit">Check</button></div><p role="status">${selection?.pin?'Estimated delivery in 3–5 business days. Demo estimate.':''}</p></form>`}
  ${p.highlights?.length?`<section class="shop-details"><h2>Highlights</h2><ul>${p.highlights.map(item=>`<li>${esc(item)}</li>`).join('')}</ul></section>`:''}
  <details class="shop-details"><summary>Specifications</summary><dl>${[[ 'Brand',p.brand],['Category',p.category],['SKU',p.sku],['Colors',p.colors?.join(', ')],['Pack sizes',p.packs?.join(', ')]].filter(([,value])=>value).map(([label,value])=>`<div><dt>${label}</dt><dd>${esc(value)}</dd></div>`).join('')}</dl></details>
  </section></div>
  ${sections.map(section=>`<section class="storesection">${section.type==='faq'?`<details><summary>${esc(section.title)}</summary><p>${esc(section.body)}</p></details>`:`<h2>${esc(section.title)}</h2><p>${esc(section.body)}</p>`}</section>`).join('')}
  ${!preview?shopReviews(p)+shopRelated(p):''}</div>`;
}
function shopReviews(p){
  const entries=state.reviews?.[p.id]??[];
  const average=entries.length?(entries.reduce((total,entry)=>total+entry.rating,0)/entries.length).toFixed(1):'';
  return `<section class="shop-details"><h2>Ratings &amp; reviews</h2><p>${entries.length?`${average} out of 5 · ${entries.length} demo review(s)`:'No demo reviews yet.'}</p>
  ${entries.map(entry=>`<div class="shop-box"><strong>${entry.rating} out of 5</strong><p>${esc(entry.comment)}</p></div>`).join('')}
  <details class="shop-box"><summary>Write a demo review</summary><form id="shop-review" class="fields"><label>Rating<select name="rating">${[5,4,3,2,1].map(n=>option(n,n+' out of 5',5)).join('')}</select></label><label>Review<textarea name="comment" required maxlength="400"></textarea></label><button class="shop-button secondary" type="submit">Save review</button></form></details>
  <details class="shop-box"><summary>Returns and support</summary><p>Orders are simulated, so there are no shipments, returns, or refunds.</p></details></section>`;
}
function shopRelated(p){
  const related=shopProducts().filter(item=>item.id!==p.id).sort((a,b)=>Number(b.category===p.category)-Number(a.category===p.category)).slice(0,3);
  return related.length?`<section class="shop-related"><h2>You may also like</h2><div class="shop-grid">${related.map(item=>shopCard(shopInfo(item))).join('')}</div></section>`:'';
}
function shopPage(view,id,p){
  if(publicCatalogLoading)return '<main class="storepage"><p role="status">Loading storefront catalog…</p></main>';
  if(view==='store'&&id)p=shopProducts().find(item=>item.id===id);
  const theme=state.theme;
  const css=`--surface:${theme.surface};--text:${theme.text};--accent:${theme.accent};--onaccent:${luminance(theme.accent)>.179?'#000':'#fff'};--radius:${theme.radius}px;--storefont:${theme.font}`;
  if(view==='store'&&p?.status==='active'&&productSelection?.id!==id)productSelection={id,image:0,qty:1};
  if(view==='store'&&id&&p?.status!=='active')p=null;
  const cartLines=shopAvailable(shopCart());
  let content;
  if(view==='cart')content=shopOrderLayout('Shopping cart',cartLines,false);
  if(view==='checkout')content=shopOrderLayout('Demo checkout',id==='buy'?shopAvailable(quickPurchase?[quickPurchase]:[]):cartLines,true);
  if(view==='wishlist'){
    const saved=shopProducts().filter(item=>(state.wishlist??[]).includes(item.id));
    content=`<div class="shop-content"><h1>Saved products</h1>${saved.length?`<div class="shop-grid">${saved.map(item=>shopCard(shopInfo(item))).join('')}</div>`:'<p class="shop-box">Save products from their product pages to find them here.</p>'}</div>`;
  }
  if(view==='order')content=`<div class="shop-content"><section class="shop-box shop-receipt"><small>DEMO CHECKOUT</small><h1>${receipt?'Demo order placed':'Order confirmation'}</h1>${receipt?`<p>Reference <strong>${esc(receipt.id)}</strong></p><p>${receipt.count} item(s) · ${money(receipt.total)}</p><p>No payment was collected. No shipment will be created.</p>`:'<p>Complete a demo checkout to see an order confirmation.</p>'}${link('Continue shopping','store')}</section></div>`;
  if(view==='store'&&id&&!p)content='<div class="shop-content"><h1>Product unavailable</h1><p>This listing is no longer active.</p></div>';
  const body=content?shopShell(theme,css,content):shopStore(p,theme,p?((publicCatalog?.pages??state.pages)[id]??defaultPage()):[],false);
  return `<main class="storepage shop-page"><div class="shop-admin"><a href="#dashboard">Studio dashboard</a><span>Demo storefront</span></div>${body}</main>`;
}
const shopSum=lines=>lines.reduce((sum,line)=>sum+Math.round(line.p.price*100)*line.qty,0)/100;
function shopOrderLayout(title,lines,checkout){
  if(!lines.length)return `<div class="shop-content"><h1>${title}</h1><div class="shop-box"><p>No available items.</p>${link('Browse catalog','store')}</div></div>`;
  const rows=lines.map(({p,key,color,pack,qty})=>`<div class="shop-line"><div class="shop-line-photo">${shopAsset(p,shopImages(p)[0])}</div><div><a href="#store/${p.id}"><strong>${esc(p.name)}</strong></a><p>${esc([color,pack?'Pack of '+pack:''].filter(Boolean).join(' · '))}</p><p>${money(p.price)} × ${qty}</p></div>${checkout?'':`<div class="shop-line-controls"><button type="button" class="shop-text" data-shop="less" data-value="${esc(key)}" aria-label="Decrease quantity for ${esc(p.name)}">−</button><span>${qty}</span><button type="button" class="shop-text" data-shop="more" data-value="${esc(key)}" aria-label="Increase quantity for ${esc(p.name)}">+</button><button type="button" class="shop-text" data-shop="remove-line" data-value="${esc(key)}">Remove</button></div>`}</div>`).join('');
  return `<div class="shop-content"><h1>${title}</h1><div class="shop-order"><div class="shop-box">${checkout?`<form id="shop-checkout" class="fields"><h2>Delivery details</h2><p>Use sample details for this demo.</p>
  ${field('name','Full name','Demo Shopper','text','required maxlength="100" autocomplete="off"')}
  ${field('email','Email','shopper@example.com','email','required autocomplete="off"')}
  ${field('street','Street address','123 Demo Street','text','required maxlength="180" autocomplete="off"')}
  <div class="two">${field('city','City','Chennai','text','required maxlength="80"')}${field('pin','PIN code','600001','text','required pattern="[1-9][0-9]{5}" maxlength="6" inputmode="numeric"')}</div>
  <label>Payment method<select name="payment"><option>Demo cash on delivery</option><option>Simulated online payment</option></select></label>
  <button class="shop-button" type="submit">Place demo order</button></form>`:rows}</div>
  <aside class="shop-box"><h2>Order summary</h2>${checkout?rows:''}<div class="shop-summary"><span>Subtotal</span><strong>${money(shopSum(lines))}</strong><span>Delivery</span><strong>Free</strong><span>Total</span><strong>${money(shopSum(lines))}</strong></div>${checkout?'<p>No payment will be collected.</p>':'<a class="shop-button" href="#checkout">Go to checkout</a>'}</aside></div></div>`;
}
function shopSetCart(lines){
  return save({...state,shopCart:Object.fromEntries(lines.map(({key,...line})=>[key,line]))});
}
function shopSelected(p){
  if(!p)return null;
  const info=shopInfo(p);
  const qtyField=app.querySelector('[data-product-option="qty"]');
  if(!qtyField?.reportValidity())return null;
  const qty=Number(qtyField.value);
  if(!Number.isInteger(qty)||qty<1||qty>p.stock)return null;
  return {id:p.id,qty,color:productSelection.color??info.colors?.[0]??'',pack:productSelection.pack??info.packs?.[0]??''};
}
document.addEventListener('submit',event=>{
  const form=event.target;
  if(form.id==='shop-search'){
    event.preventDefault();shopQuery=form.elements.query.value.trim();shopCategory='';go('store');
  }
  if(form.id==='shop-delivery'){
    event.preventDefault();productSelection.pin=form.elements.pin.value;
    form.querySelector('[role=status]').textContent='Estimated delivery in 3–5 business days. Demo estimate.';
  }
  if(form.id==='shop-review'){
    event.preventDefault();
    const p=shopProducts().find(item=>item.id===route()[1]);
    const comment=form.elements.comment.value.trim();
    const rating=Number(form.elements.rating.value);
    if(!comment||!p||!Number.isInteger(rating)||rating<1||rating>5){notice('Enter a rating and a review.');return;}
    const reviews={...state.reviews,[p.id]:[...(state.reviews?.[p.id]??[]),{rating,comment}]};
    if(save({...state,reviews})){render();notice('Demo review saved.');}
  }
  if(form.id==='shop-checkout'){
    event.preventDefault();
    if(!form.reportValidity())return;
    const direct=route()[1]==='buy';
    const lines=shopAvailable(direct?(quickPurchase?[quickPurchase]:[]):shopCart());
    if(!lines.length){render();return;}
    const counts=new Map();
    for(const line of lines)counts.set(line.id,(counts.get(line.id)??0)+line.qty);
    const products=state.products.map(p=>({...p,stock:p.stock-(counts.get(p.id)??0)}));
    const order={id:'MR-'+uid().slice(0,8).toUpperCase(),count:lines.reduce((sum,line)=>sum+line.qty,0),total:shopSum(lines)};
    const next=publicCatalog?{...state,demoPurchased:Object.fromEntries([
      ...Object.entries(state.demoPurchased??{}),
      ...Array.from(counts,([id,qty])=>[id,(state.demoPurchased?.[id]??0)+qty]),
    ])}:{...state,products};
    if(!direct){
      const purchased=new Map(lines.map(line=>[line.key,line.qty]));
      next.shopCart=Object.fromEntries(shopCart().flatMap(({key,...line})=>{
        const remaining=line.qty-(purchased.get(key)??0);
        return remaining>0?[[key,{...line,qty:remaining}]]:[];
      }));
      next.cart={};
    }
    if(save(next)){receipt=order;quickPurchase=null;go('order');}
  }
});
document.addEventListener('input',event=>{
  const t=event.target;
  if(t.matches?.('#shop-search input')&&route().join('/')==='store'){
    shopQuery=t.value;
    const results=document.querySelector('#shop-results');
    if(results)results.innerHTML=shopResults();
  }
  if(t.dataset?.productOption==='qty')productSelection.qty=t.value;
});
document.addEventListener('change',event=>{
  const t=event.target;
  if(t.id==='shop-category'||t.id==='shop-sort'){
    if(t.id==='shop-category')shopCategory=t.value;
    else shopSort=t.value;
    document.querySelector('#shop-results').innerHTML=shopResults();
  }
  if(t.dataset?.productOption&&t.dataset.productOption!=='qty')productSelection[t.dataset.productOption]=t.value;
});
document.addEventListener('click',async event=>{
  const control=event.target.closest('[data-shop]');
  if(!control||control.disabled)return;
  const {shop:action,value}=control.dataset;
  const p=shopProducts().find(item=>item.id===route()[1]);
  if(action==='category'){shopCategory=value;shopQuery='';go('store');return;}
  if(action==='image'){productSelection.image=Number(value);render();app.querySelector(`[data-shop="image"][data-value="${Number(value)}"]`)?.focus();return;}
  if(action==='zoom'&&p){
    const image=productSelection.image;
    dialog.innerHTML=`<h2>${esc(p.name)}</h2><div class="shop-zoom">${shopAsset(p,shopImages(p)[image],image)}</div><div class="actions">${button('Close','close')}</div>`;
    dialog.showModal();return;
  }
  if(action==='save'&&p){
    const wishlist=state.wishlist??[];
    if(save({...state,wishlist:wishlist.includes(p.id)?wishlist.filter(id=>id!==p.id):[...wishlist,p.id]}))render();
    return;
  }
  if(action==='share'){
    try{await navigator.clipboard.writeText(location.href);notice('Product link copied.');}
    catch{notice('Copy the product link from your browser address bar.');}
    return;
  }
  if(action==='buy'||action==='add'){
    const line=shopSelected(p);
    if(!line)return;
    if(action==='buy'){quickPurchase=line;go('checkout/buy');return;}
    const lines=shopCart();
    if(lines.filter(item=>item.id===p.id).reduce((sum,item)=>sum+item.qty,0)+line.qty>p.stock){notice('The requested quantity exceeds available stock.');return;}
    const existing=lines.find(item=>item.id===line.id&&item.color===line.color&&item.pack===line.pack);
    if(existing)existing.qty+=line.qty;
    else lines.push({...line,key:uid()});
    if(shopSetCart(lines)){render();notice('Added to cart.');}
    return;
  }
  if(['remove-line','more','less'].includes(action)){
    const lines=shopCart();
    const line=lines.find(item=>item.key===value);
    if(!line)return;
    if(action==='more'){
      const stock=shopProducts().find(item=>item.id===line.id)?.stock??0;
      if(lines.filter(item=>item.id===line.id).reduce((sum,item)=>sum+item.qty,0)>=stock){notice('Available stock is already in the cart.');return;}
      line.qty++;
    }
    if(action==='less')line.qty--;
    if(shopSetCart(lines.filter(item=>item.qty>0&&(action!=='remove-line'||item.key!==value))))render();
  }
});
