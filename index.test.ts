import {afterEach, expect, mock, spyOn, test} from 'bun:test';
import {main} from './index.ts';

const saturday = new Date('2026-12-19');
const monday = new Date('2026-12-21');
const environment = {
	FIRI_API_KEY: 'test-key',
	DISCORD_WEBHOOK_URL: 'https://discord.invalid/webhook',
};
const readConfig = async () => [
	{market: 'BTCNOK', price_nok: 25},
	{market: 'ETHNOK', price_nok: 75},
];

function mockRequests(available = 100) {
	const requests: {url: string; body: unknown}[] = [];
	const client: {
		fetch: (...parameters: Parameters<typeof fetch>) => Promise<Response>;
	} = globalThis;
	spyOn(client, 'fetch').mockImplementation(async (input, options) => {
		const url = String(input);
		requests.push({
			url,
			body: options?.body ? JSON.parse(String(options.body)) : undefined,
		});
		if (url === environment.DISCORD_WEBHOOK_URL)
			return new Response(undefined, {status: 204});
		expect(new Headers(options?.headers).get('firi-access-key')).toBe(
			'test-key',
		);
		if (url.endsWith('/balances'))
			return Response.json([
				{currency: 'NOK', available, balance: 100, hold: '0'},
			]);
		if (url.endsWith('/ticker'))
			return Response.json({ask: 200, bid: 199, spread: 1});
		if (url.endsWith('/orders')) return Response.json({id: 1});
		throw new Error('Unexpected request');
	});
	return requests;
}

afterEach(() => mock.restore());

test('ordinary weekdays skip live runs before reading config', async () => {
	const read = mock(readConfig);
	await main([], monday, read, {});
	expect(read).not.toHaveBeenCalled();
});

test('a weekday public holiday runs the buy plan', async () => {
	const requests = mockRequests();
	await main([], new Date('2026-12-25'), readConfig, environment);
	expect(
		requests.filter(request => request.url.endsWith('/orders')),
	).toHaveLength(2);
});

test('dry run works offline without credentials even on weekends', async () => {
	const requests = mockRequests();
	const log = spyOn(console, 'log').mockImplementation(() => {});
	await main(['--dry-run'], saturday, readConfig, {});
	expect(log).toHaveBeenCalledWith('Total: 100 NOK');
	expect(requests).toHaveLength(0);
});

test('a mistyped dry run cannot place orders', async () => {
	const requests = mockRequests();
	await expect(
		main(['--dryrun'], saturday, readConfig, environment),
	).rejects.toThrow('Usage');
	expect(requests).toHaveLength(0);
});

test('invalid buys stop the whole plan before checking balances', async () => {
	const requests = mockRequests();
	await expect(
		main(
			[],
			saturday,
			async () => [{market: 'BTCNOK', price_nok: -1}],
			environment,
		),
	).rejects.toThrow();
	expect(requests.map(request => request.url)).toEqual([
		environment.DISCORD_WEBHOOK_URL,
	]);
});

test('insufficient available NOK prevents all orders', async () => {
	const requests = mockRequests(99);
	await expect(main([], saturday, readConfig, environment)).rejects.toThrow(
		'Balance is not sufficient',
	);
	expect(requests.map(request => request.url)).toEqual([
		'https://api.firi.com/v2/balances',
		environment.DISCORD_WEBHOOK_URL,
	]);
});

test('exact available balance covers both bids and one notification', async () => {
	const requests = mockRequests();
	await main([], new Date('2026-12-20'), readConfig, environment);
	expect(requests.map(request => new URL(request.url).pathname)).toEqual([
		'/v2/balances',
		'/v2/markets/BTCNOK/ticker',
		'/v2/orders',
		'/v2/markets/ETHNOK/ticker',
		'/v2/orders',
		'/webhook',
	]);
	expect(requests[2].body).toEqual({
		market: 'BTCNOK',
		type: 'bid',
		price: '200',
		amount: '0.125',
	});
	expect(requests[4].body).toEqual({
		market: 'ETHNOK',
		type: 'bid',
		price: '200',
		amount: '0.375',
	});
	expect(requests[5].body).toEqual({
		embeds: [
			{
				title: 'Firi orders created',
				fields: [{name: 'Markets', value: 'BTCNOK, ETHNOK'}],
			},
		],
	});
});
