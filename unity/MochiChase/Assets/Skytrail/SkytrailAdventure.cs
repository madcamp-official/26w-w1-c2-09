using System;
using System.Runtime.InteropServices;
using UnityEngine;
using UnityEngine.Scripting;

public sealed partial class SkytrailGame
{
    internal enum AdventurePanel { None, Map, Quest, Shop, Bag }
    // 0~4는 장비, 5~8은 과일 모자(SkytrailHats)다.
    private static readonly int[] Prices = { 2, 3, 4, 1, 3, 2, 2, 2, 2 };
    internal const int FirstHatItem = 5;

    [Serializable]
    private sealed class QuestMessage
    {
        public int token;
        public string title, mode, background;
        public int goal, reward;
        public bool blessed;
    }

    [Serializable]
    private sealed class QuestReply
    {
        public int token, score, bonus;
    }

#if UNITY_WEBGL && !UNITY_EDITOR
    [DllImport("__Internal")] private static extern int MochiSkytrailQuest(string payload);
#endif

    private SkytrailWorld world;
    private Transform scarf, cape, dartGlove, hatModel;
    private int hatShown;
    private int nearby = -1;
    private int selectedRegion;
    private int currentRegion;
    private int runningRegion, runningToken, nextToken, runningGoal;
    private bool resultRecorded, summitLit, summitActive;
    private Vector3 ReturnFromSummit;
    private int summitPayment;
    private float celebrationTime;
    internal SkytrailWallet Wallet { get; private set; }
    internal string Celebration { get; private set; }
    internal float CelebrationOpacity => Mathf.Clamp01(celebrationTime * 1.6f);
    internal AdventurePanel Panel { get; private set; }
    internal int Nearby => nearby;
    internal int SelectedRegion => selectedRegion;
    internal int CurrentRegion => currentRegion;
    internal Vector3 CatPosition => motor ? motor.transform.position : Vector3.zero;
    internal Vector3[] SummitSteps => route.Steps;
    internal bool SummitLit => summitLit;
    internal bool SummitActive => summitActive;
    internal int SummitPayment => summitPayment;

    private void BuildAdventure(Transform cat)
    {
        world = new SkytrailWorld(transform);
#if UNITY_WEBGL && !UNITY_EDITOR
        Wallet = new SkytrailWallet();
#else
        Wallet = SkytrailWallet.Load();
        profileLoaded = true;
#endif
        scarf = ChaseRoom.Group(cat, "초록 스카프", Vector3.zero);
        ChaseRoom.Part(scarf, "스카프 매듭", PrimitiveType.Sphere, new Vector3(0, .32f, .24f),
            new Vector3(.51f, .145f, .24f), 0x497F69);
        ChaseRoom.Box(scarf, "늘어진 스카프", new Vector3(-.22f, .33f, .04f),
            new Vector3(.10f, .06f, .35f), 0x83C792).localRotation = Quaternion.Euler(0, -22, 13);
        cape = ChaseRoom.Box(cat, "딸기 망토", new Vector3(0, .49f, -.14f),
            new Vector3(.41f, .085f, .55f), 0xB9666E);
        ChaseRoom.Box(cape, "망토 자수", new Vector3(0, .55f, -.28f),
            new Vector3(.88f, .10f, .11f), 0xFFD18C);
        dartGlove = ChaseRoom.Part(cat, "다트 장갑", PrimitiveType.Sphere, new Vector3(.15f, .066f, .27f),
            new Vector3(.17f, .13f, .18f), 0x558C8Cu);
        dartModel = MakeDart();
        RefreshEquipment();
        world.ShowCleared(Wallet);
    }

    private void RefreshEquipment()
    {
        scarf.gameObject.SetActive(Wallet.equipped == 1);
        cape.gameObject.SetActive(Wallet.equipped == 2);
        dartGlove.gameObject.SetActive(Wallet.bow);
        // 고양이 모델을 새로 만들면 예전 과일도 함께 사라지므로 그때도 다시 얹는다.
        if (hatShown == Wallet.hat && (hatModel || Wallet.hat == 0)) return;
        if (hatModel) Destroy(hatModel.gameObject);
        hatModel = SkytrailHats.Build(mochi.HeadJoint, Wallet.hat);
        hatShown = Wallet.hat;
    }

    private void ResetAdventureRun()
    {
        summitLit = false;
        Panel = AdventurePanel.None;
        currentRegion = 0;
        nearby = -1;
        EndRange();
    }

    // 상점은 왼쪽에 붙어 열리므로 연 채로 걸어 다닐 수 있다.
    private bool AdventureBlocksInput => Panel is not (AdventurePanel.None or AdventurePanel.Shop) || runningToken != 0 || parkPaused || browserPaused;
    internal bool ShopOpen => Panel == AdventurePanel.Shop;
    internal static Rect ShopDock(float width) => new(16, 96, Mathf.Min(360, width * .45f), 384);

