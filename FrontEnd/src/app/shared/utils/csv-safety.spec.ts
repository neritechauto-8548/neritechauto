import { csvCell } from './csv-safety';

describe('csvCell', () => {
  it('quotes cells and doubles embedded quotes', () => {
    expect(csvCell('Serviço "especial"')).toBe('"Serviço ""especial"""');
  });

  it('neutralizes formulas after leading whitespace and control characters', () => {
    for (const value of ['=1+1', ' +SUM(A1:A2)', '\t@SUM(1,2)', '\r-1+2']) {
      expect(csvCell(value).startsWith('"\'')).toBeTrue();
    }
  });

  it('keeps numeric negatives numeric', () => {
    expect(csvCell(-12.5)).toBe('"-12.5"');
  });

  it('keeps nulls as empty cells', () => {
    expect(csvCell(null)).toBe('""');
  });
});
