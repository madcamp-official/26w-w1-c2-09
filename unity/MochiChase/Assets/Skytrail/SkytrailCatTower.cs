using UnityEngine;
using static ChaseRoom;

internal sealed class SkytrailCatTower
{
    private const float PlatformHeight = 1.31f;
    private const float PlatformRadius = .85f;
    // 가장자리에 걸쳐 선 고양이도 올라탄 것으로 본다.
    private const float RidingRadius = PlatformRadius + .23f;
    private const float MaxSpinSpeed = 315f;
    private const float SpinAcceleration = 420f;
    private const float SpinDeceleration = 300f;
    internal const float CatSpinSpeed = 1440f;
    private const uint Cream = 0xFFF3DDu;
    private const uint Coral = 0xF58F7Cu;
    private const uint Mint = 0x7CCDB6u;
    private const uint Honey = 0xFFCB5Cu;
    private const int BulbCount = 12;
    private readonly Transform platform, toy;
    private readonly MeshRenderer[] bulbs = new MeshRenderer[BulbCount];
    private readonly Vector3 foot;
    private float speed, toyTime, bulbTime;
    private int litBulb = -1;
    internal float Pace => speed / MaxSpinSpeed;

    internal SkytrailCatTower(Transform parent, Vector3 position, string name)
    {
        const uint Wood = 0xC98F5Eu;
        var tower = Group(parent, name, position);
        foot = tower.position;
        Box(tower, "캣타워 받침", new Vector3(0, .085f, 0), new Vector3(1.93f, .17f, 1.73f), Wood, true);
        BlockRound(Part(tower, "스크래처 기둥", PrimitiveType.Cylinder, new Vector3(0, .66f, 0), new Vector3(.43f, .57f, .43f), 0xE3C48Eu));
        for (int ring = 0; ring < 4; ring++)
            Part(tower, "삼줄 테두리", PrimitiveType.Cylinder, new Vector3(0, .84f + .085f * ring, 0),
                new Vector3(.448f, .017f, .448f), 0xBA9461u);
        MakeHouse(tower);
        MakeStep(tower, new Vector3(-1.15f, 0, -1.5f), .42f, Coral);
        MakeStep(tower, new Vector3(0, 0, -1.42f), .86f, Mint);

        platform = Group(tower, "회전하는 캣타워 꼭대기", Vector3.up * PlatformHeight);
        var floor = BlockRound(Part(platform, "회전 바닥", PrimitiveType.Cylinder, Vector3.down * .085f,
            new Vector3(PlatformRadius * 2, .085f, PlatformRadius * 2), Coral));
        floor.gameObject.layer = ObstacleLayer;
        Part(platform, "캣타워 깔개", PrimitiveType.Cylinder, Vector3.up * .006f, new Vector3(1.56f, .006f, 1.56f), Cream);
        // 돌 때 색이 번갈아 지나가 회전목마처럼 보인다.
        for (int i = 0; i < 8; i++)
        {
            var turn = Quaternion.Euler(0, i * 45, 0);
            Box(platform, "깔개 무늬", turn * new Vector3(0, .016f, .53f), new Vector3(.24f, .01f, .40f),
                i % 2 == 0 ? Mint : Honey).localRotation = turn;
        }
        MakePaw(platform, Vector3.up * .02f, 1.5f, Coral);
        for (int i = 0; i < BulbCount; i++)
        {
            var spot = Quaternion.Euler(0, i * 360f / BulbCount, 0) * new Vector3(0, -.085f, PlatformRadius + .01f);
            bulbs[i] = Part(platform, "꼬마전구", PrimitiveType.Sphere, spot, Vector3.one * .11f, Cream).GetComponent<MeshRenderer>();
        }
        toy = MakeToy(tower);
        // 광장 가운데에서 첫 계단까지 발자국이 이어진다.
        for (int i = 0; i < 5; i++)
        {
            var at = new Vector3(-3.35f + i * .42f, .035f, -2.3f + i * .13f + (i % 2 == 0 ? .11f : -.11f));
            MakePaw(tower, at, .8f, i % 2 == 0 ? Coral : Honey).localRotation = Quaternion.Euler(0, 73, 0);
        }
    }

    // 기둥을 감싼 고양이 얼굴 집. 광장 쪽을 바라본다.
    private static void MakeHouse(Transform tower)
    {
        const float Front = -.6f;
        var house = Group(tower, "고양이 얼굴 집", Vector3.up * .17f);
        Box(house, "집 몸통", Vector3.up * .31f, new Vector3(1.2f, .62f, 1.1f), Cream, true);
        for (int side = -1; side <= 1; side += 2)
        {
            var ear = Box(house, "집 귀", new Vector3(Front + .13f, .62f, side * .36f), new Vector3(.2f, .25f, .25f), Cream);
            ear.localRotation = Quaternion.Euler(45, 0, 0);
            Box(house, "집 귀 안쪽", new Vector3(Front + .025f, .64f, side * .36f), new Vector3(.02f, .14f, .14f), 0xF7A8A0u)
                .localRotation = Quaternion.Euler(45, 0, 0);
            Part(house, "집 눈", PrimitiveType.Sphere, new Vector3(Front, .49f, side * .30f), new Vector3(.05f, .13f, .11f), 0x3E2F2Bu);
            Part(house, "집 볼", PrimitiveType.Sphere, new Vector3(Front, .33f, side * .42f), new Vector3(.03f, .09f, .15f), 0xF7A8A0u);
        }
        Part(house, "집 코", PrimitiveType.Sphere, new Vector3(Front, .46f, 0), new Vector3(.06f, .06f, .09f), 0xF0857Au);
        Part(house, "집 입구", PrimitiveType.Cylinder, new Vector3(Front, .2f, 0), new Vector3(.38f, .012f, .38f), 0x5A4038u)
            .localRotation = Quaternion.Euler(0, 0, 90);
    }

