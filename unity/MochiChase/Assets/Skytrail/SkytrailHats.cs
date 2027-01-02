using UnityEngine;
using static ChaseRoom;

// 고양이 머리 위에 얹는 과일 모자. 1 사과, 2 청포도, 3 귤, 4 복숭아이고 0이면 없다.
internal static class SkytrailHats
{
    internal const int Count = 4;
    internal static readonly string[] Names = { "사과 모자", "청포도 모자", "귤 모자", "복숭아 모자" };
    internal static readonly string[] Details =
    {
        "빨갛고 동그란 사과를 머리에 얹어요", "알알이 달린 청포도 송이를 얹어요",
        "새콤한 귤 하나를 얹어요", "보송한 분홍 복숭아를 얹어요",
    };

    // 머리 관절 기준으로 두 귀 사이 정수리 자리
    private static readonly Vector3 Crown = new(0, .31f, .02f);

    // kind에 맞는 과일을 머리 관절 아래에 만든다. 충돌 없이 보이기만 한다.
    internal static Transform Build(Transform headJoint, int kind)
    {
        if (!headJoint || kind < 1 || kind > Count) return null;
        var hat = Group(headJoint, Names[kind - 1], Crown);
        switch (kind)
        {
            case 1:
                Part(hat, "사과", PrimitiveType.Sphere, Vector3.up * .075f, new Vector3(.17f, .155f, .17f), 0xE2453Eu);
                Part(hat, "사과 꼭지", PrimitiveType.Cylinder, Vector3.up * .165f, new Vector3(.018f, .028f, .018f), 0x6B4A2Fu);
                Leaf(hat, new Vector3(.035f, .17f, 0), 0x5FA84Au);
                break;
            case 2:
                for (int row = 0; row < 3; row++)
                for (int i = 0; i <= 2 - row; i++)
                {
                    float x = (i - (2 - row) * .5f) * .058f;
                    Part(hat, "청포도 알", PrimitiveType.Sphere, new Vector3(x, .03f + row * .048f, (row % 2) * .02f),
                        Vector3.one * .064f, row % 2 == 0 ? 0xA9D86Bu : 0x97CC5Cu);
                }
                Part(hat, "청포도 알", PrimitiveType.Sphere, new Vector3(0, .05f, -.045f), Vector3.one * .062f, 0x9DD064u);
                Part(hat, "포도 줄기", PrimitiveType.Cylinder, Vector3.up * .17f, new Vector3(.015f, .03f, .015f), 0x6B7A3Au);
                Leaf(hat, new Vector3(-.04f, .175f, 0), 0x5FA84Au);
                break;
            case 3:
                Part(hat, "귤", PrimitiveType.Sphere, Vector3.up * .068f, new Vector3(.175f, .14f, .175f), 0xF59A2Au);
                Part(hat, "귤 꼭지", PrimitiveType.Sphere, Vector3.up * .14f, new Vector3(.035f, .014f, .035f), 0x5E8E3Cu);
                Leaf(hat, new Vector3(.03f, .148f, .01f), 0x4E9A43u);
                break;
            case 4:
                Part(hat, "복숭아", PrimitiveType.Sphere, Vector3.up * .078f, new Vector3(.17f, .16f, .165f), 0xF7A7A0u);
                Part(hat, "복숭아 볼", PrimitiveType.Sphere, new Vector3(.035f, .085f, .045f), new Vector3(.09f, .09f, .07f), 0xF07F86u);
                Part(hat, "복숭아 골", PrimitiveType.Cylinder, new Vector3(0, .078f, .08f), new Vector3(.012f, .075f, .012f), 0xE8867Fu);
                Leaf(hat, new Vector3(-.03f, .165f, 0), 0x6DB255u);
                break;
        }
        return hat;
    }

    private static void Leaf(Transform hat, Vector3 at, uint colour) =>
        Part(hat, "잎", PrimitiveType.Sphere, at, new Vector3(.07f, .016f, .04f), colour).localRotation = Quaternion.Euler(0, 30, 25);
}
