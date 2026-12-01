// Reads the (unchanged) frontend Script.js and index.html and writes the JSON seed files.
// Usage: node tools/extract_data.js <path-to-Script.js> <path-to-index.html> <out-data-dir>
const fs = require('fs');
const vm = require('vm');
const path = require('path');

const [,, scriptPath, htmlPath, outDir] = process.argv;
const src = fs.readFileSync(scriptPath, 'utf8');
const html = fs.readFileSync(htmlPath, 'utf8');

function slice(startMarker, endMarker) {
  const a = src.indexOf(startMarker);
  if (a < 0) throw new Error('marker not found: ' + startMarker);
  const b = src.indexOf(endMarker, a);
  if (b < 0) throw new Error('end marker not found: ' + endMarker);
  return src.slice(a, b);
}

// Products + image pool + categories + default reviews
const productCode = slice('const IMAGE_POOL', 'function getProductById') +
                    slice('const DEFAULT_REVIEWS', 'function starString');
const locCode = slice('const BATANGAS_LOCATIONS', 'function ' ) ;
const constCode = slice('const SHIPPING_FLAT', 'let selectedShippingMethod');

const ctx = {};
vm.createContext(ctx);
vm.runInContext(productCode + '\nthis.out={IMAGE_POOL,PRODUCTS,CATEGORY_TILES,DEFAULT_REVIEWS};', ctx);
// the location block ends right before the first function that follows it; keep only the object literal
const locObjEnd = locCode.lastIndexOf('};');
vm.runInContext(locCode.slice(0, locObjEnd + 2) + '\nthis.loc=BATANGAS_LOCATIONS;', ctx);
vm.runInContext(constCode + '\nthis.consts={SHIPPING_FLAT,FREE_SHIPPING_THRESHOLD,EXPRESS_SHIPPING_RATE};', ctx);

const { PRODUCTS, CATEGORY_TILES, DEFAULT_REVIEWS } = ctx.out;

const write = (name, obj) =>
  fs.writeFileSync(path.join(outDir, name), JSON.stringify(obj, null, 2) + '\n', 'utf8');

// imagesByIndex(n) is called with one argument in Script.js, so the 2nd/3rd gallery slots are
// undefined there; drop those empty slots instead of exporting nulls.
PRODUCTS.forEach((p) => { p.images = (p.images || []).filter(Boolean); });
write('products.json', PRODUCTS);
write('categories.json', CATEGORY_TILES.map((c, i) => ({ id: i + 1, name: c.name, image: c.img })));
write('reviews-seed.json', DEFAULT_REVIEWS);
write('batangas-locations.json', ctx.loc);

// ---- config.json (shipping constants + store info + marquee/hero text from index.html) ----
const strip = (s) => s.replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&#8369;/g, '₱').replace(/\s+/g, ' ').trim();
const marquee = [...html.split('class="promo-marquee-track">')[1].split('</div>')[0].matchAll(/promo-marquee-item">([^<]+)</g)]
  .map((m) => strip(m[1]));
const heroSlides = [...html.matchAll(/hero-slide[^"]*" style="background-image:url\('([^']+)'\)">[\s\S]*?hero-kicker">([^<]+)<[\s\S]*?<h1>([^<]+)<\/h1>[\s\S]*?hero-copy">([\s\S]*?)<\/p>/g)]
  .map((m) => ({ image: m[1], kicker: strip(m[2]), headline: strip(m[3]), copy: strip(m[4]) }));
const info = [...html.matchAll(/<li><strong>([^<]+)<\/strong><span>([^<]+)<\/span><\/li>/g)];
const contact = {};
info.forEach((m) => { contact[m[1].toLowerCase()] = m[2]; });
write('config.json', {
  currency: 'PHP',
  currency_symbol: '₱',
  shipping: {
    standard_rate: ctx.consts.SHIPPING_FLAT,
    express_rate: ctx.consts.EXPRESS_SHIPPING_RATE,
    free_shipping_threshold: ctx.consts.FREE_SHIPPING_THRESHOLD,
  },
  store: { name: 'Ginhawá', ...contact },
  promo_marquee: marquee,
  hero_slides: heroSlides,
});

// ---- compare-bags.json (table in index.html) ----
const tbl = html.split('class="compare-table"')[1].split('</table>')[0];
const rows = [...tbl.matchAll(/<tr>\s*<th scope="row">([^<]+)<\/th>\s*<td[^>]*>([^<]+)<\/td>\s*<td[^>]*>([^<]+)<\/td>\s*<td[^>]*>([^<]+)<\/td>/g)];
write('compare-bags.json', rows.map((m) => ({
  bag_type: m[1], price_range: m[2], materials: m[3], ideal_for: m[4],
})));

console.log('products:', PRODUCTS.length, '| categories:', CATEGORY_TILES.length,
  '| reviews:', DEFAULT_REVIEWS.length, '| cities:', Object.keys(ctx.loc).length,
  '| compare rows:', rows.length, '| hero slides:', heroSlides.length, '| marquee:', marquee.length);
