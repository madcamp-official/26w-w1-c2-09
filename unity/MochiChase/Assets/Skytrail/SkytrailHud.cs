using UnityEngine;

internal sealed partial class SkytrailHud : MonoBehaviour
{
    private static readonly Color Ink = new Color32(21, 37, 39, 244);
    private static readonly Color Mist = new Color32(192, 214, 204, 255);
    private static readonly Color Paper = new Color32(250, 242, 219, 255);
    private static readonly Color Amber = new Color32(255, 210, 127, 255);
    private static readonly Color Jade = new Color32(141, 241, 199, 255);
    private static readonly Color Line = new Color32(72, 100, 94, 255);

    private SkytrailGame game;
    private Font font;
    private Texture2D heart;
    private GUIStyle text, centered, action;

    internal void Initialize(SkytrailGame controller)
    {
        game = controller;
        font = Resources.Load<Font>("NanumGothic-Regular");
        heart = new Texture2D(64, 64, TextureFormat.RGBA32, false) { name = "구름길 하트" };
        var pixels = new Color32[64 * 64];
        for (int y = 0; y < 64; y++)
        for (int x = 0; x < 64; x++)
        {
            float u = (x + .5f - 32) / 26.6f;
            float v = (y + .5f - 32) / 26.6f + .15f;
            float circle = u * u + v * v - 1;
            float edge = circle * circle * circle - u * u * v * v * v;
            pixels[y * 64 + x] = new Color32(255, 255, 255, (byte)(255 * Mathf.Clamp01(.5f - edge * 23)));
        }
        heart.SetPixels32(pixels);
        heart.Apply(false, true);
    }

    private void OnDestroy()
    {
        if (heart) Destroy(heart);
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
        GUI.matrix = oldMatrix;
    }

    private void DrawStatus(float width, float height)
    {
        var life = new Rect(20, 20, 181, 69);
        Panel(life);
        Label(new Rect(33, 27, 100, 17), "모찌의 체력", 13, Mist, true);
        for (int i = 0; i < SkytrailGame.MaxHearts; i++)
        {
            var bounds = new Rect(31 + i * 38, 47, 32, 31);
            DrawTexture(bounds, heart, i < game.Health ? new Color32(251, 113, 113, 255) : new Color32(104, 92, 91, 255));
            if (i < game.Health)
                DrawTexture(new Rect(bounds.x + 6, bounds.y + 6, 8, 7), heart, new Color32(255, 202, 182, 255));
        }

        if (game.RangeActive) return;

        var task = new Rect(width - 366, 20, 220, 98);
        Panel(task);
        Label(new Rect(task.x + 14, 26, 190, 19), "모찌의 구름길", 14, Amber, true);
        string current = game.SummitLit ? "구름길 완주" : game.SeedCount < 6 ? $"간식 조각  {game.SeedCount}/6"
            : game.SealCount < 3 ? $"체크 도장  {game.SealCount}/3" : "결승점 도착하기";
        Label(new Rect(task.x + 14, 47, 192, 25), game.SummitActive ? current : "입구에서 퀘스트 수락", 17, Paper, true);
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
            var toast = new Rect((width - 425) / 2, height - 74, 425, 34);
            Fill(toast, new Color(Ink.r, Ink.g, Ink.b, Ink.a * game.NoticeOpacity));
            Label(toast, game.Notice, 15, new Color(Paper.r, Paper.g, Paper.b, game.NoticeOpacity), true, true);
        }
        if (!game.TouchControls && !game.RangeActive)
        {
            var controls = new Rect((width - 506) / 2, height - 31, 506, 24);
            Fill(controls, new Color(Ink.r, Ink.g, Ink.b, .85f));
            Label(controls, "WASD  이동   Space  점프   Shift  질주   E  상점   Enter  퀘스트", 13, Paper, true, true);
        }
    }

    private void DrawJournal(Rect panel)
    {
        float x = panel.x + 28;
        float width = panel.width - 56;
        Label(new Rect(x, panel.y + 17, width, 25), "퀘스트 일지", 15, Amber, true);
        Label(new Rect(x, panel.y + 44, width, 43), "모찌의 구름길", 31, Paper, true);
        JournalRow(x, panel.y + 103, width, "간식 조각 모으기", "구름길에 흩어진 금빛 씨앗을 줍기", $"{game.SeedCount} / 6", game.SeedCount == 6);
        JournalRow(x, panel.y + 165, width, "간식 쉼터 발견", "청록 표식에 닿아 돌아올 곳을 기록하기", $"{game.SealCount} / 3", game.SealCount == 3);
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
        Label(new Rect(x, panel.y + 53, width, 52), cleared ? "모찌의 구름길 완주!" : "하트가 모두 닳았어요", 29, Paper, true);
        string summary = cleared
            ? $"완주  {Clock(game.ElapsedSeconds)}     최고 기록  {Clock(game.BestSeconds)}"
            : $"부활하면 간식 코인 {game.ReviveCost}개가 줄고 하트 3개가 차요.";
        Label(new Rect(x, panel.y + 115, width, 38), summary, 16, Mist);
        if (cleared) Label(new Rect(x, panel.y + 151, width, 23),
            $"간식 코인 +{game.SummitPayment}{(game.HiddenShard ? "  ·  숨은 츄르 발견" : "")}", 14, Jade, true);
        if (Button(new Rect(x, panel.yMax - 61, width, 37), cleared ? "마을로 돌아가기" : $"부활하기  ·  간식 코인 -{game.ReviveCost}", true))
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
