using System.Globalization;
using System.Collections.Generic;
using UnityEngine;
using UnityEngine.AI;

public sealed partial class MochiChaseGame : MonoBehaviour
{
    private const double RoundSeconds = 60;
    private const float MaxMovementStep = .1f;
    private const double EscapeSeconds = 1.65;
    private const double FirstRestSeconds = 2.45;
    private const double RestSeconds = 1.9;
    private const double AverageReactionSeconds = 3.2;
    private const float EscapeRange = 3.1f;
    private const float PetRange = 1.2f;
    private const float WalkSpeed = 2.4f;
    private const float RunSpeed = 5.0f;
    private const float SitterSpeed = 3.5f;
    private const float SprintMultiplier = 1.5f;
    private const float SprintSeconds = 3f;
    private const float RecoverSeconds = 6f;
    private const int PointsPerSecond = 10;

    private enum CatState { Walking, Fleeing, Resting }

    [SerializeField] private int developmentSeed = -1;
    private readonly Vector3[] destinations = {
        new(1.65f, 0, 1.55f), new(6, 0, 1.2f), new(10.35f, 0, 1.55f), new(10.3f, 0, 5.6f),
        new(10.35f, 0, 8.4f), new(6, 0, 8.65f), new(1.65f, 0, 8.4f), new(1.7f, 0, 5.6f),
    };

    private CharacterController sitter;
    private SitterModel sitterModel;
    private Transform mochi;
    private MochiModel catModel;
    private ChaseCamera chaseCamera;
    private float sitterPhase;
    private float catPhase;
    private float sitterStamina;
    private Font font;
    private System.Random random;
    private CatState state;
    private bool finished;
    private Vector3[] route;
    private int corner;
    private int lastDestination;
    private bool petting;
    private int rests;
    private int escapeLegsLeft;
    private bool paused;
    private bool spaceArmed;
    private bool touchControls;
    private Vector2 touchMove;
    private bool touchAction;
    private bool touchPressed;
    private double countdown;
    private double elapsed;
    private double stateEnds;
    private double petSeconds;
    private double reactionAt;

    private void Start()
    {
#if UNITY_WEBGL && !UNITY_EDITOR
        WebGLInput.captureAllKeyboardInput = false;
#endif
        Application.targetFrameRate = 60;
        ChaseRoom.Build(transform);
        var sitterObject = new GameObject("Sitter");
        sitterObject.transform.SetParent(transform, false);
        sitter = sitterObject.AddComponent<CharacterController>();
        sitter.radius = .28f;
        sitter.height = 1.48f;
        sitter.center = Vector3.up * .74f;
        sitter.skinWidth = .035f;
        sitter.stepOffset = 0;
        sitter.minMoveDistance = 0;
        sitterModel = new SitterModel(sitter.transform);
        mochi = new GameObject("Mochi").transform;
        mochi.SetParent(transform, false);
        catModel = new MochiModel(mochi);
        font = Resources.Load<Font>("NanumGothic-Regular");
        ReadPartyRole();
        chaseCamera = playingCat ? new ChaseCamera(transform, mochi, .65f) : new ChaseCamera(transform, sitter.transform);
        if (partyMode)
        {
            StartPartyView();
            return;
        }
        ResetRound();
        if (!Application.isFocused) PauseRound();
    }

    private void ResetRound()
    {
        random = developmentSeed < 0 ? new System.Random() : new System.Random(developmentSeed);
        sitter.enabled = false;
        sitter.transform.SetPositionAndRotation(new Vector3(5.35f, .016f, 1.8f), Quaternion.identity);
        sitter.enabled = true;
        var spawn = new Vector3(6.65f, 0, 4.7f);
        if (NavMesh.SamplePosition(spawn, out var hit, .75f, ChaseRoom.MochiNavigation)) spawn = hit.position;
        mochi.position = spawn;
        mochi.rotation = Quaternion.identity;
        state = CatState.Walking;
        finished = false;
        lastDestination = -1;
        rests = escapeLegsLeft = 0;
        elapsed = petSeconds = 0;
        sitterStamina = 1;
        sitterPhase = catPhase = 0;
        chaseCamera.ResetView();
        countdown = 3;
        paused = false;
        ClearInput();
        PickRoute(false);
        Animate();
    }

