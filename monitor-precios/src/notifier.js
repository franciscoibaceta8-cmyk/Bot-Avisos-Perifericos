'use strict';

const axios = require('axios');

const EVENT_STYLES = {
  new_product: { label: 'NUEVO PRODUCTO DISPONIBLE', color: 0x9b59b6 },
  restock: { label: 'RESTOCK DETECTADO', color: 0x2ecc71 },
  price_drop: { label: 'BAJADA DE PRECIO', color: 0x3498db },
  target_reached: { label: 'PRECIO OBJETIVO ALCANZADO', color: 0xf1c40f },
};

function formatPrice(value) {
  if (!Number.isFinite(value)) return 'No disponible';
  return new Intl.NumberFormat('es-CL', {
    style: 'currency',
    currency: 'CLP',
    maximumFractionDigits: 0,
  }).format(value);
}

async function notifyDiscord(product, event, previousPrice, currentPrice) {
  const webhookUrl = process.env.DISCORD_WEBHOOK_URL;
  if (!webhookUrl) {
    console.warn('DISCORD_WEBHOOK_URL está vacío; no se pudo enviar la alerta.');
    return false;
  }

  const style = EVENT_STYLES[event];
  if (!style) throw new Error(`Tipo de alerta desconocido: ${event}`);

  const savings =
    Number.isFinite(previousPrice) && previousPrice > 0 && currentPrice < previousPrice
      ? ((previousPrice - currentPrice) / previousPrice) * 100
      : 0;
  const previousLabel = Number.isFinite(previousPrice) ? formatPrice(previousPrice) : 'Sin registro';
  const embed = {
    title: `[${String(product.categoria || 'PRODUCTO').toUpperCase()}] ${style.label}`,
    description: `**${product.nombre}**`,
    color: style.color,
    url: product.url,
    fields: [
      { name: 'Tienda', value: String(product.tienda || 'No especificada'), inline: true },
      { name: 'Precio anterior', value: previousLabel, inline: true },
      { name: 'Precio actual', value: formatPrice(currentPrice), inline: true },
      { name: 'Ahorro', value: `${savings.toFixed(1)}%`, inline: true },
      { name: 'Enlace directo', value: `[Ver producto](${product.url})`, inline: false },
    ],
    timestamp: new Date().toISOString(),
  };

  await axios.post(webhookUrl, { embeds: [embed] }, { timeout: 15_000 });
  return true;
}

module.exports = { notifyDiscord };
