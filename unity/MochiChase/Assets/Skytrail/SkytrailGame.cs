using System.Collections.Generic;
using System.Globalization;
using System.Runtime.InteropServices;
using UnityEngine;
using UnityEngine.SceneManagement;
using UnityEngine.Scripting;

public sealed partial class SkytrailGame : MonoBehaviour
{
    internal const string SceneName = "Skytrail";
    internal const int MaxHealth = 100;
    internal const float RecoveryDelay = 10;
    private const float RecoveryInterval = 10;
    private const int WaterDamage = 20;
    private const float WaterDamageInterval = 1;
    private const int ThornDamage = 10;
    private const int QuestDamage = 30;
    private const int FruitHealing = 30;
    private const float Gravity = 23f;
    private const float JumpSpeed = 8.9f;
    private const float Speed = 5.55f;
    private const float KeyboardTurnSpeed = 280f;
    // 빙판과 점프 버섯을 처음 만났을 때만 안내한다.
    private bool slidHint, bouncedHint;
    // 방향키로 방향을 바꾸면 시점이 새 방향으로 이 시간 동안 천천히 돈다.
    private const float CameraTurnSeconds = .5f;
    private const float CameraFollowSeconds = .5f;
    internal const float WheelRewardMeters = 400;
    private SkytrailRoute route;
    private static readonly Vector3 HeadCentre = new(0, .5f, .46f);
    private static readonly Vector3 RumpCentre = new(0, .44f, -.28f);
    private const float BodyRadius = .2f;
    private readonly Collider[] bodyContacts = new Collider[16];
    private CharacterController motor;
    private MochiModel mochi;
    private SkytrailFlowers flowers;
    private readonly SkytrailCatReactions catReactions = new();
    private Camera view;
    private Vector3 velocity;
    private Vector3 spawn;
    private Vector2 stick;
    // 휴대폰 왼쪽 아래 질주 버튼을 누르고 있는지
    private bool touchSprint;
    private Vector3? clickDestination;
    private float yaw, pitch, cameraDistance;
    private bool browserPaused;
    private float cameraYawVelocity, manualViewUntil, steeringYaw;
    private Vector2 steeringInput;
    private float clickStuck;
    private float cameraTurnFrom, cameraTurnGoal, cameraTurnStart;
    private bool cameraTurning;
    private float nextRetryCheck;
    private float stride, airTime, jumpBuffer, damageFlash, noticeTime;
    private float recoveryTick, recoverySaveTime, submergedSeconds;
    private bool thornContact;
    private float elapsed;
    private bool touchJump;
    private bool cameraDrag, backpedaling;
    private Vector3 lastPointer;
    private int checkpoint;
    private int puzzleProgress;
    private int lastPlate;
    private bool puzzleClueSeen;
    private bool profileLoaded;

    [System.Serializable]
    private sealed class ParkProfile
    {
        public string id;
        public int breed;
        public bool hasWallet;
        public SkytrailWallet wallet;
    }

    internal float Health => Wallet?.health ?? MaxHealth;
    internal float RecoveryRemaining => Wallet?.recoveryDelay ?? 0;
    internal int SeedCount { get; private set; }
    internal int SealCount { get; private set; }
    internal bool JournalOpen { get; set; }
    internal bool Cleared { get; private set; }
    internal bool TouchControls { get; private set; }
    internal string Notice { get; private set; }
    internal float NoticeOpacity => Mathf.Clamp01(noticeTime * 2);
    internal float DamageOpacity => Mathf.Clamp01(damageFlash / .45f);
    internal int ElapsedSeconds => Mathf.FloorToInt(elapsed);
    internal int BestSeconds => Wallet.bestSeconds;
    internal bool PuzzleSolved => puzzleProgress == 3;
    internal int PuzzleProgress => puzzleProgress;
    internal bool HiddenShard { get; private set; }
    internal bool NearPuzzle { get; private set; }
    // 고양이가 올라탄 캣타워. 없으면 null이다.
    private SkytrailCatTower TowerUnder => System.Array.Find(world.CatTowers, tower => tower.IsOnTop(CatPosition));
    internal bool OnCatTower => motor.isGrounded && TowerUnder != null;
    internal bool RidingCatWheel { get; private set; }
    // 가까이 있는 캣휠과 지금 타고 있는 캣휠
    private SkytrailCatWheel WheelNearby => System.Array.Find(world.CatWheels, wheel => wheel.IsNear(CatPosition));
    private SkytrailCatWheel ridingWheel;
    private SkytrailCatTower spinTower;
    private const float TowerSpinDelay = .45f;
    private float towerRest;
    private bool spinningOnTower;
    // 구름길 도전 중에도 광장의 캣타워와 캣휠은 그대로 쓸 수 있다.
    internal bool NearCatTower => System.Array.Exists(world.CatTowers, tower => tower.IsNear(CatPosition));
    // 옆 안내소와 둘 다 가까우면 퀘스트 안내를 먼저 보여 준다.
    internal bool NearCatWheel => nearby == -1 && WheelNearby != null;

    internal static bool TryOpenFromWeb()
    {
#if UNITY_WEBGL && !UNITY_EDITOR
        if (System.Uri.TryCreate(Application.absoluteURL, System.UriKind.Absolute, out var uri)
            && uri.Query == "?mode=skytrail")
        {
            SceneManager.LoadScene(SceneName);
            return true;
        }
#endif
        return false;
    }

#if UNITY_WEBGL && !UNITY_EDITOR
    [DllImport("__Internal")] private static extern void MochiPartyReady();
#endif

