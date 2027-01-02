using UnityEngine;
using static ChaseRoom;

internal sealed class SkytrailFlowers
{
    private readonly Vector3[] beds;
    private readonly Transform[] hearts = new Transform[3];
    private float time;
    internal bool Nearby { get; private set; }

    internal SkytrailFlowers(Transform scenery, Transform cat)
    {
        Vector2[] locations = { new(-1.6f, -1.4f), new(5.7f, 2.3f), new(-9.5f, 3.45f),
            new(1.55f, -10.4f), new(18.2f, 8.0f), new(-19.5f, 22.4f) };
        uint[] colors = { 0xF093ADu, 0xFFE4A3u, 0xBCB1F0u, 0xF9E9DCu, 0xEF9D72u, 0xF0B8DEu };
        var garden = Group(scenery, "마을 꽃밭", Vector3.zero);
        beds = new Vector3[locations.Length];
        for (int i = 0; i < beds.Length; i++)
        {
            var point = locations[i];
            beds[i] = new Vector3(point.x, SkytrailTerrain.Height(point.x, point.y), point.y);
            var bed = Group(garden, "들꽃 무리", beds[i]);
            Flower(bed, new Vector3(-.29f, 0, .12f), .41f, colors[i]);
            Flower(bed, new Vector3(.08f, 0, -.13f), .58f, colors[(i + 2) % colors.Length]);
            Flower(bed, new Vector3(.33f, 0, .21f), .46f, colors[(i + 3) % colors.Length]);
        }
        StaticBatchingUtility.Combine(garden.gameObject);

        for (int i = 0; i < hearts.Length; i++)
        {
            var heart = Group(cat, "꽃을 좋아하는 하트", Vector3.up);
            uint color = i == 1 ? 0xFF8FADu : 0xE65383u;
            for (int side = -1; side <= 1; side += 2)
                Part(heart, "하트 윗부분", PrimitiveType.Sphere, new Vector3(side * .047f, .035f, 0),
                    new Vector3(.104f, .104f, .055f), color);
            Box(heart, "하트 꼭짓점", new Vector3(0, -.007f, 0), new Vector3(.134f, .134f, .04f), color)
                .localRotation = Quaternion.Euler(0, 0, 45);
            hearts[i] = heart;
        }
        Clear();
    }

    private static void Flower(Transform parent, Vector3 point, float height, uint color)
    {
        var flower = Group(parent, "들꽃", point);
        Part(flower, "줄기", PrimitiveType.Cylinder, Vector3.up * (height * .5f), new Vector3(.034f, height * .5f, .034f), 0x4B7E59u);
        var leaf = Part(flower, "잎", PrimitiveType.Sphere, new Vector3(.055f, height * .43f, 0),
            new Vector3(.15f, .036f, .084f), 0x79A15Au);
        leaf.localRotation = Quaternion.Euler(0, 15, 25);
        var head = Group(flower, "꽃송이", Vector3.up * height);
        head.localRotation = Quaternion.Euler(35, 15, 0);
        for (int petal = 0; petal < 5; petal++)
        {
            var angle = Quaternion.Euler(0, petal * 72, 0);
            Part(head, "꽃잎", PrimitiveType.Sphere, angle * Vector3.forward * .080f,
                new Vector3(.102f, .048f, .143f), color).localRotation = angle;
        }
        Part(head, "꽃 가운데", PrimitiveType.Sphere, Vector3.up * .026f, new Vector3(.104f, .05f, .104f), 0xF7C451u);
    }

    internal bool Advance(Vector3 feet, Camera view, float dt)
    {
        bool nearby = false;
        foreach (var bed in beds)
        {
            var offset = feet - bed;
            if (Mathf.Abs(offset.y) > .72f || offset.x * offset.x + offset.z * offset.z > 2.25f) continue;
            nearby = true;
            break;
        }
        if (!nearby)
        {
            if (Nearby) Clear();
            return false;
        }

        bool approached = !Nearby;
        Nearby = true;
        time += dt;
        for (int i = 0; i < hearts.Length; i++)
        {
            float rise = Mathf.Repeat(time * .82f + i * .3f, 1);
            var heart = hearts[i];
            heart.gameObject.SetActive(true);
            heart.localPosition = new Vector3((i - 1) * .18f + Mathf.Sin(rise * 6.1f + i) * .055f, 1.24f + rise * .53f, 0);
            heart.localScale = Vector3.one * (i == 1 ? 1.2f : .76f) * Mathf.Sin(rise * Mathf.PI);
            heart.rotation = Quaternion.LookRotation(view.transform.position - heart.position);
        }
        return approached;
    }

    internal void Clear()
    {
        Nearby = false;
        time = 0;
        foreach (var heart in hearts) heart.gameObject.SetActive(false);
    }
}
