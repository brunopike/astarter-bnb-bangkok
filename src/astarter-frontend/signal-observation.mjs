import {CROSS_MARKETS, crossMarketSource, validateCrossSnapshot} from './cross-market-data.mjs';
import {HUB_SYMBOLS} from './market-hub-data.mjs';
import {candleRequest, normalizeKlines} from './trading-chart-data.mjs';
import {exponentialAverage, wilderSeries} from './workbench-market-analysis.mjs';

const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;
export function signalSourceFor(symbol) {
  const daily = Object.hasOwn(CROSS_MARKETS, symbol);
  if (!daily && !HUB_SYMBOLS.includes(symbol)) throw Error('UNSUPPORTED_MARKET');
  const request = daily
    ? candleRequest({market: symbol, period: '1D', profileId: 'public-market', venueId: CROSS_MARKETS[symbol].venueId})
    : candleRequest({market: symbol + '/USDT', period: '1m'});
  const query = daily
    ? {resource: 'cross-candles', symbol}
    : {resource: 'candles', symbol: request.symbol, interval: request.interval};
  return {symbol, request, daily, resource: query.resource, url: '/api/market-hub?' + new URLSearchParams(query)};
}

export function analyzeSignal(source, envelope, at, allowExpiredCloses = false) {
  const {symbol, daily, resource} = source;
  const {receivedAt, body} = envelope || {};
  const request = daily ? {...source.request, ...crossMarketSource(symbol, body?.source)} : source.request;
  if (envelope?.schema !== 'public-market-relay-v1' || envelope.resource !== resource ||
      !Number.isSafeInteger(receivedAt) || receivedAt <= 0 || receivedAt > at + 5_000) throw Error('INVALID_SOURCE_DATA');
  if (at - receivedAt > (daily ? 2 * MINUTE : 30_000)) throw Error('STALE_MARKET');
  // A candle which finished in transit was still open when the relay sampled it.
  const cutoff = Math.min(receivedAt, at);
  let bars, closedAt, validUntil, sessionDate, quoteAsOf, asOfKind;
  if (daily) {
    if (body?.receivedAt !== receivedAt) throw Error('INVALID_SOURCE_DATA');
    validateCrossSnapshot(body, request, cutoff);
    const gold = symbol === 'XAU';
    if (body.asOfKind !== (gold ? 'bar-close' : 'quote') ||
        (gold !== (body.closeTimeBasis === 'source-daily-bound')) ||
        (gold && (body.quoteAsOf !== body.closedAt || body.session !== 'last-close')) ||
        !Number.isSafeInteger(body.quoteAsOf) || body.quoteAsOf <= 0 || body.quoteAsOf * 1000 > cutoff ||
        body.bars.some(bar => bar.time * 1000 > receivedAt + MINUTE)) throw Error('INVALID_SOURCE_DATA');
    bars = body.bars.filter(bar => bar.closedAt * 1000 <= cutoff);
    closedAt = body.closedAt * 1000;
    validUntil = body.validUntil * 1000;
    sessionDate = body.sessionDate;
    quoteAsOf = body.quoteAsOf * 1000;
    asOfKind = body.asOfKind;
    const sessionStart = bars.at(-1).time * 1000;
    if (!Number.isSafeInteger(closedAt) || !Number.isSafeInteger(validUntil) ||
        validUntil > sessionStart + 7 * DAY || quoteAsOf < sessionStart) throw Error('INVALID_SOURCE_DATA');
    if (at - sessionStart > 7 * DAY) throw Error('STALE_MARKET');
  } else {
    const raw = normalizeKlines(body, request);
    if (raw.at(-1).time * 1000 > receivedAt) throw Error('INVALID_SOURCE_DATA');
    bars = raw.filter(bar => bar.time * 1000 + MINUTE <= cutoff);
    if (!bars.length) throw Error('INSUFFICIENT_BARS');
    closedAt = bars.at(-1).time * 1000 + MINUTE;
    validUntil = closedAt + MINUTE;
    asOfKind = 'bar-close';
  }
  if (validUntil <= at && (daily || !allowExpiredCloses || at - closedAt >= DAY)) throw Error('STALE_MARKET');
  if (bars.length < 21) throw Error('INSUFFICIENT_BARS');

  const averages = exponentialAverage(bars, 20);
  const rsis = wilderSeries(bars, 14).rsi;
  const count = daily ? 1 : Math.min(6, bars.length - 20);
  const observations = [];
  for (let offset = 0; offset < count; offset++) {
    const index = bars.length - 1 - offset;
    const last = bars[index];
    const price = last.close;
    const momentumPct = (price / bars[index - 5].close - 1) * 100;
    const ema20 = averages.at(-1 - offset).value;
    const rsi14 = rsis.at(-1 - offset).value;
    const baselineVolume = daily ? 0 : bars.slice(index - 20, index).reduce((sum, bar) => sum + bar.volume / 20, 0);
    const volumeRatio = baselineVolume > 0 ? last.volume / baselineVolume : null;
    if (![momentumPct, ema20, rsi14].every(Number.isFinite) || (volumeRatio !== null && !Number.isFinite(volumeRatio))) {
      if (offset === 0) throw Error('INVALID_SOURCE_DATA');
      continue;
    }
    let direction = 'neutral';
    if (momentumPct > 0 && price > ema20 && rsi14 > 50) direction = 'up';
    if (momentumPct < 0 && price < ema20 && rsi14 < 50) direction = 'down';
    const close = daily ? closedAt : last.time * 1000 + MINUTE;
    observations.push(Object.freeze({
      id: [symbol, request.period, daily ? sessionDate : close].join(':'),
      symbol, market: request.market, assetClass: daily ? 'tradfi' : 'crypto', period: request.period,
      direction, source: daily ? request.source : 'Binance Spot', unit: daily ? request.unit : 'USDT',
      price, momentumPct, ema20, rsi14, volumeRatio,
      priceSeries: Object.freeze(bars.slice(index - 19, index + 1).map(bar => bar.close)),
      closedAt: close, receivedAt, validUntil: daily ? validUntil : close + MINUTE,
      sessionDate: daily ? sessionDate : new Date(last.time * 1000).toISOString().slice(0, 10),
      quoteAsOf: daily ? quoteAsOf : close, asOfKind,
      timezone: daily ? request.timezone : 'UTC', session: daily ? body.session : 'continuous',
      closeTimeBasis: daily ? body.closeTimeBasis : 'bar-close'
    }));
  }
  return Object.freeze(observations);
}

