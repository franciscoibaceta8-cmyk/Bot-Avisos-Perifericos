'use strict';

const axios = require('axios');
const cheerio = require('cheerio');
const { chromium } = require('playwright');

const REQUEST_TIMEOUT_MS = 15_000;
const BROWSER_TIMEOUT_MS = 45_000;
const REQUEST_HEADERS = {
  'User-Agent':
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
  'Accept-Language': 'es-CL,es;q=0.9',
  Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8',
};

let browserPromise;

function parseClp(value) {
  if (value === undefined || value === null) return null;
  const digits = String(value).replace(/[^\d]/g, '');
  const price = Number.parseInt(digits, 10);
  return Number.isSafeInteger(price) && price > 0 ? price : null;
}

function getBrowser() {
  if (!browserPromise) {
    browserPromise = chromium.launch({ headless: true }).catch((error) => {
      browserPromise = undefined;
      throw new Error(`No se pudo iniciar Chromium de Playwright: ${error.message}`);
    });
  }
  return browserPromise;
}

function normalizeAbsoluteUrl(href, baseUrl) {
  try {
    const url = new URL(href, baseUrl);
    url.hash = '';
    return url.toString();
  } catch {
    return null;
  }
}

function extractListingProducts(source, html) {
  const $ = cheerio.load(html);
  const selectorCard =
    source.selectorTarjeta ||
    (new URL(source.url).hostname.endsWith('solotodo.cl')
      ? 'div[class*="MuiCard-root"]'
      : 'a[href]');
  const products = [];
  const seen = new Set();

  $(selectorCard).each((_, cardElement) => {
    const card = $(cardElement);
    const productLink = card
      .find('a[href]')
      .toArray()
      .map((element) => $(element))
      .find((link) => !/ver precios/i.test(link.text()));
    const link = productLink || (card.is('a[href]') ? card : null);
    if (!link) return;

    const href = link.attr('href');
    if (!href) return;
    const productUrl = normalizeAbsoluteUrl(href, source.url);
    if (!productUrl || seen.has(productUrl)) return;

    let price = null;
    if (source.selectorPrecio) {
      price = parseClp(card.find(source.selectorPrecio).first().text());
    }
    if (price === null) {
      const paragraphs = card.find('p').toArray().map((element) => $(element).text().trim());
      const desdeIndex = paragraphs.findIndex((text) => /^desde\s*:?$/i.test(text));
      if (desdeIndex >= 0) price = parseClp(paragraphs[desdeIndex + 1]);
    }
    if (price === null) {
      const cardText = card.text().replace(/\s+/g, ' ');
      const priceMatch = cardText.match(/(?:desde\s*:?\s*)\$?\s*([\d.,]+)/i) ||
        cardText.match(/\$\s*([\d.]+(?:,\d{1,2})?)/);
      if (priceMatch) price = parseClp(priceMatch[1]);
    }
    if (price === null) return;

    const nameSelector = source.selectorNombre;
    let name = nameSelector ? card.find(nameSelector).first().text().trim() : '';
    if (!name) name = link.find('p').first().text().trim();
    if (!name) {
      name = link
        .text()
        .replace(/\s+/g, ' ')
        .replace(/\s*(?:desde\s*:?|ver precios).*/i, '')
        .trim();
    }
    if (!name) return;

    const cardText = card.text().toLowerCase();
    const stockElement = source.selectorStock ? card.find(source.selectorStock).first() : null;
    const stockText = stockElement?.text().trim().toLowerCase() || cardText;
    const disabled = Boolean(
      stockElement?.length &&
        (stockElement.is('[disabled]') || stockElement.attr('aria-disabled') === 'true'),
    );
    const explicitUnavailable =
      disabled || /agotad[oa]s?|sin\s+stock|no\s+disponible|out\s+of\s+stock|sold\s+out/.test(stockText);
    const explicitAvailable = /disponible|en\s+stock/.test(stockText);
    const hasConfiguredStockElement = Boolean(stockElement?.length);
    const inStock = explicitUnavailable
      ? false
      : explicitAvailable || (source.selectorStock ? hasConfiguredStockElement : price > 0);
    const store = source.selectorTienda
      ? card.find(source.selectorTienda).first().text().trim()
      : '';
    const configuredId = source.selectorId
      ? card.find(source.selectorId).first().attr('data-product-id') ||
        card.find(source.selectorId).first().attr('content') ||
        card.find(source.selectorId).first().text().trim()
      : null;
    const idMatch = productUrl.match(/\/products\/(\d+)/i);

    products.push({
      id: configuredId || (idMatch ? `solotodo-${idMatch[1]}` : productUrl),
      categoria: source.categoria,
      nombre: name,
      tienda: store || source.tienda || new URL(source.url).hostname,
      url: productUrl,
      price,
      inStock,
      sourceId: source.id,
      checkedAt: new Date().toISOString(),
    });
    seen.add(productUrl);
  });

  return products;
}

