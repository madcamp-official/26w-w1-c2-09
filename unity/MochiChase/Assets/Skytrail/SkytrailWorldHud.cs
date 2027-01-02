using System.Collections.Generic;
using UnityEngine;

internal sealed partial class SkytrailHud
{
    private Texture2D atlasPaths, valleyPaths;
    private static readonly string[] ItemNames = {
        "초록 스카프", "딸기 망토", "다트 장갑", "장난감 다트 ×5", "츄르 응원권"
    };
    private static readonly string[] ItemDetails = {
        "모찌의 목에 두르는 초록 스카프", "등에 장착하는 딸기색 망토", "과녁 조준 폭 증가 · 냥펀치 피해 2배",
        "연습 다트를 다 쓰면 사용", "미니게임 목표 점수 15% 감소"
    };

    private void DrawAdventureStatus(float width, float height)
    {
        if (game.RangeActive)
        {
            DrawRangeStatus(width, height);
            return;
        }
        if (game.Cleared || game.Health == 0 || game.JournalOpen || game.Panel != SkytrailGame.AdventurePanel.None) return;
        var map = new Rect(width - 144, 20, 124, 108);
        Panel(map);
        DrawWorldMap(new Rect(map.x + 8, map.y + 7, 108, 71), true);
        Label(new Rect(map.x, map.y + 79, map.width, 22), game.TouchControls ? "지도" : "지도  [M]", 13, Paper, true, true);
        if (GUI.Button(map, GUIContent.none, GUIStyle.none))
            game.TogglePanel(SkytrailGame.AdventurePanel.Map);

        var bag = new Rect(width - 296, 134, 276, 31);
        Fill(bag, Ink);
        Label(new Rect(bag.x + 11, bag.y, 95, bag.height), $"간식 코인  {game.Wallet.leaves}", 14, Amber, true);
        if (Button(new Rect(bag.xMax - 168, bag.y + 3, 78, 25), game.TouchControls ? "가방" : "가방 [I]", false))
            game.TogglePanel(SkytrailGame.AdventurePanel.Bag);
        if (Button(new Rect(bag.xMax - 86, bag.y + 3, 79, 25), game.TouchControls ? "상점" : "상점 [E]", false))
            game.TogglePanel(SkytrailGame.AdventurePanel.Shop);

        var guest = game.NearbyGuestName;
        if (guest != null)
        {
            var social = SkytrailGame.SocialBar(width, height, game.TouchControls);
            Fill(social, Ink);
            Label(new Rect(social.x + 9, social.y, 100, social.height), guest, 14, Paper, true);
            Rect Spot(float x, float w) => new(social.x + x, social.y + 3, w, social.height - 6);
            if (Button(Spot(110, 66), "인사", false)) game.GreetGuest("wave");
            if (Button(Spot(180, 66), game.TouchControls ? "하트" : "하트 G", false)) game.GreetGuest("heart");
            if (Button(Spot(250, 80), game.TouchControls ? $"공격 {game.PunchDamage}" : $"공격 F  {game.PunchDamage}", true)) game.AttackNearbyGuest();
            if (Button(Spot(334, 100), game.TouchControls ? "게임 신청" : "게임 신청 R", true)) game.ChallengeGuest();
        }
        if (game.RidingCatWheel)
        {
            var distance = new Rect((width - 346) / 2, height - 152, 346, 30);
            Fill(distance, Ink);
            float meters = Mathf.Clamp(game.Wallet.wheelMeters, 0, SkytrailGame.WheelRewardMeters);
            Label(distance, $"다음 간식 코인까지  {Mathf.CeilToInt(SkytrailGame.WheelRewardMeters - meters)}m", 14, Amber, true, true);
            var prompt = new Rect((width - 346) / 2, height - 116, 346, 34);
            Fill(prompt, Ink);
            Label(new Rect(prompt.x, prompt.y, 214, prompt.height),
                game.TouchControls ? "조이스틱을 앞으로 밀어 달리기" : "↑/W 달리기  ·  Shift 2배", 15, Paper, true, true);
            if (Button(new Rect(prompt.x + 217, prompt.y, 129, prompt.height),
                    game.TouchControls ? "내리기" : "내리기 [Enter]", false)) game.Interact();
        }
        else if (game.NearCatWheel)
        {
            if (Button(new Rect((width - 264) / 2, height - 116, 264, 34),
                    game.TouchControls ? "캣휠 타기" : "캣휠 타기 [Enter]", true)) game.Interact();
        }
        else if (game.OnCatTower)
        {
            var prompt = new Rect((width - 340) / 2, height - 116, 340, 34);
            Fill(prompt, Ink);
            Label(prompt, "가만히 있으면 빙글빙글  ·  움직이면 멈춰요", 15, Paper, true, true);
        }
        else if (game.Nearby != -1)
        {
            string name = SkytrailWorld.Regions[game.Nearby].Quest;
            string key = game.TouchControls ? "" : "  [Enter]";
            var prompt = new Rect((width - 264) / 2, height - 116, 264, 34);
            int wait = game.Wallet.RetryWait(game.Nearby);
            if (wait > 0)
            {
                Fill(prompt, Ink);
                Label(prompt, $"완료  ·  {SkytrailGame.RetryClock(wait)} 뒤 다시 도전", 15, Jade, true, true);
            }
            else if (Button(prompt, name + key, true)) game.Interact();
        }
        else if (game.NearCatTower)
        {
            var prompt = new Rect((width - 300) / 2, height - 116, 300, 34);
            Fill(prompt, Ink);
            Label(prompt, game.TouchControls ? "계단 밟고 점프로 올라가요" : "계단 밟고 Space로 올라가요", 15, Amber, true, true);
        }
    }

