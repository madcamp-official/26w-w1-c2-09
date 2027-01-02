using UnityEngine;
using static ChaseRoom;

internal sealed class SitterModel
{
    private readonly Transform torso;
    private readonly Transform[] legs = new Transform[2];
    private readonly Transform[] arms = new Transform[2];

    internal SitterModel(Transform parent)
    {
        torso = Group(parent, "Sitter model", Vector3.zero);
        Round(torso, "Sweater", new Vector3(0, .91f, 0), new Vector3(.51f, .54f, .34f), 0x5B83B1);
        Round(torso, "Head", new Vector3(0, 1.28f, .035f), new Vector3(.36f, .39f, .34f), 0xE8AF8F);
        AddHair(torso);
        Round(torso, "Collar", new Vector3(0, 1.10f, .005f), new Vector3(.31f, .10f, .29f), 0xAEC5CD);
        for (int i = 0; i < legs.Length; i++)
        {
            float side = i == 0 ? -1 : 1;
            legs[i] = Group(torso, "Hip", new Vector3(side * .133f, .68f, 0));
            Round(legs[i], "Trouser leg", new Vector3(0, -.30f, 0), new Vector3(.20f, .60f, .22f), 0x374565);
            Round(legs[i], "Shoe", new Vector3(0, -.60f, .055f), new Vector3(.22f, .16f, .32f), 0x4D3934);
            arms[i] = Group(torso, "Shoulder", new Vector3(side * .25f, 1.04f, 0));
            Round(arms[i], "Sleeve", new Vector3(side * .03f, -.16f, 0), new Vector3(.16f, .37f, .17f), 0x5279A8);
            Round(arms[i], "Hand", new Vector3(side * .055f, -.34f, .015f), new Vector3(.12f, .15f, .12f), 0xE8AF8F);
            Round(torso, "Eye", new Vector3(side * .078f, 1.30f, .198f), new Vector3(.025f, .038f, .022f), 0x382D29);
        }
    }

    private static void AddHair(Transform parent)
    {
        var hair = Group(parent, "Side-part hair", new Vector3(0, 1.28f, .035f));
        Round(hair, "Tapered back", new Vector3(0, .072f, -.061f), new Vector3(.367f, .267f, .306f), 0x372C28);
        Round(hair, "Crown", new Vector3(0, .144f, -.016f), new Vector3(.385f, .226f, .341f), 0x3F3029);

        Round(hair, "Swept fringe", new Vector3(-.059f, .157f, .099f), new Vector3(.267f, .130f, .184f), 0x534038)
            .localRotation = Quaternion.Euler(-8, -14, 28);
        Round(hair, "Fringe tip", new Vector3(-.116f, .119f, .120f), new Vector3(.136f, .081f, .117f), 0x4C3931)
            .localRotation = Quaternion.Euler(-10, -12, 32);
        Round(hair, "Short side fringe", new Vector3(.110f, .151f, .088f), new Vector3(.164f, .117f, .179f), 0x4B3932)
            .localRotation = Quaternion.Euler(-5, 12, -25);
        Round(hair, "Crown sweep", new Vector3(-.045f, .219f, .019f), new Vector3(.146f, .096f, .241f), 0x49372F)
            .localRotation = Quaternion.Euler(-11, -22, 9);
    }

    internal void Pose(float stride, float height)
    {
        legs[0].localRotation = Quaternion.Euler(stride, 0, 0);
        legs[1].localRotation = Quaternion.Euler(-stride, 0, 0);
        arms[0].localRotation = Quaternion.Euler(-stride * .7f, 0, -8);
        arms[1].localRotation = Quaternion.Euler(stride * .7f, 0, 8);
        torso.localPosition = Vector3.up * (height + Mathf.Abs(stride) * .0011f);
    }

    private static Transform Round(Transform parent, string name, Vector3 position, Vector3 size, uint color) =>
        Part(parent, name, PrimitiveType.Sphere, position, size, color);
}

internal sealed partial class MochiModel
{
    private readonly Transform body;
    private static readonly int TailBendId = Shader.PropertyToID("_Bend"), TailWaveId = Shader.PropertyToID("_Wave");
    private readonly Transform tail;
    private readonly Renderer tailFur;
    private readonly MaterialPropertyBlock tailLook = new();
    // 좌우(x)와 위아래(y)를 함께 담는다. 각도는 도 단위다.
    private Vector2 tailBend, tailWave, tailLag, tailSpeed;
    private float tailTime, tailPace, tailYaw, tailHeight;
    private bool tailPlaced;
    private readonly Transform[] legs = new Transform[4];
    internal Transform Marker { get; }
    internal Transform Body => body;
    // 자세한 고양이의 머리 관절. 과일 모자를 여기에 붙인다.
    internal Transform HeadJoint => head;
    internal int Breed { get; }

