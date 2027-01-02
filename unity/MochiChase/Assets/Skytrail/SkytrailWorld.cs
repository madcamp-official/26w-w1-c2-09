using System.Collections.Generic;
using UnityEngine;
using static ChaseRoom;

internal sealed class SkytrailWorld
{
    internal sealed class Region
    {
        internal readonly string Name, Quest, Mode, Background, Hint;
        internal readonly Vector3 Centre;
        internal readonly uint Colour;
        internal readonly int Goal;
        // 퀘스트를 깨면 받는 간식 코인. 대부분 1개이고, 오래 걸리는 퀘스트는 더 준다.
        internal readonly int Reward;

        internal Region(string name, Vector3 centre, uint colour, string quest = "", string mode = "",
            string background = "", string hint = "", int goal = 0, int reward = SkytrailWallet.QuestReward)
        {
            Name = name; Centre = centre; Colour = colour;
            Quest = quest; Mode = mode; Background = background; Hint = hint;
            Goal = goal; Reward = reward;
        }

        internal Vector3 Marker => Centre + Vector3.forward * .85f;
    }

    internal const int RangeId = 5;
    internal const int SummitId = 6;
    internal const int PeakId = 7;
    internal static readonly Vector3 ClimbEntrance = new(.98f, 0, 2.55f);
    // 구름길 첫 발판 앞 입장 게이트. 이 근처에 오면 구름길 도전이 저절로 시작된다.
    internal static readonly Vector3 ClimbStart = new(0, 0, 3.57f);
    // 예전 모찌네 가게 가판대 자리. 지금은 모찌 술래잡기 안내소다.
    internal static readonly Vector3 Shop = new(-2.6f, 0, -.75f);
    internal static readonly Region[] Regions = {
        new("고양이 광장", Vector3.zero, 0xE6B577u),
        new("물방울 마당", new Vector3(17.6f, 0, 4.2f), 0x82C9B9u,
            "물 피하기 도전", "water", "woods", "물방울을 피해 마른 시간을 쌓으세요.", 110),
        new("고양이 카페", new Vector3(10f, 0, 20f), 0xF2A576u,
            "미니게임 오락실", "arcade", "cafe", "11가지 미니게임 중 하나를 골라 목표 점수를 채워요.", 100),
        new("낮잠방", new Vector3(-19f, 0, 22f), 0xB9A9E2u,
            "졸린 모찌 쓰다듬기", "pet", "moonroom", "고양이가 돌아보기 전에 손을 떼며 점수를 모으세요.", 32),
        new("간식 마당", new Vector3(-17.6f, 0, 4.2f), 0xB1D081u,
            "모찌 간식 배달", "treat", "woods", "빠르게 떨어지는 츄르와 물고기를 받아요.", 70),
        new("장난감 놀이터", new Vector3(0, 0, -18.8f), 0xF3CB79u,
            "다트 던지기", "range", "", "좌우로 오가고 오르내리는 과녁 다섯 개를 움직임을 읽어 모두 맞혀요.", 5),
        new("구름길 입구", new Vector3(2.1f, 9, 57.55f), 0xFFF1A4u,
            "모찌의 구름길", "summit", "", "발판을 올라 간식 6개와 체크 도장 3개를 모아 결승에 닿아요.", 1),
        new("바람마루 정상", SkytrailTerrain.Peak, 0xFFAE75u,
            "정상의 간식 배달", "treat-fast", "woods", "바람에 실려 빠르게 떨어지는 간식을 받아요.", 150),
        // 넓힌 땅의 미니게임 안내소. mode가 arcade-게임id면 웹 미니게임으로 퀘스트를 한다.
        new("햇살 모래언덕", new Vector3(-35.9f, 0, -16.3f), 0xF2C66Du,
            "레이저 잡기", "arcade-laser", "sunroom", "고양이를 달려 보내 레이저 점에 닿으면 잡아요.", 30),
        new("선인장 길", new Vector3(-53.9f, 0, -16.3f), 0x7FB069u,
            "점프냥", "arcade-jump", "woods", "오이를 점프로 넘고 생선을 먹어요.", 60),
        new("모래바람 협곡", new Vector3(-53.9f, 0, 1.6f), 0xD9A066u,
            "오이 피하기", "arcade-lanes", "woods", "갈수록 빨라지는 오이를 세 줄 사이로 피해요.", 75),
        new("꽃잎 들판", new Vector3(-53.9f, 0, 24.5f), 0xF29EC4u,
            "색깔 냥", "arcade-colors", "sunroom", "글자 뜻이 아니라 글자 색을 골라요.", 75),
        new("나비 정원", new Vector3(-40.8f, 0, 35.9f), 0xC3A5F0u,
            "고양이 짝 맞추기", "arcade-memory", "sunroom", "같은 고양이 카드 두 장을 찾아요.", 45),
        new("도토리 숲", new Vector3(-18f, 0, -34.3f), 0xC98B4Eu,
            "쥐 잡기", "arcade-mice", "woods", "구멍에서 나온 쥐를 잡고 호랑이는 피해요.", 90),
        new("단풍 창고", new Vector3(18f, 0, -34.3f), 0xE0733Cu,
            "나무 블록 맞추기", "arcade-stack", "cafe", "떨어지는 나무 블록을 돌려 맞춰 가로줄 5줄을 지워요.", 50),
        new("돌담 마을", new Vector3(39.2f, 0, -26.1f), 0x9AA39Au,
            "상자 속 고양이", "arcade-shell", "cafe", "섞인 상자 중 고양이가 숨은 상자를 골라요.", 40),
        new("바위 동굴", new Vector3(55.5f, 0, -21.2f), 0x7E8A99u,
            "쥐 세기", "arcade-counting", "moonroom", "잠깐 보인 쥐가 몇 마리인지 맞혀요.", 40),
        // 퀘스트 없이 쉬어 가는 곳. 방문·완료 기록이 지역 순서로 저장되므로 자리를 지우지 않는다.
        new("바람개비 언덕", new Vector3(68.6f, 0, -3.3f), 0x8FD1C7u),
        new("호수 섬", new Vector3(48, 0, 12), 0x5FB8D9u,
            "생선 낚시", "arcade-fishing", "woods", "바늘이 초록 칸에 왔을 때 낚아채요.", 80),
        new("얼음 호숫가", new Vector3(68.6f, 0, 24f), 0xA8D8F0u,
            "냥냥 따라하기", "arcade-simon", "moonroom", "반짝인 발바닥 순서를 따라 눌러요.", 40),
        // 리스폰 장소 왼쪽. 거실 술래잡기 60초 라운드를 마을 퀘스트로 한다.
        new("광장 술래잡기터", Shop, 0xE9A26Bu,
            "모찌 술래잡기", "chase", "", "60초 동안 모찌를 쫓아 닿을 때마다 10점을 모아요.", 40, reward: 3),
    };
    internal const int ChaseId = 20;

