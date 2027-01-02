using System;
using System.Runtime.InteropServices;
using UnityEngine;
using UnityEngine.Scripting;

public sealed partial class SkytrailGame
{
    internal enum AdventurePanel { None, Map, Quest, Shop, Bag }
    private static readonly int[] Prices = { 2, 3, 4, 1, 3 };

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
        public int token, score;
    }

#if UNITY_WEBGL && !UNITY_EDITOR
    [DllImport("__Internal")] private static extern int MochiSkytrailQuest(string payload);
#endif

    private SkytrailWorld world;
    private Transform scarf, cape, bowModel, arrowModel;
    private Vector3 arrowFrom, arrowTo;
    private float arrowFlight;
    private int nearby = -1;
    private int selectedRegion;
    private int currentRegion;
    private int runningRegion, runningToken, nextToken, runningGoal;
    private bool resultRecorded, summitLit, summitActive;
    private Vector3 ReturnFromSummit;
    private int summitPayment;
    private bool rangeActive;
    private int rangeHits, rangeScore, trainingArrows;
    private Vector3 rangeReturn, rangeCameraPosition, rangeCameraTarget;
    private Quaternion rangeReturnRotation;
    private float rangeAim, rangeLastShot, rangeStill, rangeTouch;
    private bool rangeArmed;

    internal SkytrailWallet Wallet { get; private set; }
    internal AdventurePanel Panel { get; private set; }
    internal int Nearby => nearby;
    internal int SelectedRegion => selectedRegion;
    internal int CurrentRegion => currentRegion;
    internal bool RangeActive => rangeActive;
    internal int RangeScore => rangeScore;
    internal int RangeGoal => world.Targets.Length;
    internal Vector2 RangeReticle
    {
        get
        {
            var point = view.WorldToViewportPoint(RangeAimPoint);
            return new Vector2(point.x, 1 - point.y);
        }
    }

    private Vector3 RangeAimPoint => SkytrailWorld.Regions[SkytrailWorld.RangeId].Centre + new Vector3(-rangeAim, .88f, -2.95f);
    internal int TrainingArrows => trainingArrows;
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
        bowModel = ChaseRoom.Group(cat, "장난감 활", new Vector3(.31f, .36f, -.05f));
        for (int i = -1; i <= 1; i++)
            ChaseRoom.Box(bowModel, "활대", new Vector3(0, i * .11f, i == 0 ? -.045f : .01f),
                new Vector3(.044f, .15f, .048f), 0xE4A76D).localRotation = Quaternion.Euler(i * 27, 0, 0);
        ChaseRoom.Box(bowModel, "활 시위", new Vector3(0, 0, .047f),
            new Vector3(.018f, .30f, .017f), 0xF4E4AA);
        arrowModel = ChaseRoom.Box(transform, "장난감 화살", Vector3.zero,
            new Vector3(.044f, .044f, .40f), 0xFFF0A5);
        arrowModel.gameObject.SetActive(false);
        RefreshEquipment();
    }

    private void RefreshEquipment()
    {
        scarf.gameObject.SetActive(Wallet.equipped == 1);
        cape.gameObject.SetActive(Wallet.equipped == 2);
        bowModel.gameObject.SetActive(Wallet.bow || rangeActive);
    }

    private void ResetAdventureRun()
    {
        summitLit = false;
        Panel = AdventurePanel.None;
        currentRegion = 0;
        nearby = -1;
        EndRange();
    }

    private bool AdventureBlocksInput => Panel != AdventurePanel.None || runningToken != 0 || parkPaused || browserPaused;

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
        AnimateArrow(dt);

        var position = CatPosition;
        currentRegion = summitActive ? SkytrailWorld.SummitId : 0;
        nearby = -1;
        for (int i = 1; i <= SkytrailWorld.PeakId; i++)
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
            if (!summitActive && Within(position, region.Marker, 1.62f)) nearby = i;
        }

        if (!summitActive && Within(position, SkytrailWorld.ClimbEntrance, 1.48f)) nearby = SkytrailWorld.SummitId;
    }

    private static bool Within(Vector3 position, Vector3 target, float radius) =>
        Mathf.Abs(position.y - target.y) < 1.25f && (new Vector2(position.x - target.x, position.z - target.z)).sqrMagnitude <= radius * radius;

    internal void Interact()
    {
        if (Cleared || Health == 0 || JournalOpen || AdventureBlocksInput) return;
        if (nearby < 1) return;
        selectedRegion = nearby;
        TogglePanel(AdventurePanel.Quest);
    }

    internal void Travel(int region)
    {
        if (Panel != AdventurePanel.Map || region < 0 || region > SkytrailWorld.PeakId || region == SkytrailWorld.SummitId || !Wallet.Found(region)) return;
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
        }
        Wallet.Save();
        RefreshEquipment();
    }

    internal void Equip(int item)
    {
        if (Panel != AdventurePanel.Bag || !HasItem(item)) return;
        if (item is 0 or 1) Wallet.equipped = Wallet.equipped == item + 1 ? 0 : item + 1;
        else if (item == 4) Wallet.blessingActive = !Wallet.blessingActive;
        else return;
        Wallet.Save();
        RefreshEquipment();
    }

    internal void BeginQuest()
    {
        if (Panel != AdventurePanel.Quest || selectedRegion != nearby) return;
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
            reward = SkytrailWallet.QuestReward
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
        Announce("웹 쓰담쓰담에서 이 미니게임을 열 수 있어요", 4);
    }

    [Preserve]
    public void ResolveWebQuest(string value)
    {
        if (runningToken == 0 || resultRecorded) return;
        QuestReply result = JsonUtility.FromJson<QuestReply>(value);
        if (result == null || result.token != runningToken || result.score is < 0 or > 10000) return;
        resultRecorded = true;
        FinishQuest(runningRegion, result.score, runningGoal);
    }

    [Preserve]
    public void ResumeWebQuest(string token)
    {
        if (runningToken == 0 || !int.TryParse(token, out int number) || number != runningToken) return;
        runningToken = 0;
        JournalOpen = false;
        if (!resultRecorded) Announce("퀘스트를 중단했어요");
    }

    private void FinishQuest(int region, int score, int goal)
    {
        int payment = Wallet.Record(region, score, goal);
        if (payment > 0) Announce($"퀘스트 완료  ·  간식 코인 +{payment}", 4);
        else
        {
            ChangeHealth(-QuestDamage);
            Announce($"목표 미달 · {score} / {goal}점 · 체력 -{QuestDamage}", 3);
        }
    }

    private void StartRange()
    {
        rangeActive = true;
        rangeHits = rangeScore = 0;
        rangeAim = rangeLastShot = rangeStill = rangeTouch = 0;
        rangeArmed = true;
        trainingArrows = Wallet.blessingActive ? 5 : 4;
        rangeReturn = CatPosition;
        rangeReturnRotation = motor.transform.rotation;
        var centre = SkytrailWorld.Regions[SkytrailWorld.RangeId].Centre;
        rangeCameraPosition = centre + new Vector3(0, 2.03f, 4.62f);
        rangeCameraTarget = centre + new Vector3(0, .87f, -1.42f);
        motor.enabled = false;
        motor.transform.SetPositionAndRotation(centre + Vector3.forward * .55f, Quaternion.Euler(0, 180, 0));
        motor.enabled = true;
        velocity = Vector3.zero;
        clickDestination = null;
        stick = steeringInput = Vector2.zero;
        touchJump = cameraDrag = false;
        mochi.Pose(0, 0, false, 0);
        foreach (var target in world.Targets) target.gameObject.SetActive(true);
        world.Markers[SkytrailWorld.RangeId].parent.gameObject.SetActive(false);
        RefreshEquipment();
        UpdateCamera(0);
        noticeTime = 0;
    }

    internal void SteerRangeFromTouch(int direction)
    {
        if (rangeActive) rangeTouch = direction * .16f;
    }

    internal void CancelRange()
    {
        EndRange();
        Announce("과녁 장난감 도전을 중단했어요");
    }

    private void EndRange()
    {
        if (!rangeActive) return;
        rangeActive = false;
        arrowFlight = 0;
        arrowModel.gameObject.SetActive(false);
        motor.enabled = false;
        motor.transform.SetPositionAndRotation(rangeReturn, rangeReturnRotation);
        motor.enabled = true;
        foreach (var target in world.Targets) target.gameObject.SetActive(true);
        world.Markers[SkytrailWorld.RangeId].parent.gameObject.SetActive(true);
        RefreshEquipment();
    }

    private void AnimateArrow(float dt)
    {
        if (arrowFlight > 0)
        {
            arrowFlight = Mathf.Max(0, arrowFlight - dt);
            arrowModel.position = Vector3.Lerp(arrowTo, arrowFrom, arrowFlight / .24f);
            arrowModel.gameObject.SetActive(arrowFlight > 0);
        }

    }

    private void AdvanceRange(float dt)
    {
        AnimateArrow(dt);
        if (arrowFlight > 0) return;
        if (rangeScore == RangeGoal || trainingArrows + Wallet.arrows == 0)
        {
            FinishQuest(SkytrailWorld.RangeId, rangeScore, RangeGoal);
            EndRange();
            return;
        }

        int direction = rangeTouch > 0 ? 1 : rangeTouch < 0 ? -1 : 0;
        if (Input.GetKey(KeyCode.LeftArrow)) direction--;
        if (Input.GetKey(KeyCode.RightArrow)) direction++;
        rangeTouch = Mathf.MoveTowards(rangeTouch, 0, dt);
        if (direction != 0)
        {
            rangeAim = Mathf.Clamp(rangeAim + Mathf.Clamp(direction, -1, 1) * dt * 3.1f, -2.92f, 2.92f);
            if (Mathf.Abs(rangeAim - rangeLastShot) >= .11f) rangeArmed = true;
            rangeStill = 0;
            return;
        }
        if (!rangeArmed) return;
        rangeStill += dt;
        if (rangeStill >= .48f) FireRangeShot();
    }

    private void FireRangeShot()
    {
        rangeArmed = false;
        rangeLastShot = rangeAim;
        if (trainingArrows > 0) trainingArrows--;
        else
        {
            Wallet.arrows--;
            Wallet.Save();
        }

        int hit = -1;
        var aim = RangeAimPoint;
        float tolerance = Wallet.bow ? .54f : .37f;
        for (int i = 0; i < world.Targets.Length; i++)
        {
            if ((rangeHits & (1 << i)) != 0) continue;
            if (Mathf.Abs(world.Targets[i].position.x - aim.x) > tolerance) continue;
            hit = i;
            break;
        }

        arrowFrom = CatPosition + Vector3.up * .61f;
        arrowTo = hit < 0 ? aim : world.Targets[hit].position;
        arrowModel.position = arrowFrom;
        arrowModel.rotation = Quaternion.LookRotation(arrowTo - arrowFrom);
        arrowFlight = .24f;
        arrowModel.gameObject.SetActive(true);
        if (hit < 0) return;
        rangeHits |= 1 << hit;
        rangeScore++;
        world.Targets[hit].gameObject.SetActive(false);
    }

    internal void ContinueExploring()
    {
        Cleared = false;
        SetSummitActive(false);
        spawn = ReturnFromSummit;
        Teleport();
        Announce(summitPayment > 0 ? $"구름길 완주 · 간식 코인 +{summitPayment}" : "구름길을 완주했어요", 4);
    }
}
