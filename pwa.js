/* تثبيت التطبيق + العمل دون اتصال + التحديث */
(function () {
  'use strict';
  var standalone = window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function lsSet(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  function t(msg, bad) { try { if (typeof toast === 'function') toast(msg, !!bad); } catch (e) {} }

  /* ---- فتح قسم معيّن من اختصارات التطبيق: ?view=archive | builder | dashboard | 43 ---- */
  function openFromQuery() {
    try {
      var v = new URLSearchParams(location.search).get('view');
      if (!v || typeof goTo !== 'function') return;
      if (v === 'archive') goToArchive();
      else if (v === 'builder') goToBuilder();
      else goTo(v);
    } catch (e) {}
  }
  if (document.readyState === 'complete') setTimeout(openFromQuery, 0);
  else window.addEventListener('load', function () { setTimeout(openFromQuery, 50); });

  /* ---- إظهار حالة الاتصال عند فتح التطبيق دون إنترنت ---- */
  function syncOnline() { try { if (typeof updateOnlineStatus === 'function') updateOnlineStatus(); } catch (e) {} }
  window.addEventListener('load', function () { setTimeout(syncOnline, 100); });

  /* ---- حماية البيانات المحفوظة من الحذف التلقائي للمتصفح ---- */
  try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist(); } catch (e) {}

  /* ---- زر التثبيت ---- */
  var bar, deferred = null;
  function ensureBar() {
    if (bar) return bar;
    bar = document.createElement('div');
    bar.id = 'pwaBar'; bar.className = 'no-print'; bar.setAttribute('dir', 'rtl');
    bar.style.cssText = 'position:fixed;right:14px;bottom:14px;z-index:60;display:none;align-items:center;gap:8px;background:#0f4d33;color:#fff;border:2px solid #c9971f;border-radius:14px;padding:9px 12px;box-shadow:0 8px 22px rgba(0,0,0,.3);max-width:calc(100vw - 28px);font-family:inherit';
    bar.innerHTML = '<span style="font-size:18px">📲</span><span id="pwaMsg" style="font-size:12.5px;font-weight:700;line-height:1.5"></span>' +
      '<button id="pwaGo" type="button" style="background:#e5b73b;color:#0a331f;font-weight:800;font-size:12.5px;padding:6px 12px;border-radius:9px"></button>' +
      '<button id="pwaX" type="button" aria-label="إغلاق" style="color:#fff;opacity:.7;font-size:16px;padding:0 4px">✕</button>';
    document.body.appendChild(bar);
    bar.querySelector('#pwaX').onclick = function () { bar.style.display = 'none'; lsSet('pwa_dismissed', String(Date.now())); };
    return bar;
  }
  function showBar(msg, label, fn) {
    var b = ensureBar();
    b.querySelector('#pwaMsg').textContent = msg;
    var g = b.querySelector('#pwaGo'); g.textContent = label; g.onclick = fn;
    b.style.display = 'flex';
  }
  function recentlyDismissed() { var d = +lsGet('pwa_dismissed') || 0; return Date.now() - d < 7 * 864e5; }

  window.addEventListener('beforeinstallprompt', function (e) {
    e.preventDefault(); deferred = e;
    if (standalone || recentlyDismissed()) return;
    showBar('ثبّت التطبيق على جهازك للعمل دون إنترنت', 'تثبيت', function () {
      bar.style.display = 'none';
      deferred.prompt();
      deferred.userChoice.finally(function () { deferred = null; });
    });
  });
  window.addEventListener('appinstalled', function () {
    if (bar) bar.style.display = 'none'; t('تم تثبيت التطبيق ✅');
  });
  /* iOS (Safari) لا يدعم نافذة التثبيت: نعرض الخطوات */
  var ua = navigator.userAgent || '';
  var isIOS = /iphone|ipad|ipod/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  if (isIOS && !standalone && !recentlyDismissed()) {
    window.addEventListener('load', function () {
      setTimeout(function () {
        showBar('للتثبيت: اضغط زر المشاركة ثم «إضافة إلى الشاشة الرئيسية»', 'حسناً', function () { bar.style.display = 'none'; lsSet('pwa_dismissed', String(Date.now())); });
      }, 3500);
    });
  }

  /* ---- عامل الخدمة والتحديث ---- */
  if (!('serviceWorker' in navigator) || !/^https?:$/.test(location.protocol)) return;
  var reloading = false, hadController = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener('controllerchange', function () {
    if (!hadController) { hadController = true; return; }   /* أول تثبيت: لا إعادة تحميل */
    if (reloading) return; reloading = true; location.reload();
  });
  navigator.serviceWorker.register('./sw.js').then(function (reg) {
    function offerUpdate(w) {
      showBar('يتوفر إصدار أحدث من التطبيق', 'تحديث الآن', function () { w.postMessage('SKIP_WAITING'); });
    }
    if (reg.waiting && navigator.serviceWorker.controller) offerUpdate(reg.waiting);
    reg.addEventListener('updatefound', function () {
      var w = reg.installing; if (!w) return;
      w.addEventListener('statechange', function () {
        if (w.state === 'installed') {
          if (navigator.serviceWorker.controller) offerUpdate(w);
          else t('التطبيق جاهز للعمل دون اتصال ✅');
        }
      });
    });
    setInterval(function () { reg.update().catch(function () {}); }, 6 * 3600 * 1000);
  }).catch(function (e) { console.warn('SW registration failed', e); });
})();