    private void Start()
    {
#if UNITY_WEBGL && !UNITY_EDITOR
        WebGLInput.captureAllKeyboardInput = false;
#endif
        Application.targetFrameRate = 60;
        QualitySettings.antiAliasing = 2;
        RenderSettings.fog = true;
        RenderSettings.fogColor = SkytrailRoute.Sky;
        RenderSettings.fogMode = FogMode.Linear;
        RenderSettings.fogStartDistance = 16;
        RenderSettings.fogEndDistance = 69;

        route = new SkytrailRoute(transform);
        var cat = ChaseRoom.Group(transform, "모찌", Vector3.zero);
        motor = cat.gameObject.AddComponent<CharacterController>();
        motor.center = Vector3.up * .32f;
        motor.height = .64f;
        motor.radius = .23f;
        motor.skinWidth = .025f;
        motor.stepOffset = .17f;
        motor.minMoveDistance = 0;
        mochi = new MochiModel(cat, detailed: true);
        BuildAdventure(cat);
        flowers = new SkytrailFlowers(transform, cat, world.FlowerBeds);

        view = ChaseRoom.Group(transform, "구름길 카메라", Vector3.zero).gameObject.AddComponent<Camera>();
        view.clearFlags = CameraClearFlags.SolidColor;
        view.backgroundColor = SkytrailRoute.Sky;
        view.fieldOfView = 58;
        view.nearClipPlane = .04f;
        view.farClipPlane = 115;
        var hud = gameObject.AddComponent<SkytrailHud>();
        hud.Initialize(this);
        Physics.SyncTransforms();
        Restart();
        if (profileLoaded) RestoreShelter();
#if UNITY_WEBGL && !UNITY_EDITOR
        MochiPartyReady();
#endif
    }

    [Preserve]
    public void LoadParkProfile(string json)
    {
        if (profileLoaded) return;
        var profile = JsonUtility.FromJson<ParkProfile>(json);
        if (profile == null || !System.Guid.TryParse(profile.id, out _)) return;
        var saved = profile.hasWallet ? profile.wallet : SkytrailWallet.ClaimLocalProgress(profile.id);
        if (saved == null || !saved.RestoreRegionRecords()) return;
        saved.RestoreHealth();
        if (saved.equipped == 6) saved.equipped = 0;
        if (profile.breed > 0)
        {
            mochi.Remove();
            mochi = new MochiModel(motor.transform, profile.breed, detailed: true);
        }
        Wallet = saved;
        profileLoaded = true;
        RestoreShelter();
        RefreshEquipment();
        world.ShowCleared(Wallet);
        Wallet.Save();
    }

    // 광장 술래잡기터는 출발점 바로 옆이라 그곳을 발견해도 광장 출발점에서 다시 시작한다.
    private static Vector3 Shelter(int region) => region == 0 || region == SkytrailWorld.ChaseId ? Vector3.back * .8f
        : SkytrailWorld.Regions[region].Centre + Vector3.back * 1.25f;

    private void RestoreShelter()
    {
        spawn = Shelter(Wallet.shelter == SkytrailWorld.SummitId ? 0 : Mathf.Clamp(Wallet.shelter, 0, SkytrailWorld.Regions.Length - 1));
        if (Wallet.summit is { active: true } run)
        {
            ReturnFromSummit = SkytrailWorld.ClimbEntrance - Vector3.forward * .55f;
            SetSummitActive(true);
            SeedCount = RestoreCollectibles(route.Seeds, run.seeds);
            SealCount = RestoreCollectibles(route.Seals, run.seals);
            RestoreCollectibles(route.Hearts, run.hearts);
            puzzleProgress = run.puzzle;
            route.SetPuzzleLights(puzzleProgress);
            route.Shortcut.gameObject.SetActive(PuzzleSolved);
            if (!PuzzleSolved) route.Seals[1].gameObject.SetActive(false);
            HiddenShard = run.hidden;
            route.MoonShard.gameObject.SetActive(!HiddenShard);
            elapsed = run.seconds;
            for (int i = 0; i < route.Seals.Length; i++)
                if ((run.seals & (1 << i)) != 0) checkpoint = i;
            spawn = checkpoint < 0 ? route.Steps[0] + Vector3.forward * 1.85f : route.Checkpoints[checkpoint];
        }
        Teleport();
    }

    private static int RestoreCollectibles(Transform[] objects, int mask)
    {
        int count = 0;
        for (int i = 0; i < objects.Length; i++)
        {
            bool collected = (mask & (1 << i)) != 0;
            objects[i].gameObject.SetActive(!collected);
            if (collected) count++;
        }
        return count;
    }

    private static int Collected(Transform[] objects)
    {
        int mask = 0;
        for (int i = 0; i < objects.Length; i++)
            if (!objects[i].gameObject.activeSelf) mask |= 1 << i;
        return mask;
    }

    private void SaveSummit()
    {
        Wallet.summit = new SkytrailWallet.SummitRun {
            active = true, seeds = Collected(route.Seeds), seals = Collected(route.Seals) & (PuzzleSolved ? 7 : 5),
            hearts = Collected(route.Hearts), puzzle = puzzleProgress, hidden = HiddenShard, seconds = ElapsedSeconds,
        };
        Wallet.Save();
    }

    internal void Restart()
    {
        ResetAdventureRun();
        ResetSummitRoute();
        SetSummitActive(false);
        spawn = route.Steps[0] + Vector3.back * .8f;
        Teleport();
        Announce("안내소에서 미니게임을 고르고, 지도에서 마을을 둘러보세요", 3.5f);
    }

    private void ResetSummitRoute()
    {
        SeedCount = SealCount = 0;
        checkpoint = -1;
        elapsed = damageFlash = 0;
        Cleared = JournalOpen = HiddenShard = NearPuzzle = puzzleClueSeen = summitLit = false;
        puzzleProgress = 0;
        lastPlate = -1;
        route.ResetPuzzle();
        route.Beacon.gameObject.SetActive(false);
    }