    private void Update()
    {
        bool tapped = touchPressed;
        touchPressed = false;
        if (partyMode)
        {
            UpdatePartyView(tapped);
            return;
        }
        if (paused || finished)
        {
            if (Input.GetKeyDown(KeyCode.Return) || Input.GetKeyDown(KeyCode.KeypadEnter))
            {
                if (finished) ResetRound();
                else ResumeRound();
            }
            return;
        }
        if (Input.GetKeyDown(KeyCode.Escape))
        {
            PauseRound();
            return;
        }

        chaseCamera.ReadLookInput();
        double dt = Time.unscaledDeltaTime;
        if (countdown > 0)
        {
            var used = System.Math.Min(countdown, dt);
            countdown -= used;
            dt -= used;
            if (dt <= 0) return;
        }

        bool right = Input.GetKey(KeyCode.RightArrow);
        bool left = Input.GetKey(KeyCode.LeftArrow);
        bool up = Input.GetKey(KeyCode.UpArrow);
        bool down = Input.GetKey(KeyCode.DownArrow);
        bool moving = right || left || up || down || touchMove != Vector2.zero;
        bool keyboardSpace = Input.GetKey(KeyCode.Space);
        var direction = chaseCamera.MoveDirection((right ? 1 : 0) - (left ? 1 : 0) + touchMove.x,
            (up ? 1 : 0) - (down ? 1 : 0) + touchMove.y);
        bool freshPress = (spaceArmed && Input.GetKeyDown(KeyCode.Space)) || tapped;
        spaceArmed = !keyboardSpace;
        AdvanceRound(dt, direction, moving, keyboardSpace || touchAction || tapped, freshPress, SprintHeld());
    }

    private bool SprintHeld() => Input.GetKey(KeyCode.LeftShift) || Input.GetKey(KeyCode.RightShift)
        || touchMove.sqrMagnitude >= .91f * .91f;

    private void AdvanceRound(double dt, Vector3 direction, bool moving, bool space, bool freshPress, bool sprint)
    {
        double now = System.Math.Min(RoundSeconds, elapsed + dt);
        if (petting)
        {
            if (!space || moving || !WithinReach()) StartFleeing();
            else
            {
                // Only award the part of this frame before the cat reacts or time runs out.
                petSeconds += System.Math.Max(0, System.Math.Min(now, reactionAt) - elapsed);
                if (reactionAt <= now && reactionAt < RoundSeconds)
                {
                    elapsed = reactionAt;
                    StartFleeing();
                }
            }
        }

        if (now >= RoundSeconds)
        {
            elapsed = RoundSeconds;
            finished = true;
            ClearInput();
            Animate();
            return;
        }

        // The clock follows real time, while a slow frame cannot teleport either character.
        var movementSeconds = (float)System.Math.Min(now - elapsed, MaxMovementStep);
        if (!sprint) sitterStamina = Mathf.Min(1, sitterStamina + (float)(now - elapsed) / RecoverSeconds);
        var sitterBefore = sitter.transform.position;
        if (direction.sqrMagnitude > 0)
        {
            var sprintSeconds = sprint ? Mathf.Min(movementSeconds, sitterStamina * SprintSeconds) : 0;
            sitterStamina = Mathf.Max(0, sitterStamina - sprintSeconds / SprintSeconds);
            var movement = movementSeconds + sprintSeconds * (SprintMultiplier - 1);
            sitter.Move(direction * (SitterSpeed * movement));
            var heading = Quaternion.LookRotation(direction);
            sitter.transform.rotation = Quaternion.RotateTowards(sitter.transform.rotation, heading, 1080 * movementSeconds);
        }
        float sitterDistance = Vector3.Distance(sitterBefore, sitter.transform.position);
        elapsed = now;
        if (freshPress && space && !moving && CanStartPet())
        {
            petting = true;
            // Each pet has a chance of startling Mochi. There is no fixed duration or hold threshold.
            reactionAt = elapsed - AverageReactionSeconds * System.Math.Log(1 - random.NextDouble());
            var facing = mochi.position - sitter.transform.position;
            facing.y = 0;
            if (facing.sqrMagnitude > .001f) sitter.transform.rotation = Quaternion.LookRotation(facing);
        }
        var mochiBefore = mochi.position;
        UpdateMochi(movementSeconds);
        Animate(sitterDistance, Vector3.Distance(mochiBefore, mochi.position));
    }

