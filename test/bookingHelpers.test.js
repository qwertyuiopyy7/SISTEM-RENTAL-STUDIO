const test = require('node:test');
const assert = require('node:assert/strict');
const { __test } = require('../controllers/bookingController');

test('validasi tanggal menerima tanggal kalender yang sah', () => {
  assert.equal(__test.isValidDate('2026-02-28'), true);
  assert.equal(__test.isValidDate('2024-02-29'), true);
  assert.equal(__test.isValidDate('2026-02-29'), false);
  assert.equal(__test.isValidDate('2026-02-31'), false);
});

test('parser jam menerima format 24 jam yang valid', () => {
  assert.equal(__test.parseTimeToMinutes('09:00'), 540);
  assert.equal(__test.parseTimeToMinutes('23:00'), 1380);
  assert.equal(__test.parseTimeToMinutes('24:00'), null);
});

test('stok tersedia mengurangi reservasi jadwal beririsan', () => {
  assert.equal(__test.getAvailableStock(4, 3), 1);
  assert.equal(__test.getAvailableStock(4, 4), 0);
  assert.equal(__test.getAvailableStock(4, 5), 0);
});