    private void SetSummitActive(bool active)
    {
        summitActive = active;
        world.ClimbGate.gameObject.SetActive(!active);
        foreach (var seed in route.Seeds) seed.gameObject.SetActive(active);
        foreach (var seal in route.Seals) seal.gameObject.SetActive(active);
        foreach (var heart in route.Hearts) heart.gameObject.SetActive(active);
        route.Seals[1].gameObject.SetActive(false);
        route.MoonShard.gameObject.SetActive(active);
    }

    private void StartSummit()
    {
        ResetSummitRoute();
        ReturnFromSummit = CatPosition;
        SetSummitActive(true);
        spawn = route.Steps[0] + Vector3.forward * 1.85f;
        Teleport();
        SaveSummit();
        Announce("구름길 시작 · 간식 조각 6개와 체크 도장 3개 모으기", 4);
    }

    private void Update()
    {
        if (!profileLoaded) return;
        UpdateParkPresence();
        if (Time.unscaledTime >= nextRetryCheck)
        {
            // 다시 도전할 시간이 된 퀘스트의 안내소 수정을 되살린다.
            nextRetryCheck = Time.unscaledTime + 1;
            world.ShowCleared(Wallet);
        }
        UpdateBundles();
        world.Ducks.Animate(Time.time);
        world.Mushrooms.Animate(Mathf.Min(Time.unscaledDeltaTime, .05f));
        if (browserPaused) return;
        ReadAdventureInput();
        if (runningToken == 0 && !parkPaused) AdvanceRecovery(Time.unscaledDeltaTime);
        if (Input.GetKeyDown(KeyCode.Escape) && Panel != AdventurePanel.None) CloseAdventurePanel();
        else if (!rangeActive && !AdventureBlocksInput && (Input.GetKeyDown(KeyCode.Q) || Input.GetKeyDown(KeyCode.Escape)))
        {
            if (!Cleared && Health > 0 && summitActive) JournalOpen = !JournalOpen;
        }
        if (rangeActive)
        {
            if (!AdventureBlocksInput && !ShopOpen) AdvanceRange(Mathf.Min(Time.unscaledDeltaTime, .05f));
            return;
        }
        if (Input.GetKeyDown(KeyCode.Return) || Input.GetKeyDown(KeyCode.KeypadEnter))
        {
            if (Panel == AdventurePanel.Quest)
            {
                BeginQuest();
                return;
            }
            if (Cleared) ContinueExploring();
            else if (JournalOpen) JournalOpen = false;
            else Interact();
        }
        if (Cleared || JournalOpen || Health == 0 || AdventureBlocksInput) return;
        if (Input.GetKeyDown(KeyCode.F)) AttackNearbyGuest();
        if (Input.GetKeyDown(KeyCode.G)) GreetGuest("heart");
        if (Input.GetKeyDown(KeyCode.R)) ChallengeGuest();

        float dt = Mathf.Min(Time.unscaledDeltaTime, .05f);
        if (summitActive) elapsed += Time.unscaledDeltaTime;
        noticeTime = Mathf.Max(0, noticeTime - dt);
        damageFlash = Mathf.Max(0, damageFlash - dt);
        ReadLook();
        float x = Axis(KeyCode.D, KeyCode.RightArrow, KeyCode.A, KeyCode.LeftArrow);
        float z = Axis(KeyCode.W, KeyCode.UpArrow, KeyCode.S, KeyCode.DownArrow);
        bool wheelSprint = RidingCatWheel && (Input.GetKey(KeyCode.LeftShift) || Input.GetKey(KeyCode.RightShift) || touchSprint);
        float wheelMeters = 0;
        foreach (var wheel in world.CatWheels)
        {
            bool mine = RidingCatWheel && wheel == ridingWheel;
            float meters = wheel.Advance(mine ? Mathf.Clamp01(z + stick.y) : 0, mine && wheelSprint, dt);
            if (mine) wheelMeters = meters;
        }
        if (RidingCatWheel)
        {
            RunCatWheel(wheelMeters);
            if (Input.GetKeyDown(KeyCode.Space) || touchJump) ToggleCatWheel();
            else
            {
                float pace = ridingWheel.Pace;
                stride += 19f * pace * dt;
                mochi.Pose(stride, 29f * Mathf.Min(pace, 1) * Mathf.Sin(stride), false, 0);
            }
            return;
        }
        var under = motor.isGrounded ? TowerUnder : null;
        bool onTower = under != null;
        bool pushTower = onTower && (z > 0 || stick.y > .55f);
        bool leavingTower = !pushTower && (x != 0 || z < 0 || stick.sqrMagnitude > .04f || clickDestination != null);
        towerRest = onTower && !leavingTower ? towerRest + dt : 0;
        bool turnTower = pushTower || towerRest > TowerSpinDelay;
        // 모든 캣타워를 돌려야 내려온 뒤에도 천천히 멈춘다. 고양이를 싣고 도는 것은 올라탄 캣타워뿐이다.
        var carriedByTower = Vector3.zero;
        float towerAngle = 0;
        foreach (var tower in world.CatTowers)
        {
            bool mine = tower == under;
            var motion = tower.Advance(CatPosition, mine, mine && turnTower, dt, out float angle);
            if (!mine) continue;
            carriedByTower = motion;
            towerAngle = angle;
        }
        if (under != null) spinTower = under;
        spinningOnTower = onTower && !leavingTower && under.Pace > .15f;
        if (onTower && !leavingTower && towerAngle > 0) motor.transform.Rotate(0, towerAngle, 0, Space.World);
        if (turnTower)
        {
            z = Mathf.Min(z, 0);
            clickDestination = null;
        }
        backpedaling = z < 0;
        var moveStick = turnTower ? new Vector2(stick.x, Mathf.Min(stick.y, 0)) : stick;
        var direction = backpedaling ? Vector2.down : Vector2.ClampMagnitude(new Vector2(x, z) + moveStick, 1);
        if (direction.sqrMagnitude > .015f)
        {
            clickDestination = null;
            if (backpedaling)
            {
                steeringInput = Vector2.zero;
                cameraYawVelocity = 0;
            }
            else direction = SteerFromCamera(direction, x != 0 || z != 0);
        }
        else
        {
            steeringInput = Vector2.zero;
            if (!TouchControls)
            {
#if !UNITY_WEBGL || UNITY_EDITOR
                if (Input.GetMouseButtonDown(0)) ReadClickDestination(Input.mousePosition);
#endif
                if (clickDestination is Vector3 target)
                {
                    var offset = target - motor.transform.position;
                    offset.y = 0;
                    if (offset.sqrMagnitude <= .20f * .20f) clickDestination = null;
                    else
                    {
                        var local = Quaternion.Euler(0, -yaw, 0) * offset;
                        direction = Vector2.ClampMagnitude(new Vector2(local.x, local.z) * 2.5f, 1);
                    }
                }
            }
        }
        bool jump = Input.GetKeyDown(KeyCode.Space) || touchJump;
        touchJump = false;
        bool sprint = Input.GetKey(KeyCode.LeftShift) || Input.GetKey(KeyCode.RightShift) || touchSprint;
        float turnSpeed = x != 0 || z != 0 ? KeyboardTurnSpeed : 1000f;
        Advance(direction, carriedByTower, jump, sprint, dt, turnSpeed);
        TrackAdventure(dt);
    }

