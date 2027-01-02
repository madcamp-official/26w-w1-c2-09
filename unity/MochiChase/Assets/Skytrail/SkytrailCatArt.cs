using System;
using UnityEngine;
using static ChaseRoom;

internal static class SkytrailCatArt
{
    private enum FurPattern { Solid, TabbyBack, TabbyHead, TabbyTail, SiameseMask }

    private static Mesh round, detail, pointedEar, curledTail;
    private static Material fur;

    internal static Transform Build(Transform root, Transform[] legs, int breed, Transform[] eyes,
        out Transform headJoint, out Transform tongue)
    {
        if (!round) round = Surface("Cat head and body", 40, 26, SpherePoint);
        if (!detail) detail = Surface("Cat details", 18, 14, SpherePoint);
        if (!pointedEar) pointedEar = Surface("Cat ears", 22, 18, EarPoint);
        if (!curledTail) curledTail = Surface("Cat tail", 22, 24, TailPoint);
        if (!fur) fur = new Material(Resources.Load<Shader>("SkytrailFur"));

        bool tabby = breed == 0;
        bool siamese = breed == 1;
        (uint coat, uint chin, uint ears, uint points, uint marking, uint iris) colors = breed switch
        {
            1 => (0xEFE0C8u, 0xD6B9A0u, 0x583E36u, 0x684940u, 0x604439u, 0x62B5DBu),
            2 => (0x8997A6u, 0xA5ADB7u, 0x768391u, 0x788796u, 0x6E7887u, 0x9ABD6Fu),
            _ => (0xEDA45Au, 0xFBE4BEu, 0xD58744u, 0xE19A55u, 0xB35F26u, 0xD2AA58u),
        };

        var bodySize = siamese ? new Vector3(.46f, .42f, .79f) : new Vector3(.56f, .48f, .79f);
        var headSize = siamese ? new Vector3(.48f, .48f, .47f) : new Vector3(.55f, .50f, .49f);
        Piece(root, "몸통", round, new Vector3(0, .335f, -.018f), bodySize, colors.coat,
            tabby ? FurPattern.TabbyBack : FurPattern.Solid, colors.marking);
        Piece(root, "가슴 털", round, new Vector3(0, .314f, .249f), new Vector3(bodySize.x * .76f, .37f, .33f),
            siamese ? colors.coat : colors.chin);
        var neck = new Vector3(0, .46f, .30f);
        headJoint = Group(root, "머리 관절", neck);
        var face = Group(headJoint, "얼굴", -neck);
        Piece(face, "머리", round, new Vector3(0, .516f, .345f), headSize, colors.coat,
            tabby ? FurPattern.TabbyHead : siamese ? FurPattern.SiameseMask : FurPattern.Solid, colors.marking);
        tongue = Piece(face, "혀", detail, new Vector3(0, .411f, .643f), new Vector3(.074f, .038f, .090f), 0xE57E95u);
        tongue.localRotation = Quaternion.Euler(20, 0, 0);
        tongue.gameObject.SetActive(false);

        for (int side = -1; side <= 1; side += 2)
        {
            eyes[side > 0 ? 1 : 0] = BuildFace(face, side, siamese, colors.ears, colors.chin, colors.points, colors.iris);
            for (int row = -1; row <= 1; row += 2)
            {
                int index = (side > 0 ? 2 : 0) + (row > 0 ? 1 : 0);
                var leg = Group(root, "발 관절", new Vector3(side * bodySize.x * .29f, .24f, row * .236f));
                legs[index] = leg;
                bool back = row < 0;
                Piece(leg, "다리", detail, new Vector3(0, -.081f, back ? .006f : 0),
                    new Vector3(back ? .183f : .144f, back ? .267f : .234f, back ? .226f : .154f),
                    siamese ? colors.points : colors.coat);
                Piece(leg, "둥근 발", detail, new Vector3(0, -.193f, .044f),
                    new Vector3(.153f, .106f, .188f), tabby ? colors.chin : colors.points);
            }
        }

        var tail = Group(root, "꼬리 관절", new Vector3(0, .342f, -.341f));
        var tailSize = siamese ? new Vector3(.76f, 1.12f, 1.14f) : breed == 2 ? new Vector3(1.03f, .9f, .88f) : Vector3.one;
        Piece(tail, "굽은 꼬리", curledTail, Vector3.zero, tailSize, siamese ? colors.points : colors.coat,
            tabby ? FurPattern.TabbyTail : FurPattern.Solid, colors.marking);
        return tail;
    }

