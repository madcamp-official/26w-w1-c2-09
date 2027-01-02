using System;
using System.Collections.Generic;
using System.Runtime.InteropServices;
using UnityEngine;
using UnityEngine.Scripting;

public sealed partial class SkytrailGame
{
    [Serializable]
    private sealed class ParkPlayer
    {
        public string id, name;
        public float x, y, z, yaw;
        public int coat, breed, act, hat;
        public string say, sayId;
    }

    [Serializable]
    private sealed class ParkSnapshot { public ParkPlayer[] players; }

    [Serializable]
    private sealed class Greeting
    {
        public string id, cat, name, kind;
        public int damage;
        public bool received;
    }

    [Serializable]
    private sealed class ParkGreetings { public Greeting[] greetings; }

    [Serializable]
    private sealed class ParkOutcome { public string id, outcome; public bool staked; }

    [Serializable]
    private sealed class WagerRequest { public string id; public int amount; }

    [Serializable]
    private sealed class WagerVerdict { public string id, verdict; }

    [Serializable]
    private sealed class WagerResults { public WagerVerdict[] wagers; }

    private sealed class Guest
    {
        internal Transform cat;
        internal MochiModel model;
        internal ParkPlayer data;
        internal float stride, danceTime, danceBlend, loafBlend;
        internal float greetingUntil;
        internal string greeting, heardId;
        // 머리에 얹은 과일 모자와 그 종류. 고양이 모델을 새로 만들면 함께 사라진다.
        internal Transform hat;
        internal int hatKind;
    }

    private readonly Dictionary<string, Guest> guests = new();
    private readonly HashSet<string> presentGuests = new();
    private readonly List<string> departedGuests = new();
    private readonly HashSet<string> seenGreetings = new();
    private readonly Queue<string> greetingOrder = new();
    private const int AttackDamage = 10;
    private const int WeaponDamage = 20;
    private const float AttackCooldown = .65f;
    private const float PositionInterval = .1f;
    private const float GuestHeight = .7f;
    private const float GuestSlideSpeed = 2;
    private bool leavingGuests;
    private string ownTalk;
    private float ownTalkUntil;
    private bool parkPaused;
    private bool reportedQuestActive;
    private float nextParkPosition, nextAttack;

#if UNITY_WEBGL && !UNITY_EDITOR
    [DllImport("__Internal")] private static extern void MochiParkPosition(
        float x, float y, float z, float heading, int coat, float health, int cleared, int coins, string wagers, int inRange, int inQuest, int breed, int act, int hat);
    [DllImport("__Internal")] private static extern void MochiParkWagerAck(string id, int accepted);
    [DllImport("__Internal")] private static extern void MochiParkGreet(string id, string kind);
    [DllImport("__Internal")] private static extern void MochiParkChallenge(string id, string name);
    [DllImport("__Internal")] private static extern void MochiParkAttack(string id, int damage);
    [DllImport("__Internal")] private static extern void MochiParkMatchAck(string id, int ready);
#endif

    private bool ParkQuestActive => runningToken != 0 || rangeActive || summitActive;

    // 고양이 둘의 엉덩이부터 얼굴까지를 둥근 막대로 보고, 겹친 만큼 내가 물러날 방향과 거리를 구한다.
    private static Vector3 GuestOverlap(Vector3 feet, Quaternion facing, Transform guest)
    {
        if (Mathf.Abs(guest.position.y - feet.y) > GuestHeight) return Vector3.zero;
        Vector3 rump = feet + facing * RumpCentre, head = feet + facing * HeadCentre;
        Vector3 otherRump = guest.position + guest.rotation * RumpCentre, otherHead = guest.position + guest.rotation * HeadCentre;
        rump.y = head.y = otherRump.y = otherHead.y = 0;

        // 서로 엇갈려 지나가지 않으면 가장 가까운 곳은 네 끝점 중 하나에 있다.
        var gap = rump - NearestOnLine(rump, otherRump, otherHead);
        Closer(head - NearestOnLine(head, otherRump, otherHead));
        Closer(NearestOnLine(otherRump, rump, head) - otherRump);
        Closer(NearestOnLine(otherHead, rump, head) - otherHead);
        float side = Side(rump, head, otherRump) * Side(rump, head, otherHead);
        float otherSide = Side(otherRump, otherHead, rump) * Side(otherRump, otherHead, head);
        float depth = BodyRadius * 2 - gap.magnitude;
        if (side < 0 && otherSide < 0 || gap.sqrMagnitude < .0001f)
        {
            // 몸이 엇갈려 겹쳤으면 가운데끼리 멀어지는 쪽으로 물러난다.
            depth = BodyRadius * 2;
            gap = feet - guest.position;
            gap.y = 0;
            if (gap.sqrMagnitude < .0001f) gap = facing * Vector3.back;
        }
        return depth > .002f ? gap.normalized * depth : Vector3.zero;

        void Closer(Vector3 other)
        {
            if (other.sqrMagnitude < gap.sqrMagnitude) gap = other;
        }
    }