    private static readonly Vector3 WestCrossing = new(-13, 0, 26);
    private static readonly Vector3 EastCrossing = new(6.5f, 0, 26);
    private static readonly Vector3 PeakApproach = new(0, 0, SkytrailTerrain.Peak.z);
    internal static readonly Vector3[][] Paths = {
        new[] { Regions[0].Centre, Regions[1].Centre, Regions[2].Centre, EastCrossing,
            WestCrossing, Regions[3].Centre, Regions[4].Centre, Regions[0].Centre },
        new[] { Regions[4].Centre, Regions[5].Centre, Regions[1].Centre },
        new[] { Regions[0].Centre, Regions[5].Centre },
        new[] { EastCrossing, new Vector3(0, 0, 26), PeakApproach, Regions[PeakId].Centre },
        // 서쪽 사막과 꽃밭: 장난감 놀이터 → 도토리 숲 → 햇살 모래언덕 → 선인장 길 → 모래바람 협곡 → 꽃잎 들판 → 나비 정원
        new[] { Regions[5].Centre, Regions[13].Centre, Regions[8].Centre, Regions[9].Centre, Regions[10].Centre, Regions[11].Centre, Regions[12].Centre },
        new[] { Regions[4].Centre, Regions[8].Centre },
        // 동쪽 돌밭과 눈밭: 장난감 놀이터 → 단풍 창고 → 돌담 마을 → 바위 동굴 → 바람개비 언덕 → 얼음 호숫가
        new[] { Regions[5].Centre, Regions[14].Centre, Regions[15].Centre, Regions[16].Centre, Regions[17].Centre, Regions[19].Centre },
        // 호수 섬은 양쪽 다리로 잇는다.
        new[] { Regions[17].Centre, Regions[18].Centre, Regions[19].Centre },
    };
    internal readonly Transform[] Markers = new Transform[Regions.Length];
    internal readonly Transform[] ClearFlags = new Transform[Regions.Length];
    // 광장 가운데 하나와, 광장에서 약 32m 떨어진 서쪽·동쪽·남쪽 꼭짓점에 하나씩 놓는다.
    private static readonly (Vector3 at, string name)[] TowerSpots =
    {
        (new Vector3(4.15f, 0, 1.30f), "광장 캣타워"), (new Vector3(-35, 0, 3.3f), "서쪽 캣타워"),
        (new Vector3(27, 0, 3.3f), "동쪽 캣타워"), (new Vector3(-4, 0, -32.7f), "남쪽 캣타워"),
    };
    private static readonly (Vector3 at, string name)[] WheelSpots =
    {
        (new Vector3(-4.2f, 0, 2.60f), "광장 캣휠"), (new Vector3(-27, 0, 3.3f), "서쪽 캣휠"),
        (new Vector3(35, 0, 3.3f), "동쪽 캣휠"), (new Vector3(4, 0, -32.7f), "남쪽 캣휠"),
    };
    internal readonly SkytrailCatTower[] CatTowers;
    internal readonly SkytrailCatWheel[] CatWheels;
    internal readonly Vector2[] FlowerBeds;
    internal readonly List<Bounds> Thorns = new();
    internal Transform ClimbGate { get; private set; }
    internal SkytrailDucks Ducks { get; private set; }
    internal SkytrailMushrooms Mushrooms { get; private set; }
    // 다트 과녁 자리. 앞줄 셋과, 그 사이 뒤쪽에 더 높고 먼 둘이 선다.
    private static readonly Vector3[] TargetSpots =
    {
        new(-1.92f, .98f, -2.95f), new(0, .98f, -2.95f), new(1.92f, .98f, -2.95f),
        new(-1.15f, 2.05f, -4.45f), new(1.15f, 2.05f, -4.45f),
    };
    internal readonly Transform[] Targets = new Transform[TargetSpots.Length];
    // 과녁판은 받침 기둥을 따라 오르내리고, 과녁 전체는 바닥 레일을 따라 좌우로 오간다.
    private readonly Transform[] targetFaces = new Transform[TargetSpots.Length];
    internal readonly Transform[] DartHitMarkers = new Transform[TargetSpots.Length];
    private readonly Transform root;