    private void DrawRangeStatus(float width, float height)
    {
        var bar = new Rect(width - 363, 20, 343, 61);
        Panel(bar);
        Label(new Rect(bar.x + 12, bar.y + 7, bar.width - 24, 23),
            $"과녁  {game.RangeScore}/{game.RangeGoal}   ·   남은 다트  {game.DartsLeft}",
            18, Paper, true, true);
        Label(new Rect(bar.x + 12, bar.y + 31, bar.width - 24, 20),
            game.TouchControls ? "화면을 밀어 조준하고 다트 던지기" : "시점을 돌려 조준 · Space로 던지기", 13, Mist, false, true);
        if (game.Panel != SkytrailGame.AdventurePanel.None) return;

        float x = width * .5f, y = height * .5f;
        Fill(new Rect(x - 10, y - 2, 20, 4), Ink);
        Fill(new Rect(x - 2, y - 10, 4, 20), Ink);
        Fill(new Rect(x - 9, y - 1, 18, 2), Amber);
        Fill(new Rect(x - 1, y - 9, 2, 18), Amber);

        if (Button(new Rect(width - 107, 91, 87, 27), game.TouchControls ? "상점" : "상점 [E]", false))
            game.TogglePanel(SkytrailGame.AdventurePanel.Shop);

        float actionX = (width - 287) / 2;
        float actionY = height - 64;
        if (game.NoticeOpacity > 0)
        {
            var notice = new Rect((width - 280) / 2, actionY - 38, 280, 30);
            Fill(notice, Ink);
            Label(notice, game.Notice, 15, Amber, true, true);
        }
        var throwButton = new Rect(actionX, actionY, 162, 42);
        if (game.CanThrowDart)
        {
            if (Button(throwButton, game.TouchControls ? "던지기" : "던지기  [Space]", true)) game.ThrowDart();
        }
        else
        {
            Fill(throwButton, Ink);
            Label(throwButton, game.DartsLeft > 0 && game.RangeScore < game.RangeGoal ? "다트가 날아가는 중" : "결과 확인 중",
                14, Mist, true, true);
        }
        if (Button(new Rect(actionX + 171, actionY, 116, 42), "도전 중단", false)) game.CancelRange();
    }

