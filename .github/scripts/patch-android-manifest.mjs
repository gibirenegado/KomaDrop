import fs from 'node:fs';
import path from 'node:path';

const manifestPath = path.resolve(
  process.cwd(),
  'android/app/src/main/AndroidManifest.xml'
);

if (!fs.existsSync(manifestPath)) {
  console.error(`AndroidManifest.xml not found at ${manifestPath}`);
  process.exit(1);
}

let content = fs.readFileSync(manifestPath, 'utf8');

if (!content.includes('KomaDropWidgetProvider')) {
  const widgetXml = `
        <receiver
            android:name=".KomaDropWidgetProvider"
            android:exported="true">
            <intent-filter>
                <action android:name="android.appwidget.action.APPWIDGET_UPDATE" />
                <action android:name="com.komadrop.app.ACTION_REFRESH_WIDGET" />
            </intent-filter>
            <meta-data
                android:name="android.appwidget.provider"
                android:resource="@xml/widget_info" />
        </receiver>
`;
  content = content.replace('</application>', `${widgetXml}    </application>`);
}

if (!content.includes('android.permission.POST_NOTIFICATIONS')) {
  content = content.replace(
    '<application',
    '<uses-permission android:name="android.permission.POST_NOTIFICATIONS" />\n\n    <application'
  );
}

fs.writeFileSync(manifestPath, content, 'utf8');
console.log('Patched AndroidManifest.xml with KomaDropWidgetProvider and POST_NOTIFICATIONS');
