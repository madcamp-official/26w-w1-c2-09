using Unity.AI.Navigation;
using UnityEngine;
using UnityEngine.AI;

internal static class ChaseRoom
{
    internal const float Height = 3.25f;
    internal const int ObstacleLayer = 8;
    internal const int ObstacleMask = 1 << ObstacleLayer;
    private const int MochiAgent = 0;
    private static Material prototypeMaterial;
    internal static NavMeshQueryFilter MochiNavigation => new() { agentTypeID = MochiAgent, areaMask = 1 };

    internal static void Build(Transform parent)
    {
        var room = Group(parent, "Living room", Vector3.zero);
        Box(room, "Floor collider", new Vector3(6, -.14f, 5), new Vector3(12, .24f, 10), 0xBA906B, true);
        AddFloorboards(room);
        Box(room, "Ceiling", new Vector3(6, Height + .09f, 5), new Vector3(12.4f, .18f, 10.4f), 0xF9EFE3);
        Wall(room, "South wall", new Vector3(6, 0, -.11f), new Vector3(12.44f, Height, .22f), 0xE3C9AD);
        Wall(room, "North wall", new Vector3(6, 0, 10.11f), new Vector3(12.44f, Height, .22f), 0xF0DBC2);
        Wall(room, "West wall", new Vector3(-.11f, 0, 5), new Vector3(.22f, Height, 10), 0xDDE3CD);
        Wall(room, "East wall", new Vector3(12.11f, 0, 5), new Vector3(.22f, Height, 10), 0xDDE3CD);
        DecorateWalls(room);
        AddSofa(room);
        AddCoffeeTable(room);
        AddBookcase(room);
        AddLivingRoomProps(room);
        Physics.SyncTransforms();

        var surface = room.gameObject.AddComponent<NavMeshSurface>();
        surface.agentTypeID = MochiAgent;
        surface.collectObjects = CollectObjects.Children;
        surface.useGeometry = NavMeshCollectGeometry.PhysicsColliders;
        surface.BuildNavMesh();
    }

    private static void AddFloorboards(Transform room)
    {
        uint[] palette = { 0xC9A27D, 0xD1AA84, 0xD8B58E, 0xCDA87E };
        for (int row = 0; row < 20; row++)
        {
            int plank = 0;
            for (float start = 0; start < 12; plank++)
            {
                float span = Mathf.Min(12 - start, plank == 0 && row % 2 == 1 ? 1.5f : 3);
                Box(room, "Floorboard", new Vector3(start + span / 2, -.022f, row * .5f + .25f),
                    new Vector3(span - .014f, .044f, .485f), palette[(row * 7 + plank * 5 + row / 3) % palette.Length]);
                start += span;
            }
        }
    }

    private static void Wall(Transform room, string name, Vector3 center, Vector3 size, uint color)
    {
        Box(room, name, center + Vector3.up * (Height / 2), size, color, true);
        bool side = size.x < size.z;
        var inside = side ? Vector3.right * (center.x < 6 ? .125f : -.125f)
            : Vector3.forward * (center.z < 5 ? .125f : -.125f);
        Box(room, "Baseboard", center + inside + Vector3.up * .08f,
            new Vector3(side ? .05f : size.x, .16f, side ? size.z : .05f), 0xF2E7D6);
    }

    private static void DecorateWalls(Transform room)
    {
        Box(room, "Window trim", new Vector3(3.05f, 2.05f, 9.969f), new Vector3(3.35f, 1.55f, .10f), 0xFFF4DF);
        Box(room, "Window glass", new Vector3(3.05f, 2.05f, 9.907f), new Vector3(3.13f, 1.32f, .026f), 0xAECED5);
        Box(room, "Window crossbar", new Vector3(3.05f, 2.05f, 9.88f), new Vector3(3.18f, .055f, .04f), 0xFFF4DF);
        Box(room, "Window mullion", new Vector3(3.05f, 2.05f, 9.879f), new Vector3(.065f, 1.37f, .04f), 0xFFF4DF);
        Box(room, "Window ledge", new Vector3(3.05f, 1.27f, 9.87f), new Vector3(3.43f, .09f, .30f), 0xFFF4DF);
        Box(room, "Artwork frame", new Vector3(8.85f, 2.03f, 9.961f), new Vector3(1.45f, .95f, .10f), 0x8E6850);
        Box(room, "Artwork mat", new Vector3(8.85f, 2.03f, 9.90f), new Vector3(1.32f, .82f, .03f), 0xFCF0D5);
        Part(room, "Artwork sun", PrimitiveType.Sphere, new Vector3(8.61f, 2.16f, 9.869f), new Vector3(.37f, .37f, .055f), 0xE7A760);
        Part(room, "Artwork hill", PrimitiveType.Sphere, new Vector3(8.99f, 1.91f, 9.858f), new Vector3(.71f, .31f, .045f), 0x8CA395);
    }