    private void ReadAdventureInput()
    {
        if (Cleared || Health == 0 || runningToken != 0 || parkPaused) return;
        if (Input.GetKeyDown(KeyCode.M)) TogglePanel(AdventurePanel.Map);
        if (Input.GetKeyDown(KeyCode.I)) TogglePanel(AdventurePanel.Bag);
        if (Input.GetKeyDown(KeyCode.E)) TogglePanel(AdventurePanel.Shop);
    }

    internal void TogglePanel(AdventurePanel panel)
    {
        if (runningToken != 0 || Cleared || Health == 0 || parkPaused || (rangeActive && panel != AdventurePanel.Shop)) return;
        JournalOpen = false;
        clickDestination = null;
        Panel = Panel == panel ? AdventurePanel.None : panel;
        stick = steeringInput = Vector2.zero;
        touchJump = false;
        cameraDrag = false;
    }

    internal void CloseAdventurePanel() => Panel = AdventurePanel.None;

    private void TrackAdventure(float dt)
    {
        var position = CatPosition;
        currentRegion = summitActive ? SkytrailWorld.SummitId : 0;
        nearby = -1;
        for (int i = 1; i < SkytrailWorld.Regions.Length; i++)
        {
            if (i == SkytrailWorld.SummitId) continue;
            var region = SkytrailWorld.Regions[i];
            if (world.Markers[i]) world.Markers[i].Rotate(0, 52 * dt, 0, Space.World);
            if (!Within(position, region.Centre, 4.15f)) continue;
            currentRegion = i;
            if (!Wallet.Found(i))
            {
                Wallet.discovered |= 1 << i;
                Wallet.shelter = i;
                Wallet.Save();
                Announce($"지역 발견  ·  {region.Name}");
                spawn = region.Centre + Vector3.back * 1.25f;
            }
            if (!summitActive && region.Quest != "" && Within(position, region.Marker, 1.62f)) nearby = i;
        }

        if (!summitActive && Within(position, SkytrailWorld.ClimbEntrance, 1.48f)) nearby = SkytrailWorld.SummitId;
        AutoStartClimb(position);
    }

    // 구름길은 첫 발판 앞 입장 게이트에 바짝 붙으면 따로 수락하지 않아도 시작한다. 그 자리를 벗어났다가 다시 와야 또 시작한다.
    // 광장 캣휠·캣타워 곁을 지나다 잘못 시작되지 않게 게이트 폭(좌우 1.6m)과 바로 앞 1m쯤만 본다.
    private bool climbArmed = true;
    private void AutoStartClimb(Vector3 position)
    {
        var gate = position - SkytrailWorld.ClimbStart;
        bool atStart = !summitActive && Mathf.Abs(gate.y) < 1.25f && Mathf.Abs(gate.x) <= 1.6f && gate.z >= -1.2f && gate.z <= 1f;
        if (!atStart)
        {
            climbArmed = true;
            return;
        }
        if (!climbArmed || Health == 0 || Cleared || JournalOpen || AdventureBlocksInput || runningToken != 0 || rangeActive) return;
        climbArmed = false;
        int wait = Wallet.RetryWait(SkytrailWorld.SummitId);
        if (wait > 0)
        {
            Announce($"모찌의 구름길은 {RetryClock(wait)} 뒤에 다시 도전할 수 있어요", 3);
            return;
        }
        CloseAdventurePanel();
        StartSummit();
        Celebrate("가장 높은 곳으로 올라가세요!");
        Announce("모찌의 구름길 시작 · 가장 높은 곳으로 올라가세요!", 4);
    }

    private static bool Within(Vector3 position, Vector3 target, float radius) =>
        Mathf.Abs(position.y - target.y) < 1.25f && (new Vector2(position.x - target.x, position.z - target.z)).sqrMagnitude <= radius * radius;

    internal void Interact()
    {
        if (Cleared || Health == 0 || JournalOpen || AdventureBlocksInput) return;
        if (RidingCatWheel || NearCatWheel)
        {
            ToggleCatWheel();
            return;
        }
        if (nearby < 1) return;
        int wait = Wallet.RetryWait(nearby);
        if (wait > 0)
        {
            Announce($"완료한 퀘스트예요 · {RetryClock(wait)} 뒤에 다시 도전할 수 있어요");
            return;
        }
        selectedRegion = nearby;
        TogglePanel(AdventurePanel.Quest);
    }

    internal static string RetryClock(int seconds) => $"{seconds / 60}:{seconds % 60:00}";

    internal void Travel(int region)
    {
        if (Panel != AdventurePanel.Map || region < 0 || region >= SkytrailWorld.Regions.Length || region == SkytrailWorld.SummitId || !Wallet.Found(region)) return;
        EndRange();
        if (summitActive)
        {
            SetSummitActive(false);
            NearPuzzle = false;
            Wallet.summit = null;
        }
        spawn = Shelter(region);
        currentRegion = region;
        Wallet.shelter = region;
        Wallet.Save();
        CloseAdventurePanel();
        Teleport();
        Announce($"{SkytrailWorld.Regions[region].Name}에 도착");
    }

    internal int QuestGoal(int region)
    {
        int baseGoal = SkytrailWorld.Regions[region].Goal;
        return region != SkytrailWorld.RangeId && Wallet.blessingActive ? Mathf.CeilToInt(baseGoal * .85f) : baseGoal;
    }

