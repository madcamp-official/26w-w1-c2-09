using System;
using UnityEngine;
using static ChaseRoom;

internal static class SkytrailTerrain
{
    private const int Step = 4;
    internal const float SeaMaxDepth = -1.05f;
    private const float SeaSurface = -.32f;
    private const float RiverSurface = -.18f;
    // 땅은 가로 ±74m, 남북 -46~42m다. 넓혔던 마을을 면적 2/3로 줄이고, 놀이기구와 안내소 크기는 그대로 간격만 좁혔다.
    internal const float MapHalfWidth = 76;
    internal const float MapSouth = -44;
    internal const float MapNorth = 46;
    internal const float PeakTier = 1.45f;
    internal static readonly Vector3 Peak = new(32, 7 * PeakTier, 36);

    // 마을 바깥으로 넓힌 지역마다 지형이 다르다.
    internal enum Biome { Grass, Desert, Meadow, Autumn, Stone, Snow, Island }

    private static bool IsLand(int x, int z) => z >= -44 && z <= 40
        && Mathf.Abs(x) <= 72 - Mathf.Max(0, Mathf.Abs(z - 4) - 24) * .9f;

    internal static float RiverZ(float x) => x > 16 || x < -12 ? 16 : 12;

    // 동쪽 강이 넓어진 호수 한가운데에 섬이 있다.
    private static bool IsIsland(int x, int z) => x >= 44 && x <= 52 && z >= 8 && z <= 16;
    private static bool IsLake(int x, int z) => x >= 40 && x <= 56 && z >= 4 && z <= 20 && !IsIsland(x, z);

    private static bool IsRiver(int x, int z) => !IsIsland(x, z)
        && (z == RiverZ(x) || z == 16 && (x == -12 || x == 16) || IsLake(x, z));

    internal static Biome BiomeAt(float x, float z)
    {
        int tileX = Mathf.RoundToInt(x / Step) * Step;
        int tileZ = Mathf.RoundToInt(z / Step) * Step;
        if (IsIsland(tileX, tileZ)) return Biome.Island;
        if (x <= -31 && z < 10) return Biome.Desert;
        if (x <= -33 && z > 16) return Biome.Meadow;
        if (z <= -28 && Mathf.Abs(x) <= 33) return Biome.Autumn;
        if (x >= 33 && z <= -11) return Biome.Stone;
        if (x >= 51 && z >= 20) return Biome.Snow;
        return Biome.Grass;
    }

    private static float Crest(int x, int z, int peakX, int peakZ) =>
        Mathf.Max(0, 4 - Mathf.CeilToInt((Mathf.Abs(x - peakX) + Mathf.Abs(z - peakZ)) * .23f)) * .68f;

    internal static float Height(float x, float z)
    {
        int tileX = Mathf.RoundToInt(x / Step) * Step;
        int tileZ = Mathf.RoundToInt(z / Step) * Step;
        if (!IsLand(tileX, tileZ)) return -2;
        if (IsRiver(tileX, tileZ)) return -.64f;
        int peakDistance = (int)(Mathf.Abs(tileX - Peak.x) + Mathf.Abs(tileZ - Peak.z)) / Step;
        float peak = Mathf.Max(0, 7 - Mathf.Max(0, peakDistance - 1)) * PeakTier;
        // 두 언덕은 안내소와 놀이기구가 모두 평지에 남는 자리에 둔다.
        return Mathf.Max(peak, Mathf.Max(Crest(tileX, tileZ, -40, 16), Crest(tileX, tileZ, 28, -16)));
    }

    internal static bool TouchesWater(Vector3 feet, out bool atSea)
    {
        atSea = false;
        if (feet.y > RiverSurface) return false;
        float bed = Height(feet.x, feet.z);
        atSea = bed < SeaMaxDepth;
        return bed < 0 && feet.y <= (atSea ? SeaSurface : RiverSurface);
    }

    private static bool IsBeach(int x, int z) => !IsLand(x + Step, z) || !IsLand(x - Step, z)
        || !IsLand(x, z + Step) || !IsLand(x, z - Step)
        || IsIsland(x, z) && (IsLake(x + Step, z) || IsLake(x - Step, z) || IsLake(x, z + Step) || IsLake(x, z - Step));

    private static uint Surface(Biome biome, int x, int z, float top)
    {
        bool check = (x / 2 + z / 2) % 3 == 0;
        return biome switch
        {
            Biome.Desert => check ? 0xE6CD8Fu : 0xDCC07Cu,
            Biome.Meadow => check ? 0x9AD36Fu : 0x8CC865u,
            Biome.Autumn => check ? 0xB9A35Au : 0xAD9852u,
            Biome.Stone => check ? 0xAEB2A6u : 0xA2A69Au,
            Biome.Snow => check ? 0xF1F5F4u : 0xE4ECEBu,
            Biome.Island => 0xDDC68Bu,
            _ => top > 1.6f ? 0x98A893u : check ? 0x84B768u : 0x77AC61u,
        };
    }

