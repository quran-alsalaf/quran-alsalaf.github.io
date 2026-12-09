// أنواع الختمات وقواعد اجتماعها (شاشة «ختمة جديدة»، ٢٠٢٦-١٢-٠٩) — src/lib/khatmaTypes.js
import { describe, expect, it } from 'vitest';
import { KHATMA_TYPES, READY, availability, canAdd, choices, conflictsWith } from '../../src/lib/khatmaTypes.js';

const k = (type, finished = null) => ({ type, finished });
const ok = (type, list) => availability(type, list).ok;

describe('قواعد الاجتماع', () => {
  it('خمس ختمات، وكلها جاهزة الآن بهذا الترتيب', () => {
    expect(KHATMA_TYPES).toEqual(['wird', 'hifz', 'hifzTadabbur', 'tadabbur', 'review']);
    expect(READY).toEqual(['wird', 'hifz', 'hifzTadabbur', 'tadabbur', 'review']);
  });

  it('الورد يجتمع مع كل الختمات، وكلها تجتمع معه', () => {
    expect(conflictsWith('wird')).toEqual([]);
    for (const t of KHATMA_TYPES.filter((t) => t !== 'wird')) {
      expect(ok('wird', [k(t)])).toBe(true);
      expect(ok(t, [k('wird')])).toBe(true);
    }
  });

  it('الحفظ لا يجتمع مع «الحفظ والتدبر» ولا مع المراجعة، في الاتجاهين', () => {
    expect(conflictsWith('hifz').sort()).toEqual(['hifzTadabbur', 'review']);
    expect(ok('hifz', [k('hifzTadabbur')])).toBe(false);
    expect(ok('hifzTadabbur', [k('hifz')])).toBe(false);
    expect(ok('hifz', [k('review')])).toBe(false);
    expect(ok('review', [k('hifz')])).toBe(false);
  });

  it('التدبر لا يجتمع مع «الحفظ والتدبر»، ويجتمع مع الحفظ', () => {
    expect(ok('tadabbur', [k('hifzTadabbur')])).toBe(false);
    expect(ok('hifzTadabbur', [k('tadabbur')])).toBe(false);
    expect(ok('tadabbur', [k('hifz')])).toBe(true);
    expect(ok('hifz', [k('tadabbur')])).toBe(true);
  });

  it('«الحفظ والتدبر» تجتمع مع المراجعة', () => {
    expect(ok('review', [k('hifzTadabbur')])).toBe(true);
    expect(ok('hifzTadabbur', [k('review')])).toBe(true);
  });

  it('من كل نوع ختمة واحدة، ولو مختومة (تبقى حتى «ابدأ ختمة جديدة»)', () => {
    expect(availability('wird', [k('wird')])).toEqual({ ok: false, reason: 'عندك ختمة الورد، ومن كل ختمة واحدة' });
    expect(ok('hifz', [k('hifz', '2026-12-01')])).toBe(false);
  });

  it('الختمة المختومة لا تمنع ما يتعارض معها: من ختم الحفظ يبدأ المراجعة', () => {
    expect(ok('review', [k('hifz', '2026-12-01')])).toBe(true);
  });

  it('سبب المنع يذكر الختمة القائمة', () => {
    expect(availability('review', [k('hifz')]).reason).toBe('عندك ختمة حفظ، وفيها مراجعة المحفوظ');
    expect(availability('hifz', [k('review')]).reason).toBe('عندك ختمة مراجعة، وفي ختمة الحفظ مراجعة المحفوظ');
    expect(availability('hifz', [k('hifzTadabbur')]).reason).toBe('عندك ختمة الحفظ والتدبر، وفيها الحفظ');
    expect(availability('tadabbur', [k('hifzTadabbur')]).reason).toBe('عندك ختمة الحفظ والتدبر، وفيها التدبر');
    expect(availability('wird', []).reason).toBe(null);
  });
});

describe('الشاشة وزرّ «إضافة ختمة»', () => {
  it('بلا ختمة: الجاهزة كلها متاحة', () => {
    expect(choices([])).toEqual([
      { type: 'wird', ok: true, reason: null },
      { type: 'hifz', ok: true, reason: null },
      { type: 'hifzTadabbur', ok: true, reason: null },
      { type: 'tadabbur', ok: true, reason: null },
      { type: 'review', ok: true, reason: null },
    ]);
    expect(canAdd([])).toBe(true);
  });

  it('مع ختمة ورد: الحفظ و«الحفظ والتدبر» والتدبر والمراجعة متاحة، ومع الورد والحفظ والتدبر لا زرّ (المراجعة لا تجتمع مع الحفظ)', () => {
    expect(choices([k('wird')]).map((c) => c.ok)).toEqual([false, true, true, true, true]);
    // «الحفظ والتدبر» لا تجتمع مع الحفظ ولا التدبر، وتجتمع مع المراجعة
    expect(choices([k('hifz')]).find((c) => c.type === 'hifzTadabbur').ok).toBe(false);
    expect(choices([k('tadabbur')]).find((c) => c.type === 'hifzTadabbur').ok).toBe(false);
    expect(choices([k('review')]).find((c) => c.type === 'hifzTadabbur').ok).toBe(true);
    expect(canAdd([k('wird'), k('hifzTadabbur'), k('review')])).toBe(false);
    expect(canAdd([k('wird')])).toBe(true);
    expect(canAdd([k('wird'), k('hifz')])).toBe(true);
    expect(canAdd([k('wird'), k('hifz'), k('tadabbur')])).toBe(false);
    expect(canAdd([k('wird'), k('review'), k('tadabbur')])).toBe(false);
    expect(canAdd([k('review')])).toBe(true);
  });

  it('بالأنواع الخمسة: ورد وحفظ ⇐ يبقى التدبر وحده', () => {
    const list = [k('wird'), k('hifz')];
    expect(choices(list, KHATMA_TYPES).filter((c) => c.ok).map((c) => c.type)).toEqual(['tadabbur']);
    expect(canAdd([...list, k('tadabbur')], KHATMA_TYPES)).toBe(false);
  });
});