    private static int Axis(KeyCode positive, KeyCode altPositive, KeyCode negative, KeyCode altNegative) =>
        (Input.GetKey(positive) || Input.GetKey(altPositive) ? 1 : 0) -
        (Input.GetKey(negative) || Input.GetKey(altNegative) ? 1 : 0);

    // 캣휠로 달린 거리는 내려도 이어지고, 400m마다 간식 코인 1개를 받는다.
    private void RunCatWheel(float meters)
    {
        Wallet.wheelMeters = Mathf.Max(0, Wallet.wheelMeters) + meters;
        if (Wallet.wheelMeters < WheelRewardMeters) return;
        int coins = Mathf.FloorToInt(Wallet.wheelMeters / WheelRewardMeters);
        Wallet.wheelMeters -= coins * WheelRewardMeters;
        Wallet.leaves = Mathf.Min(Wallet.leaves + coins, 1_000_000);
        Wallet.Save();
        Announce($"캣휠 {WheelRewardMeters:0}m 달리기  ·  간식 코인 +{coins}", 3);
    }

    private void ToggleCatWheel()
    {
        if (RidingCatWheel) Wallet.Save();
        if (!RidingCatWheel) ridingWheel = WheelNearby ?? ridingWheel ?? world.CatWheels[0];
        RidingCatWheel = !RidingCatWheel;
        var wheel = ridingWheel;
        motor.enabled = false;
        motor.transform.SetPositionAndRotation(RidingCatWheel ? wheel.RunningPosition : wheel.Entrance + Vector3.up * .04f,
            Quaternion.Euler(0, RidingCatWheel ? 270 : 180, 0));
        motor.enabled = true;
        velocity = Vector3.zero;
        stick = steeringInput = Vector2.zero;
        clickDestination = null;
        touchJump = backpedaling = false;
        airTime = jumpBuffer = 0;
        flowers.Clear();
        catReactions.Reset();
        mochi.Pose(0, 0, false, 0);
        if (RidingCatWheel)
        {
            yaw = 23;
            pitch = 13;
        }
        UpdateCamera(0);
    }

    private Vector2 SteerFromCamera(Vector2 direction, bool keyboard)
    {
        // Keep held movement on its original heading as the follow camera turns behind the cat.
        var unit = direction.normalized;
        if (Vector2.Dot(unit, steeringInput) < .94f)
        {
            steeringInput = unit;
            steeringYaw = yaw;
            cameraTurning = keyboard;
            cameraTurnFrom = yaw;
            cameraTurnGoal = yaw + Mathf.Atan2(unit.x, unit.y) * Mathf.Rad2Deg;
            cameraTurnStart = Time.unscaledTime;
        }
        var local = Quaternion.Euler(0, Mathf.DeltaAngle(yaw, steeringYaw), 0)
            * new Vector3(direction.x, 0, direction.y);
        return new Vector2(local.x, local.z);
    }

