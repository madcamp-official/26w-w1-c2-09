using System;
using System.Collections.Generic;
using System.Runtime.InteropServices;
using UnityEngine;

[Serializable]
internal sealed class SkytrailWallet
{
    private const string Key = "skytrail.adventure.v1";
    private const string LegacyClaimedKey = "skytrail.adventure.imported";

#if UNITY_WEBGL && !UNITY_EDITOR
    [DllImport("__Internal")] private static extern void MochiParkProgress(string wallet);
#endif

    [Serializable]
    public sealed class SummitRun
    {
        public int seeds, seals, hearts, puzzle, seconds;
        public bool active, hidden;
    }
    [Serializable]
    internal sealed class Hold
    {
        public string id;
        public int amount;
    }

    public List<Hold> wagers = new();
    public int version = 2;
    public int hearts = SkytrailGame.MaxHearts;
    public string[] parkSettlements = Array.Empty<string>();
    public int leaves;
    public int arrows;
    public int clothes;
    public int equipped;
    public bool bow;
    public bool blessing;
    public bool blessingActive;
    public int discovered = 1;
    public int cleared;
    public int shelter, bestSeconds;
    public SummitRun summit;
    public int[] best = new int[SkytrailWorld.Regions.Length];

    internal static SkytrailWallet Load()
    {
        try
        {
            string json = PlayerPrefs.GetString(Key, "");
            var saved = JsonUtility.FromJson<SkytrailWallet>(json);
            if (saved != null && saved.RestoreRegionRecords())
            {
                // Prior saves used version one implicitly and did not persist health.
                if (!json.Contains("\"version\"") || saved.version < 2)
                {
                    saved.version = 2;
                    saved.hearts = SkytrailGame.MaxHearts;
                }
                saved.hearts = Mathf.Clamp(saved.hearts, 0, SkytrailGame.MaxHearts);
                if (!json.Contains("\"bestSeconds\"")) saved.bestSeconds = PlayerPrefs.GetInt("skytrail.bestSeconds", 0);
                saved.parkSettlements ??= Array.Empty<string>();
                saved.wagers ??= new List<Hold>();
                return saved;
            }
        }
        catch (ArgumentException) { }
        return new SkytrailWallet();
    }

    internal bool RestoreRegionRecords()
    {
        if (best?.Length == 7) Array.Resize(ref best, SkytrailWorld.Regions.Length);
        return best?.Length == SkytrailWorld.Regions.Length;
    }

    internal static SkytrailWallet ClaimLocalProgress(string account)
    {
        string claimedBy = PlayerPrefs.GetString(LegacyClaimedKey, "");
        if (claimedBy.Length != 0 && claimedBy != account) return new SkytrailWallet();
        var saved = Load();
        PlayerPrefs.SetString(LegacyClaimedKey, account);
        PlayerPrefs.Save();
        return saved;
    }

    internal void Save()
    {
#if UNITY_WEBGL && !UNITY_EDITOR
        MochiParkProgress(JsonUtility.ToJson(this));
#else
        PlayerPrefs.SetString(Key, JsonUtility.ToJson(this));
        PlayerPrefs.Save();
#endif
    }

    internal bool Found(int region) => (discovered & (1 << region)) != 0;
    internal bool Cleared(int region) => (cleared & (1 << region)) != 0;

    internal bool AcceptSettlement(string id)
    {
        if (!Guid.TryParse(id, out _) || Array.IndexOf(parkSettlements, id) >= 0) return false;
        int keep = Mathf.Min(parkSettlements.Length, 23);
        var latest = new string[keep + 1];
        Array.Copy(parkSettlements, parkSettlements.Length - keep, latest, 0, keep);
        latest[keep] = id;
        parkSettlements = latest;
        return true;
    }

    internal const int QuestReward = 1;

    internal int Record(int region, int score, int goal)
    {
        best[region] = Mathf.Max(best[region], score);
        int payment = 0;
        if (score >= goal)
        {
            payment = QuestReward;
            cleared |= 1 << region;
            leaves += payment;
        }
        Save();
        return payment;
    }
}