    private static void AddSofa(Transform room)
    {
        var sofa = Furniture(room, "Sofa", new Vector3(8.65f, 0, 9.29f), new Vector3(4.35f, 1, 1.25f));
        Box(sofa, "Seat", new Vector3(0, .25f, 0), new Vector3(4.34f, .50f, 1.24f), 0x90A68E);
        Box(sofa, "Back", new Vector3(0, .62f, .44f), new Vector3(4.34f, .76f, .37f), 0x708B76);
        foreach (float side in new[] { -1f, 1f })
        {
            Box(sofa, "Arm", new Vector3(side * 2, .38f, 0), new Vector3(.35f, .76f, 1.24f), 0x829C85);
            Box(sofa, "Cushion", new Vector3(side * .91f, .515f, -.13f), new Vector3(1.74f, .13f, .9f), 0xA7BDA0);
            Box(sofa, "Accent pillow", new Vector3(side * 1.37f, .73f, .22f), new Vector3(.48f, .4f, .2f),
                side < 0 ? 0xDEAF67u : 0xD18D79u).localRotation = Quaternion.Euler(0, 0, side * 12);
        }
    }

    private static void AddCoffeeTable(Transform room)
    {
        Box(room, "Rug edge", new Vector3(6.30f, .006f, 5.85f), new Vector3(4.9f, .012f, 3.12f), 0xA96C62);
        Box(room, "Rug", new Vector3(6.30f, .013f, 5.85f), new Vector3(4.67f, .012f, 2.90f), 0xD8A091);
        foreach (float side in new[] { -1f, 1f })
            Box(room, "Rug stripe", new Vector3(6.30f, .02f, 5.85f + side * 1.17f), new Vector3(4.57f, .01f, .07f), 0xF0C6AB);
        var table = Furniture(room, "Coffee table", new Vector3(6.30f, 0, 5.85f), new Vector3(2.55f, .63f, 1.18f));
        Box(table, "Top", Vector3.up * .575f, new Vector3(2.55f, .11f, 1.18f), 0xAD7F54);
        foreach (float x in new[] { -1.03f, 1.03f })
            foreach (float z in new[] { -.40f, .40f })
                Box(table, "Leg", new Vector3(x, .28f, z), new Vector3(.135f, .56f, .135f), 0x795635);
        Box(table, "Book", new Vector3(.51f, .656f, -.13f), new Vector3(.49f, .05f, .34f), 0x587F87).localRotation = Quaternion.Euler(0, 13, 0);
        Part(table, "Bowl", PrimitiveType.Sphere, new Vector3(-.5f, .685f, .09f), new Vector3(.34f, .11f, .34f), 0xE6C179);
    }

    private static void AddBookcase(Transform room)
    {
        var shelf = Furniture(room, "Bookcase", new Vector3(.36f, 0, 6.62f), new Vector3(.72f, 1.62f, 2.30f));
        Box(shelf, "Backboard", new Vector3(-.3f, .79f, 0), new Vector3(.12f, 1.58f, 2.30f), 0x8F694D);
        foreach (float z in new[] { -1.08f, 1.08f })
            Box(shelf, "Side panel", new Vector3(0, .81f, z), new Vector3(.72f, 1.62f, .14f), 0xB68D6A);
        for (int row = 0; row < 4; row++)
        {
            float height = .09f + row * .49f;
            Box(shelf, "Shelf", new Vector3(0, height, 0), new Vector3(.72f, .10f, 2.28f), 0xB68D6A);
            if (row < 3)
            {
                uint[] colors = { 0x4F7880, 0xD99372, 0xD8B569, 0x7E9C83 };
                for (int book = 0; book < 6; book++)
                {
                    float tall = .25f + (book + row) % 3 * .045f;
                    Box(shelf, "Book spine", new Vector3(.13f, height + .05f + tall / 2, -.82f + book * .235f + row * .13f),
                        new Vector3(.41f, tall, .17f), colors[(row + book) % colors.Length]);
                }
            }
        }
    }