    private static Vector3 NearestOnLine(Vector3 point, Vector3 from, Vector3 to)
    {
        var line = to - from;
        return from + line * Mathf.Clamp01(Vector3.Dot(point - from, line) / line.sqrMagnitude);
    }

    private static float Side(Vector3 from, Vector3 to, Vector3 point) =>
        (to.x - from.x) * (point.z - from.z) - (to.z - from.z) * (point.x - from.x);

    // 다른 고양이는 통과할 수 없다. 내가 움직여 겹친 만큼만 물러나므로, 가만히 있으면 남에게 밀려나지 않는다.
    // 같은 자리에 나타났거나 위로 뛰어내려 이미 겹쳤으면 천천히 미끄러져 나온다.
    private void KeepOffGuests(Vector3 before, Quaternion facing, bool walking, float dt)
    {
        if (RidingCatWheel || spinningOnTower) return;
        if (walking || !motor.isGrounded) leavingGuests = true;
        if (!leavingGuests) return;
        bool touching = false;
        foreach (var guest in guests.Values)
        {
            var overlap = GuestOverlap(CatPosition, motor.transform.rotation, guest.cat);
            if (overlap == Vector3.zero) continue;
            touching = true;
            float depth = overlap.magnitude;
            before.y = CatPosition.y;
            float entered = Mathf.Max(0, depth - GuestOverlap(before, facing, guest.cat).magnitude);
            var push = overlap / depth * Mathf.Min(depth, entered + GuestSlideSpeed * dt);
            motor.Move(motor.isGrounded ? push + Vector3.down * .03f : push);
        }
        if (!touching && !walking && motor.isGrounded) leavingGuests = false;
    }

    private Guest NearbyGuest()
    {
        Guest nearest = null;
        float distance = 3.25f * 3.25f;
        foreach (var guest in guests.Values)
        {
            var offset = guest.cat.position - CatPosition;
            if (Mathf.Abs(offset.y) > 1.15f) continue;
            float squared = offset.x * offset.x + offset.z * offset.z;
            if (squared > distance) continue;
            nearest = guest;
            distance = squared;
        }
        return nearest;
    }

    // 지도에 다른 고양이를 보여 줄지는 이 브라우저에 기억한다.
    private const string MapCatsKey = "skytrail.map-cats";
    private bool? mapCats;
    internal bool ShowMapCats
    {
        get => mapCats ??= PlayerPrefs.GetInt(MapCatsKey, 1) == 1;
        set
        {
            mapCats = value;
            PlayerPrefs.SetInt(MapCatsKey, value ? 1 : 0);
            PlayerPrefs.Save();
        }
    }

    internal IEnumerable<(string name, Vector3 spot)> GuestSpots()
    {
        foreach (var guest in guests.Values) yield return (guest.data.name, guest.cat.position);
    }

    internal string NearbyGuestName => NearbyGuest()?.data.name;
    // 다트 장갑을 무기로 쓰면 냥펀치 피해가 두 배가 된다.
    internal int PunchDamage => Wallet.bow ? WeaponDamage : AttackDamage;

    private bool TryAttackAt(Vector2 pointer)
    {
        if (guests.Count == 0 || !view) return false;
        var ray = view.ScreenPointToRay(pointer);
        Guest picked = null;
        float closest = float.MaxValue;
        foreach (var guest in guests.Values)
        {
            var centre = guest.cat.position + Vector3.up * .34f;
            float along = Vector3.Dot(centre - ray.origin, ray.direction);
            if (along <= 0 || along >= closest || Vector3.Cross(ray.direction, centre - ray.origin).sqrMagnitude > .5f * .5f) continue;
            picked = guest;
            closest = along;
        }
        if (picked == null) return false;
        AttackGuest(picked);
        return true;
    }

