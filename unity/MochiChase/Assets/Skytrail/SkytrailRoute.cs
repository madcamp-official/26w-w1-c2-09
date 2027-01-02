using System.Collections.Generic;
using UnityEngine;
using static ChaseRoom;

internal sealed class SkytrailRoute
{
    internal static readonly Color Sky = new Color32(149, 199, 228, 255);
    private const uint Stone = 0x767D76u;
    private const uint LightStone = 0xA8AB91u;
    private const uint DarkStone = 0x505E60u;
    private const uint Gold = 0xFFD476u;
    private const uint Mint = 0x7DF1C8u;

    // Position is the centre of each walkable top, in traversal order.
    internal readonly Vector3[] Steps = {
        new(0, 0, 0), new(0, .45f, 5.8f), new(1.45f, 1.05f, 9f),
        new(2.35f, 1.6f, 12.35f), new(1.25f, 2.15f, 15.7f),
        new(0, 2.8f, 20.2f), new(-2.15f, 3.45f, 24.65f),
        new(-3.85f, 4.05f, 27.85f), new(-4.15f, 4.65f, 31.1f),
        new(-2.55f, 5.25f, 34.35f), new(-.7f, 5.9f, 38.7f),
        new(1.45f, 6.55f, 43f), new(3.4f, 7.15f, 46.05f),
        new(4.65f, 7.75f, 49.35f), new(3.8f, 8.35f, 52.8f),
        new(2.1f, 9f, 57.55f)
    };
    private readonly Vector2[] spans = {
        new(7, 7), new(2.9f, 2.7f), new(2.6f, 2.55f), new(2.6f, 2.45f), new(2.8f, 2.7f),
        new(6.7f, 4.65f), new(3.25f, 2.45f), new(2.7f, 2.55f), new(2.85f, 2.65f),
        new(3.3f, 2.6f), new(6.5f, 4.75f), new(3f, 2.55f), new(2.8f, 2.55f),
        new(2.65f, 2.6f), new(2.9f, 2.65f), new(8, 6.5f)
    };

    internal readonly Transform[] Seeds = new Transform[6];
    internal readonly Transform[] Seals = new Transform[3];
    internal readonly Transform[] Hearts = new Transform[2];
    internal readonly Vector3[] Checkpoints = new Vector3[3];
    internal readonly List<Bounds> Thorns = new();
    internal readonly Transform[] PuzzlePlates = new Transform[3];
    private readonly Transform[][] plateMarkings = new Transform[3][];
    internal Transform Shortcut { get; private set; }
    internal Transform MoonShard { get; private set; }
    internal Transform Gate { get; private set; }
    internal Transform Beacon { get; private set; }
    private readonly Transform root;
    private readonly System.Random random = new(285);

