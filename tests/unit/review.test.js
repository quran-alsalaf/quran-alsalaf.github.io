// ختمة المراجعة (٢٠٢٦-١٢-٠٩، الجلسة ٢ب): التقسيم بوحدات المصحف وبالمدة في الاتجاهين، والإتمام والختم، والتعديل،
// و«ابدأ ختمة مراجعة جديدة» — src/lib/review.js
import { beforeEach, describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import * as R from '../../src/lib/review.js';
import * as H from '../../src/lib/hifz.js';
import * as K from '../../src/lib/khatma.js';

const load = (f) => JSON.parse(readFileSync(`public/data/${f}.json`, 'utf8'));
const Q = { ...load('quran'), qcf: load('qcf4') };
const at = (s, a) => Q.verses.findIndex((v) => v.s === s && v.a === a);
const last = (s) => at(s, Q.suras[s - 1].count);
const LAST = Q.verses.length - 1;
const label = (v) => `${Q.verses[v].s}:${Q.verses[v].a}`;
const span = (c) => [label(c.ranges[0][0]), label(c.ranges.at(-1)[1])];

beforeEach(() => localStorage.clear());

// من الناس إلى الملك
const nasToMulk = { dir: 'reverse', start: at(114, 1), end: last(67) };

describe('التقسيم بوحدات المصحف', () => {
  it('من الناس إلى الملك، جزء كل يوم: جزء عمّ ثم تبارك، وكل جزء من أوله', () => {
    const k = R.startReview(Q, { ...nasToMulk, mode: 'unit', unit: 'juz' }, '2026-12-09');
    const chunks = R.reviewChunks(Q, k);
    expect(chunks.map((c) => c.unit)).toEqual(['الجزء ٣٠', 'الجزء ٢٩']);
    expect(span(chunks[0])).toEqual(['78:1', '114:6']);
    expect(span(chunks[1])).toEqual(['67:1', '77:50']);
    expect(R.reviewState(Q, k, '2026-12-09')).toMatchObject({ index: 1, total: 2, percent: 0 });
  });

  it('المتقدم: من أول المصحف، ولا يُراجَع من الوحدة إلا ما في الخطة', () => {
    const k = R.startReview(Q, { dir: 'forward', start: 0, end: at(2, 100), mode: 'unit', unit: 'hizb' }, '2026-12-09');
    const chunks = R.reviewChunks(Q, k);
    expect(chunks[0].unit).toBe('الحزب ١');
    expect(label(chunks[0].ranges[0][0])).toBe('1:1');
    expect(label(chunks.at(-1).ranges.at(-1)[1])).toBe('2:100');
  });

  it('الوحدات: ربع حزب، وحزب، وجزء، وجزءان، و٣ أجزاء', () => {
    expect(R.REVIEW_UNITS.map((u) => R.UNIT_NAMES[u])).toEqual(['ربع حزب', 'حزب', 'جزء', 'جزءان', '٣ أجزاء']);
    const k = { dir: 'forward', mode: 'unit', unit: 'juz3', left: [[0, LAST]] };
    const chunks = R.reviewChunks(Q, k);
    expect(chunks).toHaveLength(10);
    expect(chunks[0].unit).toBe('الأجزاء ١–٣');
    expect(chunks.at(-1).unit).toBe('الأجزاء ٢٨–٣٠');
  });
});

describe('التقسيم بالمدة', () => {
  it('المحفوظ على الأيام بالتساوي بالأسطر، في عددها أو أقل، وكل يوم ينتهي عند نهاية آية', () => {
    const k = R.startReview(Q, { ...nasToMulk, mode: 'days', days: 7 }, '2026-12-09');
    const chunks = R.reviewChunks(Q, k);
    expect(chunks.length).toBeLessThanOrEqual(7);
    expect(chunks.length).toBeGreaterThanOrEqual(6);
    // تغطي الخطة كلها مرة واحدة
    const covered = chunks.flatMap((c) => c.ranges).reduce((s, [a, b]) => s + b - a + 1, 0);
    expect(covered).toBe(last(114) - at(67, 1) + 1);
    // العكسي: أول ما يُراجَع آخر المصحف
    expect(label(chunks[0].ranges[0][1])).toBe('114:6');
  });

  it('المصحف كله في ٣٠ يوما: نحو جزء كل يوم', () => {
    const k = R.startReview(Q, { dir: 'forward', start: 0, end: LAST, mode: 'days', days: 30 }, '2026-12-09');
    expect(R.reviewChunks(Q, k).length).toBeLessThanOrEqual(30);
    expect(Math.round(k.lines / 15)).toBeGreaterThanOrEqual(19);
    expect(Math.round(k.lines / 15)).toBeLessThanOrEqual(21);
  });

  it('المعاينة قبل الإنشاء: عدد المراجعات', () => {
    expect(R.previewReview(Q, { ...nasToMulk, mode: 'unit', unit: 'juz' })).toEqual({ count: 2, lines: null });
    expect(R.previewReview(Q, { ...nasToMulk, mode: 'days', days: 1 }).count).toBe(1);
  });
});

describe('الإتمام والختم والتعديل', () => {
  it('إتمام مراجعة اليوم ينقلها إلى التالية، وآخرها يختم ويزيد العدد', () => {
    R.startReview(Q, { ...nasToMulk, mode: 'unit', unit: 'juz' }, '2026-12-09');
    expect(R.completeReviewDay(Q, '2026-12-09')).toBe('next');
    let k = R.readReview();
    expect(k).toMatchObject({ done: 1, lastDone: '2026-12-09', finished: null });
    expect(R.reviewChunks(Q, k).map((c) => c.unit)).toEqual(['الجزء ٢٩']);
    expect(R.reviewState(Q, k, '2026-12-09')).toMatchObject({ index: 2, total: 2, doneToday: true });
    expect(R.completeReviewDay(Q, '2026-12-10')).toBe('finished');
    k = R.readReview();
    expect(k.finished).toBe('2026-12-10');
    expect(K.readDoneCount('review')).toBe(1);
    expect(R.reviewState(Q, k, '2026-12-10')).toMatchObject({ finished: true, percent: 100 });
  });

  it('«ابدأ ختمة مراجعة جديدة»: الإعدادات نفسها من أولها، ويبقى العدد', () => {
    R.startReview(Q, { ...nasToMulk, mode: 'unit', unit: 'juz', reminder: '20:00' }, '2026-12-09');
    R.completeReviewDay(Q, '2026-12-09');
    R.completeReviewDay(Q, '2026-12-10');
    R.restartReview(Q, '2026-12-11');
    const k = R.readReview();
    expect(k).toMatchObject({ ...nasToMulk, mode: 'unit', unit: 'juz', reminder: '20:00', done: 0, finished: null, planStart: '2026-12-11' });
    expect(R.reviewChunks(Q, k)).toHaveLength(2);
    expect(K.readDoneCount('review')).toBe(1);
  });

  it('التعديل: على ما بقي، بالطريقة الجديدة، ومن الغد إن راجع اليوم', () => {
    R.startReview(Q, { ...nasToMulk, mode: 'unit', unit: 'juz' }, '2026-12-09');
    R.completeReviewDay(Q, '2026-12-09');
    R.editReview(Q, { mode: 'unit', unit: 'hizb' }, '2026-12-09');
    let k = R.readReview();
    expect(k).toMatchObject({ unit: 'hizb', doneBefore: 1, done: 0, planStart: '2026-12-10' });
    expect(R.reviewChunks(Q, k).map((c) => c.unit)).toEqual(['الحزب ٥٨', 'الحزب ٥٧']);
    R.editReview(Q, { mode: 'days', days: 5 }, '2026-12-10');
    k = R.readReview();
    expect(k.mode).toBe('days');
    expect(R.reviewChunks(Q, k).length).toBeLessThanOrEqual(5);
    expect(R.reviewState(Q, k, '2026-12-10').index).toBe(2);
  });

  it('التأخر بالإنجاز لا بالتاريخ', () => {
    R.startReview(Q, { ...nasToMulk, mode: 'days', days: 7 }, '2026-12-09');
    expect(R.reviewState(Q, R.readReview(), '2026-12-11').behind).toBe(2);
  });

  it('طرح المقادير', () => {
    expect(R.subtractRanges([[0, 10], [20, 30]], [[5, 22]])).toEqual([[0, 4], [23, 30]]);
    expect(R.subtractRanges([[0, 10]], [[0, 10]])).toEqual([]);
  });

  it('تجتمع مع ختمة الورد، وحذفها لا يمس غيرها', () => {
    K.startWird('days', 30, '2026-12-09');
    R.startReview(Q, { ...nasToMulk, mode: 'unit', unit: 'juz' }, '2026-12-09');
    expect(K.readKhatmas().map((x) => x.type)).toEqual(['wird', 'review']);
    R.removeReview();
    expect(K.readKhatmas().map((x) => x.type)).toEqual(['wird']);
    expect(H.readHifz()).toBe(null);
  });
});
