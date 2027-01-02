using UnityEngine;
using static ChaseRoom;

// 눈밭의 빙판. 위에 있으면 방향을 바꾸기 어렵고, 손을 떼도 한동안 미끄러진다.
internal static class SkytrailIce
{
    // 남서쪽 모서리 x, z와 가로·세로 길이. 얼음 호숫가 안내소 북서쪽 평지에 이어 깐다.
    internal static readonly Rect[] Patches =
    {
        new(55.5f, 24, 5, 4), new(60, 28, 5, 4), new(65, 29.2f, 4, 3.6f),
    };
    // 빙판 위 가속. 보통 땅은 48이다.
    internal const float Grip = 6f;

    internal static void Build(Transform parent)
    {
        var rink = Group(parent, "빙판", Vector3.zero);
        foreach (var patch in Patches)
        {
            var centre = new Vector3(patch.center.x, .014f, patch.center.y);
            Box(rink, "얼음", centre, new Vector3(patch.width, .028f, patch.height), 0xCDEBF7u);
            Box(rink, "얼음 테두리", centre + Vector3.down * .004f, new Vector3(patch.width + .16f, .028f, patch.height + .16f), 0xF4FBFDu);
            for (int i = 0; i < 3; i++)
                Box(rink, "얼음 빛", centre + new Vector3((i - 1) * patch.width * .26f, .016f, (i % 2 - .5f) * patch.height * .3f),
                    new Vector3(patch.width * .2f, .004f, .06f), 0xFFFFFFu).localRotation = Quaternion.Euler(0, 25, 0);
        }
    }

    internal static bool On(Vector3 feet)
    {
        if (feet.y > .3f) return false;
        foreach (var patch in Patches)
            if (patch.Contains(new Vector2(feet.x, feet.z))) return true;
        return false;
    }

    // 장식(나무·바위·꽃밭)이 빙판 가까이 생기지 않게 한다.
    internal static bool Near(Vector2 point, float margin)
    {
        foreach (var patch in Patches)
        {
            var grown = new Rect(patch.x - margin, patch.y - margin, patch.width + margin * 2, patch.height + margin * 2);
            if (grown.Contains(point)) return true;
        }
        return false;
    }
}
