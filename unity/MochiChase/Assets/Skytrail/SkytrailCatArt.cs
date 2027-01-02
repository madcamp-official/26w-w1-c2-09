using System;
using UnityEngine;
using static ChaseRoom;

internal static class SkytrailCatArt
{
    internal const int BreedCount = 8;

    private enum FurPattern { Solid, TabbyBack, TabbyHead, TabbyTail, SiameseMask, RagdollMask, CalicoBody, CalicoHead, CalicoTail, InnerEar }

    // 색만 바꾸지 않고 체형, 귀, 눈, 털 길이까지 품종마다 따로 둔다. 순서는 웹의 parkCats와 같다.
    private sealed class Look
    {
        internal uint Coat, Chin, Ears, Points, Marking, Paws, Tail;
        // 양쪽 귀 색이 다를 때 왼쪽 귀 색. 0이면 Ears와 같다.
        internal uint OtherEar;
        internal uint InnerEar = 0xDD9386u, Nose = 0xA86B6Bu;
        internal Vector3 Body = new(.56f, .48f, .79f), Head = new(.55f, .50f, .49f), TailSize = Vector3.one;
        internal Vector2 Ear = new(.174f, .236f);
        internal float EarSpread = .176f, EarTilt = 19, EyeSize = 1, LegLength = .06f, LegWidth = 1;
        internal float FaceDepth;
        internal bool Tabby, Calico, LongHair, FoldedEars;
        internal FurPattern Mask = FurPattern.Solid;
    }

    private static readonly Look[] Looks = {
        // 치즈냥이(코리안 숏헤어)
        new() { Coat = 0xEDA45A, Chin = 0xFBE4BE, Ears = 0xD58744, Points = 0xE19A55, Marking = 0xB35F26, Paws = 0xFBE4BE, Tail = 0xEDA45A, Tabby = true },
        // 샴: 마른 몸과 긴 다리, 큰 귀
        new() { Coat = 0xEFE0C8, Chin = 0xEFE0C8, Ears = 0x583E36, Points = 0x684940, Marking = 0x604439, Paws = 0x684940, Tail = 0x684940, InnerEar = 0xA6766D, Nose = 0x513139, Mask = FurPattern.SiameseMask,
            Body = new(.46f, .42f, .79f), Head = new(.48f, .48f, .47f), TailSize = new(.76f, 1.12f, 1.14f),
            Ear = new(.174f, .284f), LegLength = .08f },
        // 회색냥이(러시안 블루)
        new() { Coat = 0x8997A6, Chin = 0xA5ADB7, Ears = 0x768391, Points = 0x788796, Marking = 0x6E7887, Paws = 0x788796, Tail = 0x8997A6, TailSize = new(1.03f, .9f, .88f) },
        // 랙돌: 크고 긴 몸, 긴 털, 파란 눈, 얼굴 가운데와 발이 흰 포인트 무늬
        new() { Coat = 0xF3E9DB, Chin = 0xFFFBF4, Ears = 0x7D6358, Points = 0x8B7165, Marking = 0x8B7165, Paws = 0xFFFBF4, Tail = 0x84695D, InnerEar = 0xC99A8E, Nose = 0xD08D8C, Mask = FurPattern.RagdollMask, LongHair = true,
            Body = new(.60f, .50f, .86f), Head = new(.56f, .50f, .49f), Ear = new(.172f, .215f), EyeSize = 1.06f },
        // 삼색냥이: 흰 바탕에 주황·검정 얼룩, 양쪽 다른 귀 색
        new() { Coat = 0xFFFAF1, Chin = 0xFFFFFF, Ears = 0xE58F3C, OtherEar = 0x3A3331, Points = 0xFFFAF1, Marking = 0xE58F3C, Paws = 0xFFFFFF, Tail = 0xFFFAF1, Nose = 0xDD8F8C, Calico = true },
        // 고등어냥이(아메리칸 숏헤어): 은색 바탕에 검은 줄무늬, 넓은 가슴
        new() { Coat = 0xC3C7CB, Chin = 0xECEDEC, Ears = 0x92979D, Points = 0xB4B9BE, Marking = 0x3C4046, Paws = 0xDFE1E1, Tail = 0xB9BEC3, Nose = 0xB0665F, Tabby = true,
            Body = new(.58f, .49f, .80f), Head = new(.56f, .50f, .49f), LegWidth = 1.06f },
        // 흰색냥이(터키시 앙고라)
        new() { Coat = 0xFDFCF9, Chin = 0xFFFFFF, Ears = 0xFAF7F3, Points = 0xFDFCF9, Marking = 0xFDFCF9, Paws = 0xFFFFFF, Tail = 0xFDFCF9, InnerEar = 0xF3B5B0, Nose = 0xE79A9A,
            Body = new(.53f, .46f, .79f), Ear = new(.172f, .250f) },
        // 스코티시 폴드: 앞으로 접힌 귀, 둥근 머리와 큰 눈
        new() { Coat = 0xA9A3A4, Chin = 0xF4F0EC, Ears = 0x979092, Points = 0xA9A3A4, Marking = 0x979092, Paws = 0xF4F0EC, Tail = 0xA19A9C, Nose = 0xB67C7A, FoldedEars = true,
            Body = new(.59f, .50f, .76f), Head = new(.61f, .55f, .50f), TailSize = new(1.1f, .92f, .84f),
            Ear = new(.190f, .165f), EarSpread = .168f, EyeSize = 1.2f, LegLength = .05f, LegWidth = 1.1f },
    };