    internal bool HasItem(int item) => item switch
    {
        0 or 1 => (Wallet.clothes & (1 << item)) != 0,
        2 => Wallet.bow,
        3 => Wallet.arrows > 0,
        4 => Wallet.blessing,
        >= FirstHatItem and < FirstHatItem + SkytrailHats.Count => (Wallet.hats & (1 << (item - FirstHatItem))) != 0,
        _ => false
    };

    internal int ItemPrice(int item) => Prices[item];

    internal void Buy(int item)
    {
        if (Panel != AdventurePanel.Shop || parkPaused ||
            item < 0 || item >= Prices.Length || (item != 3 && HasItem(item)) || Wallet.leaves < Prices[item]) return;
        Wallet.leaves -= Prices[item];
        switch (item)
        {
            case 0:
            case 1:
                Wallet.clothes |= 1 << item;
                Wallet.equipped = item + 1;
                break;
            case 2: Wallet.bow = true; break;
            case 3: Wallet.arrows += 5; break;
            case 4: Wallet.blessing = Wallet.blessingActive = true; break;
            default:
                // 과일 모자는 사자마자 머리에 얹는다.
                Wallet.hats |= 1 << (item - FirstHatItem);
                Wallet.hat = item - FirstHatItem + 1;
                break;
        }
        Wallet.Save();
        RefreshEquipment();
    }

    internal void Equip(int item)
    {
        if (Panel != AdventurePanel.Bag || !HasItem(item)) return;
        if (item is 0 or 1) Wallet.equipped = Wallet.equipped == item + 1 ? 0 : item + 1;
        else if (item == 4) Wallet.blessingActive = !Wallet.blessingActive;
        else if (item >= FirstHatItem)
        {
            int kind = item - FirstHatItem + 1;
            Wallet.hat = Wallet.hat == kind ? 0 : kind;
        }
        else return;
        Wallet.Save();
        RefreshEquipment();
    }

    internal void BeginQuest()
    {
        if (Panel != AdventurePanel.Quest || selectedRegion != nearby) return;
        if (Wallet.RetryWait(selectedRegion) > 0)
        {
            CloseAdventurePanel();
            return;
        }
        var region = SkytrailWorld.Regions[selectedRegion];
        if (selectedRegion == SkytrailWorld.SummitId)
        {
            StartSummit();
            CloseAdventurePanel();
            return;
        }
        if (selectedRegion == SkytrailWorld.RangeId)
        {
            StartRange();
            CloseAdventurePanel();
            return;
        }
        var request = new QuestMessage
        {
            token = ++nextToken, title = region.Quest, mode = region.Mode, background = region.Background,
            goal = QuestGoal(selectedRegion), blessed = Wallet.blessingActive,
            reward = region.Reward
        };
#if UNITY_WEBGL && !UNITY_EDITOR
        if (MochiSkytrailQuest(JsonUtility.ToJson(request)) != 0)
        {
            runningToken = request.token;
            runningRegion = selectedRegion;
            runningGoal = request.goal;
            resultRecorded = false;
            CloseAdventurePanel();
            stick = Vector2.zero;
            touchJump = false;
            return;
        }
#endif
        CloseAdventurePanel();
        Announce("웹 모찌나가요에서 이 미니게임을 열 수 있어요", 4);
    }

    [Preserve]
    public void ResolveWebQuest(string value)
    {
        if (runningToken == 0 || resultRecorded) return;
        QuestReply result = JsonUtility.FromJson<QuestReply>(value);
        if (result == null || result.token != runningToken || result.score is < 0 or > 10000) return;
        resultRecorded = true;
        FinishQuest(runningRegion, result.score, runningGoal, result.bonus);
    }

    [Preserve]
    public void ResumeWebQuest(string token)
    {
        if (runningToken == 0 || !int.TryParse(token, out int number) || number != runningToken) return;
        runningToken = 0;
        JournalOpen = false;
        if (!resultRecorded) Announce("퀘스트를 중단했어요");
    }

    private void FinishQuest(int region, int score, int goal, int bonus = 0)
    {
        int payment = Wallet.Record(region, score, goal, bonus);
        if (payment > 0)
        {
            world.ShowCleared(Wallet);
            Celebrate("퀘스트 완료!");
            Announce($"퀘스트 완료  ·  간식 코인 +{payment}", 4);
        }
        else
        {
            ChangeHealth(-QuestDamage);
            Announce($"목표 미달 · {score} / {goal}점 · 체력 -{QuestDamage}", 3);
        }
    }

    internal void Celebrate(string message)
    {
        Celebration = message;
        celebrationTime = 2.6f;
    }

    private void FadeCelebration(float dt) => celebrationTime = Mathf.Max(0, celebrationTime - dt);

    internal void ContinueExploring()
    {
        Cleared = false;
        SetSummitActive(false);
        spawn = ReturnFromSummit;
        Teleport();
        Announce(summitPayment > 0 ? $"구름길 완주 · 간식 코인 +{summitPayment}" : "구름길을 완주했어요", 4);
    }
}
