using UnityEngine;

internal sealed partial class SkytrailHud : MonoBehaviour
{
    private static readonly Color Ink = new Color32(21, 37, 39, 244);
    private static readonly Color Mist = new Color32(192, 214, 204, 255);
    private static readonly Color Paper = new Color32(250, 242, 219, 255);
    private static readonly Color Amber = new Color32(255, 210, 127, 255);
    private static readonly Color Jade = new Color32(141, 241, 199, 255);
    private static readonly Color Line = new Color32(72, 100, 94, 255);
    private static readonly Color Flag = new Color32(240, 198, 74, 255);
    private static readonly Color Celebration = new Color32(255, 221, 51, 255);

    private SkytrailGame game;
    private Font font;
    private GUIStyle text, centered, action;

    internal void Initialize(SkytrailGame controller)
    {
        game = controller;
        font = Resources.Load<Font>("NanumGothic-Regular");
    }

    private void OnDestroy()
    {
        if (atlasPaths) Destroy(atlasPaths);
        if (valleyPaths) Destroy(valleyPaths);
    }

    private void OnGUI()
    {
        if (!game) return;
        if (text == null)
        {
            text = new GUIStyle(GUI.skin.label) { font = font, padding = new RectOffset(), alignment = TextAnchor.MiddleLeft };
            centered = new GUIStyle(text) { alignment = TextAnchor.MiddleCenter };
            action = new GUIStyle(centered) { fontStyle = FontStyle.Bold };
        }

        float scale = Mathf.Min(Screen.width / 588f, Screen.height / 430f, 1.55f);
        float width = Screen.width / scale;
        float height = Screen.height / scale;
        game.DrawParkNames(font);
        var oldMatrix = GUI.matrix;
        GUI.matrix = Matrix4x4.Scale(new Vector3(scale, scale, 1)) * oldMatrix;
        var screen = new Rect(0, 0, width, height);
        if (game.DamageOpacity > 0)
            Fill(screen, new Color(.57f, .13f, .16f, game.DamageOpacity * .24f));
        DrawStatus(width, height);
        DrawAdventureStatus(width, height);

        if (game.Cleared || game.Health == 0 || game.JournalOpen)
        {
            Fill(screen, new Color(.035f, .08f, .09f, .70f));
            float panelWidth = Mathf.Min(width - 40, 510);
            float panelHeight = game.JournalOpen ? 409 : 256;
            var panel = new Rect((width - panelWidth) / 2, (height - panelHeight) / 2, panelWidth, panelHeight);
            Panel(panel);
            if (game.JournalOpen) DrawJournal(panel);
            else DrawResult(panel);
        }
        else if (game.Panel != SkytrailGame.AdventurePanel.None) DrawAdventurePanel(width, height);
        DrawCelebration(width, height);
        GUI.matrix = oldMatrix;
    }

