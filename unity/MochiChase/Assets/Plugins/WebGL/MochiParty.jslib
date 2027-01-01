mergeInto(LibraryManager.library, {
  MochiPartyReady: function () {
    window.dispatchEvent(new Event('mochi-unity-ready'));
  },
  MochiPartyInput: function (x, z, down) {
    window.dispatchEvent(new CustomEvent('mochi-unity-input', { detail: { x: x, z: z, down: down !== 0 } }));
  },
});
