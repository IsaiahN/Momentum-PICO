#!/usr/bin/env node
/**
 * Builds a signed, offline WebXR APK for Momentum using the Android SDK tools
 * directly (no Gradle / Android Studio required).
 *
 * Requires: Java 21+ (JAVA_HOME), Android SDK 35+ (ANDROID_HOME or ANDROID_SDK_ROOT).
 * PICO CLI setup installs both automatically on Windows:
 *   pico-cli setup --region us --yes
 *   pico-cli doctor --fix-only primer,knowledge
 *
 * Output: releases/Momentum-PICO.apk
 */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const buildDir = path.join(root, 'android', '.build');
const releaseDir = path.join(root, 'releases');
const apkOut = path.join(releaseDir, 'Momentum-PICO.apk');
const keystore = process.env.MOMENTUM_KEYSTORE || path.join(process.env.LOCALAPPDATA || path.join(process.env.HOME, '.android'), 'momentum-release.keystore');
const storePass = process.env.MOMENTUM_STOREPASS || 'momentum2026';

const sdk = process.env.ANDROID_HOME || process.env.ANDROID_SDK_ROOT || path.join(process.env.LOCALAPPDATA, 'Android', 'Sdk');
const btDir = fs.existsSync(path.join(sdk, 'build-tools', '37.0.0'))
  ? path.join(sdk, 'build-tools', '37.0.0')
  : fs.readdirSync(path.join(sdk, 'build-tools')).sort().reverse().map(v => path.join(sdk, 'build-tools', v))[0];
const androidJar = path.join(sdk, 'platforms', 'android-35', 'android.jar');
const javaHome = process.env.JAVA_HOME || 'C:\\Users\\Admin\\.pico\\primer-cli\\jdk\\jdk-21.0.13.1+2';
const exe = (dir, name) => path.join(dir, process.platform === 'win32' ? name + (name.endsWith('.exe') || name.endsWith('.bat') ? '' : '.exe') : name);
const AAPT2 = exe(btDir, 'aapt2.exe');
const ZIPALIGN = exe(btDir, 'zipalign.exe');
const JAVA = exe(path.join(javaHome, 'bin'), 'java.exe');
const JAVAC = exe(path.join(javaHome, 'bin'), 'javac.exe');
const KEYTOOL = exe(path.join(javaHome, 'bin'), 'keytool.exe');
const JAR = exe(path.join(javaHome, 'bin'), 'jar.exe');
const d8Jar = path.join(btDir, 'lib', 'd8.jar');
const apksignerJar = path.join(btDir, 'lib', 'apksigner.jar');

function run(cmd, args, opts = {}) {
  console.log(`> ${path.basename(cmd)} ${args.join(' ')}`);
  try {
    return execFileSync(cmd, args, { stdio: 'inherit', ...opts });
  } catch (err) {
    console.error(`FAILED: ${path.basename(cmd)} exited with ${err.status}`);
    process.exit(1);
  }
}
function copyDir(src, dst) {
  fs.mkdirSync(dst, { recursive: true });
  for (const e of fs.readdirSync(src, { withFileTypes: true })) {
    const s = path.join(src, e.name), d = path.join(dst, e.name);
    if (e.isDirectory()) copyDir(s, d);
    else fs.copyFileSync(s, d);
  }
}

for (const [p, label] of [[AAPT2, 'aapt2'], [ZIPALIGN, 'zipalign'], [d8Jar, 'd8.jar'], [apksignerJar, 'apksigner.jar'], [JAVAC, 'javac'], [androidJar, 'android.jar']]) {
  if (!fs.existsSync(p)) { console.error(`Missing ${label}: ${p}`); process.exit(1); }
}

console.log('=== 1/6 Building web bundle ===');
run(process.execPath, [path.join(root, 'node_modules', 'vite', 'bin', 'vite.js'), 'build'], { cwd: root });

console.log('=== 2/6 Staging assets ===');
fs.rmSync(buildDir, { recursive: true, force: true });
fs.mkdirSync(path.join(buildDir, 'assets'), { recursive: true });
copyDir(path.join(root, 'dist'), path.join(buildDir, 'assets', 'web'));

console.log('=== 3/6 Compiling Java + DEX ===');
const classesDir = path.join(buildDir, 'classes');
fs.mkdirSync(classesDir, { recursive: true });
run(JAVAC, ['-source', '21', '-target', '21', '-cp', androidJar, '-d', classesDir,
  path.join(root, 'android', 'java', 'com', 'orbanox', 'momentum', 'MainActivity.java')]);
const dexDir = path.join(buildDir, 'dex');
fs.mkdirSync(dexDir, { recursive: true });
const classFiles = [];
(function walk(d) {
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    const p = path.join(d, e.name);
    if (e.isDirectory()) walk(p);
    else if (e.name.endsWith('.class')) classFiles.push(p);
  }
})(classesDir);
run(JAVA, ['-Xmx1024M', '-cp', d8Jar, 'com.android.tools.r8.D8', '--release', '--min-api', '29',
  '--lib', androidJar, '--output', dexDir, ...classFiles]);

console.log('=== 4/6 Linking APK ===');
const resZip = path.join(buildDir, 'res.zip');
run(AAPT2, ['compile', '--dir', path.join(root, 'android', 'res'), '-o', resZip]);
const unsigned = path.join(buildDir, 'momentum-unsigned.apk');
run(AAPT2, ['link', '--manifest', path.join(root, 'android', 'AndroidManifest.xml'),
  '-I', androidJar, '-R', resZip, '-A', path.join(buildDir, 'assets'), '--auto-add-overlay', '-o', unsigned]);
if (process.platform === 'win32') {
  run('python', [path.join(root, 'android', 'normalize-apk.py'), unsigned]);
}
run(JAR, ['uf', unsigned, '-C', dexDir, 'classes.dex']);

console.log('=== 5/6 Aligning & signing ===');
fs.mkdirSync(releaseDir, { recursive: true });
const aligned = path.join(buildDir, 'momentum-aligned.apk');
run(ZIPALIGN, ['-f', '-p', '4', unsigned, aligned]);
if (!fs.existsSync(keystore)) {
  fs.mkdirSync(path.dirname(keystore), { recursive: true });
  run(KEYTOOL, ['-genkeypair', '-v', '-keystore', keystore, '-storepass', storePass,
    '-keypass', storePass, '-alias', 'momentum', '-keyalg', 'RSA', '-keysize', '2048',
    '-validity', '10000', '-dname', 'CN=Momentum, OU=Orbanox Games, O=Orbanox Games, C=US']);
}
run(JAVA, ['-cp', apksignerJar, 'com.android.apksigner.ApkSignerTool', 'sign',
  '--ks', keystore, '--ks-pass', `pass:${storePass}`,
  '--key-pass', `pass:${storePass}`, '--out', apkOut, aligned]);

console.log('=== 6/6 Verifying ===');
run(JAVA, ['-cp', apksignerJar, 'com.android.apksigner.ApkSignerTool', 'verify', '--verbose', apkOut]);
run(AAPT2, ['dump', 'badging', apkOut]);
console.log(`\nAPK READY: ${apkOut} (${(fs.statSync(apkOut).size / 1048576).toFixed(2)} MiB)`);
