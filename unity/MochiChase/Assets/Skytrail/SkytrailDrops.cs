using System;
using System.Collections.Generic;
using System.Runtime.InteropServices;
using UnityEngine;
using UnityEngine.Scripting;

// 쓰러진 고양이는 가진 코인과 아이템을 꾸러미로 떨어뜨리고, 누구든 그 자리에 가면 주울 수 있다.
public sealed partial class SkytrailGame
{
    [Serializable]
    private sealed class Loot
    {
        public int leaves, arrows, clothes;
        public bool bow, blessing;
    }

    [Serializable]
    private sealed class DroppedBundle
    {
        public string id, name;
        public float x, y, z;
        public Loot loot;
    }

    [Serializable]
    private sealed class ParkDrops { public DroppedBundle[] drops; }

    [Serializable]
    private sealed class PickupResult
    {
        public string id, name, message;
        public bool failed;
        public Loot loot;
    }

    private const float PickupRadius = 1.3f;
    // 서버가 아직 가까이 온 위치를 받지 못해 거절하면 금방 다시 시도한다.
    private const float PickupRetry = .4f;
    private readonly Dictionary<string, DroppedBundle> bundleData = new();
    private readonly Dictionary<string, Transform> bundles = new();
    private readonly Dictionary<string, float> pendingPickups = new();
    private readonly HashSet<string> presentBundles = new();
    private readonly List<string> departedBundles = new();

    internal string DroppedSummary { get; private set; }
    private Vector3 lastDryPosition;

#if UNITY_WEBGL && !UNITY_EDITOR
    [DllImport("__Internal")] private static extern void MochiParkDrop(string payload);
    [DllImport("__Internal")] private static extern void MochiParkPickup(string id);
#endif

    private static bool Empty(Loot loot) =>
        loot.leaves <= 0 && loot.arrows <= 0 && loot.clothes == 0 && !loot.bow && !loot.blessing;

    private static string Describe(Loot loot)
    {
        var parts = new List<string>();
        if (loot.leaves > 0) parts.Add($"간식 코인 {loot.leaves}");
        if (loot.arrows > 0) parts.Add($"다트 {loot.arrows}");
        int clothes = (loot.clothes & 1) + (loot.clothes >> 1 & 1);
        if (clothes > 0) parts.Add($"옷 {clothes}벌");
        if (loot.bow) parts.Add("다트 장갑");
        if (loot.blessing) parts.Add("응원");
        return string.Join("  ·  ", parts);
    }

    private void DropBelongings()
    {
        var loot = new Loot
        {
            leaves = Wallet.leaves, arrows = Wallet.arrows, clothes = Wallet.clothes & 3,
            bow = Wallet.bow, blessing = Wallet.blessing
        };
        if (Empty(loot))
        {
            DroppedSummary = null;
            return;
        }
        Wallet.leaves = Wallet.arrows = Wallet.clothes = Wallet.equipped = 0;
        Wallet.bow = Wallet.blessing = Wallet.blessingActive = false;
        RefreshEquipment();
        DroppedSummary = Describe(loot);
        // 물에 빠지거나 떨어져 쓰러지면 주울 수 있도록 마지막으로 밟은 마른 땅에 떨어뜨린다.
        var p = CatPosition;
        if (SkytrailTerrain.TouchesWater(p, out _) || p.y < -.5f) p = lastDryPosition;
        var bundle = new DroppedBundle { id = Guid.NewGuid().ToString(), x = p.x, y = p.y, z = p.z, loot = loot };
#if UNITY_WEBGL && !UNITY_EDITOR
        MochiParkDrop(JsonUtility.ToJson(bundle));
#else
        bundle.name = "모찌";
        bundleData[bundle.id] = bundle;
        ShowBundle(bundle);
#endif
    }

