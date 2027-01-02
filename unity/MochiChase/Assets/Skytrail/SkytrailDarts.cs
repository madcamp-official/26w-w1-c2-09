using UnityEngine;
using static ChaseRoom;

public sealed partial class SkytrailGame
{
    private const float DartSpeed = 14f;
    private const float DartMaxFlight = 4.6f;
    private static readonly Vector3 DartGravity = Vector3.down * 7f;
    private bool rangeActive, dartFlying;
    private int rangeHits, rangeScore, trainingDarts;
    private float dartYaw, dartPitch, dartTime, rangeResultDelay, rangeClock;
    private Vector3 rangeReturn, rangeCameraPosition, dartOrigin, dartVelocity;
    private Quaternion rangeReturnRotation;
    private Transform dartModel;

    internal bool RangeActive => rangeActive;
    internal int RangeScore => rangeScore;
    internal int RangeGoal => world.Targets.Length;
    internal int DartsLeft => trainingDarts + Wallet.arrows;
    internal bool CanThrowDart => rangeActive && !AdventureBlocksInput && !ShopOpen && !dartFlying && DartsLeft > 0 && rangeScore < RangeGoal;
    private Quaternion DartView => Quaternion.Euler(dartPitch, dartYaw, 0);

    private Transform MakeDart()
    {
        var dart = Group(transform, "장난감 다트", Vector3.zero);
        Part(dart, "둥근 다트 끝", PrimitiveType.Sphere, Vector3.back * .025f, new Vector3(.038f, .038f, .10f), 0xFBDD9Fu);
        Box(dart, "다트 손잡이", Vector3.back * .109f, new Vector3(.047f, .047f, .13f), 0x619B93u);
        Box(dart, "다트 몸통", Vector3.back * .21f, new Vector3(.025f, .025f, .096f), 0xFCEDD0u);
        Box(dart, "다트 날개", Vector3.back * .255f, new Vector3(.102f, .016f, .10f), 0xEE7A82u);
        Box(dart, "다트 날개", Vector3.back * .255f, new Vector3(.016f, .102f, .10f), 0xEE7A82u);
        dart.gameObject.SetActive(false);
        return dart;
    }

    private void StartRange()
    {
        rangeActive = true;
        dartFlying = false;
        rangeHits = rangeScore = 0;
        rangeResultDelay = rangeClock = 0;
        // 움직이는 과녁 다섯 개라 세 번쯤 빗나가도 깰 수 있게 준다.
        trainingDarts = Wallet.blessingActive ? 9 : 8;
        rangeReturn = CatPosition;
        rangeReturnRotation = motor.transform.rotation;
        var stand = SkytrailWorld.Regions[SkytrailWorld.RangeId].Centre + Vector3.forward * .85f;
        dartYaw = 180;
        dartPitch = 0;
        rangeCameraPosition = stand + Vector3.up * 1.16f;
        motor.enabled = false;
        motor.transform.SetPositionAndRotation(stand, Quaternion.Euler(0, dartYaw, 0));
        motor.enabled = true;
        velocity = Vector3.zero;
        clickDestination = null;
        stick = steeringInput = Vector2.zero;
        touchJump = cameraDrag = backpedaling = false;
        flowers.Clear();
        catReactions.Reset();
        mochi.Pose(0, 0, false, 0);
        world.Markers[SkytrailWorld.RangeId].parent.gameObject.SetActive(false);
        UpdateCamera(0);
        noticeTime = 0;
    }

    internal void CancelRange()
    {
        if (!rangeActive) return;
        EndRange();
        Announce("다트 도전을 중단했어요");
    }

    private void EndRange()
    {
        if (!rangeActive) return;
        rangeActive = dartFlying = false;
        dartModel.gameObject.SetActive(false);
        motor.enabled = false;
        motor.transform.SetPositionAndRotation(rangeReturn, rangeReturnRotation);
        motor.enabled = true;
        for (int i = 0; i < world.Targets.Length; i++) world.DartHitMarkers[i].gameObject.SetActive(false);
        world.ResetTargets();
        world.Markers[SkytrailWorld.RangeId].parent.gameObject.SetActive(true);
    }

