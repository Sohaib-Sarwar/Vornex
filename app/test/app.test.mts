import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { test } from 'node:test';

// The app's bundler knows this name; plain Node has to be told.
registerHooks({ resolve: (s, c, next) => next(s === '@vornex/core' ? new URL('../../core/src/index.ts', import.meta.url).href : s, c) });
const { CODES, CURRENCIES, convert, fromCoinbase, keepKnown, fromGecko, loadPrices, showUnit, GECKO } = await import('../src/lib/rates.ts');
const { flowOf, lastDays, swapped } = await import('../src/lib/flow.ts');
const { gainOf, history, moved, totalGain } = await import('../src/lib/gains.ts');
const { group, parseAmount, pressKey, usd } = await import('../src/lib/money.ts');
const { paymentUri, readCode } = await import('../src/lib/code.ts');
const { fromUnits, marketQuote, minimumOut, toUnits } = await import('../src/lib/swap.ts');
const { claimFrom } = await import('../src/lib/pending.ts');
const { answer, readLocally } = await import('../src/lib/helper.ts');

const fiat = { ...Object.fromEntries(CODES.map((c) => [c.toLowerCase(), CURRENCIES[c][3]])), usd: 0.9998, pkr: 276.5 };
const gecko = { 'usd-coin': { ...fiat, usd_24h_change: 0, last_updated_at: 1_798_204_694 }, ethereum: { usd: 1585.82, usd_24h_change: 1.01 }, bitcoin: { usd: 49555, usd_24h_change: -1.97 }, tether: { usd: 1 }, binancecoin: { usd: 467 }, solana: { usd: 61.3 }, tron: { usd: 0.28 } };
const coinbase = { data: { rates: { ...Object.fromEntries(CODES.map((c) => [c, String(CURRENCIES[c][3])])), PKR: '276.57', ETH: '0.000631588', BTC: '0.0000202121', USDC: '1' } } };
const ME = '0x70997970C51812dc3A010C7d01b50e0d17dc79C8';
const USDC = '0x036CbD53842c5426634e7929541eC2318f3dCF7e';

