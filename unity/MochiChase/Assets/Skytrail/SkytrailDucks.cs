using UnityEngine;
using static ChaseRoom;

// 강과 호수에 떠다니는 오리. 다리와 길을 피한 물 위 자리에서 한 줄로 오가며 살짝 흔들린다. 부딪히지 않는다.
internal sealed class SkytrailDucks
{
    private const float Surface = -.2f;
    private sealed class Duck
    {
        internal Transform body;
        internal Vector3 home, along;
        internal float range, pace, phase;
    }

    // 자리, 오가는 방향, 오가는 폭(한쪽), 크기, 흰 엄마 오리인지, 뒤따르는 새끼 수
    private static readonly (Vector3 at, Vector3 along, float range, float size, bool mother, int chicks)[] Spots =
    {
        (new Vector3(-6, 0, 12), Vector3.right, 1.1f, 1.15f, true, 2),
        (new Vector3(7, 0, 12), Vector3.right, 1.3f, 1f, false, 0),
        (new Vector3(-36, 0, 16), Vector3.right, 2.2f, 1f, false, 0),
        (new Vector3(30, 0, 16), Vector3.right, 2.2f, 1.15f, true, 1),
        (new Vector3(40, 0, 12), Vector3.forward, 3f, 1f, false, 0),
        (new Vector3(56, 0, 10), Vector3.forward, 2f, 1f, false, 0),
        (new Vector3(64, 0, 16), Vector3.right, 2f, 1f, false, 0),
    };

    private readonly System.Collections.Generic.List<Duck> ducks = new();

    internal SkytrailDucks(Transform parent)
    {
        var pond = Group(parent, "강 오리", Vector3.zero);
        for (int i = 0; i < Spots.Length; i++)
        {
            var spot = Spots[i];
            float pace = .45f + i % 3 * .12f;
            Add(pond, spot.at, spot.along, spot.range, pace, i * 1.7f, spot.size, spot.mother);
            // 새끼는 같은 길을 조금 늦게 따라온다.
            for (int chick = 1; chick <= spot.chicks; chick++)
                Add(pond, spot.at, spot.along, spot.range, pace, i * 1.7f - chick * .55f, .62f, false);
        }
    }

    private void Add(Transform pond, Vector3 home, Vector3 along, float range, float pace, float phase, float size, bool mother)
    {
        var body = Group(pond, mother ? "엄마 오리" : "오리", home);
        uint feather = mother ? 0xF7F3E8u : 0xF6D04Du;
        var model = Group(body, "오리 몸", Vector3.zero);
        model.localScale = Vector3.one * size;
        Part(model, "몸통", PrimitiveType.Sphere, Vector3.up * .1f, new Vector3(.34f, .22f, .46f), feather);
        Part(model, "꼬리", PrimitiveType.Sphere, new Vector3(0, .17f, -.22f), new Vector3(.14f, .12f, .14f), feather);
        Part(model, "날개", PrimitiveType.Sphere, new Vector3(0, .15f, -.02f), new Vector3(.36f, .12f, .3f), mother ? 0xE9E2D2u : 0xEEC23Fu);
        Part(model, "머리", PrimitiveType.Sphere, new Vector3(0, .3f, .16f), Vector3.one * .2f, mother ? 0xF7F3E8u : 0xF8D75Au);
        Part(model, "부리", PrimitiveType.Sphere, new Vector3(0, .28f, .29f), new Vector3(.1f, .045f, .12f), 0xF08A2Cu);
        for (int side = -1; side <= 1; side += 2)
            Part(model, "눈", PrimitiveType.Sphere, new Vector3(side * .07f, .33f, .22f), Vector3.one * .035f, 0x2A2220u);
        ducks.Add(new Duck { body = body, home = home, along = along, range = range, pace = pace, phase = phase });
    }

    internal void Animate(float time)
    {
        foreach (var duck in ducks)
        {
            float angle = time * duck.pace + duck.phase;
            var position = duck.home + duck.along * (duck.range * Mathf.Sin(angle));
            position.y = Surface + .02f * Mathf.Sin(time * 2.3f + duck.phase * 3);
            duck.body.localPosition = position;
            // 가는 쪽을 보고, 끝에 닿으면 천천히 돌아선다.
            float turn = Mathf.Clamp(Mathf.Cos(angle) * 3, -1, 1);
            float heading = Mathf.Atan2(duck.along.x, duck.along.z) * Mathf.Rad2Deg;
            duck.body.localRotation = Quaternion.Euler(0, heading + 90 - 90 * turn, 3 * Mathf.Sin(time * 1.7f + duck.phase));
        }
    }
}