    internal SkytrailRoute(Transform parent)
    {
        root = Group(parent, "구름길 유적", Vector3.zero);
        BuildClouds();
        for (int i = 0; i < Steps.Length; i++) BuildPlatform(i);

        int[] seedSteps = { 1, 3, 6, 8, 11, 13 };
        for (int i = 0; i < Seeds.Length; i++)
            Seeds[i] = Relic("간식 조각", Steps[seedSteps[i]] + Vector3.up * .63f, Gold, .48f, RelicShape.Treat);

        int[] sealSteps = { 5, 10, 15 };
        for (int i = 0; i < Seals.Length; i++)
        {
            var location = Steps[sealSteps[i]];
            Checkpoints[i] = location + Vector3.back * 1.15f;
            Seals[i] = Relic("체크 도장", location + new Vector3(-1.7f, .69f, .2f), Mint, .72f, RelicShape.Stamp);
            MakeShrine(location, i);
        }

        MakeBranch();
        MakePuzzle();

        Hearts[0] = Relic("회복 열매", Steps[7] + new Vector3(-.65f, .52f, .55f), 0xF67D78u, .42f, RelicShape.Berry);
        Hearts[1] = Relic("회복 열매", Steps[12] + new Vector3(.65f, .52f, .55f), 0xF67D78u, .42f, RelicShape.Berry);
        Thorns.Add(MakeThorns(root, Steps[7] + new Vector3(.65f, 0, -.28f)));
        Thorns.Add(MakeThorns(root, Steps[9] + new Vector3(0, 0, -.62f)));
        Thorns.Add(MakeThorns(root, Steps[12] + new Vector3(-.66f, 0, -.32f)));
        Thorns.Add(MakeThorns(root, Steps[14] + new Vector3(.48f, 0, -.56f)));

        var summit = Steps[^1] + Vector3.forward * 1.75f;
        Gate = Group(root, "결승점", summit);
        BlockRound(Cylinder(Gate, "바닥", Vector3.up * .07f, new Vector3(1.85f, .07f, 1.85f), DarkStone));
        BlockRound(Cylinder(Gate, "받침", Vector3.up * .19f, new Vector3(1.2f, .07f, 1.2f), LightStone));
        for (int i = 0; i < 4; i++)
        {
            float angle = i * Mathf.PI / 2 + Mathf.PI / 4;
            var position = new Vector3(Mathf.Cos(angle) * .88f, .74f, Mathf.Sin(angle) * .88f);
            var fin = Block(Box(Gate, "봉화 날개", position, new Vector3(.19f, .94f, .33f), LightStone));
            fin.localRotation = Quaternion.Euler(0, i * 90 + 45, -15);
        }
        Beacon = Relic("완주 깃발", summit + Vector3.up * 1.23f, Gold, .7f, RelicShape.Flag);
        Beacon.gameObject.SetActive(false);
    }

    private void MakeBranch()
    {
        Vector3[] positions = { new(-4.25f, 3.02f, 19.75f), new(-5.45f, 3.25f, 22.25f), new(-5.55f, 3.45f, 24.8f) };
        foreach (var position in positions)
        {
            Box(root, "달조각 샛길", position - Vector3.up * .21f, new Vector3(1.5f, .42f, 1.63f), 0x649286u, true);
            Block(Box(root, "샛길 석재", position - Vector3.up * .59f, new Vector3(1.27f, .40f, 1.38f), DarkStone));
            Part(root, "길꽃", PrimitiveType.Sphere, position + new Vector3(-.47f, .14f, 0), Vector3.one * .18f, 0xC8BCF8u);
        }
        MoonShard = Relic("숨은 츄르", positions[1] + Vector3.up * .59f, 0xC4ADEEu, .63f, RelicShape.Churu);
    }

    private void MakePuzzle()
    {
        var shrine = Steps[10];
        // The marks give the order: centre (one), left (two), right (three).
        float[] positions = { 0, -1.53f, 1.53f };
        for (int i = 0; i < PuzzlePlates.Length; i++)
        {
            var point = shrine + new Vector3(positions[i], .055f, -.39f);
            PuzzlePlates[i] = Cylinder(root, "숫자 발판", point, new Vector3(.88f, .06f, .88f), DarkStone);
            plateMarkings[i] = new Transform[i + 1];
            for (int mark = 0; mark <= i; mark++)
            {
                var offset = new Vector3((mark - i * .5f) * .18f, .089f, 0);
                plateMarkings[i][mark] = Box(root, "발판 눈금", point + offset, new Vector3(.085f, .055f, .15f), Gold);
            }
        }
        var from = shrine + new Vector3(1.15f, -.015f, 1.85f);
        var to = Steps[11] + new Vector3(-.35f, .47f, -1f);
        Shortcut = Group(root, "발판 다리", Vector3.zero);
        var orientation = Quaternion.LookRotation(to - from);
        var bridge = Box(Shortcut, "발판 다리 경사로", (from + to) * .5f - orientation * Vector3.up * .12f,
            new Vector3(1.33f, .24f, Vector3.Distance(from, to)), 0x70AB9Au, true);
        bridge.localRotation = orientation;
        for (int i = 1; i <= 4; i++)
        {
            var stripe = Box(Shortcut, "발판 다리 징표", Vector3.Lerp(from, to, i / 5f) + Vector3.up * .007f,
                new Vector3(1.32f, .016f, .10f), Mint);
            stripe.localRotation = orientation;
        }
    }

    internal void ResetPuzzle()
    {
        Shortcut.gameObject.SetActive(false);
        SetPuzzleLights(0);
    }