    private void DrawAdventurePanel(float width, float height)
    {
        var area = SkytrailGame.ShopDock(width);
        if (!game.ShopOpen)
        {
            Fill(new Rect(0, 0, width, height), new Color(.035f, .08f, .09f, .72f));
            float panelWidth = Mathf.Min(width - 38, game.Panel == SkytrailGame.AdventurePanel.Map ? 780 : 640);
            float panelHeight = game.Panel == SkytrailGame.AdventurePanel.Quest ? 238 : 394;
            area = new Rect((width - panelWidth) / 2, (height - panelHeight) / 2, panelWidth, panelHeight);
        }
        Panel(area);
        switch (game.Panel)
        {
            case SkytrailGame.AdventurePanel.Map: DrawAtlas(area); break;
            case SkytrailGame.AdventurePanel.Quest: DrawOffer(area); break;
            case SkytrailGame.AdventurePanel.Shop: DrawItems(area, true); break;
            case SkytrailGame.AdventurePanel.Bag: DrawItems(area, false); break;
        }
        if (Button(new Rect(area.xMax - 90, area.y + 15, 70, 28), "닫기", false)) game.CloseAdventurePanel();
    }

    private void DrawAtlas(Rect area)
    {
        float x = area.x + 21;
        Label(new Rect(x, area.y + 13, area.width - 112, 34), "모찌나가요 지도", 23, Paper, true);
        Label(new Rect(x, area.y + 47, area.width - 40, 21),
            $"현재  {SkytrailWorld.Regions[game.CurrentRegion].Name}  ·  방문한 지역으로 바로 이동", 14, Mist);
        if (Button(new Rect(area.xMax - 244, area.y + 15, 146, 28), game.ShowMapCats ? "다른 고양이 켜짐" : "다른 고양이 꺼짐", game.ShowMapCats))
            game.ShowMapCats = !game.ShowMapCats;
        var drawing = new Rect(x, area.y + 81, area.width * .44f - 19, 277);
        DrawWorldMap(drawing, false);
        // 지역이 많아 두 줄로 나눠 보여 준다. 완료한 곳은 초록 칸, 안 가본 곳은 흐린 이름이다.
        float list = drawing.xMax + 14;
        float right = area.xMax - 18;
        int rows = Mathf.CeilToInt(SkytrailWorld.Regions.Length / 2f);
        float columnWidth = (right - list - 10) / 2;
        for (int i = 0; i < SkytrailWorld.Regions.Length; i++)
        {
            var region = SkytrailWorld.Regions[i];
            float left = list + (i / rows) * (columnWidth + 10);
            float rowY = area.y + 80 + (i % rows) * 27;
            bool summit = i == SkytrailWorld.SummitId;
            bool found = !summit && game.Wallet.Found(i);
            Fill(new Rect(left, rowY, columnWidth, 1), Line);
            Fill(new Rect(left + 2, rowY + 10, 7, 7), game.Wallet.Cleared(i) ? Jade : RegionColour(region));
            Label(new Rect(left + 13, rowY + 1, columnWidth - 58, 25), region.Name, 13, found || i == 0 ? Paper : Mist, found);
            if (found)
            {
                if (Button(new Rect(left + columnWidth - 44, rowY + 4, 44, 20), "이동", false)) game.Travel(i);
            }
            else if (summit)
                Label(new Rect(left + columnWidth - 58, rowY + 1, 58, 25), game.SummitLit ? "점화" : "등반", 12, Mist, false, true);
        }
        Label(new Rect(x, drawing.yMax + 3, drawing.width, 20), game.ShowMapCats ? "◆ 나     분홍 얼굴은 다른 고양이     ■ 퀘스트 지역" : "◆ 나     ■ 퀘스트 지역     깃발 완료", 12, Mist);
    }