    internal void AttackNearbyGuest()
    {
        var guest = NearbyGuest();
        if (guest != null) AttackGuest(guest);
    }

    private void AttackGuest(Guest guest)
    {
        if (AdventureBlocksInput || JournalOpen || ParkQuestActive || RidingCatWheel || Health == 0) return;
        var offset = guest.cat.position - CatPosition;
        offset.y = 0;
        if (Mathf.Abs(guest.cat.position.y - CatPosition.y) > 1.15f || offset.sqrMagnitude > 3.25f * 3.25f)
        {
            Announce("고양이 가까이 가서 눌러야 공격할 수 있어요");
            return;
        }
        clickDestination = null;
        if (offset.sqrMagnitude > .0001f) motor.transform.rotation = Quaternion.LookRotation(offset);
        if (Time.unscaledTime < nextAttack) return;
        nextAttack = Time.unscaledTime + AttackCooldown;
#if UNITY_WEBGL && !UNITY_EDITOR
        MochiParkAttack(guest.data.id, PunchDamage);
#else
        Announce($"{guest.data.name} 님에게 냥펀치 · -{PunchDamage}");
#endif
    }

    internal void GreetGuest(string kind)
    {
        if (AdventureBlocksInput || JournalOpen || rangeActive || Health == 0) return;
        var guest = NearbyGuest();
        if (guest == null) return;
#if UNITY_WEBGL && !UNITY_EDITOR
        MochiParkGreet(guest.data.id, kind);
#endif
    }

    // 게임과 걸 코인은 웹 화면에서 고른다.
    internal void ChallengeGuest()
    {
        if (AdventureBlocksInput || JournalOpen || ParkQuestActive || rangeActive || RidingCatWheel || Health == 0) return;
        var guest = NearbyGuest();
        if (guest == null) return;
#if UNITY_WEBGL && !UNITY_EDITOR
        MochiParkChallenge(guest.data.id, guest.data.name);
#endif
    }

    [Preserve]
    public void ApplyParkGreetings(string json)
    {
        var packet = JsonUtility.FromJson<ParkGreetings>(json);
        if (packet?.greetings == null) return;
        foreach (var greeting in packet.greetings)
        {
            if (!seenGreetings.Add(greeting.id)) continue;
            greetingOrder.Enqueue(greeting.id);
            if (greetingOrder.Count > 48) seenGreetings.Remove(greetingOrder.Dequeue());
            bool attack = greeting.kind == "attack";
            string label = attack ? (greeting.received ? "냥펀치!" : $"-{greeting.damage}")
                : greeting.kind == "heart" ? "♥" : "안녕!";
            if (!attack && !greeting.received) ShowOwnTalk(label);
            else if (guests.TryGetValue(greeting.cat, out var guest))
            {
                guest.greeting = label;
                guest.greetingUntil = Time.unscaledTime + (attack ? 1.2f : 2.8f);
                if (attack && !greeting.received) guest.model.GetAngry();
            }
            if (greeting.kind == "heart" && greeting.received) mochi.Smile();
            if (!attack)
                Announce(greeting.received ? $"{greeting.name} 님이 보냈어요  {label}" : $"{greeting.name} 님에게 보냈어요  {label}", 3);
            else if (!greeting.received) Announce($"{greeting.name} 님에게 냥펀치 · -{greeting.damage}");
            else if (Health > 0 && !ParkQuestActive && greeting.damage is > 0 and <= WeaponDamage)
                HitHazard(greeting.damage, $"{greeting.name} 님의 냥펀치");
        }
    }

    [Preserve]
    public void ShowOwnTalk(string text)
    {
        ownTalk = text;
        ownTalkUntil = Time.unscaledTime + 3.4f;
    }

