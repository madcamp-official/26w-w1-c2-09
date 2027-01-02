using UnityEngine;
using static ChaseRoom;

internal static class SkytrailTerrain
{
    private const int Step = 4;
    internal const float SeaReturnDepth = -1.05f;
    private const float SeaSurface = -.32f;
    private const float RiverSurface = -.18f;
    internal const float MapHalfWidth = 52;
    internal const float MapSouth = -48;
    internal const float MapNorth = 54;
    internal const float PeakTier = 1.45f;
    internal static readonly Vector3 Peak = new(32, 7 * PeakTier, 40);

    private static bool IsLand(int x, int z) => z >= -40 && z <= 48
        && Mathf.Abs(x) <= 46 - Mathf.Max(0, Mathf.Abs(z - 4) - 20) * .38f;

    internal static float RiverZ(float x) => x > 16 || x < -12 ? 16 : 12;

    private static bool IsRiver(int x, int z) => z == RiverZ(x) || z == 16 && (x == -12 || x == 16);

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
        return Mathf.Max(peak, Mathf.Max(Crest(tileX, tileZ, -32, 34), Crest(tileX, tileZ, 36, -16)));
    }

    internal static bool TouchesWater(Vector3 feet, out bool atSea)
    {
        atSea = false;
        if (feet.y > RiverSurface) return false;
        float bed = Height(feet.x, feet.z);
        atSea = bed < SeaReturnDepth;
        return bed < 0 && feet.y <= (atSea ? SeaSurface : RiverSurface);
    }

    private static bool IsBeach(int x, int z) => !IsLand(x + Step, z) || !IsLand(x - Step, z)
        || !IsLand(x, z + Step) || !IsLand(x, z - Step);

    internal static Color32 MapColour(float x, float z)
    {
        int tileX = Mathf.RoundToInt(x / Step) * Step;
        int tileZ = Mathf.RoundToInt(z / Step) * Step;
        return !IsLand(tileX, tileZ) ? new Color32(38, 91, 126, 255)
            : IsRiver(tileX, tileZ) ? new Color32(86, 161, 193, 255)
            : IsBeach(tileX, tileZ) ? new Color32(194, 178, 122, 255)
            : Height(x, z) > .67f ? new Color32(106, 128, 97, 255) : new Color32(86, 130, 83, 255);
    }

    internal static void Build(Transform parent)
    {
        var terrain = Group(parent, "섬과 바다", Vector3.zero);
        Box(terrain, "바다", new Vector3(0, SeaSurface - .06f, 12), new Vector3(240, .12f, 240), 0x529ABD);
        for (int z = -40; z <= 48; z += Step)
        {
            for (int x = -44; x <= 44; x += Step)
            {
                if (!IsLand(x, z)) continue;
                float top = Height(x, z);
                bool river = IsRiver(x, z);
                bool shore = IsBeach(x, z);
                uint surface = river ? 0x9AAB94u : shore ? 0xDDC68Bu : top > 1.6f ? 0x98A893u
                    : (x / 2 + z / 2) % 3 == 0 ? 0x84B768u : 0x77AC61u;
                Box(terrain, "흙과 돌", new Vector3(x, (top - 1.92f) * .5f, z),
                    new Vector3(Step, top + 1.4f, Step), top > .65f ? 0x828B7Du : 0x9D7657u, true);
                Box(terrain, "지형 표면", new Vector3(x, top - .13f, z),
                    new Vector3(Step, .26f, Step), surface, true);
                if (river)
                    Box(terrain, "강물", new Vector3(x, RiverSurface - .03f, z), new Vector3(Step, .06f, Step), 0x66BADA);
                else if (!shore && Mathf.Abs(x) >= 24 && ((x * 3 + z * 5) / Step) % 7 == 0
                    && (top < 4 || Mathf.Abs(z - Peak.z) > 2))
                    SkytrailRoute.BlockTree(terrain, new Vector3(x, top, z), top > .6f ? 1.15f : .9f);
            }
        }
        for (int i = 0; i < 50; i++)
        {
            float x = (i % 2 == 0 ? -1 : 1) * (48 + i % 6 * 1.4f);
            float z = i % 24 * 4.1f - 43;
            Box(terrain, "물결", new Vector3(x, -.306f, z),
                new Vector3(1.2f + i % 4 * .4f, .016f, .09f), 0x89C2D3);
        }
        StaticBatchingUtility.Combine(terrain.gameObject);
    }
}
