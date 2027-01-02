using UnityEngine;

internal sealed class SkytrailCatReactions
{
    private enum Reaction { None, Happy, Groom }
    private const float GroomDelay = 2.8f;
    private Reaction reaction;
    private bool happyRequested;
    private float idleTime, time, blend, facing;

    internal bool Dancing => reaction == Reaction.Happy && blend > .3f;

    internal void Advance(MochiModel model, bool approachedFlower, bool nearFlower, bool grounded, bool still,
        float towardsCamera, float dt)
    {
        // 다가갈 때뿐 아니라 꽃 옆에 멈춰 설 때마다 춤을 시작한다.
        if (approachedFlower || nearFlower && still && !happyRequested)
        {
            happyRequested = true;
            if (reaction == Reaction.Happy) time = 0;
        }
        // 꽃 옆에 가만히 있으면 춤을 이어서 반복한다.
        bool danced = reaction == Reaction.Happy && time >= MochiModel.HappyDuration;
        if (danced && still) time -= MochiModel.HappyDuration;
        if (!nearFlower || danced && !still) happyRequested = false;
        // 맞아서 화난 동안에는 그루밍을 멈춘다.
        idleTime = still && !model.Angry ? idleTime + dt : 0;
        var wanted = !grounded ? Reaction.None : happyRequested ? Reaction.Happy
            : idleTime >= GroomDelay ? Reaction.Groom : Reaction.None;

        if (reaction != wanted && blend == 0)
        {
            reaction = wanted;
            time = 0;
            facing = towardsCamera;
        }
        float seconds = reaction == wanted ? .30f : .17f;
        blend = Mathf.MoveTowards(blend, reaction != Reaction.None && reaction == wanted ? 1 : 0, dt / seconds);
        if (blend == 0) return;

        float weight = Mathf.SmoothStep(0, 1, blend);
        if (reaction == Reaction.Happy) model.PoseHappy(time, facing, weight);
        else model.PoseGroom(time, facing, weight);
        time += dt;
    }

    internal void Reset()
    {
        reaction = Reaction.None;
        happyRequested = false;
        idleTime = time = blend = 0;
    }
}

internal sealed partial class MochiModel
{
    internal const float HappyDuration = 4.66f;

    private readonly Transform head, tongue;
    private readonly Transform[] eyes;
    private readonly Vector3[] standingLegs;
    private readonly Vector3 tongueSize;
    private readonly float legLength;

    private readonly struct HappyKey
    {
        internal readonly float Seconds;
        internal readonly Vector4 Pose;

        internal HappyKey(float seconds, float lift, float leftPaw, float rightPaw, float lean)
        {
            Seconds = seconds;
            Pose = new Vector4(lift, leftPaw, rightPaw, lean);
        }
    }

