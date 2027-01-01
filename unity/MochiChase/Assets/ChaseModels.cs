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

internal sealed class MochiModel
{
    private readonly Transform body;
    private readonly Transform tail;
    private readonly Transform[] legs = new Transform[4];
    internal Transform Marker { get; }

    internal MochiModel(Transform parent)
    {
        body = Group(parent, "Mochi model", Vector3.zero);
        Round(body, "Body", new Vector3(0, .31f, 0), new Vector3(.50f, .41f, .76f), 0xE8A259);
        Round(body, "Chest", new Vector3(0, .26f, .221f), new Vector3(.36f, .34f, .36f), 0xFAE4C1);
        Round(body, "Head", new Vector3(0, .46f, .365f), new Vector3(.46f, .42f, .42f), 0xF2B06B);
        Round(body, "Chin", new Vector3(0, .382f, .52f), new Vector3(.24f, .17f, .155f), 0xFAE4C1);
        Round(body, "Nose", new Vector3(0, .428f, .579f), new Vector3(.075f, .048f, .038f), 0x9F5B56);
        for (int side = -1; side <= 1; side += 2)
        {
            var ear = Box(body, "Ear", new Vector3(side * .146f, .625f, .329f), new Vector3(.127f, .163f, .122f), 0xC77942);
            ear.localRotation = Quaternion.Euler(0, 0, side * 24);
            Round(body, "Eye", new Vector3(side * .107f, .483f, .546f), new Vector3(.049f, .062f, .034f), 0x3E3430);
            for (int depth = -1; depth <= 1; depth += 2)
            {
                int i = (side > 0 ? 2 : 0) + (depth > 0 ? 1 : 0);
                legs[i] = Group(body, "Paw joint", new Vector3(side * .149f, .232f, depth * .225f));
                Round(legs[i], "Leg", new Vector3(0, -.09f, 0), new Vector3(.14f, .23f, .15f), 0xD99050);
                Round(legs[i], "Paw", new Vector3(0, -.18f, .036f), new Vector3(.145f, .102f, .178f), 0xF6DAB1);
            }
        }
        for (int i = 0; i < 3; i++)
            Round(body, "Tabby stripe", new Vector3(0, .476f + .025f * (i % 2), -.23f + i * .15f),
                new Vector3(.31f, .045f, .075f), 0xC87941);
        tail = Group(body, "Tail joint", new Vector3(0, .34f, -.31f));
        Round(tail, "Tail", new Vector3(0, .061f, -.19f), new Vector3(.126f, .125f, .44f), 0xC87941).localRotation = Quaternion.Euler(19, 0, 0);
        Round(tail, "Tail tip", new Vector3(0, .147f, -.365f), new Vector3(.119f, .121f, .16f), 0xF0BA7C);

        Marker = Group(parent, "Rest paw", Vector3.up * .96f);
        Round(Marker, "Pad", Vector3.zero, new Vector3(.17f, .135f, .065f), 0xD85872);
        for (int toe = -1; toe <= 1; toe++)
            Round(Marker, "Toe", new Vector3(toe * .076f, .102f, 0), Vector3.one * .06f, 0xD85872);
    }

    internal void Pose(float phase, float stride, bool resting, float height)
    {
        for (int i = 0; i < legs.Length; i++)
            legs[i].localRotation = Quaternion.Euler(i == 0 || i == 3 ? stride : -stride, 0, 0);
        tail.localRotation = Quaternion.Euler(resting ? -10 : 0, Mathf.Sin(phase * .47f) * 19, 0);
        body.localPosition = Vector3.up * (height + (resting ? -.02f : Mathf.Abs(stride) * .0012f));
        body.localScale = resting ? new Vector3(1, .89f + Mathf.Sin(phase) * .035f, 1) : Vector3.one;
        Marker.gameObject.SetActive(resting);
    }

    private static Transform Round(Transform parent, string name, Vector3 position, Vector3 size, uint color) =>
        Part(parent, name, PrimitiveType.Sphere, position, size, color);
}
