/* AI Command Center – runs synchronously before first paint (classic script, no module).
 * Sets data-theme, data-motion, lang and the theme-color meta from localStorage "acc.settings.v1".
 * Keep THEMES in sync with src/client/theme (a unit test checks this). */
;(function () {
  'use strict'
  var THEMES = {
    graphite: ['#16181d', 'dark'],
    'midnight-indigo': ['#121225', 'dark'],
    'mono-paper-dark': ['#0a0a0a', 'dark'],
    'aurora-glass': ['#121a24', 'dark'],
    terminal: ['#0b120d', 'dark'],
    daylight: ['#f9fafb', 'light'],
  }
  var LOCALES = ['de', 'en']
  var MOTIONS = ['off', 'subtle', 'full']
  var KEY = 'acc.settings.v1'

  var saved = null
  try {
    var raw = window.localStorage.getItem(KEY)
    if (raw) {
      var parsed = JSON.parse(raw)
      if (parsed && typeof parsed === 'object') saved = parsed
    }
  } catch {
    saved = null
  }

  var has = function (obj, key) {
    return Object.prototype.hasOwnProperty.call(obj, key)
  }
  var theme =
    saved && typeof saved.theme === 'string' && has(THEMES, saved.theme) ? saved.theme : 'graphite'
  var locale = saved && LOCALES.indexOf(saved.locale) >= 0 ? saved.locale : 'de'
  var motion
  if (saved && MOTIONS.indexOf(saved.motion) >= 0) {
    motion = saved.motion
  } else {
    var reduce
    try {
      reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    } catch {
      reduce = false
    }
    motion = reduce ? 'off' : 'subtle'
  }

  var root = document.documentElement
  root.setAttribute('data-theme', theme)
  root.setAttribute('data-motion', motion)
  root.setAttribute('lang', locale)
  root.style.colorScheme = THEMES[theme][1]
  // theme editor: precomputed variables layered over the base theme
  try {
    var custom = JSON.parse(window.localStorage.getItem('acc.customTheme.v1') || 'null')
    if (custom && custom.enabled && custom.vars && typeof custom.vars === 'object') {
      for (var k in custom.vars) {
        if (/^--[a-z0-9-]+$/.test(k) && typeof custom.vars[k] === 'string')
          root.style.setProperty(k, custom.vars[k])
      }
    }
  } catch {
    // ignore broken custom theme
  }
  var meta = document.querySelector('meta[name="theme-color"]')
  if (meta) meta.setAttribute('content', THEMES[theme][0])
})()