    private void DrawStatus(float width, float height)
    {
        var life = new Rect(20, 20, 181, 69);
        Panel(life);
        Label(new Rect(33, 27, 83, 17), "체력", 13, Mist, true);
        Label(new Rect(104, 27, 86, 17), $"{game.Health:0.#} / {SkytrailGame.MaxHealth}", 14, Paper, true, true);
        var healthBar = new Rect(32, 48, 157, 13);
        Fill(healthBar, Line);
        if (game.Health > 0)
            Fill(new Rect(healthBar.x, healthBar.y, healthBar.width * (game.Health / SkytrailGame.MaxHealth), healthBar.height),
                game.Health <= 30 ? Amber : Jade);
        if (game.Health > 0 && game.RecoveryRemaining > 0)
            Label(new Rect(32, 64, 157, 16), $"회복까지 {Mathf.CeilToInt(game.RecoveryRemaining)}초", 12, Mist);

        if (game.RangeActive) return;

        var task = new Rect(width - 366, 20, 220, 98);
        Panel(task);
        Label(new Rect(task.x + 14, 26, 190, 19), "모찌의 구름길", 14, Amber, true);
        string current = game.SummitLit ? "구름길 완주" : game.SeedCount < 6 ? $"간식 조각  {game.SeedCount}/6"
            : game.SealCount < 3 ? $"체크 도장  {game.SealCount}/3" : "결승점 도착하기";
        Label(new Rect(task.x + 14, 47, 192, 25), game.SummitActive ? current
            : game.Wallet.RetryWait(SkytrailWorld.SummitId) > 0
                ? $"완주 · {SkytrailGame.RetryClock(game.Wallet.RetryWait(SkytrailWorld.SummitId))} 뒤 다시"
                : "첫 발판 앞에 가면 시작", 17, Paper, true);
        if (game.SummitActive && !game.Cleared && game.Health > 0 && game.Panel == SkytrailGame.AdventurePanel.None)
        {
            if (Button(new Rect(task.x + 14, 77, 192, 29), game.TouchControls ? "퀘스트 일지" : "퀘스트 일지  [Q]", false))
                game.JournalOpen = !game.JournalOpen;
        }

        if (game.NearPuzzle && !game.JournalOpen && game.Health > 0)
        {
            var clue = new Rect((width - 378) / 2, height - 116, 378, 34);
            Fill(clue, Ink);
            Label(clue, $"숫자 발판  {game.PuzzleProgress} / 3   ·   눈금 하나부터 차례로", 15, Jade, true, true);
        }
        if (game.NoticeOpacity > 0 && !game.JournalOpen && game.Health > 0 && !game.Cleared)
        {
            // 꾸러미 내용처럼 긴 안내는 한 줄에 들어가도록 넓히고 글자를 줄인다.
            bool wide = game.Notice.Length > 28;
            float toastWidth = wide ? Mathf.Min(width - 24, 580) : 425;
            var toast = new Rect((width - toastWidth) / 2, height - 74, toastWidth, 34);
            Fill(toast, new Color(Ink.r, Ink.g, Ink.b, Ink.a * game.NoticeOpacity));
            Label(toast, game.Notice, wide ? 14 : 15, new Color(Paper.r, Paper.g, Paper.b, game.NoticeOpacity), true, true);
        }
        if (!game.TouchControls && !game.RidingCatWheel)
        {
            var controls = new Rect((width - 506) / 2, height - 31, 506, 24);
            Fill(controls, new Color(Ink.r, Ink.g, Ink.b, .85f));
            Label(controls, "WASD  이동   Space  점프   Shift  질주   E  상점   Enter  퀘스트", 13, Paper, true, true);
        }
    }

    private void DrawCelebration(float width, float height)
    {
        float opacity = game.CelebrationOpacity;
        if (opacity <= 0) return;
        var bounds = new Rect(0, height * .5f - 40, width, 80);
        var shadow = new Color(.08f, .05f, .02f, .78f * opacity);
        for (int i = 0; i < 4; i++)
            Label(new Rect(bounds.x + (i % 2 == 0 ? -2 : 2), bounds.y + (i < 2 ? -2 : 2) + 2, bounds.width, bounds.height),
                game.Celebration, 46, shadow, true, true);
        Label(bounds, game.Celebration, 46, new Color(Celebration.r, Celebration.g, Celebration.b, opacity), true, true);
    }

    private void DrawJournal(Rect panel)
    {
        float x = panel.x + 28;
        float width = panel.width - 56;
        Label(new Rect(x, panel.y + 17, width, 25), "퀘스트 일지", 15, Amber, true);
        Label(new Rect(x, panel.y + 44, width, 43), "모찌의 구름길", 31, Paper, true);
        JournalRow(x, panel.y + 103, width, "간식 조각 모으기", "구름길에 흩어진 노란 생선 과자 줍기", $"{game.SeedCount} / 6", game.SeedCount == 6);
        JournalRow(x, panel.y + 165, width, "체크 도장 찍기", "민트색 발바닥 도장에 닿아 돌아올 곳을 기록하기", $"{game.SealCount} / 3", game.SealCount == 3);
        JournalRow(x, panel.y + 227, width, "숫자 발판 풀기", "두 번째 쉼터에서 눈금 순서대로 돌을 밟기", $"{game.PuzzleProgress} / 3", game.PuzzleSolved);
        JournalRow(x, panel.y + 289, width, "결승점 도착", "수집을 마치고 끝 발판에 도착하기",
            game.SummitLit ? "완료" : game.SeedCount == 6 && game.SealCount == 3 ? "진행 가능" : "대기 중", game.SummitLit);
        Label(new Rect(x, panel.yMax - 49, width - 167, 34), game.HiddenShard ? "숨은 츄르 발견" : "숨은 도전 · 츄르", 13, game.HiddenShard ? Jade : Mist, true);
        if (Button(new Rect(x + width - 160, panel.yMax - 49, 160, 34),
            game.TouchControls ? "계속하기" : "계속하기  [Q]", true)) game.JournalOpen = false;
    }

