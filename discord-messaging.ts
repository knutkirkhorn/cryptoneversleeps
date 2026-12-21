export async function sendDiscordMessage(
	url: string,
	title: string,
	name: string,
	value: string,
) {
	const response = await fetch(url, {
		method: 'POST',
		headers: {'Content-Type': 'application/json'},
		body: JSON.stringify({embeds: [{title, fields: [{name, value}]}]}),
	});
	if (!response.ok)
		throw new Error(`Discord webhook failed: ${response.status}`);
}