    private void AimDart(float x, float y)
    {
        dartYaw = Mathf.Repeat(dartYaw + x, 360);
        dartPitch = Mathf.Clamp(dartPitch - y, -80, 80);
    }

    private void AdvanceRange(float dt)
    {
        noticeTime = Mathf.Max(0, noticeTime - dt);
        ReadLook();
        float horizontal = (Input.GetKey(KeyCode.RightArrow) ? 1 : 0) - (Input.GetKey(KeyCode.LeftArrow) ? 1 : 0);
        float vertical = (Input.GetKey(KeyCode.UpArrow) ? 1 : 0) - (Input.GetKey(KeyCode.DownArrow) ? 1 : 0);
        AimDart(horizontal * 62f * dt, vertical * 62f * dt);
        // 과녁은 다트가 날아가는 동안에도 움직인다. 맞힌 과녁은 멈춘다.
        rangeClock += dt;
        world.MoveTargets(rangeClock, rangeHits);

        if (dartFlying)
        {
            AdvanceDart(dt);
            return;
        }
        if (rangeScore == RangeGoal || DartsLeft == 0)
        {
            rangeResultDelay -= dt;
            if (rangeResultDelay > 0) return;
            FinishQuest(SkytrailWorld.RangeId, rangeScore, RangeGoal);
            EndRange();
            return;
        }
        if (Input.GetKeyDown(KeyCode.Space)) ThrowDart();
    }

    internal void ThrowDart()
    {
        if (!CanThrowDart) return;
        if (trainingDarts > 0) trainingDarts--;
        else
        {
            Wallet.arrows--;
            Wallet.Save();
        }

        var direction = DartView * Vector3.forward;
        dartOrigin = rangeCameraPosition + direction * .18f;
        dartVelocity = direction * DartSpeed;
        dartFlying = true;
        dartTime = 0;
        dartModel.SetPositionAndRotation(dartOrigin, Quaternion.LookRotation(direction));
        dartModel.gameObject.SetActive(true);
    }

    private Vector3 DartPosition(float t) => dartOrigin + dartVelocity * t + .5f * DartGravity * (t * t);

    private void AdvanceDart(float dt)
    {
        var start = DartPosition(dartTime);
        dartTime = Mathf.Min(dartTime + dt, DartMaxFlight);
        var end = DartPosition(dartTime);
        var travel = end - start;
        float radius = Wallet.bow ? .075f : .025f;
        if (Physics.SphereCast(start, radius, travel.normalized, out var impact, travel.magnitude,
                ObstacleMask, QueryTriggerInteraction.Ignore))
        {
            dartModel.SetPositionAndRotation(impact.point, Quaternion.LookRotation(travel));
            int hit = System.Array.FindIndex(world.Targets, target => impact.collider.transform.IsChildOf(target));
            FinishDart(hit);
        }
        else
        {
            dartModel.SetPositionAndRotation(end, Quaternion.LookRotation(dartVelocity + DartGravity * dartTime));
            if (dartTime >= DartMaxFlight)
            {
                dartModel.gameObject.SetActive(false);
                FinishDart(-1);
            }
        }
    }

    private void FinishDart(int hit)
    {
        dartFlying = false;
        rangeResultDelay = .85f;
        if (hit < 0)
        {
            Announce("과녁을 벗어났어요");
            return;
        }
        if ((rangeHits & (1 << hit)) != 0)
        {
            Announce("이미 맞힌 과녁이에요");
            return;
        }
        rangeHits |= 1 << hit;
        rangeScore++;
        world.DartHitMarkers[hit].gameObject.SetActive(true);
        Announce($"과녁 명중 · {rangeScore}/{RangeGoal}");
    }
}