    private static Transform BuildFace(Transform parent, int side, bool siamese, uint earColor, uint chin, uint points, uint iris)
    {
        var ear = Group(parent, "귀 관절", new Vector3(side * .176f, siamese ? .783f : .753f, .327f));
        ear.localRotation = Quaternion.Euler(-7, side * 12, -side * 19);
        float height = siamese ? .284f : .236f;
        Piece(ear, "귓바퀴", pointedEar, Vector3.zero, new Vector3(.174f, height, .132f), earColor);
        Piece(ear, "귀 안쪽", pointedEar, new Vector3(0, -.018f, .047f),
            new Vector3(.12f, height * .71f, .055f), siamese ? 0xA6766Du : 0xDD9386u);

        Piece(parent, "수염 볼", detail, new Vector3(side * .068f, .452f, .577f),
            new Vector3(.147f, .119f, .152f), siamese ? points : chin);
        var eye = Group(parent, "눈 관절", new Vector3(side * .112f, .551f, .556f));
        Piece(eye, "눈 외곽", detail, Vector3.zero,
            new Vector3(.104f, .112f, .079f), 0x302721u, gloss: .45f);
        Piece(eye, "홍채", detail, new Vector3(-side * .004f, -.001f, .035f),
            new Vector3(.077f, .086f, .027f), iris, gloss: .75f);
        Piece(eye, "동공", detail, new Vector3(-side * .007f, .001f, .049f),
            new Vector3(.031f, .063f, .016f), 0x171821u, gloss: .9f);
        Piece(eye, "눈빛", detail, new Vector3(-side * .006f - .015f, .019f, .057f),
            new Vector3(.019f, .022f, .011f), 0xFFFAEEu, gloss: 1);

        for (int strand = 0; strand < 3; strand++)
        {
            var from = new Vector3(side * .102f, .457f - strand * .017f, .629f);
            var to = new Vector3(side * (.322f + .014f * strand), .489f - strand * .044f, .568f - .024f * strand);
            var whisker = Piece(parent, "수염", detail, (from + to) * .5f,
                new Vector3(.006f, .006f, Vector3.Distance(from, to)), 0xE3D9CBu);
            whisker.localRotation = Quaternion.LookRotation(to - from);
        }
        if (side < 0)
            Piece(parent, "코", detail, new Vector3(0, .481f, .652f), new Vector3(.071f, .043f, .036f),
                siamese ? 0x513139u : 0xA86B6Bu, gloss: .4f);
        return eye;
    }

    private static Transform Piece(Transform parent, string name, Mesh mesh, Vector3 position, Vector3 size,
        uint color, FurPattern pattern = FurPattern.Solid, uint accent = 0, float gloss = 0)
    {
        var piece = new GameObject(name, typeof(MeshFilter), typeof(MeshRenderer));
        piece.transform.SetParent(parent, false);
        piece.transform.localPosition = position;
        piece.transform.localScale = size;
        piece.GetComponent<MeshFilter>().sharedMesh = mesh;
        var renderer = piece.GetComponent<MeshRenderer>();
        renderer.sharedMaterial = fur;
        var appearance = new MaterialPropertyBlock();
        appearance.SetColor("_Color", Colour(color));
        appearance.SetColor("_Accent", Colour(accent));
        appearance.SetFloat("_Pattern", (float)pattern);
        appearance.SetFloat("_Gloss", gloss);
        renderer.SetPropertyBlock(appearance);
        return piece.transform;
    }

    private static Color32 Colour(uint color) => new((byte)(color >> 16), (byte)(color >> 8), (byte)color, 255);

    private static Vector3 SpherePoint(float angle, float height)
    {
        float vertical = (height - .5f) * Mathf.PI;
        float radius = Mathf.Max(.001f, Mathf.Cos(vertical)) * .5f;
        return new Vector3(Mathf.Cos(angle) * radius, Mathf.Sin(vertical) * .5f, Mathf.Sin(angle) * radius);
    }

    private static Vector3 EarPoint(float angle, float height)
    {
        float roundness = Mathf.Max(0, Mathf.Sin(height * Mathf.PI));
        float taper = Mathf.Max(.006f, Mathf.Pow(roundness, .57f) * (1.22f - height * .82f));
        return new Vector3(Mathf.Cos(angle) * taper * .63f, height - .5f, Mathf.Sin(angle) * taper * .51f);
    }

    private static Vector3 TailPoint(float angle, float length)
    {
        float bend = length * Mathf.PI * .82f;
        float radius = .072f * (1 - .54f * length) * Mathf.Max(.007f, Mathf.Sqrt(1 - Mathf.Pow(length, 10)));
        var centre = new Vector3(0, .35f * (1 - Mathf.Cos(bend)) * .68f, -.64f * length);
        var tangent = new Vector3(0, .35f * .68f * .82f * Mathf.PI * Mathf.Sin(bend), -.64f).normalized;
        var perpendicular = Vector3.Cross(Vector3.right, tangent);
        return centre + radius * (Mathf.Cos(angle) * Vector3.right + Mathf.Sin(angle) * perpendicular);
    }

    private static Mesh Surface(string name, int slices, int rings, Func<float, float, Vector3> point)
    {
        var vertices = new Vector3[(rings + 1) * slices];
        var uv = new Vector2[vertices.Length];
        var triangles = new int[rings * slices * 6];
        int triangle = 0;
        for (int row = 0; row <= rings; row++)
        for (int slice = 0; slice < slices; slice++)
        {
            float y = (float)row / rings;
            float u = (float)slice / slices;
            int current = row * slices + slice;
            vertices[current] = point(u * Mathf.PI * 2, y);
            uv[current] = new Vector2(u, y);
            if (row == rings) continue;
            int next = row * slices + (slice + 1) % slices;
            triangles[triangle++] = current;
            triangles[triangle++] = current + slices;
            triangles[triangle++] = next;
            triangles[triangle++] = next;
            triangles[triangle++] = current + slices;
            triangles[triangle++] = next + slices;
        }
        var mesh = new Mesh { name = name, vertices = vertices, uv = uv, triangles = triangles };
        mesh.RecalculateNormals();
        mesh.RecalculateBounds();
        return mesh;
    }
}
