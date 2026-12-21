/* التقويم الهجري (أم القرى) — تحويل محلي بدون إنترنت */
(function (root) {
  'use strict';
  var T = root.HIJRI_TABLE;
  var DAY = 86400000;
  var EPOCH = Date.UTC(1970, 0, 1);
  var MONTHS = ['محرم', 'صفر', 'ربيع الأول', 'ربيع الآخر', 'جمادى الأولى', 'جمادى الآخرة',
    'رجب', 'شعبان', 'رمضان', 'شوال', 'ذو القعدة', 'ذو الحجة'];

  function dayNum(date) {
    return Math.round((Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) - EPOCH) / DAY);
  }
  function fromDayNum(n) {
    var d = new Date(EPOCH + n * DAY);
    return new Date(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
  }

  function fromDate(date) {
    var n = dayNum(date) - T.first;
    var s = T.starts;
    if (n < 0 || n >= s[s.length - 1] + 29) return null;
    var lo = 0, hi = s.length - 1;
    while (lo < hi) {
      var mid = (lo + hi + 1) >> 1;
      if (s[mid] <= n) lo = mid; else hi = mid - 1;
    }
    var y = Math.floor(lo / 12) + 1356;
    var m = (lo % 12) + 1;
    var d = n - s[lo] + 1;
    return { y: y, m: m, d: d };
  }

  function toDate(y, m, d) {
    var idx = (y - 1356) * 12 + (m - 1);
    if (idx < 0 || idx >= T.starts.length) return null;
    return fromDayNum(T.first + T.starts[idx] + (d - 1));
  }

  function monthLength(y, m) {
    var idx = (y - 1356) * 12 + (m - 1);
    if (idx < 0 || idx + 1 >= T.starts.length) return 30;
    return T.starts[idx + 1] - T.starts[idx];
  }

  function format(h, withYear) {
    if (!h) return '';
    var a = function (n) { return String(n).replace(/\d/g, function (d) { return AR_DIGITS[+d]; }); };
    return a(h.d) + ' ' + MONTHS[h.m - 1] + (withYear === false ? '' : ' ' + a(h.y) + 'هـ');
  }

  var AR_DIGITS = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];
  function ar(n) {
    return String(n).replace(/\d/g, function (d) { return AR_DIGITS[+d]; });
  }

  root.Hijri = {
    fromDate: fromDate, toDate: toDate, monthLength: monthLength, format: format,
    MONTHS: MONTHS, ar: ar, dayNum: dayNum, fromDayNum: fromDayNum
  };
})(typeof window !== 'undefined' ? window : globalThis);