test('CoinGecko answer is read, with rupees per dollar', () => {
  const p = fromGecko(gecko);
  assert.equal(p.source, 'CoinGecko');
  assert.ok(Math.abs(p.fiat.PKR - 276.555) < 0.01);
  assert.equal(p.coins.btc.change, -1.97);
});
test('Coinbase answer is read and prices are turned the right way up', () => {
  const p = fromCoinbase(coinbase, 5);
  assert.equal(Math.round(p.coins.eth.usd), 1583);
  assert.equal(p.coins.eth.change, null);
});
test('falls back to Coinbase, and fails only when both fail', async () => {
  const p = await loadPrices(async (u) => { if (u === GECKO) throw new Error('429'); return coinbase; }, () => 1);
  assert.equal(p.source, 'Coinbase');
  await assert.rejects(loadPrices(async () => { throw new Error('offline'); }, () => 1));
});
test('implausible, missing or hostile prices are refused', () => {
  for (const pkr of [0, -5, 27650, Number.NaN, '1e999', null]) assert.throws(() => fromGecko({ ...gecko, 'usd-coin': { ...gecko['usd-coin'], pkr } }));
  assert.throws(() => fromGecko({ ...gecko, 'usd-coin': { ...gecko['usd-coin'], usd: 0.5 } }));
  assert.throws(() => fromGecko({}));
  assert.throws(() => fromCoinbase({ data: {} }, 1));
});
test('money is shown and read exactly', () => {
  assert.equal(usd(1_284_500_000n), '$1,284.50');
  assert.equal(usd(9_999n), '$0.00');
  assert.equal(group('1234567'), '1,234,567');
  assert.equal(parseAmount('0.29'), 290_000n);
  assert.equal(parseAmount('1.234'), null);
  assert.equal(parseAmount('.'), null);
});
test('keypad never builds an impossible amount', () => {
  const type = (keys: string) => [...keys].reduce((a, k) => pressKey(a, k), '0');
  assert.equal(type('050.255'), '50.25');
  assert.equal(type('1..5'), '1.5');
  assert.equal(type('9999999'), '999999');
  assert.equal(type('5<<<'), '0');
});
test('QR codes: address, payment request, money link', () => {
  assert.deepEqual(readCode(` ${ME}\n`, 84532), { kind: 'address', address: ME });
  assert.deepEqual(readCode(`ethereum:${ME}@84532`, 84532), { kind: 'address', address: ME });
  assert.deepEqual(readCode(paymentUri(USDC, 84532, ME, 12_500_000n), 84532), { kind: 'payment', token: USDC, to: ME, amount: 12_500_000n });
  const link = `https://vornex-wallet.vercel.app/claim#${'ab'.repeat(32)}.${'cd'.repeat(32)}`;
  assert.equal(readCode(link, 84532).kind, 'claim');
});
test('QR codes: wrong network, bad checksum, secrets and junk are refused', () => {
  const why = (t: string) => { const c = readCode(t, 84532); return c.kind === 'problem' ? c.reason : c.kind; };
  assert.equal(why(`ethereum:${ME}@1`), 'network');
  assert.equal(why(ME.replace('C8', 'c8')), 'checksum');
  assert.equal(why('test test test test test test test test test test test junk'), 'secret');
  assert.equal(why(`0x${'1'.repeat(64)}`), 'secret');
  assert.equal(why('https://example.com'), 'unknown');
  assert.equal(why(`ethereum:${USDC}@84532/approve?address=${ME}&uint256=5`), 'unknown');
  assert.equal(why(`ethereum:${USDC}@84532/transfer?address=${ME}&uint256=-5`), 'unknown');
});
test('QR codes: Tron, Solana and Bitcoin addresses are told apart', () => {
  const kind = (t: string) => { const c = readCode(t, 84532); return c.kind === 'other' ? c.family : c.kind; };
  assert.equal(kind('TUEZSdKsoDHQMeZwihtdoBiN46zxhGWYdH'), 'tron');
  assert.equal(kind('solana:HAgk14JpMQLgt6rVgv7cBQFJWFto5Dqxi472uT3DKpqk?amount=1'), 'sol');
  assert.equal(kind('bitcoin:tb1q6rz28mcfaxtmd6v789l9rrlrusdprr9pqcpvkl'), 'btc');
  assert.equal(kind('TUEZSdKsoDHQMeZwihtdoBiN46zxhGWYdJ'), 'problem');
});
test('a coin without a price cannot be swapped', () => {
  assert.throws(() => marketQuote('trx', 'usdc', 1_000_000n, fromCoinbase(coinbase, 1)), /NO_PRICE/);
});
test('a coin the backup service lacks keeps its last price for a day', () => {
  const first = keepKnown(fromGecko(gecko), null), later = (h: number) => keepKnown(fromCoinbase(coinbase, first.at + h * 3_600_000), first);
  assert.equal(later(2).coins.trx.usd, 0.28); assert.equal(later(2).coins.eth.change, null); assert.equal(later(0.5).coins.eth.change, 1.01);
  assert.equal(later(25).coins.trx.usd, 0);
  assert.equal(keepKnown(fromCoinbase(coinbase, first.at + 26 * 3_600_000), later(23)).coins.trx.usd, 0);
});
test('gains: dollars from percent, a wrong total is never shown', () => {
  assert.equal(gainOf(110, 10).gain!.toFixed(2), '10.00'); assert.equal(gainOf(90, -10).gain!.toFixed(2), '-10.00');
  const all = totalGain([gainOf(110, 10), gainOf(90, -10), gainOf(0, null)]);
  assert.equal(all.value, 200); assert.ok(Math.abs(all.gain!) < 1e-9);
  assert.equal(totalGain([gainOf(110, 10), gainOf(50, null)]).gain, null);
  assert.equal(totalGain([]).gain, null);
});
test('gains: the chart adds up what is held, hour by hour', () => {
  const none = { usdc: 0, usdt: 0, eth1: 0, btc: 0, bnb: 0, sol: 0, trx: 0, eth: 0 }, points = { bitcoin: Array.from({ length: 60 }, (_, i) => 100 + i), ethereum: Array.from({ length: 58 }, () => 10) };
  const week = history({ ...none, btc: 2, eth: 1 }, points, 'week');
  assert.equal(week.length, 58); assert.equal(week[0], 2 * 102 + 10); assert.equal(week.at(-1), 2 * 159 + 10);
  assert.equal(history({ ...none, btc: 1 }, points, 'day').length, 25);
  assert.deepEqual(history({ ...none, btc: 1, sol: 1 }, points, 'week'), []);
  const p = fromGecko(gecko);
  assert.equal(moved('eth', 'day', p, {}), 1.01); assert.equal(moved('btc', 'week', p, {}), null);
  assert.equal(moved('btc', 'week', p, { bitcoin: [p.coins.btc.usd / 2, ...points.bitcoin] })!.toFixed(0), '100');
});
test('activity: money in and out, without returned links and swaps', () => {
  const now = new Date(2026, 11, 25, 9).getTime(), at = (d: number, h = 23) => new Date(2026, 11, 25 - d, h).getTime();
  const tx = (kind: 'in' | 'out' | 'link' | 'swap', amount: string, when: number, status = 'complete') => ({ kind, amount, at: when, status });
  const txs = [tx('in', '100100000', at(0, 1)), tx('out', '40200000', at(1)), tx('link', '10000000', at(1, 0), 'waiting'), tx('link', '15000000', at(1), 'returned'), tx('out', '5000000', at(2), 'failed'), tx('swap', '100000000', at(0, 2)), tx('in', '7000000', at(6, 0)), tx('in', '9000000', at(7))];
  assert.deepEqual(flowOf(lastDays(txs, 1, now)), { in: 100.1, out: 0 }); assert.deepEqual(flowOf(lastDays(txs, 7, now)), { in: 107.1, out: 50.2 });
  assert.equal(flowOf(lastDays(txs, 30, now)).in, 116.1); assert.deepEqual(flowOf([]), { in: 0, out: 0 });
  assert.equal(swapped(txs), 100);
});
test('helper drafts only what was typed, for a saved person', () => {
  assert.deepEqual(readLocally('please send 20 to ammi', ['Ammi', 'Bilal']), { contactName: 'Ammi', amount: 20_000_000n });
  assert.equal(readLocally('send 20 to Zain', ['Ammi']), null);
  assert.equal(readLocally('how much did 20 cost Ammi', ['Ammi']), null);
});
const nobody = { people: [], usdc: 100_000_000n, prices: null, currency: 'PKR' as const };
test('helper works figures out itself, from live rates', async () => {
  const me = { ...nobody, people: [{ name: 'Ammi', address: ME }], prices: fromCoinbase(coinbase, 1) };
  const ask = async () => { throw new Error('the AI must not be asked'); };
  assert.deepEqual((await answer('how much is 100 dollars in rupees?', me, ask)).figure, ['27,657.00 PKR', '100.00 USD']);
  assert.deepEqual((await answer('1,000 usd to pkr', me, ask)).figure, ['276,570.00 PKR', '1,000.00 USD']);
  assert.match((await answer('price of bitcoin', me, ask)).figure![1], /^1 BTC$/);
  assert.match((await answer('Dollar rate', me, ask)).figure![0], /PKR$/);
  assert.deepEqual((await answer('what is my balance', me, ask)).figure, ['$100.00', '27,657.00 PKR']);
  assert.deepEqual((await answer('Send money', me, ask)).next, ['Send 20 to Ammi']);
  assert.equal((await answer('send to ammi', me, ask)).next![0], 'Send 20 to Ammi');
  assert.match((await answer('send 500 to ammi', me, ask)).text, /You have \$100/);
  assert.equal((await answer('send 20 to ammi', me, ask)).draft?.amount, 20_000_000n);
});
test('helper understands rupees, coins, first names and questions about the past', async () => {
  const now = Date.now(), prices = fromCoinbase(coinbase, 1), zero = { usdc: 0n, usdt: 0n, eth1: 0n, btc: 0n, bnb: 0n, sol: 0n, trx: 0n, eth: 0n };
  const pay = (kind: 'in' | 'out', name: string, amount: string, ago: number) => ({ kind, name, amount, at: now - ago, status: 'complete' });
  const me = { ...nobody, prices, people: [{ name: 'Hira', address: ME }, { name: 'Dada Abu', address: null }, { name: 'Ali', address: null }], held: { ...zero, usdc: 100_000_000n, btc: 1_000_000n }, txs: [pay('out', 'Hira', '42500000', 1000), pay('in', 'Ali', '9000000', 2000), pay('out', 'Ali', '5000000', 20 * 86_400_000)] };
  const say = (t: string) => answer(t, me);
  // Rupees are never mistaken for dollars.
  assert.equal((await say('send 5,000 rupees to Hira')).draft!.amount, BigInt(Math.floor(5000 / 276.57 / prices.coins.usdc.usd * 100)) * 10_000n);
  assert.equal((await say('Hira ko 5k rupees bhejo')).draft!.contactName, 'Hira');
  const coin = await say('send 0.01 btc to Hira');
  assert.equal(coin.draft, undefined); assert.deepEqual(coin.go!.slice(1), ['/pay', { c: 'btc' }]);
  assert.equal((await say('send 20 to dada')).draft!.contactName, 'Dada Abu');
  for (const t of ['did I send 20 to Hira?', 'how do I send money?', 'send 20 to Alia', 'send 20 to Hira and 30 to Ali']) assert.equal((await say(t)).draft, undefined, t);
  assert.deepEqual((await say('send 20 to Hira and 30 to Ali')).next, ['Send 20 to Hira', 'Send 20 to Ali']);
  assert.equal((await say('how do I send money?')).go![1], '/send');
  assert.deepEqual((await say('how much did I send this week?')).figure, ['$42.50', 'Sent in 7 days']);
  assert.deepEqual((await say('how much did I send Ali this month')).figure, ['$5.00', 'Sent to Ali in 30 days']);
  assert.match((await say('who paid me last?')).figure!.join(' '), /^\+\$9\.00 From Ali/);
  assert.equal((await say('how much bitcoin do I have')).figure![0], '0.01 BTC');
  assert.ok(Number((await say('what is my balance')).figure![0].replace(/[$,]/g, '')) > 100);
  assert.deepEqual((await say('swap 50 usdc to eth')).go!.slice(1), ['/swap', { from: 'usdc', to: 'eth' }]);
  assert.match((await say('how do I change my PIN')).text, /Change your PIN/);
  assert.match((await say('hello')).text, /^Hi/);
});
test('helper checks an address on the phone and never sends it away', async () => {
  let asked = 0;
  const ask = async () => { asked++; return { text: 'hi' }; };
  const me = { ...nobody, people: [{ name: 'Ammi', address: ME }] };
  assert.equal((await answer(`is ${ME} safe?`, me, ask)).tone, 'good');
  const { lookalike } = await import('../src/lib/demo.ts');
  assert.match((await answer(lookalike(ME), me, ask)).text, /Don’t pay it.*Ammi/);
  assert.equal((await answer(USDC, me, ask)).go?.[2]?.to, USDC);
  assert.equal((await answer(`0x${'1'.repeat(64)}`, me, ask)).tone, 'stop');
  assert.equal(asked, 0);
});
test('helper never passes a secret to the model, and works when it is down', async () => {
  let asked = 0;
  const ask = async () => { asked++; throw new Error('down'); };
  assert.match((await answer('my words are test test test test test test test test test test test junk', nobody, ask)).text, /haven’t read it/);
  assert.equal(asked, 0);
  assert.match((await answer('tell me a joke', nobody, ask)).text, /can’t reach the AI/);
  assert.equal(asked, 1);
  assert.match((await answer('tell me a joke', nobody)).text, /I can help/);
  assert.equal((await answer('my key is 5J3mBbAH58CpQ3Y5RNJpUKPE62SQ5tfcvU2JpbnkeyhfsYB1Jcn', nobody, ask)).tone, 'stop');
  assert.equal(asked, 1);
});

