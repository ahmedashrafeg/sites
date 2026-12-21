/* أرصاد مصر — بيانات المحافظات ورموز الطقس */
window.DATA = (function () {
  var GOVS = [
    { id: 'cai', n: 'القاهرة', lat: 30.0444, lon: 31.2357, r: 'القاهرة الكبرى' },
    { id: 'giz', n: 'الجيزة', lat: 30.0131, lon: 31.2089, r: 'القاهرة الكبرى' },
    { id: 'qal', n: 'القليوبية', lat: 30.4667, lon: 31.1833, r: 'القاهرة الكبرى' },
    { id: 'alx', n: 'الإسكندرية', lat: 31.2001, lon: 29.9187, r: 'الساحل الشمالي' },
    { id: 'beh', n: 'البحيرة', lat: 31.0341, lon: 30.4682, r: 'الساحل الشمالي' },
    { id: 'kfs', n: 'كفر الشيخ', lat: 31.1107, lon: 30.9388, r: 'الدلتا' },
    { id: 'gha', n: 'الغربية', lat: 30.7865, lon: 31.0004, r: 'الدلتا' },
    { id: 'mnf', n: 'المنوفية', lat: 30.5500, lon: 31.0167, r: 'الدلتا' },
    { id: 'daq', n: 'الدقهلية', lat: 31.0409, lon: 31.3785, r: 'الدلتا' },
    { id: 'shr', n: 'الشرقية', lat: 30.5877, lon: 31.5020, r: 'الدلتا' },
    { id: 'dmt', n: 'دمياط', lat: 31.4165, lon: 31.8133, r: 'الدلتا' },
    { id: 'pts', n: 'بورسعيد', lat: 31.2653, lon: 32.3019, r: 'القناة' },
    { id: 'ism', n: 'الإسماعيلية', lat: 30.5965, lon: 32.2715, r: 'القناة' },
    { id: 'suz', n: 'السويس', lat: 29.9668, lon: 32.5498, r: 'القناة' },
    { id: 'nsn', n: 'شمال سيناء', lat: 31.1316, lon: 33.7984, r: 'سيناء' },
    { id: 'ssn', n: 'جنوب سيناء', lat: 28.2410, lon: 33.6222, r: 'سيناء' },
    { id: 'fym', n: 'الفيوم', lat: 29.3084, lon: 30.8428, r: 'الصعيد' },
    { id: 'bns', n: 'بني سويف', lat: 29.0661, lon: 31.0994, r: 'الصعيد' },
    { id: 'mny', n: 'المنيا', lat: 28.0871, lon: 30.7618, r: 'الصعيد' },
    { id: 'asy', n: 'أسيوط', lat: 27.1809, lon: 31.1837, r: 'الصعيد' },
    { id: 'shg', n: 'سوهاج', lat: 26.5591, lon: 31.6957, r: 'الصعيد' },
    { id: 'qna', n: 'قنا', lat: 26.1551, lon: 32.7160, r: 'الصعيد' },
    { id: 'lux', n: 'الأقصر', lat: 25.6872, lon: 32.6396, r: 'الصعيد' },
    { id: 'asw', n: 'أسوان', lat: 24.0889, lon: 32.8998, r: 'الصعيد' },
    { id: 'red', n: 'البحر الأحمر', lat: 27.2579, lon: 33.8116, r: 'الصعيد' },
    { id: 'wad', n: 'الوادي الجديد', lat: 25.4390, lon: 30.5586, r: 'الصعيد' },
    { id: 'mat', n: 'مطروح', lat: 31.3543, lon: 27.2373, r: 'الساحل الشمالي' }
  ];

  var WMO = {
    0: { t: 'صافي', i: 'sun', n: 'clear' },
    1: { t: 'صافي غالبًا', i: 'sun-cloud', n: 'mainly clear' },
    2: { t: 'غيوم متفرقة', i: 'cloud-sun', n: 'partly cloudy' },
    3: { t: 'غيوم', i: 'cloud', n: 'overcast' },
    45: { t: 'شبورة', i: 'fog', n: 'fog' },
    48: { t: 'شبورة متجمدة', i: 'fog', n: 'rime fog' },
    51: { t: 'رذاذ خفيف', i: 'drizzle', n: 'light drizzle' },
    53: { t: 'رذاذ', i: 'drizzle', n: 'drizzle' },
    55: { t: 'رذاذ كثيف', i: 'drizzle', n: 'dense drizzle' },
    56: { t: 'رذاذ متجمد', i: 'drizzle', n: 'freezing drizzle' },
    57: { t: 'رذاذ متجمد كثيف', i: 'drizzle', n: 'freezing drizzle' },
    61: { t: 'مطر خفيف', i: 'rain', n: 'light rain' },
    63: { t: 'مطر', i: 'rain', n: 'rain' },
    65: { t: 'مطر غزير', i: 'rain', n: 'heavy rain' },
    66: { t: 'مطر متجمد', i: 'rain', n: 'freezing rain' },
    67: { t: 'مطر متجمد غزير', i: 'rain', n: 'freezing rain' },
    71: { t: 'ثلج خفيف', i: 'snow', n: 'light snow' },
    73: { t: 'ثلج', i: 'snow', n: 'snow' },
    75: { t: 'ثلج كثيف', i: 'snow', n: 'heavy snow' },
    77: { t: 'حبيبات ثلج', i: 'snow', n: 'snow grains' },
    80: { t: 'زخات مطر خفيفة', i: 'rain', n: 'light showers' },
    81: { t: 'زخات مطر', i: 'rain', n: 'showers' },
    82: { t: 'زخات غزيرة', i: 'rain', n: 'violent showers' },
    85: { t: 'زخات ثلج', i: 'snow', n: 'snow showers' },
    86: { t: 'زخات ثلج كثيفة', i: 'snow', n: 'snow showers' },
    95: { t: 'عاصفة رعدية', i: 'storm', n: 'thunderstorm' },
    96: { t: 'عاصفة رعدية مع برَد', i: 'storm', n: 'thunderstorm with hail' },
    99: { t: 'عاصفة رعدية شديدة مع برَد', i: 'storm', n: 'severe thunderstorm' }
  };

  var WINDS = ['شمال', 'شمال-شرق', 'شرق', 'جنوب-شرق', 'جنوب', 'جنوب-غرب', 'غرب', 'شمال-غرب'];
  function windDir(deg) { return WINDS[Math.round(((deg || 0) % 360) / 45) % 8]; }
  function code(c) { return WMO[c] || { t: 'غير معروف', i: 'cloud', n: 'unknown' }; }
  function gov(id) { for (var i = 0; i < GOVS.length; i++) if (GOVS[i].id === id) return GOVS[i]; return null; }

  return { govs: GOVS, code: code, gov: gov, windDir: windDir };
})();
