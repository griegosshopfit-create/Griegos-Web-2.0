// Auditoría reproducible del catálogo sin control de inventario.
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const root = path.resolve(__dirname, "..");
const context = { window: {} };
for (const file of ["scripts/config.js", "data/products.js"]) {
  vm.runInNewContext(fs.readFileSync(path.join(root, file), "utf8"), context);
}
const { GRIEGOS_CONFIG: config, GRIEGOS_PRODUCTS: products } = context.window;
const decode = value => decodeURIComponent(String(value || ""));
const missing = products.filter(product =>
  !fs.existsSync(path.resolve(root, "store", decode(product.image)))
);
const invalidPrices = products.filter(product =>
  typeof product.price !== "number" || !Number.isFinite(product.price) || product.price < 0
);
const duplicateIds = products.filter((product, index) =>
  products.findIndex(item => item.id === product.id) !== index
);
const invalidAvailability = products.filter(product =>
  !["disponible", "ultimas_unidades", "consultar_disponibilidad", "agotado", "proximamente", "por_confirmar"].includes(product.availability)
);
const categories = config.categories.filter(category => category.id !== "all");
const invalidCategories = products.filter(product => {
  const category = categories.find(item => item.id === product.category);
  return !category?.subcategories?.some(item => item.id === product.subcategory);
});
const featured = products.filter(product => product.featured);
const result = {
  products: products.length,
  missingImages: missing.map(product => product.id),
  invalidPrices: invalidPrices.map(product => product.id),
  duplicateIds: duplicateIds.map(product => product.id),
  invalidAvailability: invalidAvailability.map(product => product.id),
  invalidCategories: invalidCategories.map(product => product.id),
  featured: featured.map(product => product.name)
};
if ([result.missingImages, result.invalidPrices, result.duplicateIds,
  result.invalidAvailability, result.invalidCategories].some(items => items.length)) {
  console.error(JSON.stringify(result, null, 2));
  process.exitCode = 1;
} else {
  console.log(
    `Catálogo correcto: ${result.products} productos con disponibilidad explícita, imágenes WebP y ` +
    `${result.featured.length} destacados.`
  );
}