    // Timed to the supplied 75-frame GIF. Channels track lift, spread of each forepaw, and sideways lean.
    private static readonly HappyKey[] HappyKeys = {
        new(0.00f, .71f, 1.00f, .84f, 4.17f),
        new(.06f, .79f, .21f, .18f, 5.79f),
        new(.12f, .36f, 0.00f, .00f, 8.49f),
        new(.18f, .65f, .29f, .32f, .87f),
        new(.24f, .91f, .42f, .21f, -0.26f),
        new(.30f, .12f, .44f, .12f, 5.58f),
        new(.36f, .10f, .89f, .40f, 5.48f),
        new(.42f, .41f, 1.00f, .85f, 7.37f),
        new(.48f, .73f, 1.00f, .44f, 16.00f),
        new(.54f, .36f, .33f, .52f, 6.99f),
        new(.60f, .36f, 1.00f, 1.00f, 11.29f),
        new(.66f, .51f, 1.00f, .65f, 16.00f),
        new(.72f, .02f, .04f, .06f, 10.16f),
        new(.78f, .48f, .97f, .80f, 6.32f),
        new(.84f, .43f, .38f, .64f, 2.70f),
        new(.90f, 0.00f, .89f, 0.00f, 11.73f),
        new(.96f, .42f, .79f, .34f, 10.07f),
        new(1.02f, .30f, .13f, .20f, 4.39f),
        new(1.08f, 0.00f, 0.00f, .06f, 7.30f),
        new(1.14f, .36f, .93f, .98f, 4.14f),
        new(1.20f, .36f, .29f, .56f, 3.63f),
        new(1.26f, 0.00f, 0.00f, .09f, 1.49f),
        new(1.32f, .19f, .97f, .34f, 9.62f),
        new(1.38f, 0.00f, .26f, .16f, 4.24f),
        new(1.44f, 0.00f, .27f, .45f, -1.03f),
        new(1.50f, 0.00f, 1.00f, .55f, 5.00f),
        new(1.56f, 0.00f, 1.00f, .50f, 4.74f),
        new(1.62f, .43f, 1.00f, .71f, 1.05f),
        new(1.68f, .54f, 1.00f, .22f, 7.74f),
        new(1.74f, .42f, 1.00f, .53f, -0.68f),
        new(1.80f, .66f, .73f, .10f, 4.35f),
        new(1.86f, .21f, .04f, .13f, -1.86f),
        new(1.92f, .39f, .63f, .59f, -1.18f),
        new(1.98f, .48f, .90f, .49f, 3.27f),
        new(2.04f, .28f, .17f, .01f, -2.83f),
        new(2.10f, .83f, .82f, .14f, 1.01f),
        new(2.16f, .41f, .85f, .58f, 2.73f),
        new(2.22f, .71f, 1.00f, .84f, 4.14f),
        new(2.28f, .79f, .21f, .18f, 5.69f),
        new(2.34f, .36f, 0.00f, .00f, 8.43f),
        new(2.40f, .91f, .42f, .21f, -0.29f),
        new(2.46f, .75f, .94f, .28f, 6.19f),
        new(2.52f, .12f, .44f, .12f, 5.60f),
        new(2.58f, .08f, .70f, .61f, 2.83f),
        new(2.64f, .73f, 1.00f, .44f, 16.00f),
        new(2.70f, .36f, .33f, .52f, 6.99f),
        new(2.76f, .36f, 1.00f, 1.00f, 11.21f),
        new(2.82f, .51f, 1.00f, .65f, 16.00f),
        new(2.88f, .02f, .04f, .06f, 10.20f),
        new(2.94f, .48f, .97f, .80f, 6.21f),
        new(3.00f, .43f, .38f, .64f, 2.68f),
        new(3.06f, 0.00f, .06f, 0.00f, 6.33f),
        new(3.12f, .42f, .79f, .30f, 10.37f),
        new(3.18f, .06f, .77f, .37f, 8.07f),
        new(3.24f, 0.00f, 0.00f, .06f, 7.30f),
        new(3.30f, .36f, .93f, .98f, 4.14f),
        new(3.36f, .36f, .29f, .56f, 3.61f),
        new(3.43f, 0.00f, .07f, .34f, .39f),
        new(3.50f, .12f, .11f, .26f, 2.86f),
        new(3.57f, 0.00f, 0.00f, .23f, -3.52f),
        new(3.64f, 0.00f, 1.00f, .55f, 5.12f),
        new(3.71f, 0.00f, 1.00f, .50f, 4.89f),
        new(3.78f, .07f, .57f, .22f, 2.58f),
        new(3.85f, .54f, 1.00f, .22f, 7.76f),
        new(3.92f, .12f, .09f, 0.00f, -3.71f),
        new(3.99f, .66f, .73f, .10f, 4.33f),
        new(4.06f, .21f, .04f, .13f, -1.90f),
        new(4.13f, .39f, .63f, .59f, -1.18f),
        new(4.20f, .48f, .90f, .49f, 3.22f),
        new(4.27f, .62f, 1.00f, .77f, -4.26f),
        new(4.34f, .82f, .82f, .14f, 1.22f),
        new(4.41f, .36f, .01f, .05f, .18f),
        new(4.48f, .81f, .86f, .46f, 7.62f),
        new(4.54f, .36f, 0.00f, .00f, 8.48f),
        new(4.60f, .90f, 1.00f, .83f, 3.98f),
    };

