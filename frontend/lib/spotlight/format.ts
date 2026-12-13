// Time formatting shared by the Spotlight components. Safe to use in the browser.

const two = (n: number) => String(n).padStart(2, '0');
// 12:05 under an hour, 1:02:05 above
export function countdown(ms: number) {
    const s = Math.max(0, Math.floor(ms / 1000));
    const h = Math.floor(s / 3600);
    return (h ? h + ':' + two(Math.floor(s / 60) % 60) : String(Math.floor(s / 60))) + ':' + two(s % 60);
}
export function clockTime(ms: number, zone?: string) {
    return new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: '2-digit', timeZone: zone }).format(ms);
}
export const zoneName = (zone?: string) => (!zone || zone === 'Asia/Kolkata' ? 'IST' : zone);
export function dayTime(ms: number, zone?: string) {
    return new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', timeZone: zone }).format(ms);
}
// Round length in words: "every hour", "every 2 hours", "every 30 minutes"
export function every(minutes: number) {
    if (minutes === 60) return 'every hour';
    return minutes % 60 === 0 ? `every ${minutes / 60} hours` : `every ${minutes} minutes`;
}
// How long winners stay featured: "an hour", "2 hours", "30 minutes"
export function lasting(minutes: number) {
    if (minutes === 60) return 'an hour';
    return minutes % 60 === 0 ? `${minutes / 60} hours` : `${minutes} minutes`;
}
const capital = (s: string) => s[0].toUpperCase() + s.slice(1);
// The one-line pitch used on the home page and the leaderboard
export function pitch(minutes: number, spots: number, minimum: string, where = 'here') {
    return `${capital(every(minutes))}, the ${spots} highest bids get featured ${where}. Bids start at ${minimum} and only winners pay.`;
}
// "12:20 to 12:40 PM IST"
export function span(from: number, to: number, zone?: string) {
    return `${clockTime(from, zone)} to ${clockTime(to, zone)} ${zoneName(zone)}`;
}
