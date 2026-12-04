/**
 * @jest-environment node
 */
import { yearFromTagDate } from '@/utils/tagYear';

describe('yearFromTagDate', () => {
  it('takes the year of the usual date tags, whatever the time zone', () => {
    expect(yearFromTagDate('1948-01-01')).toBe('1948');
    expect(yearFromTagDate('1948')).toBe('1948');
    expect(yearFromTagDate('2004-03-15T00:00:00Z')).toBe('2004');
    expect(yearFromTagDate('15/03/2004')).toBe('2004');
  });

  it('is empty without a year', () => {
    expect(yearFromTagDate('')).toBe('');
    expect(yearFromTagDate(undefined)).toBe('');
    expect(yearFromTagDate('unknown')).toBe('');
  });
});
