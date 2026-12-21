حسناتي – رفيق المسلم | ملف النشر على Netlify (الإصدار 1.0.1)
=============================================================
اسم الحزمة: com.ahmedalsherif.hasanat   |   versionCode 2   |   versionName 1.0.1

محتوى المجلد (مفيش build step — publish directory = "."):
  index.html            التطبيق (PWA)
  download.html         صفحة التحميل: زرار "ثبّت التطبيق" + لينك APK مباشر
  hasanat-v1.0.1.apk    ملف التطبيق (لازم يفضل في الجذر بنفس الاسم)
  manifest.webmanifest  ملف PWA
  sw.js                 service worker (تخزين كامل للأوفلاين)
  js/ css/ fonts/ img/ audio/
  netlify.toml          headers + redirect /download

ملاحظات:
- netlify.toml بيظبط Content-Type للـ APK على application/vnd.android.package-archive
  و Content-Disposition: attachment عشان أندرويد ينزّله على طول.
- /sw.js بـ no-cache عشان التحديثات توصل.
- اسم الموقع المقترح: hasanat-masr  → https://hasanat-masr.netlify.app
