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
    public int version = 3;
    public float health = SkytrailGame.MaxHealth;
    public float recoveryDelay;
    public int hearts;
    public string[] parkSettlements = Array.Empty<string>();
    public int leaves;
    public int arrows;
    public int clothes;
    public int equipped;
    // 가진 과일 모자(비트)와 지금 머리에 얹은 과일(0이면 없음). SkytrailHats 참고
    public int hats;
    public int hat;
    public bool bow;
    public bool blessing;
    public bool blessingActive;
    public int discovered = 1;
    public int cleared;
    public int shelter, bestSeconds;
    public float wheelMeters;
    public SummitRun summit;
    public int[] best = new int[SkytrailWorld.Regions.Length];
    // 마지막으로 완료한 시각(유닉스 초). 완료한 퀘스트는 이 시각부터 2분 뒤에 다시 도전할 수 있다.
    public long[] clearedAt = new long[SkytrailWorld.Regions.Length];

    internal static SkytrailWallet Load()
    {
        try
        {
            string json = PlayerPrefs.GetString(Key, "");
            var saved = JsonUtility.FromJson<SkytrailWallet>(json);
            if (saved != null && saved.RestoreRegionRecords())
            {
                if (!json.Contains("\"version\"")) saved.version = 1;
                saved.RestoreHealth();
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
        // 지역이 늘어난 뒤에도 예전 기록(7칸, 8칸)을 그대로 이어 쓴다.
        if (best != null && best.Length < SkytrailWorld.Regions.Length) Array.Resize(ref best, SkytrailWorld.Regions.Length);
        if (clearedAt == null) clearedAt = new long[SkytrailWorld.Regions.Length];
        else if (clearedAt.Length != SkytrailWorld.Regions.Length) Array.Resize(ref clearedAt, SkytrailWorld.Regions.Length);
        return best?.Length == SkytrailWorld.Regions.Length;
    }

    internal void RestoreHealth()
    {
        if (version < 3)
        {
            health = version == 2 ? Mathf.Round(SkytrailGame.MaxHealth * (Mathf.Clamp(hearts, 0, 3) / 3f))
                : SkytrailGame.MaxHealth;
            recoveryDelay = 0;
            version = 3;
        }
        health = Mathf.Clamp(health, 0, SkytrailGame.MaxHealth);
        recoveryDelay = Mathf.Clamp(recoveryDelay, 0, SkytrailGame.RecoveryDelay);
        hearts = 0;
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

    internal const int RetrySeconds = 120;
    private static long Now => DateTimeOffset.UtcNow.ToUnixTimeSeconds();

    // 완료한 뒤 다시 도전할 수 있을 때까지 남은 초. 0이면 바로 도전할 수 있다.
    internal int RetryWait(int region)
    {
        if (!Cleared(region) || clearedAt == null || region >= clearedAt.Length) return 0;
        long left = clearedAt[region] + RetrySeconds - Now;
        return left <= 0 ? 0 : (int)Mathf.Min(left, RetrySeconds);
    }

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

    // 이어서 도전한 레벨 2~5를 모두 깨면 2 + 3 + 4 + 5개를 더 받는다.
    internal const int MaxQuestBonus = 14;

    internal int Record(int region, int score, int goal, int bonus = 0)
    {
        best[region] = Mathf.Max(best[region], score);
        int payment = 0;
        if (score >= goal)
        {
            payment = SkytrailWorld.Regions[region].Reward + Mathf.Clamp(bonus, 0, MaxQuestBonus);
            cleared |= 1 << region;
            clearedAt[region] = Now;
            leaves += payment;
        }
        Save();
        return payment;
    }
}