    internal static bool LongHaired(int breed) => Looks[breed].LongHair;

    private static Mesh round, detail, pointedEar, foldedEar, curledTail, shaggy, plume, smile;
    private static readonly Mesh[] eyeShapes = new Mesh[12];
    private static Material fur;

    internal static Transform Build(Transform root, Transform[] legs, int breed, Transform[] eyes,
        out Transform headJoint, out Transform tongue, out float legLength)
    {
        if (!round) round = Surface("Cat head and body", 40, 26, SpherePoint);
        if (!detail) detail = Surface("Cat details", 18, 14, SpherePoint);
        if (!pointedEar) pointedEar = Surface("Cat ears", 40, 24, EarPoint);
        if (!foldedEar) foldedEar = Surface("Folded cat ears", 40, 24, FoldedEarPoint);
        if (!curledTail) curledTail = TailMesh("Cat tail", 22, 60, TailPoint);
        if (!smile) smile = Surface("Cat smiling eye", 10, 24, SmilePoint);
        if (!fur) fur = new Material(Resources.Load<Shader>("SkytrailFur"));

        var look = Looks[breed];
        legLength = look.LegLength;
        // 다리가 길어진 만큼 몸을 들어 발바닥은 그대로 땅에 닿게 한다.
        var upper = Group(root, "다리 위", Vector3.up * legLength);
        Piece(upper, "몸통", round, new Vector3(0, .335f, -.018f), look.Body, look.Coat,
            look.Tabby ? FurPattern.TabbyBack : look.Calico ? FurPattern.CalicoBody : FurPattern.Solid, look.Marking);
        Piece(upper, "가슴 털", round, new Vector3(0, .314f, .249f), new Vector3(look.Body.x * .76f, .37f, .33f), look.Chin);
        var neck = new Vector3(0, .46f, .30f);
        headJoint = Group(upper, "머리 관절", neck);
        var face = Group(headJoint, "얼굴", -neck);
        Piece(face, "머리", round, new Vector3(0, .516f, .345f), look.Head, look.Coat,
            look.Tabby ? FurPattern.TabbyHead : look.Calico ? FurPattern.CalicoHead : look.Mask, look.Marking);
        tongue = Piece(face, "혀", detail, new Vector3(0, .411f, .643f + look.FaceDepth), new Vector3(.074f, .038f, .090f), 0xE57E95u);
        tongue.localRotation = Quaternion.Euler(20, 0, 0);
        tongue.gameObject.SetActive(false);
        if (look.LongHair) AddLongHair(upper, face, look);

        for (int side = -1; side <= 1; side += 2)
        {
            eyes[side > 0 ? 1 : 0] = BuildFace(face, side, look);
            for (int row = -1; row <= 1; row += 2)
            {
                int index = (side > 0 ? 2 : 0) + (row > 0 ? 1 : 0);
                var leg = Group(root, "발 관절", new Vector3(side * look.Body.x * .29f, .24f + legLength, row * .236f));
                legs[index] = leg;
                bool back = row < 0;
                Piece(leg, "다리", detail, new Vector3(0, -.081f - legLength * .5f, back ? .006f : 0),
                    new Vector3((back ? .183f : .144f) * look.LegWidth, (back ? .267f : .234f) + legLength,
                        (back ? .226f : .154f) * look.LegWidth),
                    look.Mask == FurPattern.SiameseMask ? look.Points : look.Coat);
                Piece(leg, "둥근 발", detail, new Vector3(0, -.193f - legLength, .044f),
                    new Vector3(.153f * look.LegWidth, .106f, .188f), look.Paws);
            }
        }

        // 등선이 꼬리로 이어지게 엉덩이 위쪽, 몸통 안에서 시작한다.
        var tail = Group(upper, "꼬리 관절", new Vector3(0, .335f + look.Body.y * .06f, -.018f - look.Body.z * .34f));
        var curve = Piece(tail, "굽은 꼬리", look.LongHair ? plume : curledTail, Vector3.zero, look.TailSize, look.Tail,
            look.Tabby ? FurPattern.TabbyTail : look.Calico ? FurPattern.CalicoTail : FurPattern.Solid, look.Marking, root: look.Coat);
        Settle(curve, new Vector3(0, .335f, -.018f) - tail.localPosition, look.Body * .5f, .36f);
        return tail;
    }