    private void DrawWorldMap(Rect view, bool compact)
    {
        bool valley = compact && game.CatPosition.z < SkytrailTerrain.MapNorth;
        float maxZ = valley ? SkytrailTerrain.MapNorth : 64;

        if (valley && !valleyPaths) valleyPaths = BakePaths(maxZ);
        if (!valley && !atlasPaths) atlasPaths = BakePaths(maxZ);
        DrawTexture(view, valley ? valleyPaths : atlasPaths, Color.white);

        Vector2 Plot(Vector3 point)
        {
            var uv = MapPoint(point, maxZ);
            return new Vector2(view.x + uv.x * view.width, view.yMax - uv.y * view.height);
        }

        for (int i = 0; i < SkytrailWorld.Regions.Length; i++)
        {
            var region = SkytrailWorld.Regions[i];
            if (region.Centre.z > maxZ) continue;
            var point = Plot(region.Centre);
            float size = compact ? 5 : 10;
            Fill(new Rect(point.x - size / 2, point.y - size / 2, size, size),
                game.Wallet.Cleared(i) ? Jade : RegionColour(region));
            if (!compact && i > 0 && game.Wallet.Cleared(i)) DrawFlag(new Vector2(point.x + 2, point.y - 14));
        }
        var entry = Plot(SkytrailWorld.ClimbEntrance);
        if (!compact) Fill(new Rect(entry.x - 3, entry.y - 3, 6, 6), Paper);
        // 내 위치는 어두운 테두리의 노란 마름모로 그리고 살짝 깜빡여, 넓은 지도에서도 바로 보이게 한다.
        var player = Plot(game.CatPosition);
        if (game.ShowMapCats) DrawMapCats(player);
        float pulse = .5f + .5f * Mathf.Sin(Time.unscaledTime * 5);
        int radius = compact ? 5 : 8;
        Diamond(player, radius + 2, Ink);
        Diamond(player, radius, Color.Lerp(Amber, Paper, pulse * .5f));
        Diamond(player, Mathf.Max(1, radius / 3), Ink);
        if (compact) return;
        var tag = new Rect(player.x - 14, player.y - radius - 22, 28, 17);
        Fill(tag, Ink);
        Label(tag, "나", 12, Amber, true, true);

        void DrawMapCats(Vector2 me)
        {
            takenTags.Clear();
            takenTags.Add(new Rect(me.x - 14, me.y - 30, 28, 40));
            foreach (var (name, spot) in game.GuestSpots())
            {
                if (spot.z > maxZ) continue;
                var at = Plot(spot);
                CatFace(at, compact ? 3 : 5);
                if (compact) continue;
                // 모여 있으면 이름이 겹치므로 자리가 비어 있을 때만 적는다.
                float wide = Mathf.Min(96, name.Length * 12 + 10);
                var plate = new Rect(Mathf.Clamp(at.x - wide / 2, view.x, view.xMax - wide), at.y + 8, wide, 16);
                if (takenTags.Exists(taken => taken.Overlaps(plate))) continue;
                takenTags.Add(plate);
                Fill(plate, Ink);
                Label(plate, name, 11, MapCat, false, true);
            }
        }
    }

    private static readonly Color MapCat = new Color32(255, 158, 196, 255);
    private readonly List<Rect> takenTags = new();

    // 지도에 찍는 다른 고양이 얼굴. half는 얼굴 너비의 절반이다.
    private void CatFace(Vector2 centre, int half)
    {
        int ear = Mathf.Max(2, half / 2 + 1);
        Fill(new Rect(centre.x - half - 1, centre.y - half - ear, half * 2 + 2, half * 2 + ear + 1), Ink);
        Fill(new Rect(centre.x - half, centre.y - half + 1, half * 2, half * 2 - 1), MapCat);
        Fill(new Rect(centre.x - half, centre.y - half - ear + 1, ear, ear), MapCat);
        Fill(new Rect(centre.x + half - ear, centre.y - half - ear + 1, ear, ear), MapCat);
    }

