// نسخة النشر (٢٠٢٦-١٢-١٤): رقم نسخة واحد في package.json تأخذه أندرويد، وعلامة لكل نسخة، ومفتاح الرفع خارج المستودع
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { execSync } from 'node:child_process';
import { checkTag, parseVersion, readVersion, tagFor, versionCode } from '../../scripts/release/version.mjs';

const read = (f) => readFileSync(f, 'utf8');

describe('رقم النسخة', () => {
  it('يفكّ الرقم بصيغة 1.2.3 ويرفض غيرها', () => {
    expect(parseVersion('1.2.3')).toEqual({ major: 1, minor: 2, patch: 3 });
    for (const bad of ['1.0', '1.0.0-beta', 'v1.0.0', '', '0.1.0', '1.100.0', '1.0.100']) {
      expect(() => parseVersion(bad), bad).toThrow();
    }
  });

  it('الرقم الداخلي لأندرويد يكبر مع كل نسخة', () => {
    expect(versionCode('1.0.0')).toBe(10000);
    expect(versionCode('1.0.1')).toBe(10001);
    expect(versionCode('1.2.3')).toBe(10203);
    expect(versionCode('2.0.0')).toBe(20000);
    const order = ['1.0.0', '1.0.1', '1.0.99', '1.1.0', '1.99.99', '2.0.0'];
    const codes = order.map(versionCode);
    expect([...codes].sort((a, b) => a - b)).toEqual(codes);
    expect(new Set(codes).size).toBe(codes.length);
  });

  it('العلامة تطابق الرقم وحده', () => {
    expect(tagFor('1.0.0')).toBe('v1.0.0');
    expect(() => checkTag('v1.0.0', '1.0.0')).not.toThrow();
    for (const bad of ['v1.0.1', '1.0.0', 'v1.0', 'android-test']) expect(() => checkTag(bad, '1.0.0'), bad).toThrow();
  });

  it('رقم package.json صالح، وأول نسخة منشورة 1.0.0', () => {
    expect(() => parseVersion(readVersion())).not.toThrow();
    expect(readVersion()).toBe('1.0.0');
    expect(JSON.parse(read('package-lock.json')).version).toBe(readVersion());
  });

  it('أندرويد تأخذ الرقم من package.json بالمعادلة نفسها', () => {
    const gradle = read('android/app/build.gradle');
    expect(gradle).toContain("parse(file('../../package.json')).version");
    expect(gradle).toContain('appVersionParts[0] * 10000 + appVersionParts[1] * 100 + appVersionParts[2]');
    expect(gradle).toMatch(/versionCode appVersionCode\b/);
    expect(gradle).toMatch(/versionName appVersion\b/);
    expect(gradle).not.toMatch(/versionCode \d/);
  });
});

describe('مفتاح الرفع', () => {
  it('لا مفتاح في المستودع غير مفتاح التجربة', () => {
    const tracked = execSync("git ls-files '*.jks' '*.keystore' '*.p12' '*.pem'", { encoding: 'utf8' }).trim().split('\n');
    expect(tracked).toEqual(['android/app/test-signing.keystore']);
    expect(read('android/.gitignore')).toMatch(/^\*\.jks$/m);
  });

  it('أندرويد توقّع نسخة النشر بالمفتاح من الإعدادات المشفّرة، لا من ملف في المستودع', () => {
    const gradle = read('android/app/build.gradle');
    expect(gradle).toContain("System.getenv('ANDROID_UPLOAD_KEYSTORE')");
    expect(gradle).toContain("System.getenv('ANDROID_UPLOAD_PASSWORD')");
    expect(gradle).toMatch(/release \{\s*if \(uploadKeystore && uploadPassword\) signingConfig signingConfigs\.upload/);
  });

  it('بصمته العامة محفوظة ليتحقق منها سير العمل', () => {
    expect(read('store/upload-key-sha256.txt').trim()).toMatch(/^([0-9A-F]{2}:){31}[0-9A-F]{2}$/);
  });
});

describe('سير عمل النشر', () => {
  const wf = read('.github/workflows/release.yml');

  it('يعمل بعلامة v، ويتأكد أنها على main وتطابق الرقم', () => {
    expect(wf).toMatch(/tags: \['v\*'\]/);
    expect(wf).toContain('node scripts/release/version.mjs check "${GITHUB_REF_NAME}"');
    expect(wf).toContain('git merge-base --is-ancestor "$GITHUB_SHA" origin/main');
  });

  it('يرفض نسخة العلامة بلا مفتاح الرفع أو بمفتاح غيره', () => {
    expect(wf).toContain('secrets.ANDROID_UPLOAD_KEYSTORE_BASE64');
    expect(wf).toContain('store/upload-key-sha256.txt');
    expect(wf).toContain('jarsigner -verify');
    expect(wf).toMatch(/elif \[ "\$IS_TAG" = "true" \]; then\s*echo "::error::مفتاح الرفع غير موجود/);
  });

  it('يرفع إلى الاختبار المغلق فقط، لا إلى النشر العام', () => {
    expect(wf).toContain('track: alpha');
    expect(wf).not.toMatch(/track: production/);
    expect(wf).toContain("packageName: com.quranalsalaf.app");
  });

  it('يرفعه مسودة، فلا يفشل أول رفع ولا يُنشر إلا بيد صاحب المشروع', () => {
    expect(wf).toContain('status: draft');
    expect(wf).not.toContain('status: completed');
  });

  it('سجلّ النشر فيه النسخة الحالية', () => {
    expect(read('store/RELEASES.md')).toContain(`| ${readVersion()} | \`${tagFor(readVersion())}\``);
  });
});

describe('أداة رقم النسخة من أي مجلد', () => {
  it('تقرأ package.json من جذر المستودع ولو شُغّلت من android/ (كما في سير العمل)', () => {
    const run = (args) => execSync(`node ../scripts/release/version.mjs ${args}`, { cwd: 'android', encoding: 'utf8' }).trim();
    expect(run('')).toBe(readVersion());
    expect(run('code')).toBe(String(versionCode(readVersion())));
    expect(run(`check v${readVersion()}`)).toContain('تطابق');
  });
});