    private static void AddLongHair(Transform upper, Transform face, Look look)
    {
        if (!shaggy) shaggy = Surface("Long cat fur", 72, 26, ShaggyPoint);
        if (!plume) plume = TailMesh("Plumed cat tail", 48, 60, PlumePoint);
        Piece(upper, "목 갈기", shaggy, new Vector3(0, .405f, .262f), new Vector3(look.Head.x * 1.06f, .47f, .40f), look.Chin);
        Piece(upper, "배 털", shaggy, new Vector3(0, .262f, -.045f), new Vector3(look.Body.x * .98f, .34f, look.Body.z * .88f), look.Coat);
        for (int side = -1; side <= 1; side += 2)
            Piece(face, "볼 털", shaggy, new Vector3(side * look.Head.x * .29f, .432f, .315f),
                new Vector3(.27f, .27f, .34f), look.Coat).localRotation = Quaternion.Euler(0, 0, side * 16);
    }

    private static Transform BuildFace(Transform parent, int side, Look look)
    {
        float crown = .516f + look.Head.y * .5f;
        float height = look.Ear.y;
        var ear = Group(parent, "귀 관절", new Vector3(side * look.EarSpread,
            crown - .104f + height * .385f - (look.EarSpread - .176f) * .9f, .327f));
        ear.localRotation = Quaternion.Euler(-4, side * 24, -side * look.EarTilt);
        if (look.FoldedEars)
        {
            // 귀뿌리는 세우고 끝은 이마 쪽으로 접어 머리에 붙인다.
            ear.localPosition = new Vector3(side * look.EarSpread, crown - .094f, .405f);
            ear.localRotation = Quaternion.Euler(132, side * 20, side * -14);
            Piece(ear, "접힌 귀", foldedEar, Vector3.zero, new Vector3(look.Ear.x, height, .12f), look.Ears, root: look.Coat);
        }
        else
        {
            // 삼색냥이는 귀가 얼룩 위에 놓여서 몸 털색으로 번지게 하지 않는다.
            var shell = Piece(ear, "귓바퀴", pointedEar, Vector3.zero, new Vector3(look.Ear.x, height, look.Ear.x),
                side < 0 && look.OtherEar != 0 ? look.OtherEar : look.Ears,
                FurPattern.InnerEar, look.InnerEar, root: look.Calico ? null : look.Coat);
            var headCentre = Quaternion.Inverse(ear.localRotation) * (new Vector3(0, .516f, .345f) - ear.localPosition);
            Settle(shell, headCentre, Vector3.one * (look.Head.y * .5f), .62f);
        }

        float depth = look.FaceDepth;
        Piece(parent, "수염 볼", detail, new Vector3(side * .068f, .452f, .577f + depth),
            new Vector3(.147f, .119f, .152f), look.Mask == FurPattern.SiameseMask ? look.Points : look.Chin);
        // 동그랗게 뜬 큰 눈. 머리 곡면 위 그 자리에 박아 곡면이 바라보는 쪽으로 살짝 돌린다.
        // 정면만 보게 얼굴 앞에 얹으면 비스듬히 볼 때 고글처럼 튀어나와 보인다.
        float size = look.EyeSize;
        var (surface, normal) = HeadSurface(look, side * (.112f + (size - 1) * .08f), .560f);
        var eye = Group(parent, "눈 관절", surface - normal * .02f);
        eye.localRotation = Quaternion.LookRotation(normal, Vector3.up);
        // 첫 조각은 눈을 감아도 남는 외곽이고, 그 뒤 조각은 눈을 감으면 숨는다(SetSquint).
        Piece(eye, "눈 외곽", round, Vector3.zero, new Vector3(.168f * size, .176f * size, .06f), 0x2A1B16u, gloss: .2f);
        // 눈동자를 코 쪽 아래로 살짝 내려 노란 홍채가 위와 바깥쪽으로 보이게 한다.
        Piece(eye, "홍채", round, new Vector3(side * .003f, -.002f, .008f),
            new Vector3(.150f * size, .158f * size, .06f), 0xFFC928u, gloss: .5f);
        Piece(eye, "동공", round, new Vector3(-side * .008f, -.010f, .016f),
            new Vector3(.124f * size, .134f * size, .058f), 0x2B1712u, gloss: .5f);
        Piece(eye, "눈빛", detail, new Vector3(-.022f, .016f, .046f), new Vector3(.026f, .030f, .012f), 0xFFFFFFu, gloss: 1);
        // 기분이 좋아 눈을 감으면 눈 대신 이 웃는 곡선만 보인다.
        Piece(eye, "웃는 눈", smile, new Vector3(0, -.022f, .031f), new Vector3(size, size, 1), 0x2A1B16u).gameObject.SetActive(false);

        for (int strand = 0; strand < 3; strand++)
        {
            var from = new Vector3(side * .102f, .457f - strand * .017f, .629f + depth);
            var to = new Vector3(side * (.322f + .014f * strand), .489f - strand * .044f, .568f + depth - .024f * strand);
            var whisker = Piece(parent, "수염", detail, (from + to) * .5f,
                new Vector3(.006f, .006f, Vector3.Distance(from, to)), 0xE3D9CBu);
            whisker.localRotation = Quaternion.LookRotation(to - from);
        }
        if (side < 0)
            Piece(parent, "코", detail, new Vector3(0, .481f - depth * .5f, .652f + depth), new Vector3(.071f, .043f, .036f),
                look.Nose, gloss: .4f);
        return eye;
    }

