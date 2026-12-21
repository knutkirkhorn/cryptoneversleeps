# cryptoneversleeps

> DCA crypto bot that buys only on weekends and Norwegian public holidays

It buys crypto of your desire using the [Firi API](https://developers.firi.com) and notifies on Discord when buys are made.

<div align="center">
	<img src="./media/image.png" alt="Cryptoneversleeps Discord notification example">
</div>

## Configuration

Copy [buy-config.json.example](buy-config.json.example) to `buy-config.json` and set the NOK amount for each market. Use positive amounts and market names such as `BTCNOK`.

For live runs, copy [.env.example](.env.example) to `.env` and fill in `FIRI_API_KEY` and `DISCORD_WEBHOOK_URL`. Keep both files in the working directory. You can change them without rebuilding.

## Docker

Build the standalone executable and preview the plan without credentials or network access:

```sh
docker build -t cryptoneversleeps .
docker run --rm --network none \
  -v "$PWD/buy-config.json:/usr/src/app/buy-config.json:ro" \
  cryptoneversleeps --dry-run
```

The image excludes both configuration files. **Replace the weekend cron job with a single daily run** using the environment file and mounted buy plan. Replace `/path/to/cryptoneversleeps` with the absolute project directory in `crontab -e`:

```sh
37 13 * * * docker run --rm --env-file /path/to/cryptoneversleeps/.env -v /path/to/cryptoneversleeps/buy-config.json:/usr/src/app/buy-config.json:ro cryptoneversleeps
```

The bot checks the date in `Europe/Oslo`. Each live invocation on a weekend or Norwegian public holiday can place real orders. Check Firi before retrying a failed run because earlier orders may have succeeded.

## Local development

Use Bun 1.5.0 to run from source or build a standalone executable:

```sh
bun ci
bun run start --dry-run
bun run build:aot
./bin/cryptoneversleeps --dry-run
```

On Windows, use `bin\cryptoneversleeps.exe`. Dry runs validate the plan and print the total on any day without checking balances, placing orders or sending Discord messages.

Run `bun run lint`, `bun fmt --check`, `bun check` and `bun test` before committing.
