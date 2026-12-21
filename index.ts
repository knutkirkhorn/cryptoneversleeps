import BigNumber from 'bignumber.js';
import {z} from 'zod';
import {sendDiscordMessage} from './discord-messaging.ts';
import {createOrder, getAvailableNok} from './firi.ts';
import {isBuyDay} from './is-buy-day.ts';

const marketBuysSchema = z
	.array(
		z.object({
			market: z.string().regex(/^[A-Za-z0-9]+NOK$/),
			price_nok: z.number().finite().positive(),
		}),
	)
	.min(1);

const environmentSchema = z.object({
	FIRI_API_KEY: z.string().min(1),
	DISCORD_WEBHOOK_URL: z.string().url(),
});

export async function main(
	arguments_ = Bun.argv.slice(2),
	date = new Date(),
	readConfig: () => Promise<unknown> = () => Bun.file('buy-config.json').json(),
	environment: Record<string, string | undefined> = Bun.env,
) {
	const isDryRun = arguments_.length === 1 && arguments_[0] === '--dry-run';
	if (!isDryRun && arguments_.length > 0)
		throw new Error('Usage: cryptoneversleeps [--dry-run]');
	if (!isDryRun && !isBuyDay(date)) {
		console.log('Not a weekend or Norwegian public holiday, exiting...');
		return;
	}

	const config = isDryRun ? undefined : environmentSchema.parse(environment);
	let buys;
	try {
		buys = marketBuysSchema.parse(await readConfig());
	} catch (error) {
		if (config)
			await sendDiscordMessage(
				config.DISCORD_WEBHOOK_URL,
				'Error',
				'Message',
				'Could not read market buys file',
			);
		throw error;
	}
	let total = new BigNumber(0);
	for (const buy of buys) total = total.plus(buy.price_nok);
	if (!config) {
		console.log('Dry run: no orders or notifications will be sent');
		for (const buy of buys) console.log(`${buy.market}: ${buy.price_nok} NOK`);
		console.log(`Total: ${total} NOK`);
		return;
	}

	const {FIRI_API_KEY: apiKey, DISCORD_WEBHOOK_URL: webhook} = config;
	let available;
	try {
		available = await getAvailableNok(apiKey);
	} catch (error) {
		await sendDiscordMessage(
			webhook,
			'Error',
			'Message',
			'Failed to get balances',
		);
		throw error;
	}
	if (total.gt(available)) {
		await sendDiscordMessage(
			webhook,
			'Error',
			'Message',
			'Balance is not sufficient',
		);
		throw new Error('Balance is not sufficient');
	}

	for (const buy of buys) await createOrder(apiKey, buy.market, buy.price_nok);
	await sendDiscordMessage(
		webhook,
		'Firi orders created',
		'Markets',
		buys.map(buy => buy.market).join(', '),
	);
}

if (import.meta.main) {
	try {
		await main();
	} catch (error) {
		console.error(error);
		// eslint-disable-next-line unicorn/no-process-exit
		process.exit(1);
	}
}