    private void Advance(Vector2 direction, Vector3 platformMotion, bool jump, bool sprint, float dt, float turnSpeed)
    {
        airTime = motor.isGrounded ? .10f : Mathf.Max(0, airTime - dt);
        jumpBuffer = jump ? .13f : Mathf.Max(0, jumpBuffer - dt);
        var heading = Quaternion.Euler(0, yaw, 0) * new Vector3(direction.x, 0, direction.y);
        var horizontal = new Vector3(velocity.x, 0, velocity.z);
        if (backpedaling) horizontal = heading * Mathf.Max(0, Vector3.Dot(horizontal, heading));
        // 눈밭 빙판 위에서는 잘 미끄러진다.
        bool icy = motor.isGrounded && SkytrailIce.On(CatPosition);
        if (icy && !slidHint)
        {
            slidHint = true;
            Announce("꽁꽁 빙판! 미끄러우니 조심해요", 2.5f);
        }
        horizontal = Vector3.MoveTowards(horizontal,
            heading * (sprint ? Speed * 1.31f : Speed), (icy ? SkytrailIce.Grip : motor.isGrounded ? 48f : 30f) * dt);
        float vertical = motor.isGrounded && velocity.y < 0 ? -2f : velocity.y;
        if (jumpBuffer > 0 && airTime > 0)
        {
            vertical = JumpSpeed;
            jumpBuffer = airTime = 0;
        }
        // 단풍 숲 점프 버섯 갓에 내려앉으면 높이 튀어 오른다.
        int mushroom = motor.isGrounded ? world.Mushrooms.Under(CatPosition) : -1;
        if (mushroom >= 0)
        {
            vertical = SkytrailMushrooms.BounceSpeed;
            jumpBuffer = airTime = 0;
            world.Mushrooms.Squish(mushroom);
            if (!bouncedHint)
            {
                bouncedHint = true;
                Announce("점프 버섯! 높이 튀어 올라요", 2.5f);
            }
        }
        vertical = Mathf.Max(-27, vertical - Gravity * dt);
        velocity = horizontal + Vector3.up * vertical;
        var nextFeet = motor.transform.position + velocity * dt;
        if (dt > 0 && nextFeet.y < SkytrailTerrain.SeaMaxDepth && SkytrailTerrain.TouchesWater(nextFeet, out bool swimmingAtSea) && swimmingAtSea)
            velocity.y += (SkytrailTerrain.SeaMaxDepth - nextFeet.y) / dt;
        var start = motor.transform.position;
        var facing = motor.transform.rotation;
        var contact = motor.Move(velocity * dt + platformMotion);
        if ((contact & CollisionFlags.Above) != 0 && velocity.y > 0) velocity.y = 0;
        if ((contact & CollisionFlags.Below) != 0) velocity.y = -2;
        if (!backpedaling && heading.sqrMagnitude > .015f)
            motor.transform.rotation = Quaternion.RotateTowards(motor.transform.rotation,
                Quaternion.LookRotation(heading), turnSpeed * dt);
        KeepOffGuests(start + platformMotion, facing, heading.sqrMagnitude > .015f, dt);
        KeepBodyOutside();
        // 누른 곳으로 가다 나무나 건물에 막히면 제자리걸음하지 않고 멈춘다.
        var moved = motor.transform.position - start - platformMotion;
        bool stuck = clickDestination != null && new Vector2(moved.x, moved.z).magnitude < .7f * dt;
        clickStuck = stuck ? clickStuck + dt : 0;
        if (clickStuck > .3f) clickDestination = null;

        stride += (backpedaling ? -dt : dt) * (horizontal.magnitude * 3.25f + 2);
        float swing = Mathf.Min(29f, horizontal.magnitude * 5.4f) * Mathf.Sin(stride);
        bool approachedFlower = flowers.Advance(CatPosition, view, dt);
        if (approachedFlower) Announce("꽃향기가 좋아요 ♥");
        mochi.Pose(stride, motor.isGrounded ? swing : -18, false, 0, flowers.Nearby);
        var towardsCamera = view.transform.position - CatPosition;
        float faceCamera = Mathf.DeltaAngle(motor.transform.eulerAngles.y, Mathf.Atan2(towardsCamera.x, towardsCamera.z) * Mathf.Rad2Deg);
        bool still = motor.isGrounded && !OnCatTower && direction.sqrMagnitude <= .015f && horizontal.sqrMagnitude <= .032f;
        catReactions.Advance(mochi, approachedFlower, flowers.Nearby, motor.isGrounded, still, faceCamera, dt);
        if (spinningOnTower) mochi.PoseLoaf(Mathf.InverseLerp(.15f, .5f, spinTower.Pace));
        AnimateRelics(dt);
        CheckRoute(dt);
    }

    // 몸통은 가운데만 둥글게 막으므로 얼굴이나 엉덩이가 나무, 건물, 절벽에 파묻히면 그만큼 물러난다.
    private void KeepBodyOutside()
    {
        if (RidingCatWheel) return;
        // 구석에서는 벽 두 개에서 차례로 빠져나와야 한다.
        for (int i = 0; i < 3; i++)
        {
            var push = PushOut(HeadCentre);
            if (push == Vector3.zero) push = PushOut(RumpCentre);
            if (push == Vector3.zero) return;
            // 땅에 서 있던 고양이는 살짝 누르며 밀어야 계속 땅에 선 것으로 남는다.
            motor.Move(motor.isGrounded ? push + Vector3.down * .03f : push);
        }
    }

    private Vector3 PushOut(Vector3 part)
    {
        var centre = motor.transform.TransformPoint(part);
        int count = Physics.OverlapSphereNonAlloc(centre, BodyRadius, bodyContacts, 1 | ChaseRoom.ObstacleMask);
        var push = Vector3.zero;
        for (int i = 0; i < count; i++)
        {
            if (bodyContacts[i] == motor) continue;
            var gap = centre - bodyContacts[i].ClosestPoint(centre);
            // 얼굴 한가운데까지 들어갔으면 몸통 쪽으로 빼낸다.
            bool buried = gap.sqrMagnitude < .0001f;
            // 걸어 오를 수 있는 경사로나 발밑의 턱은 벽이 아니다.
            if (!buried && gap.y > gap.magnitude * .5f) continue;
            float depth = buried ? BodyRadius : BodyRadius - gap.magnitude;
            var body = CatPosition + Vector3.up * part.y;
            var direction = buried ? body - bodyContacts[i].ClosestPoint(body) : gap;
            direction.y = 0;
            if (depth > .002f && depth * depth > push.sqrMagnitude) push = direction.normalized * depth;
        }
        return push;
    }