    private void LateUpdate()
    {
        if (chaseCamera == null) return;
        float seconds = Time.unscaledDeltaTime;
        bool tracking = partyMode ? partyState != null && !partyInputPaused : !paused && !finished;
        if (tracking)
        {
            var opponent = playingCat ? sitter.transform : mochi;
            chaseCamera.TrackOpponent(opponent.position, seconds);
        }
        chaseCamera.Follow(seconds);
        if (catModel.Marker.gameObject.activeSelf) chaseCamera.FaceCamera(catModel.Marker);
    }

    private void UpdateMochi(float dt)
    {
        if (state == CatState.Resting)
        {
            if (!petting && elapsed >= stateEnds)
            {
                state = CatState.Walking;
                PickRoute(false);
            }
            return;
        }
        if (state == CatState.Walking && DistanceToSitter(mochi.position) <= EscapeRange && HasClearView())
        {
            StartFleeing();
            return;
        }
        if (corner >= route.Length && (state == CatState.Walking || elapsed < stateEnds))
            PickRoute(state == CatState.Fleeing);

        var movingFor = state == CatState.Fleeing ? Mathf.Clamp((float)(stateEnds - elapsed + dt), 0, dt) : dt;
        var before = mochi.position;
        mochi.position = Travel(before, route, ref corner, movingFor * (state == CatState.Fleeing ? RunSpeed : WalkSpeed));
        var heading = mochi.position - before;
        heading.y = 0;
        if (heading.sqrMagnitude > .00001f) mochi.rotation = Quaternion.LookRotation(heading);
        if (state == CatState.Fleeing && (route.Length == 0 || elapsed >= stateEnds))
        {
            if (route.Length != 0 && escapeLegsLeft > 0)
            {
                BeginEscapeLeg();
                return;
            }
            state = CatState.Resting;
            stateEnds = elapsed + (rests++ == 0 ? FirstRestSeconds : RestSeconds);
        }
    }

    private void StartFleeing()
    {
        state = CatState.Fleeing;
        petting = false;
        escapeLegsLeft = (rests == 0 ? 2 : 1) + random.Next(2);
        BeginEscapeLeg();
    }

    private void BeginEscapeLeg()
    {
        escapeLegsLeft--;
        stateEnds = elapsed + EscapeSeconds;
        PickRoute(true);
    }

    private void PickRoute(bool fleeing)
    {
        var choices = new List<(int index, Vector3[] path)>();
        var best = (index: -1, path: System.Array.Empty<Vector3>());
        var bestGain = float.NegativeInfinity;
        var currentDistance = DistanceToSitter(mochi.position);
        for (int index = 0; index < destinations.Length; index++)
        {
            if (index == lastDestination || !NavMesh.SamplePosition(destinations[index], out var hit, .35f, ChaseRoom.MochiNavigation)) continue;
            var path = new NavMeshPath();
            if (!NavMesh.CalculatePath(mochi.position, hit.position, ChaseRoom.MochiNavigation, path) || path.status != NavMeshPathStatus.PathComplete) continue;
            var points = path.corners;
            if (points.Length < 2) continue;
            if (!fleeing)
            {
                choices.Add((index, points));
                continue;
            }
            int first = 1;
            var gain = DistanceToSitter(Travel(mochi.position, points, ref first, RunSpeed * (float)System.Math.Max(0, stateEnds - elapsed))) - currentDistance;
            if (gain > 0) choices.Add((index, points));
            if (gain > bestGain)
            {
                bestGain = gain;
                best = (index, points);
            }
        }
        var selected = choices.Count > 0 ? choices[random.Next(choices.Count)] : best;
        if (selected.index >= 0) lastDestination = selected.index;
        route = selected.path;
        corner = 1;
    }