    internal void SetPuzzleLights(int active)
    {
        for (int i = 0; i < plateMarkings.Length; i++)
        foreach (var marker in plateMarkings[i])
        {
            var renderer = marker.GetComponent<MeshRenderer>();
            var properties = new MaterialPropertyBlock();
            renderer.GetPropertyBlock(properties);
            properties.SetColor("_Color", i < active ? new Color32(125, 241, 200, 255) : new Color32(255, 212, 118, 255));
            renderer.SetPropertyBlock(properties);
        }
    }

    private void BuildPlatform(int index)
    {
        var point = Steps[index];
        var span = spans[index];
        var platform = Group(root, $"발판 {index + 1}", point);
        int zone = index < 5 ? 0 : index < 10 ? 1 : 2;
        uint turf = zone == 0 ? 0x76A263u : zone == 1 ? 0x80A084u : 0xB8AD73u;
        Box(platform, "충돌 바닥", Vector3.down * .23f, new Vector3(span.x, .46f, span.y), turf, true);
        Block(Box(platform, "석재 테두리", Vector3.down * .52f, new Vector3(span.x, .32f, span.y), 0x98694Eu));
        for (int i = 0; i < 4; i++)
        {
            float depth = 1.1f + (i % 3) * .54f;
            Block(Box(platform, "절벽 돌 블록",
                new Vector3((i - 1.5f) * span.x * .245f, -.68f - depth / 2, 0),
                new Vector3(span.x * .245f, depth, span.y * (.60f + .07f * (i % 3))),
                i % 2 == 0 ? Stone : DarkStone));
        }

        int tiles = Mathf.FloorToInt(span.x / .63f);
        for (int i = 0; i < tiles; i++)
        {
            float x = (i - (tiles - 1) * .5f) * .63f;
            Box(platform, "디딤돌", new Vector3(x, .006f, -span.y * .32f),
                new Vector3(.58f, .024f, .45f), i % 2 == 0 ? 0xC0B897u : LightStone);
        }

        for (int i = 0; i < (index % 5 == 0 ? 14 : 5); i++)
        {
            float side = i % 2 == 0 ? -1 : 1;
            var tuft = new Vector3(side * (span.x * .5f - Range(.14f, .45f)), 0, Range(-.35f, .43f) * span.y);
            for (int j = -1; j <= 1; j++)
            {
                var blade = Box(platform, "풀잎", tuft + new Vector3(j * .065f, .1f, 0),
                    new Vector3(.044f, Range(.16f, .32f), .068f), i % 3 == 0 ? 0xB9C77Cu : 0x54865Cu);
                blade.localRotation = Quaternion.Euler(-10, 0, j * -29);
            }
            if (i % 3 == 0)
                Box(platform, "야생화 블록", tuft + Vector3.up * .22f,
                    new Vector3(.14f, .10f, .14f), zone == 2 ? 0xF2CB7Bu : 0xF2E5AEu);
        }
        if (index == 0)
        {
            for (int i = 0; i < 5; i++)
                Box(platform, "출발길 디딤돌", new Vector3(0, .005f, -.8f + i * .78f),
                    new Vector3(1.1f, .023f, .58f), i % 2 == 0 ? 0xC0B897u : LightStone);
            BlockTree(platform, new Vector3(-2.65f, 0, 1.55f), 1.1f);
            for (int side = -1; side <= 1; side += 2)
            {
                Block(Box(platform, "입구 기둥", new Vector3(side * 2.45f, .78f, 2.6f), new Vector3(.56f, 1.56f, .52f), Stone));
                Block(Box(platform, "입구 상인방", new Vector3(side * 2.45f, 1.60f, 2.6f), new Vector3(.78f, .18f, .72f), LightStone));
            }
        }
    }