    private void CheckRoute(float dt)
    {
        var feet = motor.transform.position;
        if (SkytrailTerrain.TouchesWater(feet, out bool atSea))
        {
            bool entering = submergedSeconds <= 0 && dt > 0;
            submergedSeconds += dt;
            if (entering || submergedSeconds >= WaterDamageInterval)
            {
                if (!entering) submergedSeconds -= WaterDamageInterval;
                if (atSea)
                {
                    ReturnToShelterAfterDamage("바다에 빠졌어요 · 쉼터로 이동");
                    return;
                }
                HitHazard(WaterDamage, "물에 빠졌어요");
            }
        }
        else
        {
            submergedSeconds = 0;
            if (motor.isGrounded && feet.y >= -.5f) lastDryPosition = feet;
            if (feet.y < (summitActive ? -5.5f : SkytrailTerrain.SeaMaxDepth))
            {
                ReturnToShelterAfterDamage("추락 · 쉼터로 이동");
                return;
            }
        }
        if (Health == 0) return;

        var centre = feet + Vector3.up * .3f;
        bool onThorns = TouchesThorns(world.Thorns, centre) || summitActive && TouchesThorns(route.Thorns, centre);
        if (onThorns && !thornContact) HitHazard(ThornDamage, "가시덩굴에 닿았어요");
        thornContact = onThorns;
        if (Health == 0 || !summitActive) return;

        int previousPuzzle = puzzleProgress;
        UpdatePuzzle(feet);
        bool summitChanged = previousPuzzle != puzzleProgress;
        if (Consume(route.MoonShard, centre, .82f))
        {
            HiddenShard = true;
            summitChanged = true;
            Announce("숨은 도전과제 완료  ·  츄르 발견", 3.5f);
        }

        foreach (var seed in route.Seeds)
        {
            if (!Consume(seed, centre, .76f)) continue;
            SeedCount++;
            summitChanged = true;
            Announce(SeedCount == route.Seeds.Length ? "간식 조각 수집 완료" : $"간식 조각  {SeedCount} / {route.Seeds.Length}");
        }

        for (int i = 0; i < route.Seals.Length; i++)
        {
            if (!Consume(route.Seals[i], centre, .86f)) continue;
            SealCount++;
            summitChanged = true;
            if (i > checkpoint)
            {
                checkpoint = i;
                spawn = route.Checkpoints[i];
            }
            Announce($"체크 도장  {SealCount} / {route.Seals.Length}  ·  쉼터 기록");
        }

        foreach (var fruit in route.Hearts)
        {
            if (Health >= MaxHealth || RecoveryRemaining > 0 || !Consume(fruit, centre, .68f)) continue;
            ChangeHealth(FruitHealing);
            summitChanged = true;
            Announce($"회복 간식 · 체력 +{FruitHealing}");
        }

        if (summitChanged) SaveSummit();
        if (summitLit) return;
        var toGate = feet - route.Gate.position;
        if (Mathf.Abs(toGate.y) > .85f || new Vector2(toGate.x, toGate.z).sqrMagnitude > 1.12f) return;
        if (SeedCount != route.Seeds.Length || SealCount != route.Seals.Length || !PuzzleSolved)
        {
            if (noticeTime <= 0) Announce("남은 간식 조각과 체크 도장을 찾아보세요");
            return;
        }

        summitLit = Cleared = true;
        Wallet.summit = null;
        var seconds = Mathf.Max(1, ElapsedSeconds);
        if (Wallet.bestSeconds == 0 || seconds < Wallet.bestSeconds) Wallet.bestSeconds = seconds;
        summitPayment = Wallet.Record(SkytrailWorld.SummitId, 1, 1);
        route.Beacon.gameObject.SetActive(true);
        world.ShowCleared(Wallet);
        // 완주 결과 창 없이 바로 마을로 돌아가 화면 가운데에 완료를 알린다.
        ContinueExploring();
        Celebrate("퀘스트 완료!");
    }

    private void UpdatePuzzle(Vector3 feet)
    {
        var difference = feet - route.Steps[10];
        NearPuzzle = !PuzzleSolved && Mathf.Abs(difference.y) < 1f
            && Mathf.Abs(difference.x) < 3.35f && Mathf.Abs(difference.z) < 2.38f;
        if (PuzzleSolved || !NearPuzzle)
        {
            lastPlate = -1;
            return;
        }

        if (!puzzleClueSeen)
        {
            puzzleClueSeen = true;
            Announce("돌의 눈금을 읽고 하나부터 셋까지 차례로 밟으세요", 4);
        }

        int stepped = -1;
        if (motor.isGrounded)
        {
            for (int i = 0; i < route.PuzzlePlates.Length; i++)
            {
                var delta = feet - route.PuzzlePlates[i].position;
                if (new Vector2(delta.x, delta.z).sqrMagnitude > .43f * .43f) continue;
                stepped = i;
                break;
            }
        }
        if (stepped != lastPlate && stepped >= 0)
        {
            puzzleProgress = stepped == puzzleProgress ? puzzleProgress + 1 : stepped == 0 ? 1 : 0;
            route.SetPuzzleLights(puzzleProgress);
            if (PuzzleSolved)
            {
                route.Shortcut.gameObject.SetActive(true);
                route.Seals[1].gameObject.SetActive(true);
                NearPuzzle = false;
                Announce("숫자 발판 해제  ·  발판 다리와 표식이 열렸어요", 3.5f);
            }
            else
            {
                Announce(puzzleProgress == 0 ? "눈금 순서가 달라요. 하나가 새겨진 돌부터 밟아 보세요"
                    : $"숫자 발판  {puzzleProgress} / 3");
            }
        }
        lastPlate = stepped;
    }