    private static Vector3 Travel(Vector3 position, Vector3[] path, ref int index, float remaining)
    {
        while (index < path.Length && remaining > 0)
        {
            var target = path[index];
            var distance = Vector3.Distance(position, target);
            if (distance > remaining) return Vector3.MoveTowards(position, target, remaining);
            position = target;
            remaining -= distance;
            index++;
        }
        return position;
    }

    private float DistanceToSitter(Vector3 position)
    {
        var delta = position - sitter.transform.position;
        delta.y = 0;
        return delta.magnitude;
    }

    private bool HasClearView()
    {
        var lift = Vector3.up * .3f;
        return !Physics.Linecast(sitter.transform.position + lift, mochi.position + lift, ChaseRoom.ObstacleMask);
    }

    private bool WithinReach() => DistanceToSitter(mochi.position) <= PetRange && HasClearView();
    private bool CanStartPet() => state == CatState.Resting && elapsed < stateEnds && WithinReach();

    private void Animate(float sitterDistance = 0, float catDistance = 0)
    {
        sitterPhase = Mathf.Repeat(sitterPhase + sitterDistance * 12, 4 * Mathf.PI);
        catPhase = Mathf.Repeat(catPhase + catDistance * 23, 4 * Mathf.PI);
        float sitterStride = sitterDistance > .0008f ? Mathf.Sin(sitterPhase) * 28 : 0;
        float catStride = catDistance > .0008f ? Mathf.Sin(catPhase) * (state == CatState.Fleeing ? 32 : 22) : 0;
        sitterModel.Pose(sitterStride, petting);
        bool resting = state == CatState.Resting;
        catModel.Pose(resting ? (float)elapsed * 9 : catPhase, catStride, resting);
    }

    private void ClearInput()
    {
        Input.ResetInputAxes();
        chaseCamera.CancelLook();
        spaceArmed = false;
        ClearTouchInput();
        petting = false;
    }

    private void ClearTouchInput()
    {
        touchMove = Vector2.zero;
        touchAction = touchPressed = false;
        partyTapUntil = 0;
    }

    private void PauseRound()
    {
        if (partyMode)
        {
            ReleasePartyInput();
            return;
        }
        if (!sitter || finished || paused) return;
        paused = true;
        ClearInput();
        Animate();
    }

    private void ResumeRound()
    {
        ClearInput();
        paused = false;
    }

    private void OnApplicationFocus(bool focused)
    {
        if (!focused) PauseRound();
    }

    public void PauseFromBrowser() => PauseRound();

    public void EnableTouchControls() => touchControls = true;

    public void ResumeFromTouch()
    {
        if (partyMode) partyInputPaused = false;
        else if (paused) ResumeRound();
    }

    public void SetTouchInput(string input)
    {
        var values = input.Split(' ');
        if (values.Length != 4
            || !float.TryParse(values[0], NumberStyles.Float, CultureInfo.InvariantCulture, out var x)
            || !float.TryParse(values[1], NumberStyles.Float, CultureInfo.InvariantCulture, out var y)
            || !float.IsFinite(x) || !float.IsFinite(y)) return;

        touchMove = Vector2.ClampMagnitude(new Vector2(x, y), 1);
        touchAction = values[2] == "1";
        touchPressed |= values[3] == "1";
    }

