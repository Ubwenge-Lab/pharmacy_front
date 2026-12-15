import { buildConsultPayload, summarizeConsult, validateConsult } from '@/lib/consultation';

describe('consultation form', () => {
  it('requires a diagnosis and keeps optional fields out of the payload when empty', () => {
    expect(validateConsult({ diagnosis: '  ', findings: '', notes: '' }).diagnosis).toMatch(/Enter the diagnosis/);
    expect(validateConsult({ diagnosis: 'ab', findings: '', notes: '' }).diagnosis).toMatch(/too short/);
    expect(validateConsult({ diagnosis: 'Acute pharyngitis', findings: '', notes: '' })).toEqual({});
    expect(buildConsultPayload({ diagnosis: ' Acute pharyngitis ', findings: '', notes: '' })).toEqual({
      diagnosisSummary: 'Acute pharyngitis',
    });
  });

  it('maps findings to doctorRecommendations and trims notes', () => {
    expect(buildConsultPayload({ diagnosis: 'Malaria', findings: ' Rest and fluids ', notes: ' Review in 3 days ' })).toEqual({
      diagnosisSummary: 'Malaria',
      doctorRecommendations: 'Rest and fluids',
      notes: 'Review in 3 days',
    });
  });

  it('flags over-long text', () => {
    const long = 'x'.repeat(2001);
    const errors = validateConsult({ diagnosis: 'ok fine', findings: long, notes: long });
    expect(errors.findings).toBeDefined();
    expect(errors.notes).toBeDefined();
  });
});

describe('summarizeConsult', () => {
  it('summarises an insured invoice and its claim', () => {
    const summary = summarizeConsult({
      invoice: { id: '1eaf4338-e1ec-4bff-a11f-9421214c5401', totalAmount: '13000', insuranceCovered: true },
      billing: { totalAmount: 13000, insuranceCoverage: { percentage: 80, amount: 10400 }, patientOwes: 2600 },
    });
    expect(summary).toMatchObject({ invoiceRef: '1EAF4338', total: 13000, insuranceAmount: 10400, patientOwes: 2600 });
    expect(summary.claimLine).toContain('10,400');
  });

  it('says no claim was raised for a cash patient', () => {
    const summary = summarizeConsult({
      invoice: { id: 'abc12345-0000', insuranceCovered: false },
      billing: { totalAmount: 13000, insuranceCoverage: { percentage: 0, amount: 0 }, patientOwes: 13000 },
    });
    expect(summary.patientOwes).toBe(13000);
    expect(summary.claimLine).toMatch(/No insurance cover/);
  });

  it('survives an empty response', () => {
    expect(summarizeConsult(null)).toMatchObject({ total: 0, patientOwes: 0, invoiceRef: 'not returned' });
  });
});
