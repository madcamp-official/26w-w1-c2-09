using UnityEngine;
using static ChaseRoom;

internal sealed class SkytrailCatTower
{
    private const float PlatformHeight = 1.31f;
    // 가장자리에 걸쳐 선 고양이도 올라탄 것으로 본다.
    private const float PlatformHalfWidth = .75f + .23f;
    private const float MaxSpinSpeed = 315f;
    private const float SpinAcceleration = 420f;
    private const float SpinDeceleration = 300f;
    internal const float CatSpinSpeed = 1440f;
    private readonly Transform platform;
    private float speed;
    internal float Pace => speed / MaxSpinSpeed;

    internal SkytrailCatTower(Transform parent)
    {
        const uint Wood = 0x98704Au;
        const uint Rope = 0xCEAD78u;
        var tower = Group(parent, "광장 캣타워", new Vector3(4.15f, 0, 1.30f));
        Box(tower, "캣타워 받침", new Vector3(0, .085f, 0), new Vector3(1.93f, .17f, 1.73f), Wood, true);
        Part(tower, "스크래처 기둥", PrimitiveType.Cylinder, new Vector3(0, .66f, 0),
            new Vector3(.43f, .57f, .43f), Rope, true);
        for (int ring = 0; ring < 9; ring++)
            Part(tower, "삼줄 테두리", PrimitiveType.Cylinder, new Vector3(0, .26f + .098f * ring, 0),
                new Vector3(.448f, .017f, .448f), 0xBA9461u);
        Box(tower, "낮은 발판", new Vector3(-.57f, .36f, -.49f), new Vector3(.79f, .12f, .81f), 0x709F82u, true);
        Box(tower, "높은 발판", new Vector3(.56f, .73f, -.36f), new Vector3(.76f, .13f, .83f), 0x7F91B2u, true);

        platform = Group(tower, "회전하는 캣타워 꼭대기", Vector3.up * PlatformHeight);
        Box(platform, "회전 바닥", Vector3.down * .085f, new Vector3(1.5f, .17f, 1.5f), 0xB87352u, true);
        Box(platform, "캣타워 깔개", Vector3.up * .012f, new Vector3(1.36f, .024f, 1.36f), 0xF4C784u);
        Box(platform, "회전 바닥 방향 표시", new Vector3(0, .029f, .41f), new Vector3(.27f, .015f, .31f), 0xAD664Au);
        for (int side = -1; side <= 1; side += 2)
        {
            Box(platform, "쿠션 끝", new Vector3(side * .69f, .045f, 0), new Vector3(.10f, .095f, 1.37f), 0xD18D61u);
            Part(platform, "장식 구슬", PrimitiveType.Sphere, new Vector3(side * .64f, .116f, .61f),
                Vector3.one * .14f, side < 0 ? 0xFFF1CCu : 0xEB8877u);
        }
    }

    internal bool IsOnTop(Vector3 feet)
    {
        var local = platform.InverseTransformPoint(feet);
        return Mathf.Abs(local.y) <= .12f && Mathf.Abs(local.x) <= PlatformHalfWidth && Mathf.Abs(local.z) <= PlatformHalfWidth;
    }

    internal Vector3 Advance(Vector3 feet, bool riding, bool turning, float dt, out float angle)
    {
        speed = Mathf.MoveTowards(speed, turning ? MaxSpinSpeed : 0, (turning ? SpinAcceleration : SpinDeceleration) * dt);
        float turn = speed * dt;
        // 고양이는 발판보다 훨씬 빠르게 제자리에서 돈다.
        angle = Pace * CatSpinSpeed * dt;
        if (turn == 0) return Vector3.zero;
        platform.Rotate(0, turn, 0, Space.Self);
        if (!riding) return Vector3.zero;
        var offset = feet - platform.position;
        var motion = Quaternion.AngleAxis(turn, Vector3.up) * offset - offset;
        if (turning) motion -= new Vector3(offset.x, 0, offset.z) * Mathf.Min(1, 3 * dt);
        return motion;
    }
}