export const signalProjection = 'signal-observation-v1';
const signalErrors = new Set(['STALE_MARKET','INSUFFICIENT_BARS','INVALID_SOURCE_DATA']);

export function projectSignalObservation(source, envelope) {
  try {
    const [row,...previous]=analyzeSignal(source,envelope,envelope.receivedAt);
    return {schema:signalProjection,row,previous:previous.map(item=>[
      item.closedAt,item.direction,item.momentumPct,item.ema20,item.rsi14,item.volumeRatio,item.priceSeries
    ])};
  } catch (error) {
    return {schema:signalProjection,error:signalErrors.has(error.message)?error.message:'INVALID_SOURCE_DATA'};
  }
}

export function readSignalObservation(source,envelope,at,allowExpiredCloses=false) {
  if(envelope?.schema!==signalProjection)return analyzeSignal(source,envelope,at,allowExpiredCloses);
  if(signalErrors.has(envelope.error))throw Error(envelope.error);
  const {row,previous}=envelope;
  if(!Array.isArray(previous)||previous.length>(source.daily?0:5))throw Error('INVALID_SOURCE_DATA');
  const first=validateProjectedSignal(source,row,at);
  const rows=[first,...previous.map(item=>{
    if(!Array.isArray(item)||item.length!==7)throw Error('INVALID_SOURCE_DATA');
    const [closedAt,direction,momentumPct,ema20,rsi14,volumeRatio,priceSeries]=item;
    if(!Number.isSafeInteger(closedAt)||closedAt<=0||closedAt>=first.closedAt||!Array.isArray(priceSeries))throw Error('INVALID_SOURCE_DATA');
    return validateProjectedSignal(source,{
      ...first,id:[first.symbol,first.period,closedAt].join(':'),direction,price:priceSeries.at(-1),
      momentumPct,ema20,rsi14,volumeRatio,priceSeries,closedAt,validUntil:closedAt+MINUTE,
      sessionDate:new Date(closedAt-MINUTE).toISOString().slice(0,10),quoteAsOf:closedAt
    },at);
  })];
  if(rows.some((row,i)=>i&&(row.receivedAt!==rows[0].receivedAt||row.closedAt>=rows[i-1].closedAt)))throw Error('INVALID_SOURCE_DATA');
  if(rows[0].validUntil<=at)throw Error('STALE_MARKET');
  return Object.freeze(rows);
}

function validateProjectedSignal(source,row,at) {
  const {symbol,daily}=source;
  const request=daily?{...source.request,...crossMarketSource(symbol,row?.source)}:source.request;
  if(!row||row.symbol!==symbol||row.market!==request.market||row.period!==request.period||
    row.assetClass!==(daily?'tradfi':'crypto')||row.source!==(daily?request.source:'Binance Spot')||
    row.unit!==(daily?request.unit:'USDT')||!['up','down','neutral'].includes(row.direction)||
    ![row.price,row.ema20,row.momentumPct,row.rsi14].every(Number.isFinite)||row.price<=0||row.ema20<=0||row.rsi14<0||row.rsi14>100||
    (row.volumeRatio!==null&&(!Number.isFinite(row.volumeRatio)||row.volumeRatio<0))||
    !Array.isArray(row.priceSeries)||row.priceSeries.length!==20||row.priceSeries.some(value=>!Number.isFinite(value)||value<=0)||
    row.priceSeries.at(-1)!==row.price||!/^\d{4}-\d{2}-\d{2}$/.test(row.sessionDate)||
    ![row.closedAt,row.receivedAt,row.validUntil,row.quoteAsOf].every(value=>Number.isSafeInteger(value)&&value>0)||
    row.closedAt>row.receivedAt||row.quoteAsOf>row.receivedAt||row.receivedAt>at+5000||
    row.validUntil<=row.closedAt||row.validUntil>row.closedAt+(daily?7*DAY:MINUTE)||
    (!daily&&(row.quoteAsOf!==row.closedAt||row.validUntil!==row.closedAt+MINUTE)))throw Error('INVALID_SOURCE_DATA');
  if(at-row.receivedAt>(daily?2*MINUTE:30000))throw Error('STALE_MARKET');
  return Object.freeze({...row,priceSeries:Object.freeze(row.priceSeries)});
}
