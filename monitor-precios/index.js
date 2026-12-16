'use strict';

const fs = require('node:fs');
const path = require('node:path');
const dotenv = require('dotenv');
const { scrapeSource, closeBrowser } = require('./src/scraper');
const { notifyDiscord } = require('./src/notifier');

dotenv.config();

const SOURCES_PATH = path.join(__dirname, 'productos.json');
const STATE_PATH = path.join(__dirname, 'estado.json');
const SOURCE_DELAY_MS = 4_000;
const DEFAULT_INTERVAL_MINUTES = 15;
const DEFAULT_MIN_DISCOUNT_PERCENT = 10;

function readJson(filePath, fallback) {
  if (!fs.existsSync(filePath)) return fallback;
  return JSON.parse(fs.readFileSync(filePath, 'utf8'));
}

function loadSources() {
  const sources = readJson(SOURCES_PATH, []);
  if (!Array.isArray(sources)) {
    throw new Error('productos.json debe contener un arreglo JSON de fuentes.');
  }
  const ids = new Set();
  for (const source of sources) {
    if (!source || typeof source !== 'object' || !source.id || !source.url) {
      throw new Error('Cada fuente debe incluir id y url.');
    }
    if (ids.has(source.id)) throw new Error(`El id de fuente "${source.id}" está duplicado.`);
    if (!['listado', 'producto'].includes(source.tipo)) {
      throw new Error(`Tipo de fuente inválido en "${source.id}"; use listado o producto.`);
    }
    ids.add(source.id);
  }
  return sources.filter((source) => source.activo === true);
}

function readNumberSetting(name, fallback, minimum) {
  const raw = process.env[name];
  if (raw === undefined || raw.trim() === '') return fallback;
  const value = Number(raw);
  if (!Number.isFinite(value) || value < minimum) {
    console.warn(`${name} debe ser un número mayor o igual a ${minimum}; se usará ${fallback}.`);
    return fallback;
  }
  return value;
}

function saveState(state) {
  const temporaryPath = `${STATE_PATH}.tmp`;
  fs.writeFileSync(temporaryPath, `${JSON.stringify(state, null, 2)}\n`, 'utf8');
  fs.renameSync(temporaryPath, STATE_PATH);
}

function getEvents(previous, current, minimumDiscountPercent, isInitialLoad) {
  if (isInitialLoad) return [];
  if (!previous) return !isInitialLoad && current.inStock ? ['new_product'] : [];

  const events = [];
  if (!previous.inStock && current.inStock) events.push('restock');
  if (current.price < previous.price) {
    const discountPercent = ((previous.price - current.price) / previous.price) * 100;
    if (discountPercent >= minimumDiscountPercent) events.push('price_drop');
  }
  return events;
}

function delay(milliseconds) {
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}

let reviewInProgress = false;

async function reviewSources() {
  if (reviewInProgress) {
    console.warn('La revisión anterior sigue en curso; se omite para evitar solapamientos.');
    return;
  }
  reviewInProgress = true;
  let anySourceFailed = false;

  try {
    const sources = loadSources();
    const state = readJson(STATE_PATH, {});
    if (!state || Array.isArray(state) || typeof state !== 'object') {
      throw new Error('estado.json debe contener un objeto JSON indexado por id de producto.');
    }
    state._meta = state._meta && typeof state._meta === 'object' ? state._meta : {};
    const isInitialLoad = state._meta.initialLoadCompleted !== true;
    const minimumDiscountPercent = readNumberSetting(
      'PORCENTAJE_DESCUENTO_MINIMO',
      DEFAULT_MIN_DISCOUNT_PERCENT,
      0,
    );

    if (sources.length === 0) {
      console.log('No hay fuentes activas. Marca activo: true en productos.json.');
      return;
    }

    console.log(`Revisando ${sources.length} fuente(s): ${new Date().toLocaleString('es-CL')}`);
    for (let index = 0; index < sources.length; index += 1) {
      const source = sources[index];
      try {
        const products = await scrapeSource(source);
        console.log(`[${source.id}] ${products.length} producto(s) encontrado(s).`);

        for (const product of products) {
          const previous = state[product.id];
          const events = getEvents(previous, product, minimumDiscountPercent, isInitialLoad);
          let notificationsSent = true;
          for (const event of events) {
            try {
              const sent = await notifyDiscord(product, event, previous?.price, product.price);
              if (!sent) notificationsSent = false;
            } catch (error) {
              notificationsSent = false;
              console.error(`[ALERTA] No se pudo enviar ${event} para ${product.nombre}: ${error.message}`);
            }
          }

          // Si Discord falla se conserva el estado anterior para reintentar en la siguiente revisión.
          if (notificationsSent) {
            state[product.id] = {
              categoria: product.categoria,
              nombre: product.nombre,
              tienda: product.tienda,
              url: product.url,
              price: product.price,
              inStock: product.inStock,
              sourceId: product.sourceId,
              checkedAt: product.checkedAt,
            };
          }
          if (events.length > 0 && notificationsSent) {
            console.log(`[ALERTA ${events.join(', ')}] ${product.nombre}: ${product.price} CLP`);
          }
        }
        saveState(state);
      } catch (error) {
        anySourceFailed = true;
        console.error(`[ERROR] Fuente ${source.id}: ${error.message}`);
      }

      if (index < sources.length - 1) await delay(SOURCE_DELAY_MS);
    }

    if (isInitialLoad && !anySourceFailed) {
      state._meta.initialLoadCompleted = true;
      state._meta.initialLoadAt = new Date().toISOString();
      saveState(state);
      console.log('Carga inicial completa; no se enviaron alertas por los productos encontrados.');
    } else if (isInitialLoad) {
      console.warn('La carga inicial fue parcial; el modo de inicialización continuará en la próxima revisión.');
    }
    console.log('Revisión finalizada.');
  } catch (error) {
    console.error(`[ERROR DE REVISIÓN] ${error.message}`);
  } finally {
    reviewInProgress = false;
  }
}

const intervalMinutes = readNumberSetting('INTERVALO_MINUTOS', DEFAULT_INTERVAL_MINUTES, 1);
const runOnce = process.argv.includes('--once');

if (runOnce) {
  reviewSources().finally(() => closeBrowser().catch(() => undefined));
} else {
  reviewSources();
  const interval = setInterval(reviewSources, intervalMinutes * 60 * 1_000);
  process.on('SIGINT', async () => {
    clearInterval(interval);
    await closeBrowser().catch(() => undefined);
    console.log('\nMonitor detenido.');
    process.exit(0);
  });
}
