import Holidays from 'date-holidays';

const holidays = new Holidays('NO', {types: ['public']});
const weekday = new Intl.DateTimeFormat('en', {
	timeZone: 'Europe/Oslo',
	weekday: 'short',
});

export function isBuyDay(date: Date) {
	const day = weekday.format(date);
	return day === 'Sat' || day === 'Sun' || Boolean(holidays.isHoliday(date));
}