    internal MochiModel(Transform parent, int breed = 0, bool detailed = false)
    {
        Breed = breed > 0 && breed < SkytrailCatArt.BreedCount ? breed : 0;
        body = Group(parent, "Mochi model", Vector3.zero);
        if (detailed)
        {
            eyes = new Transform[2];
            tail = SkytrailCatArt.Build(body, legs, Breed, eyes, out head, out tongue, out legLength);
            tailFur = tail.GetComponentInChildren<Renderer>();
            tongueSize = tongue.localScale;
            standingLegs = System.Array.ConvertAll(legs, leg => leg.localPosition);
        }
        else tail = BuildPrototype();

        Marker = Group(parent, "Rest paw", Vector3.up * .96f);
        Round(Marker, "Pad", Vector3.zero, new Vector3(.17f, .135f, .065f), 0xD85872);
        for (int toe = -1; toe <= 1; toe++)
            Round(Marker, "Toe", new Vector3(toe * .076f, .102f, 0), Vector3.one * .06f, 0xD85872);
    }

    private Transform BuildPrototype()
    {
        bool siamese = Breed == 1;
        bool blue = Breed == 2;
        (uint body, uint chest, uint head, uint nose, uint ear, uint leg, uint paw, uint tail, uint tip) colors = Breed switch
        {
            1 => (0xEBDBB7u, 0xF5E8C9u, 0xE7D6B6u, 0x33242Bu, 0x553B35u, 0x917062u, 0x574038u, 0x553D36u, 0x3E2B28u),
            2 => (0x788DA2u, 0xA4B4C0u, 0x8E9FAFu, 0x394859u, 0x667B91u, 0x788C9Eu, 0x8B9DA9u, 0x64788Du, 0x5F7387u),
            _ => (0xE8A259u, 0xFAE4C1u, 0xF2B06Bu, 0x9F5B56u, 0xC77942u, 0xD99050u, 0xF6DAB1u, 0xC87941u, 0xF0BA7Cu),
        };
        var torso = siamese ? new Vector3(.43f, .36f, .79f) : blue ? new Vector3(.54f, .42f, .69f) : new Vector3(.50f, .41f, .76f);
        var head = siamese ? new Vector3(.40f, .41f, .43f) : blue ? new Vector3(.52f, .44f, .43f) : new Vector3(.46f, .42f, .42f);
        Round(body, "Body", new Vector3(0, .31f, 0), torso, colors.body);
        Round(body, "Chest", new Vector3(0, .26f, .221f), new Vector3(.36f, .34f, .36f), colors.chest);
        Round(body, "Head", new Vector3(0, .46f, .365f), head, colors.head);
        if (siamese)
            Round(body, "Siamese face mask", new Vector3(0, .449f, .505f), new Vector3(.29f, .25f, .15f), colors.ear);
        Round(body, "Chin", new Vector3(0, .382f, .52f), new Vector3(.24f, .17f, .155f), siamese ? colors.ear : colors.chest);
        Round(body, "Nose", new Vector3(0, .428f, .579f), new Vector3(.075f, .048f, .038f), colors.nose);
        for (int side = -1; side <= 1; side += 2)
        {
            var earSize = siamese ? new Vector3(.15f, .235f, .10f) : blue ? new Vector3(.16f, .145f, .12f)
                : new Vector3(.127f, .163f, .122f);
            var ear = Part(body, "Ear", blue ? PrimitiveType.Sphere : PrimitiveType.Cube,
                new Vector3(side * (blue ? .174f : .146f), siamese ? .668f : .625f, .329f), earSize, colors.ear);
            ear.localRotation = Quaternion.Euler(0, 0, side * (siamese ? 19 : 24));
            Round(body, "Eye", new Vector3(side * .107f, .483f, .546f), new Vector3(.049f, .062f, .034f),
                siamese ? 0x75BAD8u : blue ? 0x94BC79u : 0x3E3430u);
            for (int depth = -1; depth <= 1; depth += 2)
            {
                int i = (side > 0 ? 2 : 0) + (depth > 0 ? 1 : 0);
                legs[i] = Group(body, "Paw joint", new Vector3(side * .149f, .232f, depth * .225f));
                Round(legs[i], "Leg", new Vector3(0, -.09f, 0), new Vector3(.14f, .23f, .15f), colors.leg);
                Round(legs[i], "Paw", new Vector3(0, -.18f, .036f), new Vector3(.145f, .102f, .178f), colors.paw);
            }
        }
        if (Breed == 0)
            for (int i = 0; i < 3; i++)
                Round(body, "Tabby stripe", new Vector3(0, .476f + .025f * (i % 2), -.23f + i * .15f),
                    new Vector3(.31f, .045f, .075f), colors.tail);
        var joint = Group(body, "Tail joint", new Vector3(0, .34f, -.31f));
        joint.localScale = siamese ? new Vector3(.72f, .79f, 1.32f) : blue ? new Vector3(1.08f, 1, .88f) : Vector3.one;
        Round(joint, "Tail", new Vector3(0, .061f, -.19f), new Vector3(.126f, .125f, .44f), colors.tail).localRotation = Quaternion.Euler(19, 0, 0);
        Round(joint, "Tail tip", new Vector3(0, .147f, -.365f), new Vector3(.119f, .121f, .16f), colors.tip);
        return joint;
    }