    // Keep these collider footprints in sync with src/game/partyChase.js.
    private static void AddLivingRoomProps(Transform room)
    {
        var plant = Furniture(room, "Potted plant", new Vector3(2.65f, 0, 9.12f), new Vector3(.66f, 1.25f, .65f));
        Part(plant, "Terracotta pot", PrimitiveType.Cylinder, Vector3.up * .18f, new Vector3(.45f, .18f, .45f), 0xBB7358);
        Part(plant, "Pot rim", PrimitiveType.Cylinder, Vector3.up * .35f, new Vector3(.51f, .035f, .51f), 0xD18B69);
        Box(plant, "Stem", Vector3.up * .62f, new Vector3(.045f, .53f, .045f), 0x657D4A);
        for (int side = -1; side <= 1; side += 2)
        {
            Part(plant, "Leaf", PrimitiveType.Sphere, new Vector3(side * .16f, .71f, .02f),
                new Vector3(.34f, .16f, .26f), 0x658A64).localRotation = Quaternion.Euler(0, 14, side * 26);
            Part(plant, "Upper leaf", PrimitiveType.Sphere, new Vector3(side * .095f, .94f, -.04f),
                new Vector3(.27f, .18f, .24f), 0x8CA579).localRotation = Quaternion.Euler(0, -17, side * 37);
        }

        var pouf = Furniture(room, "Pouf", new Vector3(10.85f, 0, 3.54f), new Vector3(.8f, .48f, .82f));
        Part(pouf, "Woven base", PrimitiveType.Cylinder, Vector3.up * .18f, new Vector3(.76f, .18f, .78f), 0xA67D58);
        Part(pouf, "Seat cushion", PrimitiveType.Sphere, Vector3.up * .36f, new Vector3(.8f, .24f, .82f), 0xD8AB79);

        var stand = Furniture(room, "Side stand", new Vector3(2.8f, 0, 3.45f), new Vector3(1.04f, .76f, .70f));
        Box(stand, "Cabinet", Vector3.up * .36f, new Vector3(.96f, .62f, .64f), 0xAD8970);
        Box(stand, "Cabinet top", Vector3.up * .70f, new Vector3(1.04f, .12f, .70f), 0xC5A083);
        Box(stand, "Drawer front", new Vector3(0, .40f, -.332f), new Vector3(.81f, .31f, .045f), 0xC29C7C);
        Box(stand, "Drawer pull", new Vector3(0, .43f, -.358f), new Vector3(.23f, .05f, .04f), 0x6D5343);
        Box(stand, "Magazine", new Vector3(.25f, .78f, .10f), new Vector3(.36f, .043f, .29f), 0x718C9D);
    }

    private static Transform Furniture(Transform parent, string name, Vector3 center, Vector3 size)
    {
        var piece = Group(parent, name, center);
        piece.gameObject.layer = ObstacleLayer;
        var bounds = piece.gameObject.AddComponent<BoxCollider>();
        bounds.center = Vector3.up * size.y / 2;
        bounds.size = size;
        var modifier = piece.gameObject.AddComponent<NavMeshModifier>();
        modifier.overrideArea = true;
        modifier.area = NavMesh.GetAreaFromName("Not Walkable");
        return piece;
    }

    internal static Transform Group(Transform parent, string name, Vector3 position)
    {
        var group = new GameObject(name).transform;
        group.SetParent(parent, false);
        group.localPosition = position;
        return group;
    }

    internal static Transform Box(Transform parent, string name, Vector3 position, Vector3 size, uint rgb, bool solid = false) =>
        Part(parent, name, PrimitiveType.Cube, position, size, rgb, solid);

    internal static Transform Part(Transform parent, string name, PrimitiveType shape, Vector3 position, Vector3 size, uint rgb, bool solid = false)
    {
        var part = GameObject.CreatePrimitive(shape);
        part.name = name;
        part.transform.SetParent(parent, false);
        part.transform.localPosition = position;
        part.transform.localScale = size;
        // Concrete references keep the primitive colliders in the stripped WebGL player.
        Collider collider = shape switch
        {
            PrimitiveType.Sphere => part.GetComponent<SphereCollider>(),
            PrimitiveType.Cylinder => part.GetComponent<CapsuleCollider>(),
            _ => part.GetComponent<BoxCollider>(),
        };
        collider.enabled = solid;
        if (solid) part.layer = ObstacleLayer;
        if (!part.GetComponent<MeshFilter>().sharedMesh)
            throw new System.InvalidOperationException($"Missing primitive mesh: {shape}");
        Paint(part.GetComponent<MeshRenderer>(), rgb);
        return part.transform;
    }

    // 고양이만 막는다. 시점까지 막으면 나무 옆을 지날 때마다 화면이 확 당겨진다.
    internal static Transform Block(Transform part)
    {
        part.GetComponent<BoxCollider>().enabled = true;
        return part;
    }

    // 둥근 받침은 기본 캡슐 모양 대신 보이는 모양 그대로 막는다.
    internal static Transform BlockRound(Transform part)
    {
        var bounds = part.gameObject.AddComponent<MeshCollider>();
        // 볼록해야 고양이 몸에서 가장 가까운 곳을 잴 수 있다.
        bounds.convex = true;
        bounds.sharedMesh = part.GetComponent<MeshFilter>().sharedMesh;
        return part;
    }

    internal static void Paint(MeshRenderer renderer, uint rgb)
    {
        if (!prototypeMaterial) prototypeMaterial = new Material(Resources.Load<Shader>("MochiPrototype"));
        var colors = new MaterialPropertyBlock();
        colors.SetColor("_Color", new Color32((byte)(rgb >> 16), (byte)(rgb >> 8), (byte)rgb, 255));
        renderer.sharedMaterial = prototypeMaterial;
        renderer.SetPropertyBlock(colors);
    }
}
