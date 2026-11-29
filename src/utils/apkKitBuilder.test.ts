import test from 'node:test';
import assert from 'node:assert/strict';
import {
  crc32,
  createZipBuffer,
  generateAndroidApkProjectFiles,
  sanitizeAppUrl,
} from './apkKitBuilder';

test('sanitizeAppUrl keeps valid http/https origins and blocks invalid schemes', () => {
  assert.equal(sanitizeAppUrl('https://pitchping.example.com/'), 'https://pitchping.example.com');
  assert.equal(sanitizeAppUrl('javascript:alert(1)'), 'https://pitchping.app');
  assert.equal(sanitizeAppUrl('not-a-url'), 'https://pitchping.app');
});

test('generateAndroidApkProjectFiles creates complete Gradle/Kotlin/GitHub Actions APK project', () => {
  const files = generateAndroidApkProjectFiles('https://efootball-ping.example.com/');
  const paths = files.map((f) => f.path);

  assert.ok(paths.some((p) => p.endsWith('/app/src/main/AndroidManifest.xml')));
  assert.ok(paths.some((p) => p.endsWith('/app/src/main/java/com/pitchping/efootball/MainActivity.kt')));
  assert.ok(paths.some((p) => p.endsWith('/app/build.gradle.kts')));
  assert.ok(paths.some((p) => p.endsWith('/.github/workflows/build-apk.yml')));
  assert.ok(paths.some((p) => p.endsWith('/twa-manifest.json')));

  const mainKt = files.find((f) => f.path.endsWith('MainActivity.kt'));
  assert.ok(typeof mainKt?.content === 'string');
  assert.ok(mainKt.content.includes('https://efootball-ping.example.com'));
  assert.ok(mainKt.content.includes('FLAG_KEEP_SCREEN_ON'));
});

test('createZipBuffer emits a valid PKZIP archive with local headers, central directory, and EOCD', () => {
  const files = generateAndroidApkProjectFiles('https://pitchping.example.com');
  const zip = createZipBuffer(files);
  const view = new DataView(zip.buffer, zip.byteOffset, zip.byteLength);

  // Local file header signature: PK\x03\x04
  assert.equal(view.getUint32(0, true), 0x04034b50);

  // End of central directory signature at last 22 bytes: PK\x05\x06
  const eocdOffset = zip.length - 22;
  assert.equal(view.getUint32(eocdOffset, true), 0x06054b50);
  assert.equal(view.getUint16(eocdOffset + 8, true), files.length);
  assert.equal(view.getUint16(eocdOffset + 10, true), files.length);

  // Verify CRC-32 of known standard test vector "123456789" === 0xCBF43926
  const check = crc32(new TextEncoder().encode('123456789'));
  assert.equal(check, 0xcbf43926);
});