    // 꼬리를 정해진 모양으로 휜다. 위아래 출렁임은 그만큼 줄여 앉거나 춤출 때 바닥을 뚫지 않게 한다.
    private void BendTail(float degrees, float weight)
    {
        if (!tailFur) return;
        tailBend = Vector2.Lerp(tailBend, new Vector2(degrees, 0), weight);
        tailWave = Vector2.Lerp(tailWave, new Vector2(tailWave.x * .5f, 0), weight);
        ShowTail();
    }

    private void ShowTail()
    {
        tailFur.GetPropertyBlock(tailLook);
        tailLook.SetVector(TailBendId, tailBend * Mathf.Deg2Rad);
        tailLook.SetVector(TailWaveId, new Vector4(tailWave.x * Mathf.Deg2Rad, tailWave.y * Mathf.Deg2Rad, tailTime - .5f, tailTime * .5f));
        tailFur.SetPropertyBlock(tailLook);
    }

    // 가만히 있으면 느긋하게, 걸으면 잦고 작게 물결친다. 몸을 돌리거나 뛰면 끝이 늦게 따라오다 출렁이며 돌아온다.
    private void SwayTail(float stride, bool pleased)
    {
        float dt = Mathf.Min(Time.deltaTime, .034f);
        var at = body.parent;
        float yaw = at.eulerAngles.y, height = at.position.y;
        if (dt > 0)
        {
            tailPace = Mathf.Max(Mathf.Abs(stride) / 29, Mathf.MoveTowards(tailPace, 0, dt * 1.6f));
            tailTime += dt * (pleased ? 6.5f : Mathf.Lerp(1.9f, 5.2f, tailPace));
            var pull = tailPlaced
                ? new Vector2(Mathf.Clamp(Mathf.DeltaAngle(tailYaw, yaw) / dt * -.16f, -48, 48),
                    Mathf.Clamp((height - tailHeight) / dt * -7, -30, 30))
                : Vector2.zero;
            tailSpeed += (70 * (pull - tailLag) - 9 * tailSpeed) * dt;
            tailLag += tailSpeed * dt;
        }
        tailYaw = yaw;
        tailHeight = height;
        tailPlaced = true;
        tail.localRotation = Quaternion.Euler(0, Mathf.Sin(tailTime) * (pleased ? 18 : 9), 0);
        // 굵은 꼬리는 많이 휘면 안쪽이 접혀 보여 덜 휜다.
        float supple = SkytrailCatArt.LongHaired(Breed) ? .62f : 1;
        tailBend = tailLag * supple;
        tailWave = (pleased ? new Vector2(34, 9) : Vector2.Lerp(new Vector2(25, 10), new Vector2(21, 7), tailPace)) * supple;
        ShowTail();
    }

    internal void Remove()
    {
        Object.Destroy(body.gameObject);
        Object.Destroy(Marker.gameObject);
    }

    internal void Pose(float phase, float stride, bool resting, float height, bool pleased = false)
    {
        for (int i = 0; i < legs.Length; i++)
            legs[i].localRotation = Quaternion.Euler(i == 0 || i == 3 ? stride : -stride, 0, 0);
        if (tailFur) SwayTail(stride, pleased);
        else tail.localRotation = Quaternion.Euler(resting ? -10 : 0,
            Mathf.Sin(phase * (pleased ? 1.7f : .47f)) * (pleased ? 26 : 13), 0);
        body.localPosition = Vector3.up * (height + (resting ? -.02f : Mathf.Abs(stride) * .0012f));
        body.localScale = resting ? new Vector3(1, .89f + Mathf.Sin(phase) * .035f, 1) : Vector3.one;
        if (head) ResetExpressivePose();
        Marker.gameObject.SetActive(resting);
    }

    private static Transform Round(Transform parent, string name, Vector3 position, Vector3 size, uint color) =>
        Part(parent, name, PrimitiveType.Sphere, position, size, color);
}