    internal SkytrailWorld(Transform parent)
    {
        root = Group(parent, "모찌나가요 마을", Vector3.zero);
        SkytrailTerrain.Build(root, KeepClear);
        CatTowers = System.Array.ConvertAll(TowerSpots, spot => new SkytrailCatTower(root, spot.at, spot.name));
        CatWheels = System.Array.ConvertAll(WheelSpots, spot => new SkytrailCatWheel(root, spot.at, spot.name));
        FlowerBeds = PlantFlowerBeds();
        for (int i = 1; i < Regions.Length; i++)
            if (i != SummitId && i != PeakId && i != ChaseId) MakeRegion(i);
        MakePeak();
        foreach (var path in Paths)
            for (int i = 1; i < path.Length; i++)
                if (path[i].y == 0) MakeTrail(path[i - 1], path[i]);
        foreach (var point in new Vector2[] { new(0, -7), new(7.5f, 1.77f), new(-8, 1.89f), new(16.6f, 7.9f) })
            Thorns.Add(SkytrailRoute.MakeThorns(root, new Vector3(point.x, SkytrailTerrain.Height(point.x, point.y), point.y)));
        MakeChaseBooth();
        Ducks = new SkytrailDucks(root);
        Mushrooms = new SkytrailMushrooms(root);
        SkytrailIce.Build(root);
        var entrance = Group(root, "구름길 접수대", ClimbEntrance);
        Block(Box(entrance, "접수대", new Vector3(.67f, .4f, .13f), new Vector3(.6f, .80f, .42f), 0xA66F54u));
        Block(Box(entrance, "고양이 깃발", new Vector3(.67f, .91f, .13f), new Vector3(.78f, .27f, .48f), 0xFFD487u));
        ClearFlags[SummitId] = MakeClearFlag(entrance, new Vector3(-.05f, 0, .13f));
        ClimbGate = Group(root, "구름길 입장 게이트", ClimbStart);
        for (int i = -2; i <= 2; i++)
            Box(ClimbGate, "입장 차단 블록", new Vector3(i * .72f, .95f, 0),
                new Vector3(.68f, 1.90f, .16f), i % 2 == 0 ? 0xD99B65u : 0xEBC48Bu, true);

    }

