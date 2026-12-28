import fs from 'node:fs';
import path from 'node:path';

const rootDir = process.cwd();
const androidDir = path.join(rootDir, 'android');
const rootBuildGradle = path.join(androidDir, 'build.gradle');
const variablesGradle = path.join(androidDir, 'variables.gradle');
const gradleProperties = path.join(androidDir, 'gradle.properties');
const appBuildGradle = path.join(androidDir, 'app', 'build.gradle');
const targetGoogleServices = path.join(androidDir, 'app', 'google-services.json');
const srcGoogleServices = path.join(rootDir, 'packaging', 'android', 'google-services.json');

if (!fs.existsSync(androidDir)) {
  throw new Error('android/ directory not found. Run "npx cap add android" first.');
}

// 1. Copy google-services.json (required for Firebase Google Sign-In)
if (!fs.existsSync(srcGoogleServices)) {
  throw new Error(`Missing ${srcGoogleServices}. Add your Firebase Android config before building.`);
}
fs.mkdirSync(path.dirname(targetGoogleServices), { recursive: true });
fs.copyFileSync(srcGoogleServices, targetGoogleServices);
console.log('Copied google-services.json to android/app/google-services.json');

// 2. Enable native Google Sign-In dependencies in android/variables.gradle
// @capacitor-firebase/authentication marks Google Sign-In deps as compileOnly unless rgcfaIncludeGoogle is true.
if (fs.existsSync(variablesGradle)) {
  let content = fs.readFileSync(variablesGradle, 'utf8');
  if (!/\brgcfaIncludeGoogle\s*=/.test(content)) {
    const extPattern = /ext\s*\{/;
    if (!extPattern.test(content)) {
      throw new Error('Could not find ext { block in android/variables.gradle');
    }
    content = content.replace(extPattern, 'ext {\n    rgcfaIncludeGoogle = true');
    fs.writeFileSync(variablesGradle, content, 'utf8');
    console.log('Enabled rgcfaIncludeGoogle = true in android/variables.gradle');
  }
}

// 3. Ensure root android/build.gradle includes the google-services classpath inside buildscript.dependencies
if (fs.existsSync(rootBuildGradle)) {
  let content = fs.readFileSync(rootBuildGradle, 'utf8');
  if (!content.includes('com.google.gms:google-services')) {
    const buildscriptDepsPattern = /(buildscript\s*\{[\s\S]*?dependencies\s*\{)/;
    if (!buildscriptDepsPattern.test(content)) {
      throw new Error('Could not find buildscript dependencies block in android/build.gradle');
    }
    content = content.replace(
      buildscriptDepsPattern,
      "$1\n        classpath 'com.google.gms:google-services:4.5.0'"
    );
    fs.writeFileSync(rootBuildGradle, content, 'utf8');
    console.log('Injected google-services classpath into android/build.gradle');
  }
}

// 4. Align android/app/build.gradle with Capacitor 9 / Firebase Auth 9 (Java 21 + explicit targetSdk)
if (fs.existsSync(appBuildGradle)) {
  let content = fs.readFileSync(appBuildGradle, 'utf8');
  let changed = false;

  if (!/targetSdk(?:Version)?\b/.test(content) && /defaultConfig\s*\{/.test(content)) {
    content = content.replace(
      /defaultConfig\s*\{/,
      'defaultConfig {\n        targetSdkVersion rootProject.ext.targetSdkVersion'
    );
    changed = true;
    console.log('Added explicit targetSdkVersion in android/app/build.gradle');
  }

  if (!/compileOptions\s*\{/.test(content) && /android\s*\{/.test(content)) {
    content = content.replace(
      /android\s*\{/,
      'android {\n    compileOptions {\n        sourceCompatibility JavaVersion.VERSION_21\n        targetCompatibility JavaVersion.VERSION_21\n    }'
    );
    changed = true;
    console.log('Added Java 21 compileOptions in android/app/build.gradle');
  }

  if (!/com\.google\.gms\.google-services/.test(content)) {
    content += "\napply plugin: 'com.google.gms.google-services'\n";
    changed = true;
    console.log('Applied google-services plugin in android/app/build.gradle');
  }

  if (changed) {
    fs.writeFileSync(appBuildGradle, content, 'utf8');
  }
}

// 5. Give Gradle enough heap memory for Firebase + AndroidX dex merging in CI
if (fs.existsSync(gradleProperties)) {
  let content = fs.readFileSync(gradleProperties, 'utf8');
  if (/^org\.gradle\.jvmargs=-Xmx1536m\s*$/m.test(content)) {
    content = content.replace(/^org\.gradle\.jvmargs=-Xmx1536m\s*$/m, 'org.gradle.jvmargs=-Xmx2048m');
    fs.writeFileSync(gradleProperties, content, 'utf8');
    console.log('Increased org.gradle.jvmargs to -Xmx2048m in android/gradle.properties');
  }
}