    private static readonly AnimationCurve GroomPaw = new(
        new Keyframe(0, 0), new Keyframe(.34f, 1), new Keyframe(1.65f, 1),
        new Keyframe(1.92f, .91f), new Keyframe(2.31f, 1), new Keyframe(2.77f, 0), new Keyframe(3.2f, 0));
    private static readonly AnimationCurve GroomWash = new(
        new Keyframe(0, 0), new Keyframe(1.65f, 0), new Keyframe(2.02f, 1),
        new Keyframe(2.34f, 0), new Keyframe(3.2f, 0));
    private static readonly AnimationCurve GroomLick = new(
        new Keyframe(0, 0), new Keyframe(.40f, 0), new Keyframe(.54f, 1), new Keyframe(.68f, 0),
        new Keyframe(.75f, 0), new Keyframe(.90f, 1), new Keyframe(1.04f, 0),
        new Keyframe(1.13f, 0), new Keyframe(1.27f, 1), new Keyframe(1.42f, 0), new Keyframe(3.2f, 0));

    private void ResetExpressivePose()
    {
        head.localRotation = Quaternion.identity;
        body.localRotation = Quaternion.identity;
        for (int i = 0; i < legs.Length; i++)
        {
            legs[i].localPosition = standingLegs[i];
            legs[i].localScale = Vector3.one;
        }
        SetSquint(Time.unscaledTime < smileUntil ? 1 : 0);
        SetEyes(Angry ? SkytrailCatArt.EyeShape.Angry : SkytrailCatArt.EyeShape.Round);
        if (tongue.gameObject.activeSelf) tongue.gameObject.SetActive(false);
    }

    internal void PoseHappy(float time, float towardsCamera, float weight)
    {
        int next = 1;
        while (next < HappyKeys.Length - 1 && time > HappyKeys[next].Seconds) next++;
        var a = HappyKeys[next - 1];
        var b = HappyKeys[next];
        float fraction = Mathf.InverseLerp(a.Seconds, b.Seconds, time);
        var pose = Vector4.Lerp(a.Pose, b.Pose, Mathf.SmoothStep(0, 1, fraction));
        float lift = pose.x;
        float lean = pose.w;

        var pivot = new Vector3(0, 0, -.23f);
        var facing = Quaternion.Euler(0, towardsCamera, 0);
        var leanBack = Quaternion.Euler(-62f - 17f * lift, 0, lean);
        var stretch = new Vector3(1.05f - .10f * lift, 1, .92f + lift * .13f);
        body.localRotation = Quaternion.Slerp(body.localRotation, facing * leanBack, weight);
        body.localPosition = Vector3.Lerp(body.localPosition,
            facing * (pivot - leanBack * Vector3.Scale(pivot, stretch)) + Vector3.up * (.105f - .47f * legLength + .38f * lift), weight);
        body.localScale = Vector3.Lerp(body.localScale, stretch, weight);

        TurnJoint(head, new Vector3(49 + lift * 13, -.42f * lean, -.54f * lean), weight);
        TurnJoint(legs[0], new Vector3(55 + lift * 12, 0, -8 - lift * 13), weight);
        TurnJoint(legs[2], new Vector3(55 + lift * 12, 0, 8 + lift * 13), weight);
        TurnJoint(legs[1], new Vector3(16 * (1 - pose.y), 0, -12 - 66 * pose.y), weight);
        TurnJoint(legs[3], new Vector3(16 * (1 - pose.z), 0, 12 + 66 * pose.z), weight);
        TurnJoint(tail, new Vector3(13f, lean * -1.5f, lean), weight);
        BendTail(lean * -2.5f, weight);
        // 춤추는 동안 박자마다 눈을 살짝 감았다 뜬다. 박자는 한 번 추는 동안 여덟 번이라 이어서 춰도 끊기지 않는다.
        if (weight > .5f && !Angry && Mathf.Repeat(time * 8 / HappyDuration, 1) < .55f) SetEyes(SkytrailCatArt.EyeShape.Soft);
    }