    private void ShowBundle(DroppedBundle bundle)
    {
        if (bundles.ContainsKey(bundle.id)) return;
        var group = ChaseRoom.Group(transform, "떨어진 꾸러미", new Vector3(bundle.x, bundle.y, bundle.z));
        ChaseRoom.Box(group, "꾸러미 자루", new Vector3(0, .15f, 0), new Vector3(.36f, .3f, .3f), 0x9A6A43u);
        ChaseRoom.Box(group, "꾸러미 매듭", new Vector3(0, .33f, 0), new Vector3(.16f, .08f, .16f), 0x6B4E3Au);
        var coin = ChaseRoom.Group(group, "꾸러미 코인", new Vector3(0, .72f, 0));
        ChaseRoom.Part(coin, "코인", PrimitiveType.Cylinder, Vector3.zero, new Vector3(.26f, .025f, .26f), 0xF0C64Au)
            .localRotation = Quaternion.Euler(90, 0, 0);
        bundles.Add(bundle.id, group);
    }

    private void RemoveBundle(string id)
    {
        if (bundles.Remove(id, out var group)) Destroy(group.gameObject);
        bundleData.Remove(id);
        pendingPickups.Remove(id);
    }

    private void UpdateBundles()
    {
        foreach (var group in bundles.Values)
        {
            var coin = group.GetChild(group.childCount - 1);
            coin.localPosition = new Vector3(0, .72f + Mathf.Sin(Time.unscaledTime * 2.4f) * .06f, 0);
            coin.localRotation = Quaternion.Euler(0, Time.unscaledTime * 120 % 360, 0);
        }
        if (bundleData.Count == 0 || browserPaused || parkPaused || Health == 0 || ParkQuestActive) return;
        var feet = CatPosition;
        foreach (var bundle in bundleData.Values)
        {
            float dx = bundle.x - feet.x, dz = bundle.z - feet.z;
            if (dx * dx + dz * dz > PickupRadius * PickupRadius || Mathf.Abs(bundle.y - feet.y) > 1.2f) continue;
            if (pendingPickups.TryGetValue(bundle.id, out float retry) && Time.unscaledTime < retry) continue;
            pendingPickups[bundle.id] = Time.unscaledTime + PickupRetry;
#if UNITY_WEBGL && !UNITY_EDITOR
            MochiParkPickup(bundle.id);
#else
            ApplyParkPickup(JsonUtility.ToJson(new PickupResult { id = bundle.id, name = bundle.name, loot = bundle.loot }));
#endif
            return;
        }
    }

    [Preserve]
    public void ApplyParkDrops(string json)
    {
        var snapshot = JsonUtility.FromJson<ParkDrops>(json);
        if (snapshot?.drops == null) return;
        presentBundles.Clear();
        foreach (var bundle in snapshot.drops)
        {
            if (string.IsNullOrEmpty(bundle.id) || !presentBundles.Add(bundle.id)) continue;
            if (bundleData.ContainsKey(bundle.id)) continue;
            bundleData.Add(bundle.id, bundle);
            ShowBundle(bundle);
        }
        departedBundles.Clear();
        foreach (var id in bundleData.Keys)
            if (!presentBundles.Contains(id)) departedBundles.Add(id);
        foreach (var id in departedBundles) RemoveBundle(id);
    }

    [Preserve]
    public void ApplyParkPickup(string json)
    {
        var result = JsonUtility.FromJson<PickupResult>(json);
        if (result == null || string.IsNullOrEmpty(result.id)) return;
        if (result.failed)
        {
            // 이미 누가 주운 꾸러미만 지우고, 거리나 상태 때문에 실패하면 잠시 뒤 다시 시도한다.
            if (string.IsNullOrEmpty(result.message)) return;
            RemoveBundle(result.id);
            Announce(result.message);
            return;
        }
        RemoveBundle(result.id);
        var loot = result.loot;
        if (loot == null || Empty(loot)) return;
        Wallet.leaves = Mathf.Min(Wallet.leaves + Mathf.Max(0, loot.leaves), 1_000_000);
        Wallet.arrows = Mathf.Min(Wallet.arrows + Mathf.Max(0, loot.arrows), 1_000_000);
        Wallet.clothes |= loot.clothes & 3;
        Wallet.bow |= loot.bow;
        if (loot.blessing && !Wallet.blessing) Wallet.blessing = Wallet.blessingActive = true;
        Wallet.Save();
        RefreshEquipment();
        Announce($"{result.name} 님의 꾸러미를 주웠어요  ·  {Describe(loot)}", 3.5f);
    }
}
