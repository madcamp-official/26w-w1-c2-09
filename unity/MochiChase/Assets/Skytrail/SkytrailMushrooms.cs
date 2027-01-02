using UnityEngine;
using static ChaseRoom;

// 단풍 숲의 점프 버섯. 갓 위에 내려앉으면 보통 점프보다 훨씬 높이 튀어 오르고, 갓이 잠깐 눌렸다 돌아온다.
internal sealed class SkytrailMushrooms
{
    internal static readonly Vector3[] Spots =
    {
        new(-27, 0, -39), new(-10, 0, -40), new(10, 0, -40), new(27, 0, -39), new(-30, 0, -32),
    };
    internal const float BounceSpeed = 14f;
    private const float CapTop = .9f;
    private const float CapRadius = .85f;
    private readonly Transform[] caps = new Transform[Spots.Length];
    private readonly float[] squish = new float[Spots.Length];

    internal SkytrailMushrooms(Transform parent)
    {
        var grove = Group(parent, "점프 버섯", Vector3.zero);
        for (int i = 0; i < Spots.Length; i++)
        {
            var mushroom = Group(grove, "점프 버섯", Spots[i]);
            Part(mushroom, "버섯 기둥", PrimitiveType.Cylinder, Vector3.up * .28f, new Vector3(.55f, .28f, .55f), 0xF3E6CFu);
            var cap = Group(mushroom, "버섯 갓", Vector3.up * .55f);
            caps[i] = cap;
            Part(cap, "갓", PrimitiveType.Sphere, Vector3.zero, new Vector3(1.9f, .7f, 1.9f), i % 2 == 0 ? 0xE8553Eu : 0xF08A3Cu);
            for (int dot = 0; dot < 6; dot++)
            {
                var around = Quaternion.Euler(0, dot * 60 + i * 17, 0);
                Part(cap, "갓 점", PrimitiveType.Sphere, around * new Vector3(.55f, .22f, 0), new Vector3(.24f, .08f, .24f), 0xFFF6E6u);
            }
            Part(cap, "갓 꼭대기 점", PrimitiveType.Sphere, Vector3.up * .34f, new Vector3(.3f, .06f, .3f), 0xFFF6E6u);
            // 위에 설 수 있게 버섯 전체를 상자 하나로 막는다. 윗면이 갓 꼭대기 높이다.
            var body = Group(mushroom, "버섯 발판", Vector3.up * (CapTop / 2)).gameObject.AddComponent<BoxCollider>();
            body.size = new Vector3(CapRadius * 2, CapTop, CapRadius * 2);
        }
    }

    // 발이 어느 버섯 갓 위에 서 있으면 그 버섯 번호, 아니면 -1.
    internal int Under(Vector3 feet)
    {
        for (int i = 0; i < Spots.Length; i++)
        {
            var offset = feet - Spots[i];
            if (Mathf.Abs(offset.y - CapTop) < .22f && new Vector2(offset.x, offset.z).sqrMagnitude <= CapRadius * CapRadius) return i;
        }
        return -1;
    }

    internal void Squish(int index) => squish[index] = 1;

    internal void Animate(float dt)
    {
        for (int i = 0; i < caps.Length; i++)
        {
            squish[i] = Mathf.Max(0, squish[i] - dt * 3.5f);
            float press = Mathf.Sin(squish[i] * Mathf.PI) * .35f;
            caps[i].localScale = new Vector3(1 + press * .4f, 1 - press, 1 + press * .4f);
        }
    }
}