    internal enum EyeShape { Round, Angry, Soft }

    // 눈 조각(외곽, 홍채, 동공)을 눈꺼풀 선으로 잘라 표정을 만든 메시.
    // Angry는 윗눈꺼풀이 코 쪽으로 기울고, Soft는 웃을 때처럼 아래 눈꺼풀이 볼록 올라와 반쯤 감긴다.
    internal static Mesh EyeMesh(int part, int side, EyeShape shape)
    {
        if (shape == EyeShape.Round) return round;
        int index = ((int)shape - 1) * 6 + part * 2 + (side < 0 ? 0 : 1);
        if (eyeShapes[index]) return eyeShapes[index];
        var centre = part == 0 ? Vector2.zero : part == 1 ? new Vector2(side * .003f, -.002f) : new Vector2(-side * .008f, -.010f);
        var size = part == 0 ? new Vector2(.168f, .176f) : part == 1 ? new Vector2(.150f, .158f) : new Vector2(.124f, .134f);
        float rim = part == 0 ? .010f : 0;
        return eyeShapes[index] = Surface("Cat eye shape", 40, 26, (angle, y) =>
        {
            var point = SpherePoint(angle, y);
            float x = centre.x + point.x * size.x;
            float top = shape == EyeShape.Angry ? .056f + .19f * side * x : .060f - 4.5f * x * x;
            float bottom = shape == EyeShape.Angry ? -1 : -.020f - 6 * x * x;
            point.y = Mathf.Clamp(point.y, (bottom - rim - centre.y) / size.y, (top + rim - centre.y) / size.y);
            return point;
        });
    }

    // 위로 볼록한 초승달 선. 양 끝이 가늘어진다.
    private static Vector3 SmilePoint(float angle, float y)
    {
        float turn = Mathf.Lerp(Mathf.PI * .94f, Mathf.PI * .06f, y);
        float thick = .0115f * Mathf.Pow(Mathf.Max(0, Mathf.Sin(Mathf.PI * y)), .45f);
        var outward = new Vector3(Mathf.Cos(turn), Mathf.Sin(turn));
        return new Vector3(outward.x * .068f, outward.y * .052f) + outward * (Mathf.Cos(angle) * thick) - Vector3.forward * (Mathf.Sin(angle) * thick);
    }