    private void Diamond(Vector2 centre, int radius, Color colour)
    {
        for (int y = -radius; y <= radius; y++)
        {
            float halfWidth = radius - Mathf.Abs(y);
            Fill(new Rect(centre.x - halfWidth, centre.y + y, halfWidth * 2 + 1, 1), colour);
        }
    }

    private static Vector2 MapPoint(Vector3 point, float maxZ) => new(
        Mathf.Lerp(.07f, .93f, Mathf.InverseLerp(-SkytrailTerrain.MapHalfWidth, SkytrailTerrain.MapHalfWidth, point.x)),
        Mathf.Lerp(.08f, .92f, Mathf.InverseLerp(SkytrailTerrain.MapSouth, maxZ, point.z)));

    private Texture2D BakePaths(float maxZ)
    {
        const int size = 256;
        var texture = new Texture2D(size, size, TextureFormat.RGBA32, false) { name = "쓰담쓰담 마을 지도 경로" };
        var pixels = new Color32[size * size];
        for (int y = 0; y < size; y++)
        for (int x = 0; x < size; x++)
        {
            float worldX = Mathf.LerpUnclamped(-SkytrailTerrain.MapHalfWidth, SkytrailTerrain.MapHalfWidth, ((float)x / (size - 1) - .07f) / .86f);
            float worldZ = Mathf.LerpUnclamped(SkytrailTerrain.MapSouth, maxZ, ((float)y / (size - 1) - .08f) / .84f);
            pixels[y * size + x] = SkytrailTerrain.MapColour(worldX, worldZ);
        }

        void LineBetween(Vector3 from, Vector3 to, Color32 color)
        {
            var a = MapPoint(from, maxZ) * (size - 1);
            var b = MapPoint(to, maxZ) * (size - 1);
            int steps = Mathf.Max(1, Mathf.CeilToInt(Vector2.Distance(a, b)));
            for (int i = 0; i <= steps; i++)
            {
                var point = Vector2.Lerp(a, b, (float)i / steps);
                int x = Mathf.RoundToInt(point.x), y = Mathf.RoundToInt(point.y);
                for (int column = -1; column <= 1; column++)
                    for (int row = -1; row <= 1; row++)
                        pixels[(y + row) * size + x + column] = color;
            }
        }

        foreach (var path in SkytrailWorld.Paths)
            for (int i = 1; i < path.Length; i++)
                LineBetween(path[i - 1], path[i], new Color32(158, 180, 161, 255));
        var route = game.SummitSteps;
        for (int i = 1; i < route.Length && route[i - 1].z < maxZ; i++)
            LineBetween(route[i - 1], route[i], Amber);
        texture.SetPixels32(pixels);
        texture.Apply(false, true);
        return texture;
    }

    private static void DrawFlag(Vector2 foot)
    {
        Fill(new Rect(foot.x, foot.y, 2, 14), Paper);
        Fill(new Rect(foot.x + 2, foot.y, 9, 6), Flag);
    }

    private static Color RegionColour(SkytrailWorld.Region region) =>
        new Color32((byte)(region.Colour >> 16), (byte)(region.Colour >> 8), (byte)region.Colour, 255);

