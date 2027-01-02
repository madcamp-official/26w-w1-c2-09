using UnityEngine;
using static ChaseRoom;

internal sealed class SkytrailCatWheel
{
    private const float MaxSpeed = 205f;
    private const float AxleHeight = 1.46f;
    private const float RunningRadius = 1.16f;
    private readonly Transform wheel;
    private float speed;

    internal readonly Vector3 Entrance;
    private readonly Vector3 centre;
    internal readonly Vector3 RunningPosition;
    internal readonly Vector3 ViewFocus;
    internal float Pace => speed / MaxSpeed;

    internal SkytrailCatWheel(Transform parent)
    {
        var basePosition = new Vector3(-4.2f, 0, 2.60f);
        centre = basePosition;
        var stand = Group(parent, "광장 캣휠", basePosition);
        Entrance = basePosition + Vector3.back * 1.37f;
        RunningPosition = basePosition + new Vector3(-.12f, AxleHeight - RunningRadius + .01f, 0);
        ViewFocus = basePosition + Vector3.up * 1.36f;

        Box(stand, "캣휠 받침", Vector3.up * .065f, new Vector3(2.80f, .13f, 1.37f), 0xA9774Eu, true);
        Box(stand, "캣휠 입구 발판", new Vector3(0, .045f, -.89f), new Vector3(.80f, .09f, .46f), 0xDCA873u, true);
        for (int side = -1; side <= 1; side += 2)
        {
            Block(Box(stand, "받침대 끝 나무", new Vector3(side * 1.06f, .22f, 0),
                new Vector3(.49f, .30f, 1.18f), 0xDCA873u)).localRotation = Quaternion.Euler(0, 0, side * 18);
            Part(stand, "바퀴 받침 롤러", PrimitiveType.Cylinder, new Vector3(side * .73f, .27f, 0),
                new Vector3(.28f, .49f, .28f), 0x65534Bu).localRotation = Quaternion.Euler(90, 0, 0);
        }

        // 올라탈 때만 바퀴 안으로 들어간다. 입구에서 버튼으로 타므로 바퀴 전체를 막아도 된다.
        var body = Group(stand, "캣휠 몸통", Vector3.up * AxleHeight).gameObject.AddComponent<BoxCollider>();
        body.size = new Vector3(2.5f, 2.5f, 1.01f);

        wheel = Group(stand, "회전하는 캣휠", Vector3.up * AxleHeight);
        Band("나무 테두리", 1.175f, 1.31f, 1.01f, 0xDCAB75u);
        Band("짙은 러닝 트랙", RunningRadius, 1.177f, .86f, 0x4D4847u);
        for (int i = 0; i < 12; i++)
        {
            var angle = Quaternion.Euler(0, 0, i * 30);
            Box(wheel, "트랙 눈금", angle * Vector3.down * (RunningRadius + .002f),
                new Vector3(.043f, .013f, .83f), i % 3 == 0 ? 0xA29784u : 0x706760u).localRotation = angle;
            Box(wheel, "테두리 고정못", angle * Vector3.down * 1.245f + Vector3.back * .506f,
                new Vector3(.042f, .044f, .009f), 0xFBE0B0u).localRotation = angle;
        }
    }

    // 받침(2.8m × 1.37m) 둘레로 1m쯤 안이면 앞, 옆, 뒤 어디서든 탈 수 있다. 내릴 때는 앞쪽 입구에 내린다.
    internal bool IsNear(Vector3 position)
    {
        var offset = position - centre;
        return Mathf.Abs(offset.y) < .9f && Mathf.Abs(offset.x) <= 2.4f && Mathf.Abs(offset.z) <= 2.0f;
    }

    // 질주하면 최고 속도가 두 배가 되고, 돌아간 만큼 달린 거리(m)를 돌려준다.
    internal float Advance(float effort, bool sprint, float dt)
    {
        float target = effort * MaxSpeed * (sprint ? 2 : 1);
        speed = Mathf.MoveTowards(speed, target, (target > speed ? 255f : 105f) * (sprint ? 2 : 1) * dt);
        if (speed <= 0) return 0;
        wheel.Rotate(0, 0, speed * dt, Space.Self);
        return speed * Mathf.Deg2Rad * RunningRadius * dt;
    }

    private void Band(string name, float inner, float outer, float width, uint color)
    {
        const int Segments = 64;
        var edge = new[] { new Vector2(outer, -width / 2), new Vector2(outer, width / 2),
            new Vector2(inner, width / 2), new Vector2(inner, -width / 2) };
        var vertices = new Vector3[4 * Segments * 2];
        var triangles = new int[4 * Segments * 6];
        for (int face = 0; face < edge.Length; face++)
        {
            var a = edge[face];
            var b = edge[(face + 1) % edge.Length];
            for (int segment = 0; segment < Segments; segment++)
            {
                float angle = segment * (2 * Mathf.PI / Segments);
                var radial = new Vector3(Mathf.Cos(angle), Mathf.Sin(angle), 0);
                int vertex = 2 * (face * Segments + segment);
                vertices[vertex] = radial * a.x + Vector3.forward * a.y;
                vertices[vertex + 1] = radial * b.x + Vector3.forward * b.y;
                int next = 2 * (face * Segments + (segment + 1) % Segments);
                int triangle = 6 * (face * Segments + segment);
                triangles[triangle] = vertex;
                triangles[triangle + 1] = next;
                triangles[triangle + 2] = next + 1;
                triangles[triangle + 3] = vertex;
                triangles[triangle + 4] = next + 1;
                triangles[triangle + 5] = vertex + 1;
            }
        }
        var mesh = new Mesh { name = name, vertices = vertices, triangles = triangles };
        mesh.RecalculateNormals();
        var part = Group(wheel, name, Vector3.zero).gameObject;
        part.AddComponent<MeshFilter>().sharedMesh = mesh;
        Paint(part.AddComponent<MeshRenderer>(), color);
    }
}