    public void OrbitFromBrowser(string deltas)
    {
        if (chaseCamera == null || paused || finished || partyInputPaused) return;
        var axes = deltas.Split(' ');
        if (axes.Length != 2 ||
            !float.TryParse(axes[0], NumberStyles.Float, CultureInfo.InvariantCulture, out float horizontal) ||
            !float.TryParse(axes[1], NumberStyles.Float, CultureInfo.InvariantCulture, out float vertical) ||
            !float.IsFinite(horizontal) || !float.IsFinite(vertical)) return;

        chaseCamera.Orbit(Mathf.Clamp(horizontal, -45, 45), Mathf.Clamp(vertical, -45, 45));
    }

    private void DrawMochiIndicator()
    {
        bool resting = state == CatState.Resting;
        var target = playingCat ? sitter.transform.position + Vector3.up * 1.15f
            : mochi.position + Vector3.up * (resting ? 1.12f : .55f);
        var viewport = chaseCamera.Project(target);
        var screen = new Vector2(viewport.x * 880, (1 - viewport.y) * 550);
        var center = new Vector2(440, 275);
        var direction = screen - center;
        bool inside = viewport.z > 0 && Mathf.Abs(direction.x) <= 352 && Mathf.Abs(direction.y) <= 180;
        if (inside && !resting && chaseCamera.CanSee(target)) return;

        bool showArrow = !inside;
        if (showArrow)
        {
            if (viewport.z < 0) direction = -direction;
            if (!float.IsFinite(direction.sqrMagnitude) || direction.sqrMagnitude < 1) direction = Vector2.up;
            direction.Normalize();
            float border = Mathf.Max(Mathf.Abs(direction.x) / 352, Mathf.Abs(direction.y) / 180);
            screen = center + direction / border;
        }

        var label = new GUIStyle(GUI.skin.label) { alignment = TextAnchor.MiddleCenter, fontSize = 16 };
        label.normal.textColor = resting ? new Color32(255, 216, 136, 255) : Color.white;
        var info = new Rect(screen.x - 68, screen.y - 15, 136, 30);
        GUI.Box(info, "");
        GUI.Label(info, playingCat ? "집사" : resting ? "숨 고르는 곳" : "모찌", label);
        if (showArrow)
        {
            var tip = screen + direction * 35;
            var matrix = GUI.matrix;
            GUIUtility.RotateAroundPivot(Vector2.SignedAngle(new Vector2(0, -1), direction), tip);
            GUI.Label(new Rect(tip.x - 10, tip.y - 12, 20, 24), "▲", label);
            GUI.matrix = matrix;
        }
    }

#if UNITY_EDITOR
    [ContextMenu("Verify all Mochi paths in Play mode")]
    private void VerifyNavigation()
    {
        if (!Application.isPlaying) throw new System.InvalidOperationException("Run in Play mode after building the NavMesh.");
        var filter = ChaseRoom.MochiNavigation;
        var sampled = new Vector3[destinations.Length];
        for (int i = 0; i < destinations.Length; i++)
        {
            if (!NavMesh.SamplePosition(destinations[i], out var hit, .35f, filter))
                throw new System.InvalidOperationException($"Mochi destination {i + 1} is outside the NavMesh.");
            sampled[i] = hit.position;
        }
        int routes = 0;
        int corners = 0;
        float minHeight = float.PositiveInfinity;
        float maxHeight = float.NegativeInfinity;
        var path = new NavMeshPath();
        for (int from = 0; from < sampled.Length; from++)
        for (int to = 0; to < sampled.Length; to++)
        {
            if (from == to) continue;
            if (!NavMesh.CalculatePath(sampled[from], sampled[to], filter, path) || path.status != NavMeshPathStatus.PathComplete)
                throw new System.InvalidOperationException($"Mochi path {from + 1} → {to + 1} is incomplete.");
            routes++;
            foreach (var point in path.corners)
            {
                if (Mathf.Abs(point.y) > .06f)
                    throw new System.InvalidOperationException($"Mochi path {from + 1} → {to + 1} has a corner off the floor: {point}.");
                corners++;
                minHeight = Mathf.Min(minHeight, point.y);
                maxHeight = Mathf.Max(maxHeight, point.y);
            }
        }
        Debug.Log($"Mochi navigation: {routes} complete routes across {sampled.Length} destinations, {corners} corners at y={minHeight:F3}…{maxHeight:F3} m.");
    }
#endif