    private static bool Consume(Transform item, Vector3 centre, float radius)
    {
        if (!item.gameObject.activeSelf || (centre - item.position).sqrMagnitude > radius * radius) return false;
        item.gameObject.SetActive(false);
        return true;
    }

    private void AnimateRelics(float dt)
    {
        foreach (var seed in route.Seeds) seed.Rotate(0, 72 * dt, 0, Space.World);
        foreach (var seal in route.Seals) seal.Rotate(0, 46 * dt, 0, Space.World);
        route.MoonShard.Rotate(0, 62 * dt, 0, Space.World);
        foreach (var fruit in route.Hearts) fruit.Rotate(0, 80 * dt, 0, Space.World);
    }

    private static bool TouchesThorns(List<Bounds> thorns, Vector3 centre)
    {
        foreach (var bounds in thorns)
        {
            var expanded = bounds;
            expanded.Expand(new Vector3(.32f, .40f, .32f));
            if (expanded.Contains(centre)) return true;
        }
        return false;
    }

    private void HitHazard(int damage, string message)
    {
        ChangeHealth(-damage);
        mochi.GetAngry();
        if (Health > 0) Announce($"{message} · 체력 -{damage}");
    }

    private void ReturnToShelterAfterDamage(string message)
    {
        HitHazard(WaterDamage, message);
        if (Health == 0) return;
        EndRange();
        Teleport();
    }

    private void AdvanceRecovery(float dt)
    {
        if (Health <= 0 || Health >= MaxHealth) return;
        float blocked = Mathf.Min(Wallet.recoveryDelay, dt);
        Wallet.recoveryDelay -= blocked;
        if (submergedSeconds <= 0) recoveryTick += dt - blocked;
        int ticks = Mathf.FloorToInt(recoveryTick / RecoveryInterval);
        recoveryTick -= ticks * RecoveryInterval;
        Wallet.health = Mathf.Min(Health + ticks, MaxHealth);

        recoverySaveTime += dt;
        if (recoverySaveTime >= 5 || Health == MaxHealth)
        {
            recoverySaveTime = 0;
            Wallet.Save();
        }
    }

    private void ChangeHealth(int change)
    {
        bool wasAlive = Health > 0;
        Wallet.health = Mathf.Clamp(Health + change, 0, MaxHealth);
        if (change < 0)
        {
            Wallet.recoveryDelay = RecoveryDelay;
            recoveryTick = recoverySaveTime = 0;
            damageFlash = .45f;
        }
        if (wasAlive && Health == 0) DropBelongings();
        Wallet.Save();
        if (Health == 0)
        {
            EndRange();
            stick = Vector2.zero;
            touchJump = false;
            JournalOpen = false;
            CloseAdventurePanel();
        }
    }

    internal void RetryCheckpoint()
    {
        if (Health != 0) return;
        Wallet.recoveryDelay = 0;
        if (!summitActive)
        {
            Wallet.shelter = 0;
            spawn = Shelter(0);
        }
        DroppedSummary = null;
        ChangeHealth(MaxHealth);
        damageFlash = 0;
        Teleport();
        Announce(summitActive ? "체력 100 · 마지막 체크 도장에서 다시 시작해요" : "체력 100 · 처음 자리에서 다시 시작해요");
    }

    private void Announce(string message, float duration = 2.1f)
    {
        Notice = message;
        noticeTime = duration;
    }

    private void Teleport()
    {
        RidingCatWheel = false;
        catReactions.Reset();
        flowers.Clear();
        motor.enabled = false;
        motor.transform.SetPositionAndRotation(spawn + Vector3.up * .05f, Quaternion.identity);
        motor.enabled = true;
        lastDryPosition = spawn;
        velocity = Vector3.zero;
        stick = Vector2.zero;
        airTime = jumpBuffer = 0;
        submergedSeconds = 0;
        thornContact = false;
        clickDestination = null;
        touchJump = cameraDrag = backpedaling = false;
        lastPlate = -1;
        NearPuzzle = false;
        yaw = steeringYaw = cameraYawVelocity = manualViewUntil = 0;
        steeringInput = Vector2.zero;
        pitch = 29;
        cameraDistance = 4.15f;
        UpdateCamera(0);
    }

    // 만난 고양이 버튼 자리. 휴대폰에서는 질주·점프 버튼에 가리지 않게 그 위에 더 크게 둔다.
    internal static Rect SocialBar(float width, float height, bool touch)
    {
        if (!touch) return new Rect((width - 440) / 2, height - 157, 440, 33);
        float top = height - (height > 600 ? 226 : 182);
        return new Rect((width - 440) / 2, top, 440, 48);
    }

    private void ReadClickDestination(Vector2 pointer, bool move = true)
    {
        float scale = Mathf.Min(Screen.width / 588f, Screen.height / 430f, 1.55f);
        if (pointer.y < 76 * scale || pointer.y > Screen.height - 156 * scale) return;
        if (ShopOpen && ShopDock(Screen.width / scale).Contains(new Vector2(pointer.x, Screen.height - pointer.y) / scale)) return;
        if ((Nearby != -1 || NearCatWheel) && pointer.y >= 82 * scale && pointer.y <= 116 * scale &&
            Mathf.Abs(pointer.x - Screen.width * .5f) <= (NearCatWheel ? 173 : 132) * scale) return;
        if (NearbyGuestName != null && SocialBar(Screen.width / scale, Screen.height / scale, TouchControls)
                .Contains(new Vector2(pointer.x, Screen.height - pointer.y) / scale)) return;
        if (TryAttackAt(pointer) || !move) return;
        if (!Physics.Raycast(view.ScreenPointToRay(pointer), out var hit, 40, ChaseRoom.ObstacleMask, QueryTriggerInteraction.Ignore)
            || hit.normal.y < .55f) return;
        clickDestination = hit.point;
    }