    // 캣타워에서 돌 때는 다리를 감추고 몸통만 바닥에 붙인다.
    internal void PoseLoaf(float weight)
    {
        foreach (var leg in legs) leg.localScale = Vector3.one * (1 - weight);
        body.localPosition = Vector3.Lerp(body.localPosition, Vector3.down * (legLength + .10f), weight);
        if (weight > .6f && !Angry) SetSquint(1);
    }

    internal void PoseGroom(float time, float towardsCamera, float weight)
    {
        float phase = Mathf.Repeat(time, 3.2f);
        float lift = GroomPaw.Evaluate(phase);
        float wash = GroomWash.Evaluate(phase);
        float lick = GroomLick.Evaluate(phase);
        body.localPosition = Vector3.Lerp(body.localPosition, Vector3.up * (.055f - .55f * legLength), weight);
        body.localRotation = Quaternion.Slerp(body.localRotation, Quaternion.Euler(-20, towardsCamera + 36, -4), weight);

        TurnJoint(head, new Vector3(lift * 31 + lick * 7, -lift * (12 + wash * 10), lift * (9 + 11 * wash)), weight);
        TurnJoint(legs[0], new Vector3(-47, 0, -17), weight);
        TurnJoint(legs[2], new Vector3(-47, 0, 17), weight);
        TurnJoint(legs[3], new Vector3(20, 0, 4), weight);
        legs[3].localPosition += Vector3.down * ((.11f - .6f * legLength) * weight);
        TurnJoint(legs[1], new Vector3(20 - (102 + wash * 25) * lift, lift * 4, lift * 11), weight);
        legs[1].localPosition += new Vector3(.073f, .039f + .077f * wash, .075f - legLength) * (lift * weight);

        TurnJoint(tail, new Vector3(-30, 37 + 4 * Mathf.Sin(time * 2.5f), 0), weight);
        BendTail(34 + 14 * Mathf.Sin(time * 2.5f - 1.1f), weight);
        if (Angry) return;
        SetSquint(weight * lift * .96f);
        float tongueAmount = weight * lick;
        if (tongueAmount > .04f)
        {
            tongue.localScale = Vector3.Scale(tongueSize, new Vector3(.86f + .14f * lick, tongueAmount, tongueAmount));
            tongue.gameObject.SetActive(true);
        }
    }

    // 맞으면 잠깐 화난 눈이 되었다가 동그란 눈으로 돌아온다.
    internal void GetAngry()
    {
        angryUntil = Time.unscaledTime + 1.4f;
        smileUntil = 0;
    }

    internal void Smile()
    {
        if (!Angry) smileUntil = Time.unscaledTime + 2.2f;
    }

    internal bool Angry => Time.unscaledTime < angryUntil;
    private float angryUntil, smileUntil;

    private void SetSquint(float amount)
    {
        // 눈을 거의 감으면 눈을 통째로 숨기고 웃는 곡선만 보인다.
        bool open = amount < .6f;
        var size = open ? new Vector3(1, Mathf.Lerp(1, .10f, amount), 1) : Vector3.one;
        foreach (var eye in eyes)
        {
            eye.localScale = size;
            int smile = eye.childCount - 1;
            for (int part = 0; part <= smile; part++) eye.GetChild(part).gameObject.SetActive(open != (part == smile));
        }
    }

    private void SetEyes(SkytrailCatArt.EyeShape shape)
    {
        if (eyeShape == shape) return;
        eyeShape = shape;
        foreach (var eye in eyes)
        for (int part = 0; part < 3; part++)
            eye.GetChild(part).GetComponent<MeshFilter>().sharedMesh =
                SkytrailCatArt.EyeMesh(part, eye.localPosition.x < 0 ? -1 : 1, shape);
    }

    private SkytrailCatArt.EyeShape eyeShape;

    private static void TurnJoint(Transform joint, Vector3 angles, float weight) =>
        joint.localRotation = Quaternion.Slerp(joint.localRotation, Quaternion.Euler(angles), weight);
}
