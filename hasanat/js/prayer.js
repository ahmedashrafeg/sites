/* مواقيت الصلاة — حساب فلكي محلي بدون إنترنت
   المعادلات الفلكية قياسية (زوايا الشمس، معادلة الزمن، الميل).
   المعايير: الهيئة المصرية العامة للمساحة 19.5/17.5 (الافتراضي)، رابطة العالم الإسلامي، أم القرى، إسنا، كراتشي. */
(function (root) {
  'use strict';
  var DEG = Math.PI / 180;
  var sin = function (d) { return Math.sin(d * DEG); };
  var cos = function (d) { return Math.cos(d * DEG); };
  var tan = function (d) { return Math.tan(d * DEG); };
  var arcsin = function (x) { return Math.asin(x) / DEG; };
  var arccos = function (x) { return Math.acos(x) / DEG; };
  var arctan2 = function (y, x) { return Math.atan2(y, x) / DEG; };
  var arccot = function (x) { return Math.atan(1 / x) / DEG; };
  var fixAngle = function (a) { a = a - 360 * Math.floor(a / 360); return a < 0 ? a + 360 : a; };
  var fixHour = function (a) { a = a - 24 * Math.floor(a / 24); return a < 0 ? a + 24 : a; };

  var METHODS = {
    egypt:   { name: 'الهيئة المصرية العامة للمساحة', fajr: 19.5, isha: 17.5 },
    mwl:     { name: 'رابطة العالم الإسلامي', fajr: 18, isha: 17 },
    umm:     { name: 'أم القرى (مكة)', fajr: 18.5, ishaMinutes: 90 },
    isna:    { name: 'أمريكا الشمالية (ISNA)', fajr: 15, isha: 15 },
    karachi: { name: 'جامعة العلوم الإسلامية كراتشي', fajr: 18, isha: 18 },
    dubai:   { name: 'الإمارات', fajr: 18.2, isha: 18.2 },
    turkey:  { name: 'تركيا (ديانت)', fajr: 18, isha: 17 },
    qatar:   { name: 'قطر', fajr: 18, ishaMinutes: 90 }
  };

  function julian(y, m, d) {
    if (m <= 2) { y -= 1; m += 12; }
    var A = Math.floor(y / 100);
    var B = 2 - A + Math.floor(A / 4);
    return Math.floor(365.25 * (y + 4716)) + Math.floor(30.6001 * (m + 1)) + d + B - 1524.5;
  }

  function sunPosition(jd) {
    var D = jd - 2451545.0;
    var g = fixAngle(357.529 + 0.98560028 * D);
    var q = fixAngle(280.459 + 0.98564736 * D);
    var L = fixAngle(q + 1.915 * sin(g) + 0.020 * sin(2 * g));
    var e = 23.439 - 0.00000036 * D;
    var RA = fixHour(arctan2(cos(e) * sin(L), cos(L)) / 15);
    var eqt = q / 15 - RA;
    var decl = arcsin(sin(e) * sin(L));
    return { decl: decl, eqt: eqt };
  }

  // كل الأوقات بالساعات (UTC ثم يضاف فرق التوقيت وخط الطول)
  function compute(date, opts) {
    opts = opts || {};
    var lat = opts.lat, lng = opts.lng;
    var tz = opts.tz === undefined ? -date.getTimezoneOffset() / 60 : opts.tz;
    var method = METHODS[opts.method] || METHODS.egypt;
    var asrFactor = opts.asr === 'hanafi' ? 2 : 1;
    var elev = opts.elevation || 0;
    var jd = julian(date.getFullYear(), date.getMonth() + 1, date.getDate()) - lng / (15 * 24);

    function midDay(t) { return fixHour(12 - sunPosition(jd + t).eqt); }
    function sunAngleTime(angle, t, dir) {
      var decl = sunPosition(jd + t).decl;
      var noon = midDay(t);
      var c = (-sin(angle) - sin(decl) * sin(lat)) / (cos(decl) * cos(lat));
      if (c > 1 || c < -1) return NaN; // لا يحدث في هذا اليوم (خطوط العرض العالية)
      var d = arccos(c) / 15;
      return noon + (dir === 'ccw' ? -d : d);
    }
    function asrTime(t) {
      var decl = sunPosition(jd + t).decl;
      var angle = -arccot(asrFactor + tan(Math.abs(lat - decl)));
      return sunAngleTime(angle, t);
    }

    var riseSetAngle = 0.833 + 0.0347 * Math.sqrt(Math.max(elev, 0));
    var t = {
      fajr: sunAngleTime(method.fajr, 5 / 24, 'ccw'),
      sunrise: sunAngleTime(riseSetAngle, 6 / 24, 'ccw'),
      dhuhr: midDay(12 / 24),
      asr: asrTime(13 / 24),
      sunset: sunAngleTime(riseSetAngle, 18 / 24),
      maghrib: sunAngleTime(riseSetAngle, 18 / 24),
      isha: method.ishaMinutes !== undefined
        ? sunAngleTime(riseSetAngle, 18 / 24) + method.ishaMinutes / 60
        : sunAngleTime(method.isha, 18 / 24)
    };

    // التوقيت المحلي بالساعات
    var offset = tz - lng / 15;
    var out = {};
    for (var k in t) out[k] = isNaN(t[k]) ? null : fixHour(t[k] + offset);
    // الدقيقة الاحتياطية
    if (opts.round !== false) {
      out = roundTimes(out, opts.roundMode || 'nearest');
    }
    return out;
  }

  function roundTimes(t, mode) {
    var r = {};
    for (var k in t) {
      if (t[k] === null) { r[k] = null; continue; }
      var mins = t[k] * 60;
      var v = mode === 'up' ? Math.ceil(mins - 1e-6) : mode === 'down' ? Math.floor(mins + 1e-6) : Math.round(mins);
      r[k] = v / 60;
    }
    return r;
  }

  // يحوّل ساعة عشرية إلى نص 12 ساعة عربي
  function fmt(h, use24) {
    if (h === null || h === undefined || isNaN(h)) return '—';
    var total = Math.round(h * 60);
    var hh = Math.floor(total / 60) % 24;
    var mm = total % 60;
    var mm2 = mm < 10 ? '0' + mm : '' + mm;
    if (use24) return (hh < 10 ? '0' + hh : hh) + ':' + mm2;
    var suffix = hh < 12 ? 'ص' : 'م';
    var h12 = hh % 12; if (h12 === 0) h12 = 12;
    return h12 + ':' + mm2 + ' ' + suffix;
  }

  function toDate(baseDate, hours) {
    if (hours === null || hours === undefined || isNaN(hours)) return null;
    var d = new Date(baseDate.getFullYear(), baseDate.getMonth(), baseDate.getDate());
    d.setMinutes(Math.round(hours * 60));
    return d;
  }

  // القبلة: اتجاه الكعبة من الموقع (بالدرجات من الشمال)
  function qibla(lat, lng) {
    var kLat = 21.4225, kLng = 39.8262;
    var dLng = (kLng - lng) * DEG;
    var y = Math.sin(dLng);
    var x = cos(lat) * tan(kLat) - sin(lat) * cos(dLng);
    return (Math.atan2(y, x) / DEG + 360) % 360;
  }

  // المسافة بالكيلومترات إلى مكة
  function distanceToKaaba(lat, lng) {
    var R = 6371, kLat = 21.4225, kLng = 39.8262;
    var dLat = (kLat - lat) * DEG, dLng = (kLng - lng) * DEG;
    var a = Math.sin(dLat / 2) * Math.sin(dLat / 2) + cos(lat) * cos(kLat) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
    return Math.round(2 * R * Math.asin(Math.sqrt(a)));
  }

  var API = { compute: compute, fmt: fmt, toDate: toDate, qibla: qibla, METHODS: METHODS, distanceToKaaba: distanceToKaaba };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  root.PT = API;
})(typeof window !== 'undefined' ? window : globalThis);