    private void ReadLook()
    {
#if !UNITY_WEBGL || UNITY_EDITOR
        var pointer = Input.mousePosition;
        if (cameraDrag && Input.GetMouseButton(1))
        {
            var delta = (pointer - lastPointer) * (205f / Mathf.Max(1, Screen.height));
            Orbit(delta.x, delta.y);
        }
        cameraDrag = Input.GetMouseButton(1);
        lastPointer = pointer;
#endif
    }

    private void LateUpdate()
    {
        if (view == null) return;
        float dt = Mathf.Min(Time.unscaledDeltaTime, .05f);
        FadeCelebration(dt);
        if (!rangeActive && !RidingCatWheel && !AdventureBlocksInput && !JournalOpen && !Cleared && Health > 0
            && !cameraDrag && !backpedaling && !spinningOnTower && Time.unscaledTime >= manualViewUntil && dt > 0)
        {
            if (cameraTurning && steeringInput != Vector2.zero)
            {
                float t = Mathf.Clamp01((Time.unscaledTime - cameraTurnStart) / CameraTurnSeconds);
                yaw = Mathf.Repeat(Mathf.LerpAngle(cameraTurnFrom, cameraTurnGoal, t * t * (3 - 2 * t)), 360f);
                cameraYawVelocity = 0;
            }
            else
            {
                cameraTurning = false;
                yaw = Mathf.Repeat(Mathf.SmoothDampAngle(yaw, motor.transform.eulerAngles.y,
                    ref cameraYawVelocity, CameraFollowSeconds, 520f, dt), 360f);
            }
        }
        UpdateCamera(dt);
        SkytrailCatShadow.Draw(motor.transform, mochi.Body, view);
        DrawGuestShadows();
    }

    private void UpdateCamera(float dt)
    {
        if (rangeActive)
        {
            view.transform.SetPositionAndRotation(rangeCameraPosition, DartView);
            return;
        }

        if (RidingCatWheel)
        {
            var focus = ridingWheel.ViewFocus;
            view.transform.position = focus + Quaternion.Euler(pitch, yaw, 0) * (Vector3.back * 4.5f);
            view.transform.LookAt(focus);
            return;
        }

        var pivot = motor.transform.position + Vector3.up * .58f;
        var arm = Quaternion.Euler(pitch, yaw, 0) * Vector3.back;
        float distance = 4.15f;
        if (Physics.SphereCast(pivot, .16f, arm, out var hit, distance, ChaseRoom.ObstacleMask))
            distance = Mathf.Max(.30f, hit.distance - .08f);
        cameraDistance = dt == 0 ? distance : Mathf.Min(distance, Mathf.MoveTowards(cameraDistance, distance, dt * 8));
        view.transform.position = pivot + arm * cameraDistance;
        view.transform.LookAt(pivot + Quaternion.Euler(0, yaw, 0) * Vector3.forward * .52f);
    }

    private void Orbit(float x, float y)
    {
        if (JournalOpen || Cleared || Health == 0 || AdventureBlocksInput) return;
        if (rangeActive)
        {
            AimDart(x, y);
            return;
        }
        yaw = steeringYaw = Mathf.Repeat(yaw + x, 360);
        cameraYawVelocity = 0;
        cameraTurning = false;
        manualViewUntil = Time.unscaledTime + 1.2f;
        pitch = Mathf.Clamp(pitch - y, 7, 62);
    }

    [Preserve] public void EnableTouchControls() => TouchControls = true;

    [Preserve]
    public void SetBrowserPaused(string value)
    {
        browserPaused = value == "1";
        PauseFromBrowser();
    }

    [Preserve]
    public void ToggleMapFromBrowser()
    {
        if (profileLoaded) TogglePanel(AdventurePanel.Map);
    }

    [Preserve]
    public void PauseFromBrowser()
    {
        stick = steeringInput = Vector2.zero;
        jumpBuffer = 0;
        clickDestination = null;
        touchJump = cameraDrag = backpedaling = false;
    }

    [Preserve]
    public void OrbitFromBrowser(string value)
    {
        var parts = value.Split(' ');
        if (parts.Length == 2 && Parse(parts[0], out float x) && Parse(parts[1], out float y)) Orbit(x, y);
    }

    [Preserve]
    public void MoveToBrowserPoint(string value)
    {
        if (!profileLoaded || JournalOpen || Cleared || Health == 0 || AdventureBlocksInput || rangeActive || RidingCatWheel) return;
        var parts = value.Split(' ');
        if (parts.Length != 2 || !Parse(parts[0], out float x) || !Parse(parts[1], out float y)
            || x < 0 || x > 1 || y < 0 || y > 1) return;
        ReadClickDestination(new Vector2(x * Screen.width, y * Screen.height), !TouchControls);
    }

    [Preserve]
    public void SetTouchInput(string value)
    {
        if (JournalOpen || Health == 0 || Cleared || AdventureBlocksInput || rangeActive) return;
        // "x y 점프 [질주]". 질주 값은 휴대폰 질주 버튼이 생기면서 더해졌다.
        var parts = value.Split(' ');
        if (parts.Length is < 3 or > 4 || !Parse(parts[0], out float x) || !Parse(parts[1], out float y)) return;
        stick = Vector2.ClampMagnitude(new Vector2(x, y), 1);
        touchJump |= parts[2] == "1";
        touchSprint = parts.Length == 4 && parts[3] == "1";
    }

    private static bool Parse(string value, out float number) =>
        float.TryParse(value, NumberStyles.Float, CultureInfo.InvariantCulture, out number) && float.IsFinite(number);
}