    private static Transform Piece(Transform parent, string name, Mesh mesh, Vector3 position, Vector3 size,
        uint color, FurPattern pattern = FurPattern.Solid, uint accent = 0, float gloss = 0, uint? root = null)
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
        // 귀와 꼬리는 뿌리 쪽을 몸 털색으로 물들여 이음매가 보이지 않게 한다.
        if (root is uint blended)
        {
            appearance.SetColor("_Root", Colour(blended));
            appearance.SetFloat("_RootBlend", 1);
        }
        renderer.SetPropertyBlock(appearance);
        return piece.transform;
    }

    // 뿌리의 음영을 붙어 있는 몸 곡면과 맞춰 꽂힌 자국이 보이지 않게 한다.
    // centre와 half는 조각의 부모 기준으로 잰 몸 타원체이고, reach는 음영이 제 모양으로 돌아오는 길이다.
    private static void Settle(Transform piece, Vector3 centre, Vector3 half, float reach)
    {
        var size = piece.localScale;
        var renderer = piece.GetComponent<MeshRenderer>();
        var appearance = new MaterialPropertyBlock();
        renderer.GetPropertyBlock(appearance);
        appearance.SetVector("_RootCentre", new Vector4(centre.x / size.x, centre.y / size.y, centre.z / size.z, reach));
        appearance.SetVector("_RootCurve", new Vector4(size.x * size.x / (half.x * half.x),
            size.y * size.y / (half.y * half.y), size.z * size.z / (half.z * half.z), 0));
        renderer.SetPropertyBlock(appearance);
    }

    private static Color32 Colour(uint color) => new((byte)(color >> 16), (byte)(color >> 8), (byte)color, 255);

    // 얼굴 기준 (x, y) 자리에서 머리 타원체 앞면의 점과 바깥을 향하는 방향. 머리는 "머리" 조각과 같은 크기다.
    private static (Vector3 point, Vector3 normal) HeadSurface(Look look, float x, float y)
    {
        var centre = new Vector3(0, .516f, .345f);
        var half = look.Head * .5f;
        float dx = x / half.x, dy = (y - centre.y) / half.y;
        float dz = Mathf.Sqrt(Mathf.Max(.05f, 1 - dx * dx - dy * dy));
        var point = new Vector3(x, y, centre.z + dz * half.z);
        var normal = new Vector3(dx / half.x, dy / half.y, dz / half.z).normalized;
        return (point, normal);
    }

    private static Vector3 SpherePoint(float angle, float height)
    {
        float vertical = (height - .5f) * Mathf.PI;
        float radius = Mathf.Max(.001f, Mathf.Cos(vertical)) * .5f;
        return new Vector3(Mathf.Cos(angle) * radius, Mathf.Sin(vertical) * .5f, Mathf.Sin(angle) * radius);
    }

    private static Vector3 ShaggyPoint(float angle, float height)
    {
        // 아래로 갈수록 털 뭉치가 갈라져 늘어진다.
        float tuft = Mathf.Pow(Mathf.Sin(angle * 5.5f + Mathf.Sin(height * 7 + angle * 2) * .8f), 2);
        float loose = Mathf.Pow(1 - height, 1.3f) * Mathf.Sin(Mathf.Clamp01(height * 2.4f) * Mathf.PI * .5f);
        var point = SpherePoint(angle, height) * (1 + .11f * tuft * loose);
        return point + Vector3.down * (.075f * tuft * loose);
    }

    // 앞이 오목하게 파인 얇은 귓바퀴. 뿌리가 가장 넓고 끝은 살짝 둥글다.
    private static Vector3 EarPoint(float angle, float height)
    {
        float width = .66f * Mathf.Pow(Mathf.Max(0, 1 - Mathf.Pow(height, 1.6f)), .74f) + .002f;
        return EarShell(angle, height, width, -.10f * height * height);
    }

    // 접힌 귀는 끝이 둥글고 머리 쪽으로 말려 이마에 붙는다.
    private static Vector3 FoldedEarPoint(float angle, float height)
    {
        float width = .60f * Mathf.Pow(Mathf.Max(0, 1 - Mathf.Pow(height, 2.3f)), .62f)
            * (.72f + .28f * Mathf.SmoothStep(0, 1, height * 2.5f)) + .002f;
        return EarShell(angle, height, width, .34f * height * height);
    }

    private static Vector3 EarShell(float angle, float height, float width, float curl)
    {
        // 한 바퀴의 시작을 뒤통수 쪽에 두어 앞면 가운데가 uv 0이 되게 한다.
        float across = -Mathf.Cos(angle);
        float side = Mathf.Sin(angle);
        // 뿌리로 갈수록 뒤가 두툼해져 칼날처럼 서지 않고 머리로 완만하게 내려앉는다.
        float foot = (1 - height) * (1 - height);
        float depth = across < 0 ? across * (.66f + .42f * foot) : -across * .40f;
        return new Vector3(side * width, height - .5f, depth * width + curl);
    }

    private static Vector3 TailPoint(float angle, float length)
    {
        // 엉덩이에서 넓게 퍼져 나와 끝으로 갈수록 고르게 가늘어진다.
        float radius = Mathf.Lerp(.058f, .036f, length) + .030f * Mathf.Exp(-length * length * 20);
        return TailSurface(angle, length, radius * RoundTip(length, .13f));
    }

    private static Vector3 PlumePoint(float angle, float length)
    {
        float body = .052f + .062f * Mathf.Sin(Mathf.Pow(length, .8f) * Mathf.PI * .88f);
        // 아래쪽 털이 더 길게 늘어지고 끝으로 갈수록 결이 갈라진다.
        float under = .5f - .5f * Mathf.Sin(angle);
        float tuft = Mathf.Pow(Mathf.Sin(angle * 3 + length * 11), 2) * length;
        return TailSurface(angle, length, body * (1 + .20f * under + .13f * tuft) * RoundTip(length, .24f));
    }

    private static float RoundTip(float length, float cap)
    {
        float over = Mathf.Max(0, length - 1 + cap) / cap;
        return Mathf.Max(.007f, Mathf.Sqrt(1 - over * over));
    }

    // 꼬리 중심선. 엉덩이에서 눕듯이 나와 위로 서고 끝에서 다시 뒤로 풀리는 S자다.
    private static Vector3 TailSurface(float angle, float length, float radius)
    {
        var up = Vector3.Cross(Vector3.right, TailHeading(length));
        return TailCentre(length) + radius * (Mathf.Cos(angle) * Vector3.right + Mathf.Sin(angle) * up);
    }

    private const float TailReach = .82f;

    private static Vector3 TailCentre(float length)
    {
        const int Steps = 48;
        var centre = Vector3.zero;
        for (int step = 0; step < Steps; step++)
            centre += TailHeading(length * (step + .5f) / Steps) * (TailReach * length / Steps);
        return centre;
    }

    // 셰이더(SkytrailTail.cginc)가 꼬리를 휘게 할 수 있게 꼭짓점마다 중심선의 자리와 방향을 함께 담는다.
    private static Mesh TailMesh(string name, int slices, int rings, Func<float, float, Vector3> point)
    {
        var mesh = Surface(name, slices, rings, point);
        var spine = new Vector4[(rings + 1) * slices];
        for (int row = 0; row <= rings; row++)
        {
            float length = (float)row / rings;
            var centre = TailCentre(length);
            var heading = TailHeading(length) * TailReach;
            for (int slice = 0; slice < slices; slice++)
                spine[row * slices + slice] = new Vector4(centre.y, centre.z, heading.y, heading.z);
        }
        mesh.SetUVs(1, spine);
        // 꼬리가 휘어도 화면 가장자리에서 갑자기 사라지지 않게 넉넉히 잡는다.
        mesh.bounds = new Bounds(mesh.bounds.center, mesh.bounds.size + new Vector3(1, .5f, .3f));
        return mesh;
    }

    private static Vector3 TailHeading(float length)
    {
        float rise = Mathf.Lerp(16, 68, Mathf.SmoothStep(0, 1, length / .62f))
            - 52 * Mathf.SmoothStep(0, 1, (length - .48f) / .52f);
        return new Vector3(0, Mathf.Sin(rise * Mathf.Deg2Rad), -Mathf.Cos(rise * Mathf.Deg2Rad));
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
            // 이음매에서 값이 튀지 않게 한 바퀴를 1→0→1로 접는다.
            uv[current] = new Vector2(Mathf.Abs(2 * u - 1), y);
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
