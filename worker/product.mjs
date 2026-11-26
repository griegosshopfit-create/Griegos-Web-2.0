const categories=new Set(['suplementos','accesorios','ropa-deportiva']);
const availability=new Set(['por_confirmar','disponible','agotado']);
const subcategories={suplementos:new Set(['creatinas','proteinas','salud-bienestar','pre-intra-entrenos','otros-suplementos']),accesorios:new Set(['equipamiento','hidratacion','seguridad-proteccion','tecnologia-deportiva']),'ropa-deportiva':new Set([''])};
const number=(value)=>typeof value==='number'&&Number.isFinite(value)?value:null;
const text=(value,max)=>typeof value==='string'?value.trim().slice(0,max):'';
const quantity=value=>value===null||value===undefined||value===''?null:Number.isSafeInteger(Number(value))&&Number(value)>=0&&Number(value)<=100000?Number(value):NaN;
const date=value=>value===null||value===''||value===undefined?null:/^\d{4}-\d{2}-\d{2}$/.test(value)&&!Number.isNaN(Date.parse(value+'T00:00:00Z'))?value:NaN;
export function validateProduct(input,{publishing=false}={}){
 if(!input||typeof input!=='object'||Array.isArray(input)) throw Error('Ficha inválida');
 const p={
  id:text(input.id,100),name:text(input.name,160),category:text(input.category,40),categoryLabel:text(input.categoryLabel,60),
  subcategory:text(input.subcategory,80),subcategoryLabel:text(input.subcategoryLabel,80),brand:text(input.brand,100),
  description:text(input.description,1200),image:text(input.image,260),featured:Boolean(input.featured),badge:text(input.badge,36),
  tags:Array.isArray(input.tags)?input.tags.slice(0,15).map(x=>text(x,40)).filter(Boolean):[],
  basePrice:number(input.basePrice??input.price),salePrice:input.salePrice===null||input.salePrice===''||input.salePrice===undefined?null:number(input.salePrice),
  saleStart:date(input.saleStart),saleEnd:date(input.saleEnd),offerText:text(input.offerText,120),
  stockGsf1:quantity(input.stockGsf1),stockGsf2:quantity(input.stockGsf2),
  availability:text(input.availability,30),approved:input.approved===true
 };
 if(!/^[a-z0-9][a-z0-9-]{2,99}$/.test(p.id)) throw Error('ID inválido');
 if(!p.name||!categories.has(p.category)) throw Error('Nombre o categoría inválidos');
 if(!subcategories[p.category].has(p.subcategory)) throw Error('Subcategoría inválida');
 if(!/^\.\.\/assets\/products\/[a-zA-Z0-9/_ .%-]+\.webp$/.test(p.image)||p.image.includes('..',3)||p.image.includes('//')) throw Error('Imagen inválida');
 if(p.basePrice===null||p.basePrice<0||p.basePrice>100000) throw Error('Precio base inválido');
 if(p.salePrice!==null&&(p.salePrice<=0||p.salePrice>=p.basePrice)) throw Error('Precio de oferta inválido');
 if(Number.isNaN(p.saleStart)||Number.isNaN(p.saleEnd)||p.saleStart&&p.saleEnd&&p.saleStart>p.saleEnd) throw Error('Fechas de oferta inválidas');
 if(Number.isNaN(p.stockGsf1)||Number.isNaN(p.stockGsf2)||!availability.has(p.availability)) throw Error('Inventario o disponibilidad inválidos');
 const stock=(p.stockGsf1??0)+(p.stockGsf2??0);
 if(p.availability==='disponible'&&stock<1) throw Error('Disponible exige inventario positivo');
 if(p.availability==='agotado'&&stock>0) throw Error('Agotado exige inventario cero');
 if(publishing&&!p.approved) throw Error('La ficha debe aprobarse antes de publicar');
 return p;
}
export function toPublicProduct(p,now=new Date()){
 const today=now.toISOString().slice(0,10);
 const offer=Number.isFinite(p.salePrice)&&(!p.saleStart||p.saleStart<=today)&&(!p.saleEnd||today<=p.saleEnd);
 return {
  id:p.id,name:p.name,category:p.category,categoryLabel:p.categoryLabel,subcategory:p.subcategory,subcategoryLabel:p.subcategoryLabel,
  brand:p.brand,description:p.description,image:p.image,featured:p.featured,tags:p.tags,
  price:offer?p.salePrice:p.basePrice,originalPrice:offer?p.basePrice:null,discountPercent:offer?Math.round((1-p.salePrice/p.basePrice)*100):0,
  badge:offer?(p.badge||'Oferta'):p.badge,availability:p.availability,
  offerText:offer?p.offerText:''
 };
}
export function publicScript(products){
 return 'window.GRIEGOS_PRODUCTS = '+JSON.stringify(products).replaceAll('<','\\u003c')+';\n';
}