    private void MakePeak()
    {
        var peak = Group(root, Regions[PeakId].Name, SkytrailTerrain.Peak);
        var post = Group(peak, "정상 퀘스트 안내소", Vector3.forward * .85f);
        Block(Box(post, "정상 표지석", Vector3.up * .38f, new Vector3(.7f, .76f, .7f), 0xDEC48Fu));
        Markers[PeakId] = Box(post, "정상 퀘스트 수정", Vector3.up * 1.13f, new Vector3(.48f, .54f, .48f), 0xFFAE75u);
        Markers[PeakId].localRotation = Quaternion.Euler(28, 38, 33);
        ClearFlags[PeakId] = MakeClearFlag(post, Vector3.up * .76f);
        for (int x = 0; x < SkytrailTerrain.Peak.x; x += 4)
        {
            float top = SkytrailTerrain.Height(x, PeakApproach.z);
            Box(root, "바람마루 산길", new Vector3(x, top + .02f, PeakApproach.z),
                new Vector3(3.8f, .045f, 1.7f), 0xD1B783u);
            float next = SkytrailTerrain.Height(x + 4, PeakApproach.z);
            if (next <= top) continue;
            var from = new Vector3(x - .2f, top + .015f, PeakApproach.z);
            var to = new Vector3(x + 1.55f, next + .065f, PeakApproach.z);
            var rotation = Quaternion.LookRotation(to - from);
            var ramp = Box(root, "산길 돌 경사로", (from + to) * .5f - rotation * Vector3.up * .095f,
                new Vector3(1.85f, .19f, Vector3.Distance(from, to) + .08f), 0xB6A078u, true);
            ramp.rotation = rotation;
            Box(root, "산길 경사로 끝", new Vector3(x + 1.92f, next - .045f, PeakApproach.z),
                new Vector3(.76f, .2f, 1.85f), 0xB6A078u, true);
        }
    }

    private void MakeRegion(int index)
    {
        var data = Regions[index];
        var stage = Group(root, data.Name, data.Centre);
        for (int x = -3; x <= 3; x++)
        for (int z = -3; z <= 3; z++)
        {
            if ((x * 5 + z * 7 + index) % 4 != 0) continue;
            Box(stage, "잔디 픽셀", new Vector3(x * 1.1f, .004f, z * 1.1f),
                new Vector3(.98f, .012f, .98f), (x + z) % 2 == 0 ? 0x8BBB66u : 0x70A653u);
        }
        SkytrailRoute.BlockTree(stage, new Vector3(-3.31f, 0, -2.92f), .82f);
        SkytrailRoute.BlockTree(stage, new Vector3(3.3f, 0, 2.95f), .89f);
        for (int i = -1; i <= 1; i += 2)
        {
            Block(Box(stage, "표식 기둥", new Vector3(i * 2.95f, .6f, 2.6f), new Vector3(.39f, 1.2f, .41f), 0x52666Bu));
            Block(Box(stage, "표식 깃발", new Vector3(i * 2.95f, 1.39f, 2.6f), new Vector3(.69f, .58f, .13f), data.Colour));
            Box(stage, "깃발 끝", new Vector3(i * 2.95f, 1.1f, 2.6f), new Vector3(.69f, .11f, .13f), 0xFCE8ABu);
        }

        for (int i = 0; i < 5; i++)
            Box(stage, "디딤돌", new Vector3(0, .006f, -2.65f + i * .65f),
                new Vector3(.76f, .02f, .39f), 0xE8D6A6u);

        if (data.Quest == "")
        {
            MakePinwheel(stage);
            return;
        }
        var post = Group(stage, "퀘스트 안내소", Vector3.forward * .85f);
        Block(Box(post, "표식 벽돌", Vector3.up * .14f, new Vector3(.76f, .28f, .76f), 0xEDE2B6u));
        Markers[index] = Box(post, "퀘스트 수정", Vector3.up * 1.08f, new Vector3(.41f, .49f, .41f), 0xFFE6A0u);
        Markers[index].localRotation = Quaternion.Euler(28, 38, 33);
        ClearFlags[index] = MakeClearFlag(post, Vector3.up * .28f);
        if (index == RangeId) MakeDartboards(stage);
    }