    private void MakeShrine(Vector3 location, int index)
    {
        var shrine = Group(root, $"간식 쉼터 {index + 1}", location);
        // 점프하지 않고도 걸어 올라설 수 있는 높이로 둔다.
        BlockRound(Cylinder(shrine, "표식 받침", new Vector3(-1.7f, .07f, .2f), new Vector3(1.36f, .07f, 1.36f), LightStone));
        Cylinder(shrine, "안쪽 원", new Vector3(-1.7f, .13f, .2f), new Vector3(.94f, .02f, .94f), 0x568D82u);
        for (int side = -1; side <= 1; side += 2)
        {
            var column = Group(shrine, "유적 기둥", new Vector3(side * 2.5f, 0, 1.45f));
            Block(Box(column, "기단", Vector3.up * .14f, new Vector3(.79f, .28f, .79f), DarkStone));
            Block(Box(column, "기둥 몸체", Vector3.up * .91f, new Vector3(.54f, 1.35f, .58f), Stone));
            Block(Box(column, "주두", Vector3.up * 1.65f, new Vector3(.72f, .18f, .72f), LightStone));
            Box(column, "청록 타일", new Vector3(0, 1.17f, -.294f), new Vector3(.16f, .30f, .022f), Mint)
                .localRotation = Quaternion.Euler(0, 0, 45);
        }
        BlockTree(shrine, new Vector3(2.67f, 0, -.75f), .76f + index * .12f);
    }

    internal static Bounds MakeThorns(Transform parent, Vector3 location)
    {
        var bed = Group(parent, "가시덩굴", location);
        Box(bed, "덩굴 뿌리", Vector3.up * .03f, new Vector3(.95f, .075f, .75f), 0x673F4Au);
        for (int i = 0; i < 9; i++)
        {
            var spike = Box(bed, "가시", new Vector3((i % 3 - 1) * .28f, .13f, (i / 3 - 1) * .22f),
                new Vector3(.18f, .19f, .16f), i % 2 == 0 ? 0xCF7883u : 0x9E5363u);
            spike.localRotation = Quaternion.Euler(30, i * 61, 38);
        }
        return new Bounds(location + Vector3.up * .14f, new Vector3(.93f, .28f, .75f));
    }

    // 줍는 물건은 색만이 아니라 모양으로도 구분한다. 마을 안내소의 퀘스트 수정과 헷갈리지 않게 수정 모양은 쓰지 않는다.
    private enum RelicShape { Treat, Stamp, Berry, Churu, Flag }