    private static void MakeStep(Transform tower, Vector3 at, float height, uint color)
    {
        var step = Group(tower, "캣타워 계단", at);
        Box(step, "계단 몸통", Vector3.up * (height * .5f), new Vector3(.95f, height, .9f), color, true);
        Box(step, "계단 방석", Vector3.up * (height + .006f), new Vector3(.83f, .012f, .78f), Cream);
        MakePaw(step, Vector3.up * (height + .016f), 1.1f, color);
    }

    private static Transform MakePaw(Transform parent, Vector3 at, float scale, uint color)
    {
        var paw = Group(parent, "발자국", at);
        paw.localScale = new Vector3(scale, 1, scale);
        Part(paw, "발바닥", PrimitiveType.Cylinder, new Vector3(0, 0, -.04f), new Vector3(.19f, .004f, .16f), color);
        for (int toe = -1; toe <= 1; toe++)
            Part(paw, "발가락", PrimitiveType.Cylinder, new Vector3(toe * .09f, 0, toe == 0 ? .12f : .08f), new Vector3(.075f, .004f, .085f), color);
        return paw;
    }

    // 꼭대기 위에서 흔들리는 물고기 낚싯대.
    private static Transform MakeToy(Transform tower)
    {
        const float Top = 3.05f;
        var pole = new Vector3(.74f, 0, .74f);
        // 기본 충돌 층에 두어 카메라가 가는 막대에 걸리지 않게 한다.
        Block(Box(tower, "낚싯대", pole + Vector3.up * (Top * .5f), new Vector3(.09f, Top, .09f), 0xC98F5Eu));
        var arm = Box(tower, "낚싯대 팔", pole * .5f + Vector3.up * Top, new Vector3(.07f, .07f, pole.magnitude + .1f), 0xC98F5Eu);
        arm.localRotation = Quaternion.Euler(0, 45, 0);
        Part(tower, "낚싯대 방울", PrimitiveType.Sphere, pole + Vector3.up * (Top + .07f), Vector3.one * .2f, Honey);

        var toy = Group(tower, "물고기 장난감", Vector3.up * Top);
        Box(toy, "낚싯줄", Vector3.down * .2f, new Vector3(.016f, .4f, .016f), Cream);
        var fish = Group(toy, "물고기", Vector3.down * .52f);
        Part(fish, "몸", PrimitiveType.Sphere, Vector3.zero, new Vector3(.52f, .28f, .16f), 0x6FB7E8u);
        Part(fish, "배", PrimitiveType.Sphere, new Vector3(.02f, -.04f, 0), new Vector3(.42f, .2f, .165f), Cream);
        Box(fish, "꼬리", new Vector3(-.29f, 0, 0), new Vector3(.17f, .17f, .05f), 0x4D93C9u).localRotation = Quaternion.Euler(0, 0, 45);
        Box(fish, "등지느러미", new Vector3(0, .14f, 0), new Vector3(.12f, .12f, .04f), 0x4D93C9u).localRotation = Quaternion.Euler(0, 0, 45);
        for (int side = -1; side <= 1; side += 2)
            Part(fish, "눈", PrimitiveType.Sphere, new Vector3(.16f, .035f, side * .062f), Vector3.one * .05f, 0x2F2A2Au);
        return toy;
    }

    internal bool IsNear(Vector3 feet) => Mathf.Abs(feet.y - foot.y) < 1.2f
        && new Vector2(feet.x - foot.x, feet.z - foot.z).magnitude < 3;

    internal bool IsOnTop(Vector3 feet)
    {
        var local = platform.InverseTransformPoint(feet);
        return Mathf.Abs(local.y) <= .12f && new Vector2(local.x, local.z).magnitude <= RidingRadius;
    }

    // 전구가 줄지어 깜빡이고 물고기가 흔들린다. 꼭대기가 돌면 더 빨라진다.
    private void Decorate(float dt)
    {
        toyTime += dt * (2.2f + Pace * 5);
        float sway = 11 + Pace * 12;
        toy.localRotation = Quaternion.Euler(Mathf.Sin(toyTime * .8f) * sway * .6f, Mathf.Sin(toyTime * .35f) * 60, Mathf.Sin(toyTime) * sway);
        bulbTime += dt * (3 + Pace * 9);
        int lit = (int)bulbTime % 3;
        if (lit == litBulb) return;
        litBulb = lit;
        for (int i = 0; i < BulbCount; i++) Paint(bulbs[i], i % 3 == lit ? 0xFFE45Eu : Cream);
    }

    internal Vector3 Advance(Vector3 feet, bool riding, bool turning, float dt, out float angle)
    {
        speed = Mathf.MoveTowards(speed, turning ? MaxSpinSpeed : 0, (turning ? SpinAcceleration : SpinDeceleration) * dt);
        Decorate(dt);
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