    private void HearGuest(Guest guest)
    {
        if (string.IsNullOrEmpty(guest.data.sayId) || guest.heardId == guest.data.sayId) return;
        guest.heardId = guest.data.sayId;
        guest.greeting = guest.data.say;
        guest.greetingUntil = Time.unscaledTime + 3.4f;
        Announce($"{guest.data.name}  ·  {guest.data.say}", 3);
    }

    [Preserve]
    public void ShowParkGreetingMessage(string message) => Announce(message);

    // 1은 해피캣 춤, 2는 캣타워 회전. 웹은 이 번호로 소리를 내고 다른 집사에게도 같은 동작을 보여 준다.
    private int CatAct => AdventureBlocksInput || JournalOpen || Cleared || Health == 0 || rangeActive || RidingCatWheel ? 0
        : spinningOnTower ? 2 : catReactions.Dancing ? 1 : 0;

    private void UpdateParkPresence()
    {
#if UNITY_WEBGL && !UNITY_EDITOR
        bool questActive = ParkQuestActive;
        if (Time.unscaledTime >= nextParkPosition || questActive != reportedQuestActive)
        {
            nextParkPosition = Time.unscaledTime + PositionInterval;
            reportedQuestActive = questActive;
            var p = CatPosition;
            var ids = Wallet.wagers.Count == 0 ? "" : string.Join(",", Wallet.wagers.ConvertAll(hold => hold.id));
            MochiParkPosition(p.x, p.y, p.z, motor.transform.eulerAngles.y, Wallet.equipped, Health,
                Wallet.cleared, Wallet.leaves, ids, rangeActive ? 1 : 0, questActive ? 1 : 0, mochi.Breed, CatAct, Wallet.hat);
        }
#endif
        foreach (var guest in guests.Values)
        {
            var point = new Vector3(guest.data.x, guest.data.y, guest.data.z);
            var delta = point - guest.cat.position;
            float alpha = 1 - Mathf.Exp(-Time.unscaledDeltaTime * 15);
            guest.cat.position = delta.sqrMagnitude > 36f ? point : Vector3.Lerp(guest.cat.position, point, alpha);
            if (guest.data.act == 2) guest.cat.Rotate(0, SkytrailCatTower.CatSpinSpeed * Time.unscaledDeltaTime, 0, Space.World);
            else guest.cat.rotation = Quaternion.Slerp(guest.cat.rotation, Quaternion.Euler(0, guest.data.yaw, 0), alpha);
            guest.stride += Time.unscaledDeltaTime * 16;
            guest.model.Pose(guest.stride, delta.sqrMagnitude > .015f ? Mathf.Sin(guest.stride) * 24f : 0, false, 0);
            guest.loafBlend = Mathf.MoveTowards(guest.loafBlend, guest.data.act == 2 ? 1 : 0, Time.unscaledDeltaTime / .25f);
            if (guest.loafBlend > 0) guest.model.PoseLoaf(guest.loafBlend);
            guest.danceBlend = Mathf.MoveTowards(guest.danceBlend, guest.data.act == 1 ? 1 : 0, Time.unscaledDeltaTime / .25f);
            if (guest.danceBlend == 0)
            {
                guest.danceTime = 0;
                continue;
            }
            guest.danceTime = Mathf.Repeat(guest.danceTime + Time.unscaledDeltaTime, MochiModel.HappyDuration);
            var towardsView = view.transform.position - guest.cat.position;
            guest.model.PoseHappy(guest.danceTime, Mathf.DeltaAngle(guest.cat.eulerAngles.y,
                Mathf.Atan2(towardsView.x, towardsView.z) * Mathf.Rad2Deg), Mathf.SmoothStep(0, 1, guest.danceBlend));
        }
    }

    private void DrawGuestShadows()
    {
        foreach (var guest in guests.Values)
            if ((guest.cat.position - view.transform.position).sqrMagnitude < 24f * 24f)
                SkytrailCatShadow.Draw(guest.cat, guest.model.Body, view);
    }