    private static void MakePinwheel(Transform stage)
    {
        uint[] colours = { 0xF58F7Cu, 0xFFCB5Cu, 0x7CCDB6u, 0x6FB7E8u };
        var pinwheel = Group(stage, "바람개비", Vector3.forward * .85f);
        Block(Box(pinwheel, "바람개비 기둥", Vector3.up * 1.2f, new Vector3(.16f, 2.4f, .16f), 0xFFF3DDu));
        var blades = Group(pinwheel, "바람개비 날개", new Vector3(0, 2.3f, -.14f));
        for (int i = 0; i < colours.Length; i++)
        {
            var turn = Quaternion.Euler(0, 0, i * 90);
            Box(blades, "날개", turn * new Vector3(.24f, .5f, 0), new Vector3(.44f, .9f, .05f), colours[i]).localRotation = turn;
        }
        Box(blades, "가운데 단추", Vector3.back * .05f, new Vector3(.2f, .2f, .08f), 0xFFF3DDu);
    }

    private static Transform MakeClearFlag(Transform parent, Vector3 position)
    {
        var flag = Group(parent, "퀘스트 완료 깃발", position);
        Box(flag, "완료 깃대", Vector3.up * .62f, new Vector3(.06f, 1.24f, .06f), 0x6B4E3Au);
        Box(flag, "완료 깃발 천", new Vector3(.27f, 1.06f, 0), new Vector3(.48f, .32f, .035f), 0xF0C64Au);
        Box(flag, "완료 발자국", new Vector3(.27f, 1.06f, .022f), new Vector3(.13f, .13f, .012f), 0x8C3B3Fu);
        Part(flag, "깃대 꼭지", PrimitiveType.Sphere, Vector3.up * 1.27f, Vector3.one * .1f, 0xFFE9A3u);
        flag.gameObject.SetActive(false);
        return flag;
    }

    internal void ShowCleared(SkytrailWallet wallet)
    {
        for (int i = 1; i < Regions.Length; i++)
        {
            if (ClearFlags[i]) ClearFlags[i].gameObject.SetActive(wallet.Cleared(i));
            if (Markers[i]) Markers[i].gameObject.SetActive(wallet.RetryWait(i) == 0);
        }
    }

    private void MakeDartboards(Transform stage)
    {
        float[] diameters = { .94f, .78f, .63f, .46f, .27f, .12f };
        uint[] colors = { 0x436269u, 0xFDE6B9u, 0xC76D70u, 0xFDE6B9u, 0x67978Eu, 0xFFC26Fu };
        Box(stage, "다트 투척선", new Vector3(0, .022f, .54f), new Vector3(1.54f, .023f, .083f), 0xF4D49Cu);
        for (int i = 0; i < Targets.Length; i++)
        {
            var rest = TargetSpots[i];
            Box(stage, "과녁 레일", new Vector3(rest.x, .02f, rest.z - .09f), new Vector3(TargetSlide * 2 + .3f, .04f, .2f), 0x7B5A40u);
            var target = Group(stage, $"다트 과녁 {i + 1}", rest);
            Targets[i] = target;
            // 받침 기둥은 땅에서 과녁 가운데까지 닿는다.
            Block(Box(target, "과녁 받침", new Vector3(0, -rest.y / 2, -.09f), new Vector3(.16f, rest.y, .17f), 0x956C4Cu));
            var face = Group(target, "과녁 판 묶음", Vector3.zero);
            targetFaces[i] = face;
            var disc = Part(face, "과녁 판", PrimitiveType.Cylinder, Vector3.zero, new Vector3(1.04f, .046f, 1.04f), 0x354D53u);
            disc.localRotation = Quaternion.Euler(90, 0, 0);
            disc.gameObject.layer = ObstacleLayer;
            BlockRound(disc);
            for (int ring = 0; ring < diameters.Length; ring++)
            {
                var surface = Part(face, "과녁 원", PrimitiveType.Cylinder, Vector3.forward * (.051f + ring * .004f),
                    new Vector3(diameters[ring], .0035f, diameters[ring]), colors[ring]);
                surface.localRotation = disc.localRotation;
            }
            var marker = Box(face, "명중 표시", new Vector3(0, .66f, .045f), new Vector3(.17f, .17f, .065f), 0xA8E9ACu);
            marker.localRotation = Quaternion.Euler(0, 0, 45);
            marker.gameObject.SetActive(false);
            DartHitMarkers[i] = marker;
        }
    }