    private void DrawOffer(Rect area)
    {
        var region = SkytrailWorld.Regions[game.SelectedRegion];
        float x = area.x + 22;
        float available = area.width - 44;
        Label(new Rect(x, area.y + 18, available - 85, 24), region.Name, 14, Amber, true);
        Label(new Rect(x, area.y + 47, available, 41), region.Quest, 28, Paper, true);
        Label(new Rect(x, area.y + 99, available, 22), region.Hint, 15, Mist);
        bool climbing = game.SelectedRegion == SkytrailWorld.SummitId;
        bool ranged = game.SelectedRegion == SkytrailWorld.RangeId;
        string reward = $"완료 보상 간식 코인 +{SkytrailWorld.Regions[game.SelectedRegion].Reward}";
        string goal = climbing ? "결승점 도착" : ranged ? $"과녁 {game.RangeGoal}개 명중"
            : SkytrailWorld.Regions[game.SelectedRegion].Mode == "arcade" ? "목표는 고른 게임마다 달라요"
            : $"목표 {game.QuestGoal(game.SelectedRegion)}점";
        Label(new Rect(x, area.y + 128, available, 32),
            $"{goal}     {reward}{(!climbing && game.Wallet.blessingActive ? "     응원 효과 적용" : "")}",
            15, Amber, true);
        if (Button(new Rect(x, area.yMax - 56, available, 36),
            game.TouchControls ? "퀘스트 수락" : "퀘스트 수락  [Enter]", true)) game.BeginQuest();
    }

    // 상점과 가방은 '장비'와 '과일 모자' 탭으로 나눠 보여 준다.
    private bool fruitPage;

    private void DrawItems(Rect area, bool shop)
    {
        float x = area.x + 22;
        float right = area.xMax - 22;
        Label(new Rect(x, area.y + 13, area.width - 120, 35), shop ? "모찌네 가게" : "모찌의 가방", 24, Paper, true);
        Label(new Rect(x, area.y + 52, right - x, 25), $"간식 코인 {game.Wallet.leaves}개  ·  장난감 다트 {game.Wallet.arrows}개",
            16, Amber, true);
        float tab = (right - x - 8) / 2;
        if (Button(new Rect(x, area.y + 80, tab, 26), "장비", !fruitPage)) fruitPage = false;
        if (Button(new Rect(x + tab + 8, area.y + 80, tab, 26), "과일 모자", fruitPage)) fruitPage = true;
        int first = fruitPage ? SkytrailGame.FirstHatItem : 0;
        int count = fruitPage ? SkytrailHats.Count : ItemNames.Length;
        for (int n = 0; n < count; n++)
        {
            int i = first + n;
            bool fruit = i >= SkytrailGame.FirstHatItem;
            float y = area.y + 114 + n * (shop ? 52 : 48);
            Fill(new Rect(x, y, right - x, 1), Line);
            Label(new Rect(x + 5, y + 5, right - x - 130, 22), fruit ? SkytrailHats.Names[n] : ItemNames[i], 16, Paper, true);
            // 상점은 좁게 열리므로 설명을 가격 버튼 아래 줄에 넓게 쓴다.
            Label(new Rect(x + 5, y + 27, right - x - (shop ? 10 : 128), 18), fruit ? SkytrailHats.Details[n] : ItemDetails[i], 13, Mist);
            var actionBounds = shop ? new Rect(right - 108, y + 4, 108, 24) : new Rect(right - 108, y + 11, 108, 30);
            if (shop)
            {
                bool sale = i == 3 || !game.HasItem(i);
                bool canBuy = sale && game.Wallet.leaves >= game.ItemPrice(i);
                if (canBuy)
                {
                    if (Button(actionBounds, $"{game.ItemPrice(i)} 간식 코인", true)) game.Buy(i);
                }
                else Label(actionBounds, sale ? $"{game.ItemPrice(i)} 간식 코인" : "보유 중", 13, Mist, true, true);
            }
            else if (game.HasItem(i) && (fruit || i is 0 or 1 or 4))
            {
                bool equipped = fruit ? game.Wallet.hat == n + 1 : i == 4 ? game.Wallet.blessingActive : game.Wallet.equipped == i + 1;
                string action = fruit ? (equipped ? "내리기" : "머리에 얹기") : i == 4 ? (equipped ? "응원 끄기" : "응원 켜기") : equipped ? "벗기" : "장착";
                if (Button(actionBounds, action, !equipped)) game.Equip(i);
            }
            else
                Label(actionBounds, game.HasItem(i) ? (i == 2 ? "장착 중" : $"{game.Wallet.arrows}개") : "미보유", 13, Mist, true, true);
        }
    }
}