    [Preserve]
    public void ApplyParkPlayers(string json)
    {
        var snapshot = JsonUtility.FromJson<ParkSnapshot>(json);
        if (snapshot?.players == null) return;
        presentGuests.Clear();
        foreach (var player in snapshot.players)
        {
            if (string.IsNullOrEmpty(player.id) || !presentGuests.Add(player.id)) continue;
            int breed = player.breed > 0 && player.breed < SkytrailCatArt.BreedCount ? player.breed : 0;
            if (!guests.TryGetValue(player.id, out var guest))
            {
                var cat = ChaseRoom.Group(transform, "마을에 온 고양이", new Vector3(player.x, player.y, player.z));
                guest = new Guest { cat = cat, model = new MochiModel(cat, breed, detailed: true) };
                guests.Add(player.id, guest);
            }
            else if (guest.model.Breed != breed)
            {
                guest.model.Remove();
                guest.model = new MochiModel(guest.cat, breed, detailed: true);
            }
            guest.data = player;
            int hatKind = player.hat is >= 1 and <= SkytrailHats.Count ? player.hat : 0;
            if (guest.hatKind != hatKind || (hatKind != 0 && !guest.hat))
            {
                if (guest.hat) Destroy(guest.hat.gameObject);
                guest.hat = SkytrailHats.Build(guest.model.HeadJoint, hatKind);
                guest.hatKind = hatKind;
            }
            HearGuest(guest);
        }

        departedGuests.Clear();
        foreach (var (id, guest) in guests)
        {
            if (presentGuests.Contains(id)) continue;
            Destroy(guest.cat.gameObject);
            departedGuests.Add(id);
        }
        foreach (var id in departedGuests) guests.Remove(id);
    }

    internal void DrawParkNames(Font font)
    {
        if (parkPaused || !view) return;
        parkNameStyle ??= new GUIStyle(GUI.skin.label)
        {
            font = font, fontSize = 13, alignment = TextAnchor.MiddleCenter, fontStyle = FontStyle.Bold,
            normal = { textColor = new Color32(63, 39, 30, 255) }
        };
        if (Time.unscaledTime < ownTalkUntil)
        {
            var mine = view.WorldToScreenPoint(CatPosition + Vector3.up * .93f);
            if (mine.z > .2f) DrawTalk(ownTalk, mine.x, Screen.height - mine.y + 4);
        }
        foreach (var guest in guests.Values)
        {
            var point = view.WorldToScreenPoint(guest.cat.position + Vector3.up * .93f);
            if (point.z < .2f || point.z > 19f || point.x < 0 || point.x > Screen.width || point.y < 0 || point.y > Screen.height) continue;
            if (Physics.Linecast(view.transform.position, guest.cat.position + Vector3.up * .7f, ChaseRoom.ObstacleMask)) continue;
            var title = new Rect(point.x - 72, Screen.height - point.y - 12, 144, 23);
            var contents = new GUIContent(guest.data.name);
            float width = Mathf.Min(144, parkNameStyle.CalcSize(contents).x + 12);
            var color = GUI.color;
            GUI.color = new Color32(255, 238, 213, 224);
            GUI.DrawTexture(new Rect(point.x - width / 2, title.y, width, title.height), Texture2D.whiteTexture);
            GUI.color = color;
            GUI.Label(title, contents, parkNameStyle);
            if (Time.unscaledTime < guest.greetingUntil) DrawTalk(guest.greeting, point.x, title.y - 3);
        }
    }

    // 말풍선. bottom은 꼬리 끝의 높이다.
    private void DrawTalk(string text, float centre, float bottom)
    {
        // 휴대폰처럼 화소가 촘촘한 화면에서도 읽히도록 화면의 짧은 변에 맞춰 키운다.
        int size = Mathf.RoundToInt(Mathf.Clamp(Mathf.Min(Screen.width, Screen.height) * .035f, 15, 54));
        talkStyle ??= new GUIStyle(parkNameStyle);
        talkStyle.fontSize = size;
        float width = talkStyle.CalcSize(new GUIContent(text)).x + size * 1.3f;
        int tail = size / 3;
        var bubble = new Rect(centre - width / 2, bottom - tail - size * 1.8f, width, size * 1.8f);
        var color = GUI.color;
        GUI.color = new Color32(255, 250, 238, 250);
        GUI.DrawTexture(bubble, Texture2D.whiteTexture, ScaleMode.StretchToFill, true, 0, GUI.color, 0, size * .55f);
        for (int row = 0; row < tail; row++)
            GUI.DrawTexture(new Rect(centre - tail + row, bubble.yMax + row, (tail - row) * 2, 1), Texture2D.whiteTexture);
        GUI.color = color;
        GUI.Label(bubble, text, talkStyle);
    }