    // 과녁 하나가 좌우로 오가는 폭(한쪽)과 판이 오르내리는 폭. 같은 줄 이웃 과녁(1.92m·2.3m 간격, 지름 1.04m)과 닿지 않는다.
    private const float TargetSlide = .42f;
    private const float TargetBob = .25f;
    // 오른쪽 과녁일수록 빠르고, 좌우와 위아래 박자를 서로 다르게 해 움직임을 읽기 어렵게 한다.
    private static readonly float[] SlidePace = { 2.0f, 2.8f, 3.6f, 2.4f, 3.2f };
    private static readonly float[] BobPace = { 2.4f, 1.7f, 3.1f, 2.0f, 2.7f };

    // 다트 도전 중 time초째 과녁 자리. stopped 비트의 과녁(이미 맞힌 것)은 그 자리에 멈춘다.
    internal void MoveTargets(float time, int stopped)
    {
        for (int i = 0; i < Targets.Length; i++)
        {
            if ((stopped & (1 << i)) != 0) continue;
            Targets[i].localPosition = TargetSpots[i] + Vector3.right * (TargetSlide * Mathf.Sin(time * SlidePace[i] + i * 2.1f));
            targetFaces[i].localPosition = Vector3.up * (TargetBob * Mathf.Sin(time * BobPace[i] + i * 1.3f));
        }
        Physics.SyncTransforms();
    }

    internal void ResetTargets()
    {
        for (int i = 0; i < Targets.Length; i++)
        {
            Targets[i].localPosition = TargetSpots[i];
            targetFaces[i].localPosition = Vector3.zero;
        }
        Physics.SyncTransforms();
    }

    // 꽃밭은 마을 전체 평지에 9m 격자로 흩어 심는다. 길·안내소·놀이기구·물은 피하고, 칸마다 조금씩 비껴 심는다.
    private static Vector2[] PlantFlowerBeds()
    {
        var beds = new System.Collections.Generic.List<Vector2>();
        for (int gz = -41; gz <= 37; gz += 9)
        for (int gx = -69; gx <= 69; gx += 9)
        {
            int hash = Mathf.Abs(gx * 73 + gz * 151) % 97;
            if (hash % 3 == 0) continue;
            var spot = new Vector2(gx + (hash % 7 - 3) * .6f, gz + (hash % 5 - 2) * .7f);
            bool flat = true;
            for (int dx = -1; dx <= 1 && flat; dx++)
            for (int dz = -1; dz <= 1 && flat; dz++)
                flat = Mathf.Abs(SkytrailTerrain.Height(spot.x + dx * 1.2f, spot.y + dz * 1.2f)) < .01f;
            if (flat && !KeepClear(new Vector3(spot.x, 0, spot.y))) beds.Add(spot);
        }
        return beds.ToArray();
    }

    // 안내소 마당과 길 위에는 나무나 바위 같은 장식을 두지 않는다.
    private static bool KeepClear(Vector3 point)
    {
        var flat = new Vector2(point.x, point.z);
        foreach (var (at, _) in TowerSpots)
            if (Vector2.Distance(flat, new Vector2(at.x, at.z)) < 5) return true;
        foreach (var (at, _) in WheelSpots)
            if (Vector2.Distance(flat, new Vector2(at.x, at.z)) < 5) return true;
        foreach (var at in SkytrailMushrooms.Spots)
            if (Vector2.Distance(flat, new Vector2(at.x, at.z)) < 3) return true;
        if (SkytrailIce.Near(flat, 2)) return true;
        foreach (var region in Regions)
            if (Vector2.Distance(flat, new Vector2(region.Centre.x, region.Centre.z)) < 7) return true;
        if (Vector2.Distance(flat, new Vector2(Shop.x, Shop.z)) < 6 || flat.magnitude < 9) return true;
        foreach (var path in Paths)
            for (int i = 1; i < path.Length; i++)
            {
                var a = new Vector2(path[i - 1].x, path[i - 1].z);
                var b = new Vector2(path[i].x, path[i].z);
                var along = b - a;
                float t = Mathf.Clamp01(Vector2.Dot(flat - a, along) / along.sqrMagnitude);
                if (Vector2.Distance(flat, a + along * t) < 3.2f) return true;
            }
        return false;
    }

