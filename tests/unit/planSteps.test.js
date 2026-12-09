// خطوات نموذج إنشاء الختمة (تنسيق تبويب الختمة، الجزء ٢): قائمة الخطوات بحسب ما يظهر منها، و«التالي» و«رجوع»،
// والرجوع إلى الملخص، والخطوة التي تغيّر ما بعدها — src/lib/planSteps.js
import { describe, expect, it } from 'vitest';
import { nextLabel, nextStep, planSteps, prevStep } from '../../src/lib/planSteps.js';

describe('قائمة الخطوات', () => {
  // النوع يُختار قبل الخطوات في شاشة «ختمة جديدة» (٢٠٢٦-١٢-٠٩)، فلا خطوة له
  it('ختمة الورد: الطريقة ثم العدد ثم التذكير ثم الملخص', () => {
    expect(planSteps('wird')).toEqual(['mode', 'count', 'reminder', 'summary']);
  });
  it('ختمة الحفظ: الاتجاه ثم البداية والنهاية ثم طريقة التحديد ثم الحفظ اليومي ثم المراجعتان ثم التذكير ثم الملخص', () => {
    expect(planSteps('hifz')).toEqual(['dir', 'range', 'mode', 'lines', 'near', 'far', 'reminder', 'summary']);
  });
  it('بلا التذكير في الموقع', () => {
    expect(planSteps('wird', { withReminder: false })).toEqual(['mode', 'count', 'summary']);
    expect(planSteps('hifz', { withReminder: false })).toEqual(['dir', 'range', 'mode', 'lines', 'near', 'far', 'summary']);
  });
});

describe('التنقّل', () => {
  const steps = planSteps('hifz');

  it('«التالي» إلى الخطوة التي بعدها، و«رجوع» إلى التي قبلها، وفي الأولى null (إلغاء)', () => {
    expect(nextStep(steps, 'dir')).toEqual({ step: 'range', fromSummary: false });
    expect(nextStep(steps, 'reminder')).toEqual({ step: 'summary', fromSummary: false });
    expect(prevStep(steps, 'range')).toBe('dir');
    expect(prevStep(steps, 'dir')).toBe(null);
  });

  it('من الملخص: الخطوة تعود إليه مباشرة', () => {
    expect(nextStep(steps, 'lines', { fromSummary: true })).toEqual({ step: 'summary', fromSummary: false });
    expect(nextStep(steps, 'dir', { fromSummary: true })).toEqual({ step: 'summary', fromSummary: false });
    expect(nextLabel(steps, 'lines', { fromSummary: true })).toBe('العودة إلى الملخص');
    expect(nextLabel(steps, 'lines')).toBe('التالي');
  });

  it('من الملخص: تغيير الاتجاه يمرّ بالبداية والنهاية ثم يعود إلى الملخص', () => {
    expect(nextLabel(steps, 'dir', { fromSummary: true, reset: true })).toBe('التالي');
    const after = nextStep(steps, 'dir', { fromSummary: true, reset: true });
    expect(after).toEqual({ step: 'range', fromSummary: true });
    expect(nextLabel(steps, 'range', { fromSummary: true })).toBe('العودة إلى الملخص');
    expect(nextStep(steps, 'range', after)).toEqual({ step: 'summary', fromSummary: false });
  });

  it('من الملخص: تغيير طريقة الحفظ يمرّ بالحفظ اليومي ثم يعود إلى الملخص', () => {
    expect(nextStep(steps, 'mode', { fromSummary: true, reset: true })).toEqual({ step: 'lines', fromSummary: true });
    expect(nextStep(steps, 'lines', { fromSummary: true })).toEqual({ step: 'summary', fromSummary: false });
  });

  it('من الملخص: تغيير طريقة الورد يمرّ بالعدد ثم يعود إلى الملخص', () => {
    const wird = planSteps('wird', { withReminder: false });
    expect(nextStep(wird, 'mode', { fromSummary: true, reset: true })).toEqual({ step: 'count', fromSummary: true });
    expect(nextStep(wird, 'count', { fromSummary: true })).toEqual({ step: 'summary', fromSummary: false });
  });

  it('خطوة تغيّر ما بعدها بلا ملخص: «التالي» عادي', () => {
    expect(nextStep(steps, 'dir', { reset: true })).toEqual({ step: 'range', fromSummary: false });
  });
});