    private GUIStyle parkNameStyle, talkStyle;

    [Preserve]
    public void SetParkPaused(string value)
    {
        parkPaused = value == "1";
        stick = steeringInput = Vector2.zero;
        touchJump = false;
        cameraDrag = false;
        JournalOpen = false;
        CloseAdventurePanel();
    }

    [Preserve]
    public void PrepareParkMatch(string id)
    {
        bool ready = Guid.TryParse(id, out _) && profileLoaded && !ParkQuestActive && Health > 0;
        if (ready) SetParkPaused("1");
#if UNITY_WEBGL && !UNITY_EDITOR
        MochiParkMatchAck(id, ready ? 1 : 0);
#endif
    }

    [Preserve]
    public void ApplyParkOutcome(string json)
    {
        var outcome = JsonUtility.FromJson<ParkOutcome>(json);
        if (outcome == null || outcome.outcome is not ("shared-won" or "won" or "failed" or "draw")
            || !Wallet.AcceptSettlement(outcome.id)) return;

        switch (outcome.outcome)
        {
            case "shared-won" when !outcome.staked:
                Wallet.leaves += SkytrailWallet.QuestReward;
                Celebrate("협업 완료!");
                Announce("협업 완료 · 간식 코인 +1", 4);
                break;
            case "won" when !outcome.staked:
                Wallet.leaves += SkytrailWallet.QuestReward;
                Celebrate("대결 승리!");
                Announce("대결 승리 · 간식 코인 +1", 4);
                break;
            case "failed" when !outcome.staked:
                ChangeHealth(-QuestDamage);
                Announce($"도전 실패 · 체력 -{QuestDamage}", 4);
                break;
            case "draw" when !outcome.staked:
                Announce("도전 종료 · 체력 유지", 4);
                break;
        }
        Wallet.Save();
    }

    [Preserve]
    public void ReserveParkWager(string json)
    {
        var request = JsonUtility.FromJson<WagerRequest>(json);
        if (request == null || !Guid.TryParse(request.id, out _) || request.amount <= 0) return;
        var existing = Wallet.wagers.Find(hold => hold.id == request.id);
        bool accepted = existing != null ? existing.amount == request.amount
            : request.amount <= Wallet.leaves && Wallet.wagers.Count < 16 && Health > 0;
        if (accepted && existing == null)
        {
            Wallet.leaves -= request.amount;
            Wallet.wagers.Add(new SkytrailWallet.Hold { id = request.id, amount = request.amount });
            Wallet.Save();
        }
#if UNITY_WEBGL && !UNITY_EDITOR
        MochiParkWagerAck(request.id, accepted ? 1 : 0);
#endif
    }

    [Preserve]
    public void ApplyParkWagers(string json)
    {
        var result = JsonUtility.FromJson<WagerResults>(json);
        if (result?.wagers == null) return;
        foreach (var item in result.wagers)
        {
            if (item.verdict is not ("won" or "pot" or "lost" or "refund")) continue;
            int index = Wallet.wagers.FindIndex(hold => hold.id == item.id);
            if (index < 0) continue;
            int amount = Wallet.wagers[index].amount;
            Wallet.wagers.RemoveAt(index);
            switch (item.verdict)
            {
                case "won":
                    Wallet.leaves += amount + SkytrailWallet.QuestReward;
                    Celebrate("협업 완료!");
                    Announce($"협업 완료 · 건 코인 {amount}개 반환 · 보상 +1", 4);
                    break;
                case "pot":
                    Wallet.leaves += amount * 2 + SkytrailWallet.QuestReward;
                    Celebrate("대결 승리!");
                    Announce($"대결 승리 · 건 코인 {amount * 2}개 · 보상 +1", 4);
                    break;
                case "lost":
                    ChangeHealth(-QuestDamage);
                    Announce($"게임 실패 · 건 코인 {amount}개 차감 · 체력 -{QuestDamage}", 4);
                    break;
                case "refund":
                    Wallet.leaves += amount;
                    Announce($"건 코인 {amount}개 반환", 4);
                    break;
            }
            Wallet.Save();
        }
    }
}
