// سجل العمل بالآيات (٢٠٢٦-١٢-٠٩، الجلسة ٤ب): هوية التوجيه بنصه، ومصدر التسجيل بآيات حفص (وفي ورش)، والإضافة
// والتعديل والحذف والتراجع، والسجل مرتبًا بالسور، وتنبيه اليوم، والنسخة الاحتياطية
import { beforeEach, describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import * as A from '../../src/lib/amal.js';
import { buildBackup, parseBackup, restoreBackup, summarizeBackup, backupText } from '../../src/lib/backup.js';

const load = (f) => JSON.parse(readFileSync(`public/data/${f}.json`, 'utf8'));
const H = { ...load('quran'), memos: load('memos') };
const W = { ...load('warsh/quran'), memos: load('warsh/memos') };
const at = (Q, s, a) => Q.verses.findIndex((v) => v.s === s && v.a === a);
const DAY = '2026-12-09';

beforeEach(() => localStorage.clear());

describe('هوية التوجيه', () => {
  it('لا تتغيّر بالتشكيل والعلامات والمسافات، وتتغيّر بتغيّر الكلام', () => {
    const t = 'داوِم على حمد الله تعالى في كل حين، ﴿الْحَمْدُ لِلَّهِ (٢)﴾.';
    expect(A.amalKey('داوم على  حمد الله تعالى في كل حين ﴿الحمد لله﴾')).toBe(A.amalKey(t));
    expect(A.amalKey('داوم على شكر الله تعالى في كل حين')).not.toBe(A.amalKey(t));
  });

  it('لكل توجيه في المحتوى هوية لا يشاركه فيها غيره', () => {
    const keys = new Set(H.memos.actions.map((a) => A.amalKey(a.t)));
    expect(keys.size).toBe(H.memos.actions.length);
  });
});

describe('مصدر التسجيل', () => {
  it('حفص: آيات التوجيه كما هي', () => {
    const a = H.memos.actions[0];
    expect(A.amalSource(H, a)).toEqual({ key: A.amalKey(a.t), t: a.t, v: a.v });
  });

  it('ورش: آيات حفص نفسها، والتوجيه نفسه، فيلتقي تسجيل الروايتين', () => {
    for (const i of [0, 1, 100, 2000, 5000]) {
      const h = A.amalSource(H, H.memos.actions[i]);
      const w = A.amalSource(W, W.memos.actions[i]);
      expect(w.key).toBe(h.key);
      expect(w.v[0]).toBe(h.v[0]);
    }
    // أول الفاتحة: «الحمد لله» بلا بسملة حفص
    expect(A.amalSource(W, W.memos.actions[0]).v).toEqual([at(H, 1, 2), at(H, 1, 3), at(H, 1, 4)]);
  });
});

describe('الإضافة والتعديل والحذف', () => {
  const src = A.amalSource(H, H.memos.actions[0]);
  it('تسجيل بتاريخه و«كيف عملت به؟»، وأكثر من تسجيل للتوجيه', () => {
    const r = A.addAmal(src, '  حمدت الله  ', DAY);
    expect(r).toMatchObject({ key: src.key, at: DAY, how: 'حمدت الله', t: src.t, v: src.v });
    A.addAmal(src, '', '2026-12-10');
    const list = A.readAmal();
    expect(A.amalOf(list, src.key).map((x) => x.at)).toEqual([DAY, '2026-12-10']);
    expect(new Set(list.map((x) => x.id)).size).toBe(2);
  });

  it('التعديل والحذف والتراجع', () => {
    const r = A.addAmal(src, 'أ', DAY);
    A.updateAmal(r.id, 'ب');
    expect(A.readAmal()[0].how).toBe('ب');
    const snap = A.readAmal();
    A.removeAmal(r.id);
    expect(A.readAmal()).toEqual([]);
    expect(localStorage.getItem(A.AMAL_KEY)).toBeNull();
    A.restoreAmal(snap);
    expect(A.readAmal()).toEqual(snap);
  });

  it('النص الطويل يُقصّ، والتالف في التخزين يُتجاهل', () => {
    A.addAmal(src, 'ا'.repeat(A.MAX_HOW + 50), DAY);
    expect(A.readAmal()[0].how.length).toBe(A.MAX_HOW);
    localStorage.setItem(A.AMAL_KEY, JSON.stringify([{ id: 'x' }, ...A.readAmal()]));
    expect(A.readAmal()).toHaveLength(1);
    localStorage.setItem(A.AMAL_KEY, '{');
    expect(A.readAmal()).toEqual([]);
  });

  it('تنبيه اليوم: أفيه تسجيل اليوم لأحد توجيهات المقدار؟', () => {
    A.addAmal(src, '', '2026-12-08');
    const list = A.readAmal();
    expect(A.doneTodayFor(list, [src.key], DAY)).toBe(false);
    expect(A.doneTodayFor(list, [src.key], '2026-12-08')).toBe(true);
    expect(A.doneTodayFor(list, ['other'], '2026-12-08')).toBe(false);
  });
});

describe('السجل مرتبًا بالسور', () => {
  it('بترتيب المصحف، والتوجيه الواحد بتسجيلاته معًا، وبآخر نص سُجّل له', () => {
    const baqara = H.memos.actions.find((a) => H.verses[a.v[0]].s === 2);
    const fatiha = H.memos.actions[0];
    A.addAmal(A.amalSource(H, baqara), '', DAY);
    A.addAmal(A.amalSource(H, fatiha), '', DAY);
    A.addAmal({ ...A.amalSource(H, baqara), t: 'نص معدّل' }, 'ثانية', '2026-12-10');
    const log = A.amalLog(H, A.readAmal());
    expect(log.map((g) => g.sura)).toEqual([1, 2]);
    expect(log[1].items).toHaveLength(1);
    expect(log[1].items[0].t).toBe('نص معدّل');
    expect(log[1].items[0].records.map((r) => r.how)).toEqual(['', 'ثانية']);
    expect(log[0].items[0].shown).toEqual(fatiha.v);
  });

  it('في ورش: الآيات بترقيم ورش', () => {
    A.addAmal(A.amalSource(H, H.memos.actions[0]), '', DAY);
    const [g] = A.amalLog(W, A.readAmal());
    expect(g.sura).toBe(1);
    expect(g.items[0].shown).toEqual(W.memos.actions[0].v);
  });
});

describe('النسخة الاحتياطية', () => {
  it('تدخلها التسجيلات وتُستعاد، وفي الملخّص سطرها لمن سجّل شيئًا', () => {
    A.addAmal(A.amalSource(H, H.memos.actions[0]), 'حمدت الله', DAY);
    A.addAmal(A.amalSource(H, H.memos.actions[1]), '', DAY);
    const backup = buildBackup();
    expect(backup.data['hq.amal']).toHaveLength(2);
    expect(summarizeBackup(backup).lines.at(-1)).toBe('عملان في سجل العمل');
    const parsed = parseBackup(backupText(backup));
    expect(parsed.ok).toBe(true);
    localStorage.clear();
    expect(restoreBackup(parsed.backup)).toBe(true);
    expect(A.readAmal()).toHaveLength(2);
    expect(A.readAmal()[0].how).toBe('حمدت الله');
  });

  it('بلا تسجيلات: لا سطر لها، والنسخة التالفة القيمة مرفوضة', () => {
    expect(summarizeBackup(buildBackup()).lines).toEqual(['لا علامات', 'لا ملاحظات', 'لا ختمات']);
    const bad = JSON.stringify({ app: 'quran-alsalaf', version: 1, created: new Date().toISOString(), data: { 'hq.amal': 'x' } });
    expect(parseBackup(bad).ok).toBe(false);
  });
});
