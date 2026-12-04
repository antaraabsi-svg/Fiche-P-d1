/* بديل خفيف لـ FileSaver.js يعمل دون اتصال */
(function (g) {
  if (g.saveAs) return;
  g.saveAs = function (blob, name) {
    var a = document.createElement('a'), u = URL.createObjectURL(blob);
    a.href = u; a.download = name || 'download';
    document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(u); a.remove(); }, 4000);
  };
})(window);