    private Transform Relic(string name, Vector3 at, uint color, float size, RelicShape shape)
    {
        var center = Group(root, name, at);
        switch (shape)
        {
            case RelicShape.Treat:
                // 생선 모양 간식 과자
                Part(center, "생선 몸통", PrimitiveType.Sphere, Vector3.zero, new Vector3(size * .95f, size * .52f, size * .34f), color);
                Box(center, "생선 꼬리", new Vector3(-size * .56f, 0, 0), new Vector3(size * .34f, size * .34f, size * .12f), color)
                    .localRotation = Quaternion.Euler(0, 0, 45);
                for (int side = -1; side <= 1; side += 2)
                    Part(center, "생선 눈", PrimitiveType.Sphere, new Vector3(size * .28f, size * .07f, side * size * .15f),
                        Vector3.one * size * .09f, 0x4A3222u);
                break;
            case RelicShape.Stamp:
                // 양면에 발바닥이 찍힌 둥근 도장
                Part(center, "도장 판", PrimitiveType.Cylinder, Vector3.zero, new Vector3(size * .78f, size * .06f, size * .78f), color)
                    .localRotation = Quaternion.Euler(90, 0, 0);
                for (int side = -1; side <= 1; side += 2)
                {
                    Part(center, "발바닥 도장", PrimitiveType.Sphere, new Vector3(0, -size * .09f, side * size * .065f),
                        new Vector3(size * .3f, size * .24f, size * .04f), 0xFFFFFFu);
                    for (int toe = -1; toe <= 1; toe++)
                        Part(center, "발가락 도장", PrimitiveType.Sphere,
                            new Vector3(toe * size * .15f, size * (toe == 0 ? .17f : .11f), side * size * .065f),
                            new Vector3(size * .12f, size * .12f, size * .04f), 0xFFFFFFu);
                }
                break;
            case RelicShape.Berry:
                // 잎이 달린 동그란 열매
                Part(center, "열매", PrimitiveType.Sphere, Vector3.zero, Vector3.one * size * .62f, color);
                Part(center, "열매 꼭지", PrimitiveType.Cylinder, Vector3.up * size * .34f, new Vector3(size * .05f, size * .08f, size * .05f), 0x6B4A2Fu);
                Part(center, "열매 잎", PrimitiveType.Sphere, new Vector3(size * .12f, size * .37f, 0), new Vector3(size * .28f, size * .06f, size * .16f), 0x5FA84Au)
                    .localRotation = Quaternion.Euler(0, 0, 20);
                break;
            case RelicShape.Churu:
                // 비스듬히 선 츄르 스틱
                var stick = Group(center, "츄르 스틱", Vector3.zero);
                stick.localRotation = Quaternion.Euler(0, 0, 24);
                Part(stick, "츄르 봉지", PrimitiveType.Cylinder, Vector3.zero, new Vector3(size * .28f, size * .45f, size * .28f), color);
                Part(stick, "츄르 끝", PrimitiveType.Cylinder, Vector3.up * size * .5f, new Vector3(size * .2f, size * .06f, size * .2f), 0xFFFFFFu);
                Box(stick, "츄르 띠", Vector3.zero, new Vector3(size * .29f, size * .12f, size * .29f), 0xFFF4C2u);
                break;
            case RelicShape.Flag:
                // 완주하면 결승점 위에 꽂히는 발바닥 깃발
                Part(center, "깃대", PrimitiveType.Cylinder, Vector3.zero, new Vector3(size * .07f, size * .7f, size * .07f), 0x6B4E3Au);
                Box(center, "깃발 천", new Vector3(size * .34f, size * .42f, 0), new Vector3(size * .62f, size * .42f, size * .05f), color);
                Part(center, "깃발 발자국", PrimitiveType.Sphere, new Vector3(size * .34f, size * .42f, 0), new Vector3(size * .2f, size * .2f, size * .07f), 0x8C3B3Fu);
                Part(center, "깃대 꼭지", PrimitiveType.Sphere, Vector3.up * size * .72f, Vector3.one * size * .12f, 0xFFE9A3u);
                break;
        }
        for (int i = 0; i < 3; i++)
        {
            var angle = i * 2.094f;
            Part(center, "빛 조각", PrimitiveType.Sphere,
                new Vector3(Mathf.Cos(angle) * size * .7f, (i - 1) * size * .22f, Mathf.Sin(angle) * size * .7f),
                Vector3.one * size * .15f, 0xFFF4C2u);
        }
        return center;
    }

    private void BuildClouds()
    {
        for (int i = 0; i < 13; i++)
        {
            float z = Range(-12, 83);
            float x = (i % 2 == 0 ? -1 : 1) * Range(10, 28);
            var cloud = Group(root, "네모 구름", new Vector3(x, Range(4, 17), z));
            for (int j = 0; j < 3; j++)
                Box(cloud, "구름 블록", new Vector3(j * 2.1f, j % 2 * .42f, 0),
                    new Vector3(2.1f, .43f + j % 2 * .36f, Range(1.3f, 2.6f)), 0xF1F4EFu);
        }
    }

    internal static void BlockTree(Transform parent, Vector3 basePoint, float scale)
    {
        var tree = Group(parent, "블록 나무", basePoint);
        tree.localScale = Vector3.one * scale;
        Block(Box(tree, "통나무", Vector3.up * .76f, new Vector3(.32f, 1.52f, .32f), 0x896146u));
        Block(Box(tree, "잎 블록", Vector3.up * 1.48f, new Vector3(1.36f, .49f, 1.36f), 0x498957u));
        Block(Box(tree, "잎 블록", Vector3.up * 1.86f, new Vector3(1.03f, .40f, 1.03f), 0x559E58u));
        Block(Box(tree, "잎 블록", Vector3.up * 2.14f, new Vector3(.60f, .28f, .60f), 0x6AAB64u));
    }

    private static Transform Cylinder(Transform parent, string name, Vector3 center, Vector3 size, uint color) =>
        Part(parent, name, PrimitiveType.Cylinder, center, size, color);

    private float Range(float low, float high) => Mathf.Lerp(low, high, (float)random.NextDouble());
}