    private void JournalRow(float x, float y, float width, string title, string description, string progress, bool complete)
    {
        Fill(new Rect(x, y, width, 1), Line);
        Fill(new Rect(x, y + 15, 4, 27), complete ? Jade : Amber);
        Label(new Rect(x + 14, y + 9, width - 125, 23), title, 17, Paper, true);
        Label(new Rect(x + 14, y + 33, width - 20, 18), description, 13, Mist);
        Label(new Rect(x + width - 102, y + 9, 102, 23), progress, 14, complete ? Jade : Amber, true, true);
    }

    private void DrawResult(Rect panel)
    {
        float x = panel.x + 28;
        float width = panel.width - 56;
        bool cleared = game.Cleared;
        Label(new Rect(x, panel.y + 23, width, 22), cleared ? "모든 도전과제 완료" : "모찌의 체력", 15, cleared ? Jade : Amber, true);
        Label(new Rect(x, panel.y + 53, width, 52), cleared ? "모찌의 구름길 완주!" : "체력이 모두 떨어졌어요", 29, Paper, true);
        string summary = cleared
            ? $"완주  {Clock(game.ElapsedSeconds)}     최고 기록  {Clock(game.BestSeconds)}"
            : game.DroppedSummary == null ? "떨어뜨린 코인과 아이템이 없어요.\n다시 시작하면 체력 100으로 처음 자리에서 시작해요."
            : $"쓰러진 자리에 꾸러미를 떨어뜨렸어요  ·  {game.DroppedSummary}\n그 자리에 다시 가면 누구든 주울 수 있어요.";
        Label(new Rect(x, panel.y + 111, width, 46), summary, cleared ? 16 : 14, Mist);
        if (cleared) Label(new Rect(x, panel.y + 151, width, 23),
            $"간식 코인 +{game.SummitPayment}{(game.HiddenShard ? "  ·  숨은 츄르 발견" : "")}", 14, Jade, true);
        if (Button(new Rect(x, panel.yMax - 61, width, 37), cleared ? "마을로 돌아가기" : "다시 시작하기", true))
        {
            if (cleared) game.ContinueExploring();
            else game.RetryCheckpoint();
        }
    }

    private static string Clock(int seconds) => $"{seconds / 60}:{seconds % 60:00}";

    private static void Panel(Rect rect)
    {
        Fill(new Rect(rect.x + 2, rect.y + 4, rect.width, rect.height), new Color(0, 0, 0, .25f));
        Fill(rect, Ink);
        Fill(new Rect(rect.x, rect.y, rect.width, 2), Amber);
        Fill(new Rect(rect.x, rect.yMax - 1, rect.width, 1), Line);
    }

    private void Label(Rect bounds, string value, int size, Color color, bool bold = false, bool center = false)
    {
        var style = center ? centered : text;
        style.fontSize = size;
        style.fontStyle = bold ? FontStyle.Bold : FontStyle.Normal;
        style.normal.textColor = color;
        GUI.Label(bounds, value, style);
    }

    private bool Button(Rect bounds, string title, bool primary)
    {
        bool hover = bounds.Contains(Event.current.mousePosition);
        Fill(bounds, primary ? (hover ? Paper : Amber) : (hover ? Line : new Color32(48, 74, 72, 255)));
        action.fontSize = 14;
        var color = primary ? Ink : Paper;
        action.normal.textColor = color;
        action.hover.textColor = color;
        action.active.textColor = color;
        action.focused.textColor = color;
        return GUI.Button(bounds, title, action);
    }

    private static void Fill(Rect rect, Color color) => DrawTexture(rect, Texture2D.whiteTexture, color);

    private static void DrawTexture(Rect rect, Texture texture, Color color)
    {
        var old = GUI.color;
        GUI.color = color;
        GUI.DrawTexture(rect, texture);
        GUI.color = old;
    }
}
