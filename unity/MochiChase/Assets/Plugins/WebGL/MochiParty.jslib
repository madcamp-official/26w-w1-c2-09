mergeInto(LibraryManager.library, {
  MochiPartyReady: function () {
    window.dispatchEvent(new Event('mochi-unity-ready'));
  },
  MochiParkPosition: function (x, y, z, yaw, coat, health, cleared, coins, wagers, inRange, inQuest, breed, act, hat) {
    document.body.classList.toggle("target-range", inRange !== 0);
    if (window.parent !== window) {
      window.parent.postMessage({ type: 'park-position', position: { x, y, z, yaw, coat, breed, act, hat, health, cleared, coins, inRange: inRange !== 0, inQuest: inQuest !== 0, wagers: wagers ? UTF8ToString(wagers).split(",").filter(Boolean) : [] } }, location.origin);
    }
  },
  MochiParkWagerAck: function (id, accepted) {
    window.parent.postMessage({ type: 'park-wager-ack', id: UTF8ToString(id), accepted: accepted !== 0 }, location.origin);
  },
  MochiParkMatchAck: function (id, ready) {
    window.parent.postMessage({ type: 'park-match-ack', id: UTF8ToString(id), ready: ready !== 0 }, location.origin);
  },
  MochiParkProgress: function (wallet) {
    if (window.parent !== window) {
      window.parent.postMessage({ type: 'park-progress', wallet: JSON.parse(UTF8ToString(wallet)) }, location.origin);
    }
  },
  MochiParkGreet: function (target, kind) {
    window.parent.postMessage({ type: 'park-greet', target: UTF8ToString(target), kind: UTF8ToString(kind) }, location.origin);
  },
  MochiParkChallenge: function (target, name) {
    window.parent.postMessage({ type: 'park-challenge', target: UTF8ToString(target), name: UTF8ToString(name) }, location.origin);
  },
  MochiParkAttack: function (target, damage) {
    window.parent.postMessage({ type: 'park-attack', target: UTF8ToString(target), damage: damage }, location.origin);
  },
  MochiParkDrop: function (payload) {
    window.parent.postMessage({ type: 'park-drop', drop: JSON.parse(UTF8ToString(payload)) }, location.origin);
  },
  MochiParkPickup: function (id) {
    window.parent.postMessage({ type: 'park-pickup', id: UTF8ToString(id) }, location.origin);
  },
  MochiChaseQuestResult: function (score) {
    window.parent.postMessage({ type: 'chase-quest-result', score: score }, location.origin);
  },
  MochiSkytrailQuest: function (payload) {
    if (window.parent === window) return 0;
    window.parent.postMessage({ type: 'skytrail-quest', quest: JSON.parse(UTF8ToString(payload)) }, location.origin);
    return 1;
  },
  MochiPartyInput: function (x, z, down, sprint) {
    window.dispatchEvent(new CustomEvent('mochi-unity-input', { detail: { x: x, z: z, down: down !== 0, sprint: sprint !== 0 } }));
  },
});
