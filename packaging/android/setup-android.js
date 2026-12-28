import fs from 'node:fs';
import path from 'node:path';

const rootDir = process.cwd();
const androidDir = path.join(rootDir, 'android');
const rootBuildGradle = path.join(androidDir, 'build.gradle');
const appBuildGradle = path.join(androidDir, 'app', 'build.gradle');
const targetGoogleServices = path.join(androidDir, 'app', 'google-services.json');
const srcGoogleServices = path.join(rootDir, 'packaging', 'android', 'google-services.json');

// 1. Copy google-services.json
if (fs.existsSync(srcGoogleServices)) {
  fs.mkdirSync(path.dirname(targetGoogleServices), { recursive: true });
  fs.copyFileSync(srcGoogleServices, targetGoogleServices);
  console.log('Copied google-services.json to android/app/google-services.json');
}

// 2. Patch root build.gradle with google-services classpath
if (fs.existsSync(rootBuildGradle)) {
  let content = fs.readFileSync(rootBuildGradle, 'utf8');
  if (!content.includes('com.google.gms:google-services')) {
    content = content.replace(
      /dependencies\s*\{/,
      "dependencies {\n        classpath 'com.google.gms:google-services:4.4.2'"
    );
    fs.writeFileSync(rootBuildGradle, content, 'utf8');
    console.log('Injected google-services classpath into android/build.gradle');
  }
}

// 3. Patch app/build.gradle with google-services plugin
if (fs.existsSync(appBuildGradle)) {
  let content = fs.readFileSync(appBuildGradle, 'utf8');
  if (!content.includes("apply plugin: 'com.google.gms.google-services'")) {
    content += "\napply plugin: 'com.google.gms.google-services'\n";
    fs.writeFileSync(appBuildGradle, content, 'utf8');
    console.log('Applied google-services plugin in android/app/build.gradle');
  }
}
