// The home address forwards to /de/ or /en/: a language chosen earlier with
// DE · EN wins; otherwise the first German or English entry in the browser's
// language list; with neither, English.
(function () {
  var lang = null;
  try {
    lang = localStorage.getItem('dod-lang');
  } catch (e) {
    // Storage blocked: use the browser languages.
  }
  if (lang !== 'de' && lang !== 'en') {
    lang = 'en';
    var list = navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language || ''];
    for (var i = 0; i < list.length; i++) {
      var code = String(list[i]).toLowerCase();
      if (/^de(-|$)/.test(code)) { lang = 'de'; break; }
      if (/^en(-|$)/.test(code)) { lang = 'en'; break; }
    }
  }
  location.replace('/' + lang + '/');
})();