async function getListingHtml(source) {
  // Cheerio cubre listados SSR; Chromium se usa cuando los resultados se generan con JavaScript.
  try {
    const response = await axios.get(source.url, {
      headers: REQUEST_HEADERS,
      timeout: REQUEST_TIMEOUT_MS,
      responseType: 'text',
      maxRedirects: 5,
    });
    if (extractListingProducts(source, response.data).length > 0) return response.data;
  } catch (error) {
    console.warn(`[${source.id}] Axios no pudo obtener el listado; se probará Chromium: ${error.message}`);
  }

  const browser = await getBrowser();
  const page = await browser.newPage({ locale: 'es-CL' });
  page.setDefaultNavigationTimeout(BROWSER_TIMEOUT_MS);
  try {
    await page.goto(source.url, { waitUntil: 'domcontentloaded', timeout: BROWSER_TIMEOUT_MS });
    const waitSelector = source.selectorTarjeta || 'div[class*="MuiCard-root"]';
    await page.waitForFunction(
      (selector) => document.querySelectorAll(selector).length > 0,
      waitSelector,
      { timeout: BROWSER_TIMEOUT_MS },
    ).catch(() => undefined);
    await page.waitForTimeout(1_500);
    const html = await page.content();
    if (extractListingProducts(source, html).length === 0) {
      throw new Error('La página cargó, pero no se encontraron tarjetas con nombre, precio y enlace.');
    }
    return html;
  } finally {
    await page.close();
  }
}

async function scrapeListing(source) {
  if (!source || !source.url) throw new Error('La fuente debe tener una URL válida.');
  const html = await getListingHtml(source);
  const products = extractListingProducts(source, html);
  if (products.length === 0) throw new Error('No se extrajeron productos del listado.');
  return products;
}

async function scrapeProduct(source) {
  if (!source || !source.url) throw new Error('El producto debe tener una URL válida.');
  const response = await axios.get(source.url, {
    headers: REQUEST_HEADERS,
    timeout: REQUEST_TIMEOUT_MS,
    responseType: 'text',
    maxRedirects: 5,
  });
  const $ = cheerio.load(response.data);
  let price = source.selectorPrecio ? parseClp($(source.selectorPrecio).first().text()) : null;
  if (price === null) {
    price = parseClp(
      $('meta[property="og:price:amount"], meta[property="product:price:amount"]')
        .first()
        .attr('content'),
    );
  }
  if (price === null) throw new Error('No se encontró un precio válido.');

  const stockElement = source.selectorStock ? $(source.selectorStock).first() : null;
  const stockText = stockElement?.text().trim().toLowerCase() || '';
  const inStock = Boolean(
    stockElement?.length &&
      !stockElement.is('[disabled]') &&
      stockElement.attr('aria-disabled') !== 'true' &&
      !/agotad[oa]s?|sin\s+stock|no\s+disponible/.test(stockText),
  );
  return [{
    id: source.id,
    categoria: source.categoria,
    nombre: source.nombre,
    tienda: source.tienda,
    url: source.url,
    price,
    inStock,
    sourceId: source.id,
    checkedAt: new Date().toISOString(),
  }];
}

async function scrapeSource(source) {
  if (source.tipo === 'listado') return scrapeListing(source);
  if (source.tipo === 'producto') return scrapeProduct(source);
  throw new Error(`Tipo de fuente no soportado: ${source.tipo || '(vacío)'}`);
}

async function closeBrowser() {
  if (!browserPromise) return;
  const browser = await browserPromise.catch(() => null);
  browserPromise = undefined;
  if (browser) await browser.close();
}

module.exports = { scrapeSource, closeBrowser };
