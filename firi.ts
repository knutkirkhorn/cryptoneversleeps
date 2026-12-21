import BigNumber from 'bignumber.js';
import {z} from 'zod';

const balanceSchema = z.object({
	currency: z.string(),
	balance: z.coerce.number(),
	hold: z.string(),
	available: z.coerce.number().finite(),
});
const tickerSchema = z.object({
	bid: z.coerce.number(),
	ask: z.coerce.number().finite().positive(),
	spread: z.coerce.number(),
});

async function request(
	apiKey: string,
	path: string,
	order?: Record<string, string>,
) {
	const response = await fetch('https://api.firi.com/v2/' + path, {
		method: order ? 'POST' : 'GET',
		redirect: 'error',
		headers: {
			'firi-access-key': apiKey,
			'User-Agent':
				'cryptoneversleeps (https://github.com/knutkirkhorn/cryptoneversleeps)',
			...(order && {'Content-Type': 'application/json'}),
		},
		body: JSON.stringify(order),
	});
	if (!response.ok) throw new Error(`Firi ${path} failed: ${response.status}`);
	return response.json();
}

export async function getAvailableNok(apiKey: string) {
	const balances = await request(apiKey, 'balances');
	if (!Array.isArray(balances)) throw new TypeError('Failed to get balances');
	return balanceSchema.parse(
		balances.find(balance => balance.currency === 'NOK'),
	).available;
}

export async function createOrder(
	apiKey: string,
	market: string,
	nokPrice: number,
) {
	const ticker = await request(apiKey, `markets/${market}/ticker`);
	const {ask} = tickerSchema.parse(ticker);
	const order = await request(apiKey, 'orders', {
		market,
		type: 'bid',
		price: String(ask),
		amount: new BigNumber(nokPrice).div(ask).toString(),
	});
	z.object({id: z.number()}).parse(order);
}
