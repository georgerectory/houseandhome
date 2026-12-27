// save.js - numbers to take away, as a file any spreadsheet opens.
/** A cell that begins like a sum is given an apostrophe, so what somebody
 *  typed as a shop's name can never run as one. */
const cell = (v) => { let s = String(v ?? ''); if (/^[=+@\t\r]/.test(s) || /^-\D/.test(s)) s = `'${s}`; return /[",\n]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s; };
export const csv = (rows) => rows.map((r) => r.map(cell).join(',')).join('\r\n');
export function save(name, rows) { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([`\ufeff${csv(rows)}`], { type: 'text/csv;charset=utf-8' })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); }