test('converter goes both ways, between money and coins', () => {
  const p = fromCoinbase(coinbase, 1);
  assert.equal(showUnit(convert(100, 'USD', 'PKR', p), 'PKR'), '27,657.00');
  assert.ok(Math.abs(convert(convert(5, 'AED', 'eth', p), 'eth', 'AED', p) - 5) < 1e-9);
  assert.equal(showUnit(0.00063159, 'eth'), '0.000632');
  assert.equal(showUnit(1 / 276.57, 'USD'), '0.0036');
});
test('a payment is final only once Ethereum has finalised its block', async () => {
  registerHooks({ resolve: (x, c, next) => { try { return next(x, c); } catch { return next(`${x}.ts`, c); } } });
  const { stageOf } = await import('../src/lib/track.ts');
  assert.deepEqual([120n, 100n, 101n, 50n].map((b) => stageOf(b, 100n, 50n)), ['block', 'safe', 'block', 'final']);
});
test('swap amounts are exact, and shown rounded down', () => {
  assert.equal(toUnits('20.5', 'usdc'), 20_500_000n);
  assert.equal(toUnits('0.000001', 'eth'), 10n ** 12n);
  assert.equal(toUnits('0.0000001', 'eth'), null);
  assert.equal(toUnits('-1', 'usdc'), null);
  assert.equal(fromUnits(999_999_999_999_999_999n, 'eth'), '0.999999');
  assert.equal(fromUnits(1_234_567_890n, 'usdc'), '1,234.56');
  assert.equal(fromUnits(0n, 'btc'), '0');
});
test('swap quote follows the live price less 0.3%, and never pays more than a round trip', () => {
  const p = fromGecko(gecko);
  const eth = marketQuote('usdc', 'eth', 100_000_000n, p);
  assert.ok(Math.abs(Number(eth) / 1e18 - (100 * 0.9998 * 0.997) / 1585.82) < 1e-9);
  assert.ok(marketQuote('eth', 'usdc', eth, p) < 100_000_000n);
  assert.equal(minimumOut(1000n), 990n);
});
test('only a complete money link opens from outside the app', () => {
  const id = 'ab'.repeat(32), secret = 'cd'.repeat(32);
  assert.deepEqual(claimFrom(`vornex://claim#${id}.${secret}`), { id: `0x${id}`, secret: `0x${secret}` });
  for (const bad of ['vornex://send?to=0x1&amount=5', `vornex://claim#${id}`, `vornex://claim#${id}.${secret}00`, '']) assert.equal(claimFrom(bad), null);
});