    internal static Color32 MapColour(float x, float z)
    {
        int tileX = Mathf.RoundToInt(x / Step) * Step;
        int tileZ = Mathf.RoundToInt(z / Step) * Step;
        if (!IsLand(tileX, tileZ)) return new Color32(38, 91, 126, 255);
        if (IsRiver(tileX, tileZ)) return new Color32(86, 161, 193, 255);
        if (IsBeach(tileX, tileZ)) return new Color32(194, 178, 122, 255);
        return BiomeAt(x, z) switch
        {
            Biome.Desert => new Color32(204, 178, 110, 255),
            Biome.Meadow => new Color32(120, 170, 92, 255),
            Biome.Autumn => new Color32(160, 128, 70, 255),
            Biome.Stone => new Color32(140, 144, 134, 255),
            Biome.Snow => new Color32(214, 224, 224, 255),
            _ => Height(x, z) > .67f ? new Color32(106, 128, 97, 255) : new Color32(86, 130, 83, 255),
        };
    }

    // keepClear는 안내소와 길처럼 장식을 두면 안 되는 곳이다. 나무와 바위는 지나갈 수 없어서 길에서 떨어뜨린다.
    internal static void Build(Transform parent, Func<Vector3, bool> keepClear)
    {
        var terrain = Group(parent, "섬과 바다", Vector3.zero);
        Box(terrain, "바다", new Vector3(0, SeaSurface - .06f, 0), new Vector3(300, .12f, 240), 0x529ABD);
        for (int z = -44; z <= 40; z += Step)
        {
            for (int x = -72; x <= 72; x += Step)
            {
                if (!IsLand(x, z)) continue;
                float top = Height(x, z);
                bool river = IsRiver(x, z);
                bool shore = IsBeach(x, z);
                var biome = BiomeAt(x, z);
                uint surface = river ? 0x9AAB94u : shore ? 0xDDC68Bu : Surface(biome, x, z, top);
                Box(terrain, "흙과 돌", new Vector3(x, (top - 1.92f) * .5f, z),
                    new Vector3(Step, top + 1.4f, Step), top > .65f ? 0x828B7Du : 0x9D7657u, true);
                Box(terrain, "지형 표면", new Vector3(x, top - .13f, z),
                    new Vector3(Step, .26f, Step), surface, true);
                if (river)
                {
                    Box(terrain, "강물", new Vector3(x, RiverSurface - .03f, z), new Vector3(Step, .06f, Step), 0x66BADA);
                    continue;
                }
                var spot = new Vector3(x, top, z);
                if (keepClear(spot)) continue;
                int roll = Mathf.Abs((x * 3 + z * 5) / Step) % 7;
                Decorate(terrain, biome, spot, roll, shore, top);
            }
        }
        for (int i = 0; i < 80; i++)
        {
            float x = (i % 2 == 0 ? -1 : 1) * (74 + i % 6 * 1.4f);
            float z = i % 40 * 2.2f - 44;
            Box(terrain, "물결", new Vector3(x, -.306f, z),
                new Vector3(1.2f + i % 4 * .4f, .016f, .09f), 0x89C2D3);
        }
        StaticBatchingUtility.Combine(terrain.gameObject);
    }

    private static void Decorate(Transform terrain, Biome biome, Vector3 spot, int roll, bool shore, float top)
    {
        switch (biome)
        {
            case Biome.Desert when roll == 0 && !shore: Cactus(terrain, spot); break;
            case Biome.Meadow when roll % 2 == 0: Flowers(terrain, spot, roll); break;
            case Biome.Autumn when roll == 0 || roll == 4: AutumnTree(terrain, spot); break;
            case Biome.Stone when roll % 3 == 0: Rocks(terrain, spot, roll); break;
            case Biome.Snow when roll == 0 || roll == 3: SnowyPine(terrain, spot); break;
            case Biome.Island when roll % 3 == 0: Palm(terrain, spot); break;
            case Biome.Grass when !shore && Mathf.Abs(spot.x) >= 20 && roll == 0 && (top < 4 || Mathf.Abs(spot.z - Peak.z) > 2):
                SkytrailRoute.BlockTree(terrain, spot, top > .6f ? 1.15f : .9f);
                break;
        }
    }