    private void MakeTrail(Vector3 a, Vector3 b)
    {
        var along = b - a;
        var angle = Quaternion.LookRotation(along);
        float length = along.magnitude;
        // 길이 물 위를 지나는 구간마다 그 길이에 맞는 다리를 놓는다. 강은 한 칸, 호수는 여러 칸이다.
        float start = -1;
        const float probe = .25f;
        for (float d = 0; d <= length + probe; d += probe)
        {
            var point = a + along * (Mathf.Min(d, length) / length);
            bool water = d <= length && SkytrailTerrain.Height(point.x, point.z) < -.1f;
            if (water && start < 0) start = d;
            if (water || start < 0) continue;
            MakeBridge(a + along * ((start + d) * .5f / length), d - start + 1.4f, angle);
            start = -1;
        }
        for (int i = 1; i < Mathf.FloorToInt(length); i++)
        {
            var point = a + along * (i / length);
            if (Mathf.Abs(SkytrailTerrain.Height(point.x, point.z)) > .01f) continue;
            Box(root, "흙길 디딤돌", point + Vector3.up * .021f,
                new Vector3(1.55f, .025f, .79f), i % 2 == 0 ? 0xC2AD79u : 0xB6A175u).rotation = angle;
        }
    }

    private void MakeBridge(Vector3 middle, float span, Quaternion angle)
    {
        Box(root, "강 다리", middle + Vector3.down * .07f, new Vector3(2.65f, .22f, span), 0x946847u, true).rotation = angle;
        int planks = Mathf.FloorToInt(span / .49f / 2);
        for (int i = -planks; i <= planks; i++)
            Box(root, "다리 널빤지", middle + angle * new Vector3(0, .051f, i * .49f),
                new Vector3(2.70f, .028f, .46f), i % 2 == 0 ? 0xB88D5Bu : 0xC6A06Au).rotation = angle;
    }

    // 광장 마당이 좁아 안내소만 작게 두고, 술래잡기 표지판과 모찌 발자국으로 꾸민다.
    private void MakeChaseBooth()
    {
        var booth = Group(root, Regions[ChaseId].Name, Shop);
        for (int i = -1; i <= 1; i += 2)
            Block(Box(booth, "표지판 기둥", new Vector3(i * .5f, .55f, .35f), new Vector3(.12f, 1.1f, .12f), 0x87664Du));
        Block(Box(booth, "술래잡기 표지판", new Vector3(0, 1.08f, .35f), new Vector3(1.2f, .42f, .08f), 0xF3D395u));
        Box(booth, "표지판 모찌", new Vector3(-.28f, 1.08f, .30f), new Vector3(.26f, .26f, .02f), 0xE9A26Bu);
        Box(booth, "표지판 집사 손", new Vector3(.28f, 1.08f, .30f), new Vector3(.24f, .2f, .02f), 0xF2C9A8u);
        for (int i = 0; i < 4; i++)
            Box(booth, "모찌 발자국", new Vector3(-.9f + i * .42f, .012f, -.55f + (i % 2) * .22f), new Vector3(.16f, .01f, .16f), 0xC98A5Cu);
        var post = Group(booth, "퀘스트 안내소", Vector3.forward * .85f);
        Block(Box(post, "표식 벽돌", Vector3.up * .14f, new Vector3(.76f, .28f, .76f), 0xEDE2B6u));
        Markers[ChaseId] = Box(post, "퀘스트 수정", Vector3.up * 1.08f, new Vector3(.41f, .49f, .41f), 0xFFE6A0u);
        Markers[ChaseId].localRotation = Quaternion.Euler(28, 38, 33);
        ClearFlags[ChaseId] = MakeClearFlag(post, Vector3.up * .28f);
    }
}