    private void OnGUI()
    {
        if (!sitter) return;
        GUI.matrix = Matrix4x4.Scale(new Vector3(Screen.width / 880f, Screen.height / 550f, 1));
        GUI.skin.font = font;
        GUI.skin.label.fontSize = 17;
        GUI.skin.button.fontSize = 17;
        if (partyMode)
        {
            DrawPartyHud();
            return;
        }
        GUI.Box(new Rect(18, 12, 844, 52), "");
        GUI.Label(new Rect(34, 25, 220, 29), $"남은 시간  {System.Math.Ceiling(RoundSeconds - elapsed)}초");
        GUI.Label(new Rect(264, 25, 200, 29), $"쓰다듬기  {petSeconds:0.00}초");
        GUI.Label(new Rect(482, 25, 186, 29), $"점수  {petSeconds * PointsPerSecond:0.00}점");
        DrawStamina(new Rect(624, 25, 90, 26), sitterStamina);
        if (!paused && !finished && GUI.Button(new Rect(727, 23, 118, 29), "일시정지")) PauseRound();

        if (finished || paused || countdown > 0)
        {
            GUI.Box(new Rect(234, 181, 412, 170), "");
            var center = new GUIStyle(GUI.skin.label) { alignment = TextAnchor.MiddleCenter, fontSize = 22 };
            if (finished)
            {
                GUI.Label(new Rect(234, 195, 412, 35), "라운드 종료", center);
                GUI.Label(new Rect(234, 235, 412, 36), $"쓰다듬기 {petSeconds:0.00}초   {petSeconds * PointsPerSecond:0.00}점", center);
                if (GUI.Button(new Rect(352, 292, 176, 35), touchControls ? "다시 하기" : "다시 하기 · Enter")) ResetRound();
            }
            else if (paused)
            {
                GUI.Label(new Rect(234, 207, 412, 36), "일시정지", center);
                if (GUI.Button(new Rect(352, 274, 176, 35), touchControls ? "이어 하기" : "이어 하기 · Enter")) ResumeRound();
            }
            else GUI.Label(new Rect(234, 234, 412, 45), $"준비  {System.Math.Ceiling(countdown)}", center);
        }
        else
        {
            DrawMochiIndicator();
            var hint = petting ? "쓰다듬는 중… 초당 10점" : CanStartPet() ? (touchControls ? "멈춰서 쓰다듬기 버튼 누르기" : "멈춰서 Space 누르기")
                : state == CatState.Resting ? "모찌가 숨을 골라요. 가까이 다가가세요." : "모찌를 따라가세요.";
            GUI.Box(new Rect(18, 491, 844, 46), "");
            GUI.Label(new Rect(34, 501, 440, 30), hint);

        }
    }

    private static void DrawStamina(Rect bar, float fraction)
    {
        fraction = Mathf.Clamp01(fraction);
        var oldColor = GUI.color;
        GUI.color = new Color32(69, 61, 58, 255);
        GUI.DrawTexture(bar, Texture2D.whiteTexture);
        GUI.color = fraction > .25f ? new Color32(49, 119, 84, 255) : new Color32(156, 85, 42, 255);
        GUI.DrawTexture(new Rect(bar.x, bar.y, bar.width * fraction, bar.height), Texture2D.whiteTexture);
        GUI.color = oldColor;
        var label = new GUIStyle(GUI.skin.label) { alignment = TextAnchor.MiddleCenter, fontSize = 14 };
        GUI.Label(bar, $"체력 {Mathf.RoundToInt(fraction * 100)}%", label);
    }
}
