import { expect, test } from 'claude-code/testing'

import { check } from './rules'

const MD = '/home/u/projects/onepay/docs/x.md'
const DA = '/home/u/tasks/2026/T_1/T_1-dev-analysis.md'

test('flags "kiểm X" and allows real compounds', async () => {
  expect(check(MD, '', 'Bước này kiểm trạng thái payment.').length).toBe(1)
  expect(check(MD, '', 'Kiểm lại log rồi kiểm DB.').length).toBe(2)
  expect(check(MD, '', 'Kiểm tra, kiểm soát, kiểm định, kiểm thử, kiểm toán đều đúng.').length).toBe(0)
})

test('flags bare "khách" and allows "khách hàng" and real compounds', async () => {
  expect(check(MD, '', 'Khách bị trừ tiền, khách thấy trang lỗi.').length).toBe(2)
  expect(check(MD, '', 'Khách hàng thanh toán, hành khách, quý khách, khách sạn, khách quan.').length).toBe(0)
  expect(check(MD, '', 'Trang trả về cho khách.').length).toBe(1)
})

test('flags em dash and arrow in markdown only, allows "như trên"', async () => {
  expect(check(MD, '', 'A — B --> C → D, như trên').length).toBe(2)
  expect(check('/p/A.java', '', 'String s = "A — B";').length).toBe(0)
})

test('existing violations do not block an unrelated edit', async () => {
  const before = 'Dòng cũ kiểm trạng thái.\nDòng khác.'
  const after = 'Dòng cũ kiểm trạng thái.\nDòng khác đã sửa.'
  expect(check(MD, before, after).length).toBe(0)
})

test('new bold is refused only in dev-analysis files', async () => {
  expect(check(DA, 'a', 'a **b**').length).toBe(1)
  expect(check(DA, 'a **b**', 'a **b** c').length).toBe(0)
  expect(check(MD, 'a', 'a **b**').length).toBe(0)
})

test('catch without logging is refused, logged or rethrown catch passes', async () => {
  const J = '/p/A.java'
  expect(check(J, '', 'try { x(); } catch (Exception e) { }').length).toBe(1)
  expect(check(J, '', 'try { x(); } catch (Exception e) { LOGGER.log(Level.SEVERE, "x", e); }').length).toBe(0)
  expect(check(J, '', 'try { x(); } catch (Exception ex) { throw new RuntimeException(ex); }').length).toBe(0)
  expect(check(J, '', 'try { x(); } catch (Exception e) { promise.fail(e); }').length).toBe(0)
})