    private static void Cactus(Transform parent, Vector3 at)
    {
        var cactus = Group(parent, "선인장", at + new Vector3(.6f, 0, -.4f));
        Block(Box(cactus, "선인장 몸통", Vector3.up * .7f, new Vector3(.34f, 1.4f, .34f), 0x5F9A4Fu));
        Block(Box(cactus, "선인장 팔", new Vector3(.32f, .82f, 0), new Vector3(.3f, .16f, .2f), 0x5F9A4Fu));
        Block(Box(cactus, "선인장 팔 끝", new Vector3(.42f, 1.02f, 0), new Vector3(.16f, .4f, .2f), 0x6BA85Au));
        Block(Box(cactus, "선인장 꽃", Vector3.up * 1.45f, new Vector3(.18f, .1f, .18f), 0xF27FA0u));
    }

    private static void Flowers(Transform parent, Vector3 at, int roll)
    {
        uint[] petals = { 0xF6A6C1u, 0xFFE27Au, 0xB7A2F2u, 0xFFFFFFu };
        for (int i = 0; i < 4; i++)
        {
            var offset = new Vector3((i % 2 - .5f) * 1.6f + roll * .1f, .06f, (i / 2 - .5f) * 1.5f);
            Box(parent, "들꽃 줄기", at + offset + Vector3.up * .08f, new Vector3(.05f, .2f, .05f), 0x4E8D3Fu);
            Box(parent, "들꽃", at + offset + Vector3.up * .22f, new Vector3(.2f, .1f, .2f), petals[(i + roll) % petals.Length]);
        }
    }

    private static void AutumnTree(Transform parent, Vector3 at)
    {
        var tree = Group(parent, "단풍나무", at);
        Block(Box(tree, "통나무", Vector3.up * .76f, new Vector3(.32f, 1.52f, .32f), 0x7A5238u));
        Block(Box(tree, "단풍 잎", Vector3.up * 1.48f, new Vector3(1.4f, .5f, 1.4f), 0xD9773Bu));
        Block(Box(tree, "단풍 잎", Vector3.up * 1.88f, new Vector3(1.04f, .42f, 1.04f), 0xE99A43u));
        Block(Box(tree, "단풍 잎", Vector3.up * 2.16f, new Vector3(.6f, .28f, .6f), 0xF2BE55u));
        Box(tree, "떨어진 잎", new Vector3(.7f, .02f, .5f), new Vector3(.5f, .02f, .4f), 0xD9773Bu);
    }

    private static void Rocks(Transform parent, Vector3 at, int roll)
    {
        Block(Box(parent, "바위", at + new Vector3(-.5f, .28f, .3f), new Vector3(1.1f, .56f, .9f), 0x8E938Au))
            .localRotation = Quaternion.Euler(0, roll * 23, 0);
        Block(Box(parent, "작은 바위", at + new Vector3(.6f, .16f, -.5f), new Vector3(.5f, .32f, .46f), 0x9DA297u))
            .localRotation = Quaternion.Euler(0, roll * 41, 0);
    }

    private static void SnowyPine(Transform parent, Vector3 at)
    {
        var tree = Group(parent, "눈 덮인 소나무", at);
        Block(Box(tree, "통나무", Vector3.up * .5f, new Vector3(.28f, 1f, .28f), 0x6E4C37u));
        Block(Box(tree, "솔잎", Vector3.up * 1.15f, new Vector3(1.3f, .5f, 1.3f), 0x3F7556u));
        Block(Box(tree, "눈", Vector3.up * 1.43f, new Vector3(1.32f, .08f, 1.32f), 0xF8FBFBu));
        Block(Box(tree, "솔잎", Vector3.up * 1.7f, new Vector3(.86f, .44f, .86f), 0x468060u));
        Block(Box(tree, "눈", Vector3.up * 1.95f, new Vector3(.88f, .08f, .88f), 0xF8FBFBu));
        Block(Box(tree, "솔잎 끝", Vector3.up * 2.2f, new Vector3(.42f, .36f, .42f), 0x4E8A68u));
        Block(Box(tree, "눈 꼭대기", Vector3.up * 2.42f, new Vector3(.44f, .1f, .44f), 0xFFFFFFu));
    }

    private static void Palm(Transform parent, Vector3 at)
    {
        var palm = Group(parent, "야자수", at + new Vector3(1.2f, 0, 1.2f));
        for (int i = 0; i < 5; i++)
            Block(Box(palm, "야자 줄기", new Vector3(i * .06f, .25f + i * .42f, 0), new Vector3(.26f, .42f, .26f), i % 2 == 0 ? 0x9A7550u : 0x8A6646u));
        for (int i = 0; i < 4; i++)
            Box(palm, "야자 잎", new Vector3(.24f, 2.2f, 0) + Quaternion.Euler(0, i * 90, 0) * new Vector3(.55f, 0, 0),
                new Vector3(1.1f, .07f, .32f), 0x4FA35Au).localRotation = Quaternion.Euler(0, i * 90, -14);
    }
}
